"""Concurrent launcher for the updated 12-team + Main Stream pipeline:
- Engine 1 (stream_1): Background Leaderboard Worker (all 12 teams, lobby -> match lock, continuous kills/alive)
- Main Stream (spectator): Active Bottom-Left Team Color (1-4 badges) + 4 Live HP Bars only
"""

import argparse
import json
import os
import signal
import subprocess
import sys
import time
from typing import Optional
import urllib.request

from team_names import (
  default_team_names_path,
  load_team_names,
  load_vision_api_key,
  prompt_lobby_team_names,
  push_team_names_to_server,
)
from import_roster import sync_roster_folder_if_changed


def _no_proxy_opener() -> urllib.request.OpenerDirector:
  os.environ['NO_PROXY'] = 'localhost,127.0.0.1'
  os.environ['no_proxy'] = 'localhost,127.0.0.1'
  return urllib.request.build_opener(urllib.request.ProxyHandler({}))


def _is_server_healthy(opener: urllib.request.OpenerDirector, server_url: str) -> bool:
  try:
    req = urllib.request.Request(f"{server_url}/health", method='GET')
    with opener.open(req, timeout=0.3) as resp:
      return resp.status == 200
  except Exception:
    return False


def _reset_barrier(opener: urllib.request.OpenerDirector, server_url: str, api_key: str = ''):
  try:
    headers = {'Content-Type': 'application/json'}
    if api_key:
      headers['X-Vision-Key'] = api_key
    req = urllib.request.Request(
      f"{server_url}/api/streams/barrier",
      data=json.dumps({'reset': True}).encode('utf-8'),
      headers=headers,
      method='POST'
    )
    with opener.open(req, timeout=1.0):
      pass
  except Exception:
    pass


def _reset_timer(opener: urllib.request.OpenerDirector, server_url: str, api_key: str = ''):
  try:
    headers = {'Content-Type': 'application/json'}
    if api_key:
      headers['X-Vision-Key'] = api_key
    req = urllib.request.Request(
      f"{server_url}/api/timer/reset",
      data=b'{}',
      headers=headers,
      method='POST'
    )
    with opener.open(req, timeout=0.6):
      pass
  except Exception:
    pass


def _build_worker_cmd(
  detector_script: str,
  source: str,
  stream_id: str,
  role: str,
  server_url: str,
  max_teams: int,
  gap: float,
  fps: float,
  display: bool,
  calibrate: bool,
  calibrate_hp: bool,
  calib_file: Optional[str],
  hp_config: Optional[str],
  team_names_file: str,
  enable_hp: bool,
  sync_peers: int,
  api_key: str = ''
) -> list[str]:
  cmd = [
    sys.executable,
    '-u',
    detector_script,
    '--source', source,
    '--server', server_url,
    '--stream-id', stream_id,
    '--role', role,
    '--max-teams', str(max_teams),
    '--gap', str(gap),
    '--fps', str(fps),
    '--sync-peers', str(sync_peers),
    '--team-names', team_names_file,
    '--no-local-json',
  ]
  if api_key:
    cmd.extend(['--api-key', api_key])
  cmd.append('--display' if display else '--no-display')
  if not enable_hp:
    cmd.append('--no-hp')
  if calibrate:
    cmd.append('--calibrate')
  if calibrate_hp and role == 'spectator':
    cmd.append('--calibrate-hp')
  if calib_file:
    cmd.extend(['--calibration', calib_file])
  if hp_config and role == 'spectator':
    cmd.extend(['--hp-config', hp_config])
  return cmd


def main():
  parser = argparse.ArgumentParser(description="Launch 12-team Scoreboard Engine + Live Spectator Feed concurrently")
  parser.add_argument("--source1", type=str, default=os.path.join('vision-engine', 'Assets', 'video_6.mp4'), help="Source for Engine 1 (all 12 teams; video path, camera index, or 'obs')")
  parser.add_argument("--source3", "--source2", dest="source_spectator", type=str, default="obs", help="Source for Live Spectator feed (camera index like '0'/'1', 'obs' for OBS Virtual Camera, or video path)")
  parser.add_argument("--server", type=str, default="http://localhost:3001", help="Leaderboard server URL")
  parser.add_argument("--gap", type=float, default=0.3, help="Sync cadence in seconds (default 0.3s; HP/eye/names/kills sync immediately)")
  parser.add_argument("--fps", type=float, default=60.0, help="Target capture/processing FPS for all engines (default: 60.0; 0 = native file FPS)")
  parser.add_argument("--list-cameras", action="store_true", default=False, help="List active camera indices (find OBS Virtual Camera index) and exit")
  parser.add_argument("--display", action="store_true", default=True, help="Show OpenCV windows for both engines (default: enabled)")
  parser.add_argument("--no-display", dest="display", action="store_false", help="Disable OpenCV windows")
  parser.add_argument("--calibrate", action="store_true", default=False, help="Run interactive Slot 1/2 calibration on startup")
  parser.add_argument("--calibrate-hp", action="store_true", default=False, help="Run HP border dark-mask calibration on Spectator feed startup")
  parser.add_argument("--calib1", type=str, default=None, help="Slot calibration JSON for Engine 1 (12 teams)")
  parser.add_argument("--calib3", type=str, default=None, help="Slot calibration JSON for Spectator feed")
  parser.add_argument("--hp-config", type=str, default=None, help="HP dark-mask config JSON for Spectator feed")
  parser.add_argument("--team-names", type=str, default=None, help="12-team slot-color JSON path (default config/team_names.json)")
  parser.add_argument("--setup-teams", action="store_true", default=False, help="Prompt to enter all 12 lobby team names before starting engines")
  parser.add_argument("--skip-setup", action="store_true", default=False, help="Skip lobby team-name prompt and use saved config/team_names.json")
  parser.add_argument("--api-key", type=str, default=None, help="Shared VISION_API_KEY header for backend ingestion routes")
  args = parser.parse_args()

  project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
  detector_script = os.path.join(os.path.dirname(__file__), 'scoreboard_detector.py')
  vision_api_key = load_vision_api_key(project_root, args.api_key)
  if args.list_cameras:
    subprocess.run([sys.executable, '-u', detector_script, '--list-cameras'], check=False)
    return
  server_url = args.server.rstrip('/').replace('localhost', '127.0.0.1')
  opener = _no_proxy_opener()
  team_names_path = args.team_names or default_team_names_path(project_root)

  # Auto-import latest player/team roster file from vision-engine/roster_input/ if newer than team_names.json
  try:
    sig, did_import = sync_roster_folder_if_changed(project_root, team_names_path, server_url=None)
    if did_import and sig:
      print(f"[Roster] Auto-imported '{os.path.basename(sig[0])}' -> {os.path.basename(team_names_path)}")
  except Exception as exc:
    print(f"[Roster Warning] Failed to auto-import roster_input file: {exc}")

  # Step 1: Load roster automatically from converted team_names.json (only prompt if --setup-teams passed)
  if args.setup_teams:
    team_map = prompt_lobby_team_names(team_names_path, server_url=server_url)
  else:
    team_map = load_team_names(team_names_path)
    player_total = sum(len(v.get('players', [])) for v in team_map.values() if isinstance(v, dict))
    print(f"[Roster] Loaded {len(team_map)} teams / {player_total} players from {os.path.basename(team_names_path)} (automatic, no manual prompt).")

  workers: list[subprocess.Popen] = []

  def shutdown(*_):
    for proc in workers:
      if proc.poll() is None:
        proc.terminate()
    for proc in workers:
      try:
        proc.wait(timeout=3.0)
      except Exception:
        proc.kill()
    _reset_timer(opener, server_url, vision_api_key)

  def _handle_stop(*_):
    raise KeyboardInterrupt()

  signal.signal(signal.SIGINT, _handle_stop)
  if hasattr(signal, 'SIGTERM'):
    signal.signal(signal.SIGTERM, _handle_stop)

  try:
    if _is_server_healthy(opener, server_url):
      _reset_barrier(opener, server_url, vision_api_key)
      if team_map:
        push_team_names_to_server(team_map, server_url, vision_api_key)
    else:
      print(f"[Launcher Warning] Server not detected at {server_url}. Start your Node server manually for sync.", flush=True)

    cmd1 = _build_worker_cmd(
      detector_script, args.source1, 'stream_1', 'scoreboard', server_url,
      12, args.gap, args.fps, args.display, args.calibrate, False, args.calib1, None,
      team_names_path, enable_hp=False, sync_peers=2, api_key=vision_api_key
    )
    cmd_spec = _build_worker_cmd(
      detector_script, args.source_spectator, 'spectator', 'spectator', server_url,
      12, args.gap, args.fps, args.display, args.calibrate, args.calibrate_hp, args.calib3, args.hp_config,
      team_names_path, enable_hp=True, sync_peers=2, api_key=vision_api_key
    )

    print("[Launcher] Spawning Leaderboard Worker (12 teams) and Main Stream Worker (Bottom-Left Badge Color + Live HP)...", flush=True)
    workers.append(subprocess.Popen(cmd1, cwd=project_root))
    workers.append(subprocess.Popen(cmd_spec, cwd=project_root))

    while True:
      codes = [p.poll() for p in workers]
      if all(c is not None for c in codes):
        print(f"[Launcher] All workers exited (codes={codes}).", flush=True)
        break
      time.sleep(0.2)
  except KeyboardInterrupt:
    print("\n[Launcher] Stopping vision pipeline...", flush=True)
  finally:
    shutdown()


if __name__ == '__main__':
  main()
