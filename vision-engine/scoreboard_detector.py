import os
import re
import sys
import math
import time
import json
import difflib
import itertools
import argparse
import threading
import subprocess
import socket
import http.client
import urllib.parse
import urllib.request
import cv2
import numpy as np
from collections import deque, Counter
from typing import Dict, List, Tuple, Optional, Any

try:
  from PIL import Image as _PILImage, ImageDraw as _PILImageDraw, ImageFont as _PILImageFont
except Exception:
  _PILImage = None
  _PILImageDraw = None
  _PILImageFont = None

try:
  from team_names import (
    default_team_names_path,
    load_team_names,
    load_vision_api_key,
    prompt_lobby_team_names,
    resolve_team_identity,
    resolve_team_logo,
    resolve_team_players,
  )
except ImportError:
  from .team_names import (
    default_team_names_path,
    load_team_names,
    load_vision_api_key,
    prompt_lobby_team_names,
    resolve_team_identity,
    resolve_team_logo,
    resolve_team_players,
  )

try:
  from import_roster import sync_roster_folder_if_changed
except ImportError:
  try:
    from .import_roster import sync_roster_folder_if_changed
  except ImportError:
    sync_roster_folder_if_changed = None

try:
  from rapidocr_onnxruntime import RapidOCR
except ImportError:
  RapidOCR = None

try:
  from scoreboard.capture import (
    _TERMINAL_WINDOW_CLASSES,
    _TERMINAL_PROCESS_NAMES,
    list_capturable_windows,
    _resolve_target_window_hwnd,
    DirectWindowCapture,
    _get_windows_camera_names,
    _parse_camera_index,
    _is_virtual_cam_alias,
    _probe_camera_index,
    list_available_cameras,
    _open_camera_capture,
    _find_obs_camera_index,
    _AsyncVideoFileReader,
  )
  from scoreboard.badge_color import BadgeColorEngine
  from scoreboard.kill_engine import PlayerKillState, KillCountEngine
  from scoreboard.armor_tracker import ArmorTrackerMixin
  from scoreboard.weapon_tracker import WeaponTrackerMixin
  from scoreboard.overlay_draw import OverlayDrawMixin
  from scoreboard.spectator_hud import SpectatorHudMixin
  from scoreboard.calibration import CalibrationMixin
  from scoreboard.scoreboard_parser import ScoreboardParserMixin
except ImportError:
  from .scoreboard.capture import (
    _TERMINAL_WINDOW_CLASSES,
    _TERMINAL_PROCESS_NAMES,
    list_capturable_windows,
    _resolve_target_window_hwnd,
    DirectWindowCapture,
    _get_windows_camera_names,
    _parse_camera_index,
    _is_virtual_cam_alias,
    _probe_camera_index,
    list_available_cameras,
    _open_camera_capture,
    _find_obs_camera_index,
    _AsyncVideoFileReader,
  )
  from .scoreboard.badge_color import BadgeColorEngine
  from .scoreboard.kill_engine import PlayerKillState, KillCountEngine
  from .scoreboard.armor_tracker import ArmorTrackerMixin
  from .scoreboard.weapon_tracker import WeaponTrackerMixin
  from .scoreboard.overlay_draw import OverlayDrawMixin
  from .scoreboard.spectator_hud import SpectatorHudMixin
  from .scoreboard.calibration import CalibrationMixin
  from .scoreboard.scoreboard_parser import ScoreboardParserMixin


class ThreadedScoreboardDetector(
  ArmorTrackerMixin,
  WeaponTrackerMixin,
  OverlayDrawMixin,
  SpectatorHudMixin,
  CalibrationMixin,
  ScoreboardParserMixin,
):
  """
  High-Performance Asynchronous Free Fire Scoreboard AI Tracker:
  - Lobby Registration -> Match Lock ('l' key): Scroll through all teams in the lobby
    to register them permanently, then press 'l' to lock the roster for the match.
  - Zero Duplicates: Canonical color keying updates existing teams in-place on return.
  - Permanent Dead Teams: Eliminated squads stay on the leaderboard at 0 alive / 0.0 HP [DEAD].
  - 12-Team OpenCV Leaderboard: Displays up to 12 tracked teams simultaneously on screen.
  """
  def __init__(
    self,
    server_url: str = "http://localhost:3001",
    sync_interval: float = 1.2,
    max_display_teams: int = 12,
    stream_id: str = "default",
    write_local_json: bool = True,
    calibration_file: Optional[str] = None,
    hp_config_file: Optional[str] = None,
    role: str = "scoreboard",
    enable_hp: bool = True,
    team_names_file: Optional[str] = None,
    api_key: Optional[str] = None
  ):
    os.environ['NO_PROXY'] = 'localhost,127.0.0.1'
    os.environ['no_proxy'] = 'localhost,127.0.0.1'
    self.server_url = server_url.replace("localhost", "127.0.0.1")
    self.sync_interval = sync_interval
    self.max_display_teams = max(1, int(max_display_teams))
    self.stream_id = (stream_id or "default").strip() or "default"
    self.write_local_json = bool(write_local_json)
    self.calibration_file = calibration_file
    self.hp_config_file = hp_config_file
    self.role = (role or "scoreboard").strip().lower()
    self.enable_hp = bool(enable_hp)
    self.project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    self.api_key = load_vision_api_key(self.project_root, api_key)
    self.team_names_file = team_names_file or default_team_names_path(self.project_root)
    self._roster_folder_sig = None
    self._team_names_mtime: Optional[float] = None
    self._last_roster_check = 0.0
    self.team_name_map = {}
    self._refresh_roster_if_changed(force=True, push_server=False)
    if self.team_name_map:
      print(f"[Roster:{self.stream_id}] Loaded {len(self.team_name_map)} slot-color team names from {os.path.basename(self.team_names_file)}.")
    self.color_engine = BadgeColorEngine(vote_window=7, lock_threshold=3)

    self.http_opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    self._ensure_server_running()

    self.ocr = RapidOCR() if RapidOCR is not None else None

    self.slot1_norm = [0.693, 0.075, 0.889, 0.968]
    self.slot2_norm = [0.879, 0.075, 0.945, 0.968]
    self._load_saved_calibration()

    base_dir = os.path.dirname(__file__)
    tpl_dirs = [
      os.path.join(base_dir, 'templates'),
      os.path.join(base_dir, '..', 'templates'),
      r"C:\Users\ASUS\OneDrive\Desktop\Esport\live_analytics_leaderboard\vision-engine\templates"
    ]
    self.kill_engine = KillCountEngine(num_rows=12, ocr_engine=self.ocr, template_dirs=tpl_dirs)

    self.cached_player_names = {}
    self.cached_team_colors = {}
    self.squad_locks = {}
    self.has_initial_roster = False
    self.ocr_attempts = 0

    # Persistent team memory across scoreboard scrolls: canonical colorName -> team dict
    self.persistent_teams: Dict[str, Dict[str, Any]] = {}
    self.manual_eliminated_colors = set()
    self.locked_team_colors: set = set()
    self.candidate_team_streaks: Dict[str, int] = {}
    self.team_alive_streaks: Dict[str, Dict[str, Any]] = {}
    self.roster_locked: bool = False  # False = Auto ASAP Lock up to 12 teams, True = Strictly Frozen Roster
    self.prev_slot1_small: Optional[np.ndarray] = None
    self.prev_slot2_small: Optional[np.ndarray] = None
    self.scroll_settling_frames: int = 0
    self.scroll_diff_threshold: float = 8.5
    self.last_synced_alive_sig: Optional[Tuple[Any, ...]] = None

    self.hp_lock = threading.Lock()
    self.hp_pipeline = None
    if self.enable_hp:
      try:
        sys.path.append(os.path.abspath(self.project_root))
        sys.path.append(os.path.abspath(os.path.join(self.project_root, '..')))
        from hp_tracker.core.hp_pipeline import HPTrackerPipeline
        hp_cfg_path = self._resolve_hp_config_path()
        self.hp_pipeline = HPTrackerPipeline(config_path=hp_cfg_path)
        print(f"[HPTracker:{self.stream_id}] Dark-Masked Health Bar Pipeline initialized ({os.path.basename(hp_cfg_path)}).")
      except Exception as e:
        print(f"[HPTracker Info] HP Pipeline not active: {e}")

    self.running = True
    self.lock = threading.Lock()
    self.current_frame = None
    self.hp_frame = None
    self.latest_result = None
    self.latest_hp_result = None
    self.latest_spectator_hp = None
    self._hp_stream_boot_id = int(time.time() * 1000)
    self._spectator_hp_seq = 0
    self.latest_spectated_team = None
    self.spectated_row: Optional[int] = None
    self.spectated_color: Optional[str] = None
    self.spectated_ref_hsv: Optional[Tuple[float, float, float]] = None
    self.spectated_ref_bgr: Optional[Tuple[float, float, float]] = None
    self.spectated_badge_slots: List[Dict[str, Any]] = []
    self.spectated_color_votes: deque = deque(maxlen=6)
    self.spectated_switch_cand: Optional[str] = None
    self.spectated_switch_streak: int = 0
    self.last_synced_spectated_color: Optional[str] = None
    self.active_player_slot: Optional[int] = None
    self.active_player_cand: Optional[int] = None
    self.active_player_cand_count: int = 0
    self.active_player_box: Optional[Tuple[int, int, int, int]] = None
    self.active_player_helmet: Optional[int] = None
    self.active_player_vest: Optional[int] = None
    self.armor_confirmed: Dict[str, Optional[int]] = {'helmet': None, 'vest': None}
    self.armor_cand: Dict[str, Optional[int]] = {'helmet': None, 'vest': None}
    self.armor_cand_count: Dict[str, int] = {'helmet': 0, 'vest': 0}
    self.weapon_templates_dir = os.path.join(os.path.dirname(__file__), 'templates', 'weapons')
    self.weapon_logos_dir = os.path.join(os.path.dirname(__file__), 'roster_input', 'LOGOS', 'Wepones')
    self.weapon_templates_lock = threading.Lock()
    self.weapon_templates: Dict[str, np.ndarray] = {}
    self.weapon_logo_templates: Dict[str, List[np.ndarray]] = {}
    self.weapon_catalog: Dict[str, str] = {}
    self._weapon_tpl_matrix: Optional[np.ndarray] = None
    self._weapon_tpl_names: List[str] = []
    self._weapon_tpl_is_custom: Optional[np.ndarray] = None
    self._weapon_word_matrix: Optional[np.ndarray] = None
    self._weapon_word_names: List[str] = []
    self._weapon_word_aspects: Optional[np.ndarray] = None
    self._weapon_live_words: List[Tuple[str, float, np.ndarray]] = []
    self.weapon_confirmed: Dict[str, Optional[str]] = {'primary': None, 'secondary': None}
    self.weapon_cand: Dict[str, Optional[str]] = {'primary': None, 'secondary': None}
    self.weapon_cand_count: Dict[str, int] = {'primary': 0, 'secondary': 0}
    self.active_weapon_slot: Optional[str] = None
    self.active_weapon_cand: Optional[str] = None
    self.active_weapon_cand_count: int = 0
    self._weapon_ocr_thumb: Dict[str, Optional[np.ndarray]] = {'primary': None, 'secondary': None}
    self._weapon_ocr_ts: Dict[str, float] = {'primary': 0.0, 'secondary': 0.0}
    self._weapon_ocr_id: Dict[str, Optional[str]] = {'primary': None, 'secondary': None}
    self._weapon_ocr_seq: int = 0
    self._weapon_ocr_inflight: bool = False
    self._last_effective_slot: Optional[int] = None
    self._last_weapon_crop_small: Optional[np.ndarray] = None
    self._last_weapon_crop_ts: float = 0.0
    self.reload_weapon_templates()
    self.prev_spectator_sq_small: Optional[np.ndarray] = None
    self.cached_spectator_sq_names: List[str] = []
    self.last_spectated_sq_key: Optional[Tuple[int, str]] = None
    self.fps_display = 30.0
    self.total_synced_events = 0
    self.last_sync_time = 0.0
    self.last_hp_sync_time = 0.0
    self.last_synced_total_kills = -1
    self.last_synced_hp_sig = None
    self.last_synced_spectator_sig = None
    self.server_reset_epoch: Optional[int] = None

    parsed_srv = urllib.parse.urlparse(self.server_url)
    self._server_host = parsed_srv.hostname or '127.0.0.1'
    self._server_port = parsed_srv.port or 3001
    self._http_conn: Optional[http.client.HTTPConnection] = None
    self._http_lock = threading.Lock()

    self.ai_event = threading.Event()
    self.hp_event = threading.Event()
    self._hp_sync_lock = threading.Lock()
    self._hp_sync_event = threading.Event()
    self._hp_sync_pending = None
    self._hp_sync_thread: Optional[threading.Thread] = None

    self.worker_thread = threading.Thread(target=self._ai_worker_loop, daemon=True)
    self.worker_thread.start()
    self.hp_thread = threading.Thread(target=self._hp_worker_loop, daemon=True)
    self.hp_thread.start()

  def reset_kill_tracker(self):
    with self.lock:
      self.kill_engine.reset()
      self.last_synced_total_kills = -1

  def clear_persistent_teams(self):
    """Clears all stored teams and unlocks back to Lobby Registration Mode."""
    with self.lock:
      self.persistent_teams.clear()
      self.manual_eliminated_colors.clear()
      self.locked_team_colors.clear()
      self.candidate_team_streaks.clear()
      self.team_alive_streaks.clear()
      self.roster_locked = False
      self.kill_engine.reset()
      self.color_engine.reset_cache()
      self.squad_locks.clear()
      self.cached_player_names.clear()
      self.last_synced_total_kills = -1
      self.last_synced_alive_sig = None
    print("[Leaderboard] Cleared teams -> LOBBY REGISTRATION MODE.", flush=True)

  def toggle_roster_lock(self):
    """Locks registered lobby teams for the match (press 'l')."""
    with self.lock:
      self.roster_locked = not self.roster_locked
      state = "MATCH LOCKED" if self.roster_locked else "LOBBY REGISTRATION"
      print(f"[Leaderboard] Mode -> {state} ({len(self.persistent_teams)} teams registered)", flush=True)

  def _resolve_hp_config_path(self, for_save: bool = False) -> str:
    if self.hp_config_file:
      return self.hp_config_file if os.path.isabs(self.hp_config_file) else os.path.join(self.project_root, self.hp_config_file)
    cfg_dir = os.path.join(self.project_root, 'hp_tracker', 'config')
    default_cfg = os.path.join(cfg_dir, 'hp_config.json')
    if self.stream_id != "default":
      stream_cfg = os.path.join(cfg_dir, f'hp_config_{self.stream_id}.json')
      if for_save or os.path.exists(stream_cfg):
        return stream_cfg
    return default_cfg

  def _resolve_calibration_path(self, for_save: bool = False) -> str:
    if self.calibration_file:
      return self.calibration_file if os.path.isabs(self.calibration_file) else os.path.join(self.project_root, self.calibration_file)
    default_path = os.path.join(self.project_root, 'slot_calibration.json')
    if self.stream_id != "default":
      stream_path = os.path.join(self.project_root, f'slot_calibration_{self.stream_id}.json')
      if for_save or os.path.exists(stream_path):
        return stream_path
    return default_path

  def _load_saved_calibration(self):
    calib_file = self._resolve_calibration_path(for_save=False)
    if os.path.exists(calib_file):
      try:
        with open(calib_file, 'r', encoding='utf-8') as f:
          data = json.load(f)
          if 'slot1' in data and 'slot2' in data:
            self.slot1_norm = data['slot1']
            self.slot2_norm = data['slot2']
            print(f"[Calibration:{self.stream_id}] Loaded saved slots from {os.path.basename(calib_file)}")
      except Exception:
        pass

  def _save_calibration(self):
    calib_file = self._resolve_calibration_path(for_save=True)
    try:
      with open(calib_file, 'w', encoding='utf-8') as f:
        json.dump({'slot1': self.slot1_norm, 'slot2': self.slot2_norm}, f, indent=2)
      print(f"[Calibration:{self.stream_id}] Saved slots to {os.path.basename(calib_file)}")
    except Exception:
      pass

  def _ensure_server_running(self):
    if (urllib.parse.urlparse(self.server_url).port or 3001) != 3001:
      return
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(0.3)
    is_listening = False
    try:
      s.connect(('127.0.0.1', 3001))
      is_listening = True
    except Exception:
      is_listening = False
    finally:
      s.close()

    if not is_listening:
      server_dir = os.path.join(self.project_root, 'server')
      server_file = os.path.join(server_dir, 'server.js')
      if os.path.exists(server_file):
        print("[AutoServer] Port 3001 is not active. Auto-starting Node.js server...")
        try:
          subprocess.Popen(
            ['node', 'server.js'],
            cwd=server_dir,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            shell=True
          )
          time.sleep(1.2)
          print("[AutoServer] Backend server successfully running on http://localhost:3001!")
        except Exception as e:
          print(f"[AutoServer Warning] Could not auto-launch server: {e}")

  def extract_exact_badge_color(self, badge_bgr: np.ndarray) -> Tuple[str, str]:
    if badge_bgr is None or badge_bgr.size == 0:
      return "UNKNOWN", "#888888"

    inner = self.color_engine._crop_badge_interior(badge_bgr)
    hsv = cv2.cvtColor(inner, cv2.COLOR_BGR2HSV)
    sat = hsv[:, :, 1]
    val = hsv[:, :, 2]

    b_ch = inner[:, :, 0].astype(np.int16)
    g_ch = inner[:, :, 1].astype(np.int16)
    r_ch = inner[:, :, 2].astype(np.int16)
    spread = np.maximum(np.maximum(b_ch, g_ch), r_ch) - np.minimum(np.minimum(b_ch, g_ch), r_ch)

    total_px = max(1, inner.shape[0] * inner.shape[1])
    chroma_mask = (sat >= 95) & (val >= 60) & (spread >= 38)
    fg_count = int(np.count_nonzero(chroma_mask))
    if fg_count < 8 or (fg_count / float(total_px)) < 0.16:
      val_p75 = float(np.percentile(val, 75))
      if val_p75 < 100.0:
        return "DIMMED", "#555555"
      return "GRAY", self.color_engine.hex_map["GRAY"]

    hues = hsv[:, :, 0][chroma_mask].astype(int) * 2
    med_hue = int(np.median(hues))
    med_sat = float(np.median(sat[chroma_mask]))
    med_val = float(np.median(val[chroma_mask]))
    med_spread = float(np.median(spread[chroma_mask]))
    cname = self.color_engine._classify_hue_to_palette(med_hue, med_sat, med_val, med_spread)
    return cname, self.color_engine.hex_map.get(cname, "#9EA7B0")

  def _post_sync_fast(self, sync_body: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Sends sync payload over a persistent TCP_NODELAY HTTP connection (< 1ms on loopback)."""
    if self.server_reset_epoch is not None and 'resetEpoch' not in sync_body:
      sync_body = {**sync_body, 'resetEpoch': self.server_reset_epoch}
    payload_bytes = json.dumps(sync_body).encode('utf-8')
    headers = {'Content-Type': 'application/json', 'Connection': 'keep-alive'}
    if self.api_key:
      headers['X-Vision-Key'] = self.api_key
    resp_data: Optional[Dict[str, Any]] = None
    with self._http_lock:
      for _ in range(2):
        try:
          if self._http_conn is None:
            self._http_conn = http.client.HTTPConnection(self._server_host, self._server_port, timeout=1.0)
            self._http_conn.connect()
            if self._http_conn.sock is not None:
              self._http_conn.sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
          self._http_conn.request('POST', '/api/scoreboard/sync', body=payload_bytes, headers=headers)
          resp = self._http_conn.getresponse()
          raw = resp.read()
          if 200 <= resp.status < 300:
            try:
              resp_data = json.loads(raw.decode('utf-8')) if raw else {}
            except Exception:
              resp_data = {}
            break
          break
        except Exception:
          try:
            if self._http_conn is not None:
              self._http_conn.close()
          except Exception:
            pass
          self._http_conn = None

    if resp_data and 'resetEpoch' in resp_data and resp_data['resetEpoch'] is not None:
      srv_epoch = int(resp_data['resetEpoch'])
      if self.server_reset_epoch is None:
        self.server_reset_epoch = srv_epoch
      elif srv_epoch != self.server_reset_epoch:
        self.server_reset_epoch = srv_epoch
        self.clear_persistent_teams()
        self.last_synced_hp_sig = None
        self.last_synced_spectator_sig = None
        return None
    if resp_data and isinstance(resp_data.get('manualEliminatedColors'), list):
      man_dead = {str(c).strip().upper() for c in resp_data['manualEliminatedColors'] if c}
      if man_dead:
        self.manual_eliminated_colors.update(man_dead)
        for dead_col in man_dead:
          p_team = self.persistent_teams.get(dead_col)
          if isinstance(p_team, dict):
            p_team['alive'] = 0
            p_team['eliminated'] = True
            p_team['hp'] = 0.0
            for pl in p_team.get('players', []):
              pl['alive'] = False
              pl['hp'] = 0.0
              pl['color'] = 'DEAD'
              pl['hex'] = '#555555'
    return resp_data


  def stop(self):
    self.running = False
    self.hp_event.set()
    self.ai_event.set()
    if getattr(self, '_hp_sync_event', None) is not None:
      self._hp_sync_event.set()

  def get_slot_pixels(self, frame: np.ndarray) -> Tuple[Tuple[int, int, int, int], Tuple[int, int, int, int]]:
    h, w = frame.shape[:2]
    s1 = (
      int(self.slot1_norm[0] * w),
      int(self.slot1_norm[1] * h),
      int(self.slot1_norm[2] * w),
      int(self.slot1_norm[3] * h)
    )
    s2 = (
      int(self.slot2_norm[0] * w),
      int(self.slot2_norm[1] * h),
      int(self.slot2_norm[2] * w),
      int(self.slot2_norm[3] * h)
    )
    return s1, s2


  def _apply_roster_map_to_team_obj(self, t_obj: Optional[Dict[str, Any]]):
    if not isinstance(t_obj, dict):
      return
    sq_color = t_obj.get('colorName')
    if not sq_color:
      return
    team_display, team_tag = resolve_team_identity(self.team_name_map, sq_color, self.stream_id)
    cfg_players = resolve_team_players(self.team_name_map, sq_color, self.stream_id)
    team_logo = resolve_team_logo(self.team_name_map, sq_color, self.stream_id)
    t_obj['name'] = team_display
    t_obj['clanTag'] = team_tag
    if team_logo:
      t_obj['logo'] = team_logo
    else:
      t_obj.pop('logo', None)
    if cfg_players:
      for idx, pl in enumerate(t_obj.get('players', [])):
        if idx < len(cfg_players):
          pl['name'] = cfg_players[idx]

  def _refresh_roster_if_changed(self, force: bool = False, push_server: bool = True) -> bool:
    """Sync dropped files in vision-engine/roster_input/ and hot-reload team_names.json."""
    now = time.time()
    if not force and (now - self._last_roster_check) < 1.5:
      return False
    self._last_roster_check = now

    if sync_roster_folder_if_changed is not None and self.role != "spectator":
      try:
        self._roster_folder_sig, _ = sync_roster_folder_if_changed(
          self.project_root,
          self.team_names_file,
          server_url=(self.server_url if push_server else None),
          last_sig=self._roster_folder_sig,
        )
      except Exception:
        pass

    try:
      mtime = os.stat(self.team_names_file).st_mtime
    except OSError:
      mtime = None

    if mtime is None:
      return False
    if not force and self._team_names_mtime is not None and mtime == self._team_names_mtime:
      return False

    self._team_names_mtime = mtime
    self.team_name_map = load_team_names(self.team_names_file)

    persisted = getattr(self, 'persistent_teams', None)
    if isinstance(persisted, dict):
      for t_obj in persisted.values():
        self._apply_roster_map_to_team_obj(t_obj)
    latest_spec = getattr(self, 'latest_spectated_team', None)
    if isinstance(latest_spec, dict):
      self._apply_roster_map_to_team_obj(latest_spec)
    if hasattr(self, 'last_sync_time'):
      self.last_sync_time = 0.0
    if not force:
      print(f"[Roster:{self.stream_id}] Hot-reloaded {len(self.team_name_map)} teams from {os.path.basename(self.team_names_file)}.")
    return True

  def _ai_worker_loop(self):
    if self.role == "spectator":
      return
    last_ai_run = 0.0
    min_ai_period = 0.035  # ~28 Hz fast lock on scoreboard changes; HP + yellow-eye run at full 60 Hz in _hp_worker_loop
    last_static_s1 = None
    last_static_s2 = None
    static_skip_count = 0
    last_detected_rows = 12
    while self.running:
      try:
        self.ai_event.wait(timeout=min_ai_period)
        self.ai_event.clear()
        if not self.running:
          break

        self._refresh_roster_if_changed(force=False, push_server=True)

        now = time.time()
        elapsed_ai = now - last_ai_run
        if elapsed_ai < min_ai_period:
          time.sleep(min_ai_period - elapsed_ai)
          now = time.time()

        frame = None
        with self.lock:
          if self.current_frame is not None:
            frame = self.current_frame
        if frame is None:
          continue
        last_ai_run = now
        s1_coords, s2_coords = self.get_slot_pixels(frame)
        slot1 = frame[s1_coords[1]:s1_coords[3], s1_coords[0]:s1_coords[2]]
        slot2 = frame[s2_coords[1]:s2_coords[3], s2_coords[0]:s2_coords[2]]

        if slot1.size == 0 or slot2.size == 0:
          time.sleep(0.05)
          continue

        # Fast static-frame gate: skip heavy processing only once all visible kill rows have locked
        s1_thumb = cv2.resize(cv2.cvtColor(slot1, cv2.COLOR_BGR2GRAY), (24, 96), interpolation=cv2.INTER_AREA)
        s2_thumb = cv2.resize(cv2.cvtColor(slot2, cv2.COLOR_BGR2GRAY), (16, 96), interpolation=cv2.INTER_AREA)
        kills_settled = all(
          self.kill_engine.states[idx].initialized
          for idx in range(last_detected_rows)
          if idx in self.kill_engine.states
        )
        if (
          last_static_s1 is not None
          and last_static_s2 is not None
          and self.scroll_settling_frames == 0
          and len(self.persistent_teams) > 0
          and self.total_synced_events > 0
          and kills_settled
          and static_skip_count < 6
          and (now - self.last_sync_time) < self.sync_interval
        ):
          d1 = float(np.mean(cv2.absdiff(s1_thumb, last_static_s1)))
          d2 = float(np.mean(cv2.absdiff(s2_thumb, last_static_s2)))
          if d1 < 0.75 and d2 < 0.75:
            static_skip_count += 1
            continue
        last_static_s1 = s1_thumb
        last_static_s2 = s2_thumb
        static_skip_count = 0

        # Scroll Guard: detect scoreboard scroll and keep persistent_teams frozen at last-seen stats
        is_moving = self._detect_scoreboard_scroll(slot1, slot2)
        if is_moving:
          self.ai_event.wait(timeout=0.02)
          self.ai_event.clear()
          continue

        if self.scroll_settling_frames > 0:
          self.scroll_settling_frames -= 1
          self.ai_event.wait(timeout=0.015)
          self.ai_event.clear()
          continue

        s1_h, s1_w = slot1.shape[:2]
        s2_h = max(1, s2_coords[3] - s2_coords[1])
        blocks, unit_h, dyn_rows = self._detect_dynamic_rows_and_blocks(slot1)
        num_rows = max(1, len(dyn_rows))
        last_detected_rows = num_rows
        badge_w = s1_w if s1_w <= max(48, int(unit_h * 1.6)) else min(s1_w, max(20, int(unit_h * 0.85)))

        # Compute strict trimmed white-text alive/dead status & mapped Slot 2 bounds per real row
        alive_flags: List[bool] = []
        row_bounds: List[Tuple[int, int, int, float]] = []
        s2_row_y_ranges: List[Tuple[int, int]] = []
        for (blk_id, y_start, y_end, y_center) in dyn_rows:
          row_bounds.append((blk_id, y_start, y_end, y_center))
          is_alive, _ = self._is_row_alive(
            frame, s1_coords, s2_coords, s1_coords[1] + y_start, s1_coords[1] + y_end
          )
          alive_flags.append(is_alive)
          s2_y0 = s2_coords[1] + int(round(y_start * s2_h / float(max(1, s1_h))))
          s2_y1 = s2_coords[1] + int(round(y_end * s2_h / float(max(1, s1_h))))
          s2_row_y_ranges.append((s2_y0, max(s2_y0 + 6, s2_y1)))

        kill_outputs = self.kill_engine.process_frame(
          frame, s2_coords, alive_flags=alive_flags, row_y_ranges=s2_row_y_ranges
        )
        scoreboard_valid = self._is_valid_scoreboard_frame(
          frame, s1_coords, s2_coords, self.kill_engine.last_valid_rows, num_detected_rows=num_rows
        )

        raw_players = []
        bg_lab = self.color_engine.estimate_hud_background_lab(slot1[:, :badge_w])
        for i, (blk_id, y_start, y_end, y_center) in enumerate(row_bounds):
          is_alive = alive_flags[i]
          my_pad = max(2, int((y_end - y_start) * 0.14))
          badge_crop = slot1[min(y_end - 1, y_start + my_pad): max(y_start + my_pad + 1, y_end - my_pad), :badge_w]
          player_name = f"Player_{(i % 4) + 1}"

          k_info = kill_outputs[i] if i < len(kill_outputs) else {'kills': 0, 'locked': False, 'conf': 0.0}
          kills = int(k_info['kills'])
          s2_y0, s2_y1 = s2_row_y_ranges[i]

          raw_players.append({
            'slot': i + 1,
            'blk_id': blk_id,
            'squad_idx': blk_id,
            'slot_in_squad': (i % 4) + 1,
            'badge_crop': badge_crop,
            'name': player_name,
            'alive': is_alive,
            'kills': kills,
            'kill_locked': bool(k_info.get('locked', False)),
            'y_center': y_center,
            'y_range': (y_start, y_end),
            's2_y_center': ((s2_y0 + s2_y1) * 0.5) - s2_coords[1]
          })

        parsed_players = []
        visible_teams: Dict[str, Dict[str, Any]] = {}
        spectated_team_obj: Optional[Dict[str, Any]] = None
        spectated_color_now: Optional[str] = None
        eye_row = None
        team_registered_now = False

        if scoreboard_valid:
          squad_drafts = self._group_dynamic_squads(
            blocks, raw_players, bg_lab, self.kill_engine.last_valid_mask, s1_h, unit_h=unit_h
          )

          # Anti-Merge Duplicate Color Resolution across visible squads on this frame
          color_groups: Dict[str, List[Dict[str, Any]]] = {}
          for d in squad_drafts:
            color_groups.setdefault(d['color'], []).append(d)

          used_colors = set(d['color'] for d in squad_drafts)
          for col_name, group in color_groups.items():
            if len(group) <= 1:
              continue
            group.sort(key=lambda g: (0 if g.get('is_achromatic_dead') else 1, g['chroma']), reverse=True)
            for loser in group[1:]:
              if "GRAY" not in used_colors and loser['chroma'] < 45.0 and not loser.get('is_achromatic_dead'):
                loser['color'] = "GRAY"
                loser['hex'] = self.color_engine.hex_map["GRAY"]
                used_colors.add("GRAY")
              else:
                loser['skip_persist'] = True

          eye_row = self.detect_yellow_eye_row(
            frame, s2_coords, num_rows=num_rows, row_y_ranges=s2_row_y_ranges
          ) if self.role == "spectator" else None

          for d in squad_drafts:
            squad_rows = d['rows']
            sq_color = d['color']
            sq_hex = d['hex']
            team_display, team_tag = resolve_team_identity(self.team_name_map, sq_color, self.stream_id)
            cfg_players = resolve_team_players(self.team_name_map, sq_color, self.stream_id)
            team_logo = resolve_team_logo(self.team_name_map, sq_color, self.stream_id)
            row_slot_indices = [p['slot'] - 1 for p in squad_rows]
            is_spectated_squad = (eye_row is not None and eye_row in row_slot_indices)
            badge_slots = self._assign_squad_badge_slots(squad_rows)

            for idx_in_sq, p in enumerate(squad_rows):
              badge_slot = badge_slots[idx_in_sq] if idx_in_sq < len(badge_slots) else (idx_in_sq + 1)
              slot_idx = max(0, min(3, badge_slot - 1))
              p['slot_in_squad'] = badge_slot
              p['name'] = cfg_players[slot_idx] if slot_idx < len(cfg_players) else f"Player_{badge_slot}"
              if p['alive']:
                p['color'] = sq_color
                p['hex'] = sq_hex
              else:
                p['color'] = 'DEAD'
                p['hex'] = '#555555'
              p['squadColor'] = sq_color
              p['squadHex'] = sq_hex
              parsed_players.append(p)

            sq_names = None
            if self.role == "spectator" and is_spectated_squad and not cfg_players:
              sq_y0 = s1_coords[1] + squad_rows[0]['y_range'][0]
              sq_y1 = s1_coords[1] + squad_rows[-1]['y_range'][1]
              sq_names = self._extract_spectated_squad_names(
                frame, s1_coords, s2_coords, d['sq_idx'], sq_color,
                num_rows=num_rows, squad_size=len(squad_rows), y_bounds_abs=(sq_y0, sq_y1)
              )

            sq_kills = sum(p['kills'] for p in squad_rows)
            sq_alive = sum(1 for p in squad_rows if p['alive'])
            color_slug = sq_color.lower().replace(' ', '-')
            team_id = f"{self.stream_id}-team-{color_slug}" if self.stream_id != "default" else f"team-{color_slug}"
            players_payload = sorted([{
              'slot': int(p['slot_in_squad']),
              'name': (
                cfg_players[p['slot_in_squad'] - 1]
                if (p['slot_in_squad'] - 1) < len(cfg_players)
                else (sq_names[p['slot_in_squad'] - 1] if (sq_names and (p['slot_in_squad'] - 1) < len(sq_names)) else p['name'])
              ),
              'kills': p['kills'],
              'alive': p['alive'],
              'killLocked': p['kill_locked'],
              'color': p['color'],
              'hex': p['hex'],
              'hp': p.get('hp', 100.0 if p['alive'] else 0.0)
            } for p in squad_rows], key=lambda item: item['slot'])
            team_payload = {
              'id': team_id,
              'streamId': self.stream_id,
              'name': team_display,
              'clanTag': team_tag,
              'logo': team_logo or '',
              'color': sq_hex,
              'colorName': sq_color,
              'kills': sq_kills,
              'alive': sq_alive,
              'eliminated': (sq_alive == 0),
              'locked': True,
              'isVisible': True,
              'isSpectated': is_spectated_squad,
              'lastSeen': now,
              'players': players_payload
            }

            if is_spectated_squad:
              spectated_team_obj = team_payload
              spectated_color_now = sq_color

            if d.get('skip_persist') or sq_color not in self.color_engine.CANONICAL_COLORS:
              continue

            team_payload['_meta'] = d
            visible_teams[sq_color] = team_payload

        if self.role == "spectator":
          with self.lock:
            if eye_row is not None:
              self.spectated_row = eye_row
            if spectated_team_obj is not None:
              self.latest_spectated_team = spectated_team_obj
              self.spectated_color = spectated_color_now

        # Reset candidate streaks for colors absent on this valid frame
        if scoreboard_valid:
          for c_key in list(self.candidate_team_streaks.keys()):
            if c_key not in visible_teams:
              self.candidate_team_streaks.pop(c_key, None)

        # Keep scrolled-off teams displaying their exact last-seen stats
        for t_key, t_obj in self.persistent_teams.items():
          if t_key not in visible_teams:
            t_obj['isVisible'] = False

        max_cap = min(self.max_display_teams, len(self.color_engine.CANONICAL_COLORS))
        for t_key, t_obj in visible_teams.items():
          draft_meta = t_obj.pop('_meta', {})
          is_achrom_dead = bool(draft_meta.get('is_achromatic_dead', False))
          unanimous = bool(draft_meta.get('unanimous', False))
          is_edge_clipped = bool(draft_meta.get('is_edge_clipped', False))
          at_border = bool(draft_meta.get('at_border', False))

          if t_key not in self.persistent_teams:
            if self.roster_locked or len(self.persistent_teams) >= max_cap or is_edge_clipped:
              continue
            streak = self.candidate_team_streaks.get(t_key, 0) + 1
            self.candidate_team_streaks[t_key] = streak
            # Register ASAP & lock: 1 frame if unanimous multi-row with strong digits; 2 frames for vivid partial; 3 frames for dead achromatic
            needed_confirm = 3 if is_achrom_dead else (1 if (unanimous and self.kill_engine.last_valid_rows >= 4) else 2)
            if streak < needed_confirm:
              continue
            stabilized = self._apply_team_state_hysteresis(
              t_key, t_obj, is_achromatic_dead=is_achrom_dead, is_edge_clipped=is_edge_clipped, at_border=at_border
            )
            if stabilized is None:
              continue
            self.persistent_teams[t_key] = stabilized
            self.locked_team_colors.add(t_key)
            team_registered_now = True
            if not self.roster_locked and len(self.persistent_teams) >= max_cap:
              self.roster_locked = True
              print(f"[Leaderboard:{self.stream_id}] All {len(self.persistent_teams)} teams registered -> MATCH LOCKED.", flush=True)
          else:
            stabilized = self._apply_team_state_hysteresis(
              t_key, t_obj, is_achromatic_dead=is_achrom_dead, is_edge_clipped=is_edge_clipped, at_border=at_border
            )
            if stabilized is not None:
              self.persistent_teams[t_key] = stabilized

        # Clean fallback parsed_players list when scrolled partially so draw overlay stays informative
        if not parsed_players:
          for p in raw_players:
            p['color'] = '#555555' if not p['alive'] else '#00E5FF'
            p['hex'] = '#555555' if not p['alive'] else '#00E5FF'
            parsed_players.append(p)

        # Build unified ranked leaderboard from all persistent teams (live + scrolled-off + dead)
        ranked_teams = [dict(t) for t in self.persistent_teams.values()]
        ranked_teams.sort(key=lambda t: (t['kills'], t['alive']), reverse=True)
        for rank_idx, t in enumerate(ranked_teams):
          t['rank'] = rank_idx + 1

        with self.lock:
          hp_result = self.latest_hp_result
          spectator_hp = self.latest_spectator_hp
          spectated_team = self.latest_spectated_team

        if hp_result is None and self.hp_pipeline is not None:
          try:
            with self.hp_lock:
              hp_result = self.hp_pipeline.process_frame(frame, team_id=self.spectated_color)
            spectator_hp = self._build_spectator_hp(hp_result)
          except Exception:
            pass

        detection_result = {
          'matchId': 'ffws-live-match',
          'teams': ranked_teams,
          'parsed_players': parsed_players,
          'hp_result': hp_result,
          'spectatorHp': spectator_hp,
          'spectatorTeam': spectated_team,
          'spectatedRow': self.spectated_row,
          's1_coords': s1_coords,
          's2_coords': s2_coords
        }

        with self.lock:
          self.latest_result = detection_result

        total_k = sum(t['kills'] for t in ranked_teams)
        alive_sig = tuple((t['id'], t['alive'], t.get('eliminated', False)) for t in ranked_teams)
        kill_event_changed = (self.last_synced_total_kills != -1 and total_k != self.last_synced_total_kills)
        alive_event_changed = (self.last_synced_alive_sig is not None and alive_sig != self.last_synced_alive_sig)

        spec_sig = (
          spectated_team['name'],
          spectated_team['kills'],
          tuple((p['name'], p['kills']) for p in spectated_team['players'])
        ) if spectated_team else None
        spec_changed = (spec_sig is not None and spec_sig != self.last_synced_spectator_sig)

        if self.role == "spectator":
          if spec_changed or (now - self.last_sync_time >= self.sync_interval and (spectated_team is not None or spectator_hp is not None)):
            self.last_sync_time = now
            if spec_sig is not None:
              self.last_synced_spectator_sig = spec_sig
            self.total_synced_events += 1
            sync_body = {
              'matchId': 'ffws-live-match',
              'streamId': self.stream_id,
              'hpOnly': True,
            }
            if spectated_team is not None:
              sync_body['spectatorTeam'] = spectated_team
            if spectator_hp is not None:
              sync_body['spectatorHp'] = spectator_hp
            resp_data = self._post_sync_fast(sync_body)
            if resp_data and (self.total_synced_events % 10 == 1 or spec_changed):
              t_lbl = resp_data.get('spectatedTeamName') or (spectated_team['name'] if spectated_team else 'N/A')
              p_lbls = [p['name'] for p in spectated_team['players']] if spectated_team else []
              print(f"[SpectatorEye:{self.stream_id}] Active={t_lbl} | EyeRow={self.spectated_row} | Players={p_lbls}", flush=True)
        elif (
          (now - self.last_sync_time >= self.sync_interval)
          or (self.total_synced_events == 0 and (len(ranked_teams) > 0 or spectator_hp is not None))
          or team_registered_now
          or kill_event_changed
          or alive_event_changed
        ):
          self.last_sync_time = now
          self.last_synced_total_kills = total_k
          self.last_synced_alive_sig = alive_sig
          self.total_synced_events += 1

          total_a = sum(t['alive'] for t in ranked_teams)
          live_state_obj = {
            'match': {
              'id': 'ffws-live-match',
              'map': 'BERMUDA',
              'status': 'LIVE',
              'lastSync': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
              'visionEngineActive': True,
              'spectatorHp': spectator_hp,
              'stats': {
                'totalKills': total_k,
                'squadsAlive': sum(1 for t in ranked_teams if t['alive'] > 0),
                'totalSquads': len(ranked_teams)
              }
            },
            'leaderboard': ranked_teams,
            'spectatorHp': spectator_hp,
            'killFeed': []
          }

          # Node backend is the sole source of truth for live_state.json (preserves admin overrides).

          sync_body = {
            'matchId': 'ffws-live-match',
            'streamId': self.stream_id,
            'teams': ranked_teams
          }
          hp_worker_active = (
            self.enable_hp
            and self.hp_pipeline is not None
            and getattr(self, 'hp_thread', None) is not None
            and self.hp_thread.is_alive()
          )
          if spectator_hp is not None and not hp_worker_active:
            sync_body['spectatorHp'] = spectator_hp
          ok = self._post_sync_fast(sync_body)
          if ok:
            if self.total_synced_events % 5 == 1 or self.total_synced_events <= 3 or kill_event_changed:
              print(f"[VisionEngine:{self.stream_id}] Synced #{self.total_synced_events}: {len(ranked_teams)} teams to backend (Kills: {total_k}, Alive: {total_a})", flush=True)
          elif self.total_synced_events % 10 == 1:
            print(f"[VisionEngine:{self.stream_id} Sync Warning] Ensure Node server is running on {self.server_url}.", flush=True)

        self.ai_event.clear()
      except Exception as e:
        print(f"[_ai_worker_loop Error] {e}", flush=True)
        time.sleep(0.05)

  def feed_frame(self, frame: np.ndarray):
    with self.lock:
      self.current_frame = frame
      self.hp_frame = frame
    self.hp_event.set()
    self.ai_event.set()



def wait_for_stream_barrier(
  server_url: str,
  http_opener: urllib.request.OpenerDirector,
  stream_id: str,
  expected_peers: int,
  timeout: float = 15.0,
  api_key: str = ''
):
  """Block briefly until all expected peer streams finish warm-up so frame 0 aligns."""
  if expected_peers <= 1:
    return
  deadline = time.time() + max(1.0, timeout)
  payload = json.dumps({'streamId': stream_id, 'expected': expected_peers}).encode('utf-8')
  headers = {'Content-Type': 'application/json'}
  if api_key:
    headers['X-Vision-Key'] = api_key
  print(f"[Barrier:{stream_id}] Warm-up ready, waiting for {expected_peers} peer stream(s)...", flush=True)
  while time.time() < deadline:
    try:
      req = urllib.request.Request(
        f"{server_url}/api/streams/barrier",
        data=payload,
        headers=headers,
        method='POST'
      )
      with http_opener.open(req, timeout=1.0) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        if data.get('ready'):
          print(f"[Barrier:{stream_id}] All {expected_peers} stream(s) ready. Starting frame loop!", flush=True)
          return
    except Exception:
      pass
    time.sleep(0.025)
  print(f"[Barrier:{stream_id}] Barrier timeout ({timeout:.1f}s) reached; starting stream immediately.", flush=True)


def _resolve_video_source_path(source: str) -> str:
  if os.path.exists(source):
    return source
  clean_rel = source.lstrip('.\\/').replace('/', os.sep).replace('\\', os.sep)
  base_dir = os.path.dirname(__file__)
  candidates = [
    os.path.join(base_dir, source),
    os.path.join(base_dir, clean_rel),
    os.path.join(base_dir, 'Assets', os.path.basename(source)),
  ]
  for cand in candidates:
    if os.path.exists(cand):
      return os.path.abspath(cand)
  return source


def run_live_scoreboard(
  source: str = "image",
  server_url: str = "http://localhost:3001",
  sync_gap: float = 1.2,
  display: bool = True,
  calibrate: bool = False,
  calibrate_hp: bool = False,
  stream_id: str = "default",
  max_teams: int = 12,
  write_local_json: bool = True,
  calibration_file: Optional[str] = None,
  hp_config_file: Optional[str] = None,
  sync_peers: int = 1,
  barrier_timeout: float = 15.0,
  role: str = "scoreboard",
  enable_hp: bool = True,
  team_names_file: Optional[str] = None,
  setup_teams: bool = False,
  target_fps_override: float = 60.0,
  api_key: Optional[str] = None
):
  if api_key and str(api_key).strip():
    os.environ['VISION_API_KEY'] = str(api_key).strip()
  if setup_teams:
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    prompt_lobby_team_names(team_names_file or default_team_names_path(root_dir), server_url=server_url)

  print("=" * 72, flush=True)
  print(f" FREE FIRE LIVE SCOREBOARD VISION TRACKER [{stream_id} | {role}]", flush=True)
  print(f" Source: {source} | Max Teams: {max_teams} | Sync Cadence: {sync_gap}s | Backend: {server_url}", flush=True)
  print("=" * 72, flush=True)

  detector = ThreadedScoreboardDetector(
    server_url=server_url,
    sync_interval=sync_gap,
    max_display_teams=max_teams,
    stream_id=stream_id,
    write_local_json=write_local_json,
    calibration_file=calibration_file,
    hp_config_file=hp_config_file,
    role=role,
    enable_hp=enable_hp,
    team_names_file=team_names_file,
    api_key=api_key
  )

  is_image = False
  is_live = False
  is_camera = False
  cap = None
  frame_cache = None
  target_fps = float(target_fps_override) if target_fps_override and target_fps_override > 0 else 60.0

  if source.lower().startswith("window:"):
    is_live = True
    win_title = source.split(":", 1)[1].strip()
    min_interval_ms = max(1, int(round(1000.0 / max(1.0, target_fps))))
    try:
      cap = DirectWindowCapture(window_name=win_title, min_interval_ms=min_interval_ms)
      print(f"[VideoSource] Window capture ({cap.backend}) attached to: '{win_title}' (Target FPS: {target_fps:.1f}, min_interval={min_interval_ms}ms)", flush=True)
    except Exception as e:
      print(f"[Error:{stream_id}] WGC capture failed for window '{win_title}': {e}", flush=True)
      detector.running = False
      return
  else:
    cam_idx = _parse_camera_index(source)

    if cam_idx is None and _is_virtual_cam_alias(source):
      cam_idx = _find_obs_camera_index()
      if cam_idx is None:
        print(f"[Error:{stream_id}] OBS Virtual Camera not detected (Start Virtual Camera in OBS first, or pass --source <index>).", flush=True)
        detector.running = False
        return
      print(f"[VideoSource] Alias '{source}' resolved to camera index {cam_idx}", flush=True)

    if cam_idx is not None:
      is_live = True
      is_camera = True
      cap, target_fps = _open_camera_capture(cam_idx, target_fps)
    elif source.lower() == "image" or source.endswith(('.jpg', '.jpeg', '.png')):
      is_image = True
      img_candidates = [
        source,
        os.path.join(os.path.dirname(__file__), '..', 'Assets', 'video_4.mp4'),
        os.path.join(os.path.dirname(__file__), 'Assets', 'video_4.mp4'),
        r"C:\Users\ASUS\.gemini\antigravity\brain\a120a3e1-ce4b-467c-add4-2d6988cc4804\.user_uploaded\media_1795341829235_6f6dddd3.jpg"
      ]
      img_path = None
      for cand in img_candidates:
        if os.path.exists(cand) and cand.endswith(('.jpg', '.jpeg', '.png')):
          img_path = cand
          break
      if img_path:
        frame_cache = cv2.imread(img_path)
      if frame_cache is None:
        v4_candidates = [
          os.path.join(os.path.dirname(__file__), 'Assets', 'video_4.mp4'),
          os.path.join(os.path.dirname(__file__), '..', 'Assets', 'video_4.mp4')
        ]
        for v4 in v4_candidates:
          if os.path.exists(v4):
            is_image = False
            cap = cv2.VideoCapture(v4)
            if cap.isOpened():
              v_fps = cap.get(cv2.CAP_PROP_FPS)
              if (not target_fps_override or target_fps_override <= 0) and v_fps > 0:
                target_fps = v_fps
              print(f"[VideoSource] Image fallback: streaming video from {v4} (Target FPS: {target_fps:.1f})")
              break
        if is_image and frame_cache is None:
          print("[Error] Failed to load any input image or fallback video.")
          return
      else:
        print(f"[VideoSource] Streaming static screenshot: {img_path}")
    else:
      resolved_path = _resolve_video_source_path(source)
      cap = cv2.VideoCapture(resolved_path)
      if cap.isOpened():
        v_fps = cap.get(cv2.CAP_PROP_FPS)
        if (not target_fps_override or target_fps_override <= 0) and v_fps > 0:
          target_fps = v_fps
        print(f"[VideoSource] Reading from video file: {resolved_path} (Native FPS: {v_fps:.1f} -> Target FPS: {target_fps:.1f})")
      else:
        print(f"[VideoSource] Reading from video file: {resolved_path} (Target FPS: {target_fps:.1f})")

  if not is_image and (cap is None or not cap.isOpened()):
    print(f"[Error:{stream_id}] Failed to open video/camera source: {source}", flush=True)
    detector.running = False
    return

  if calibrate or calibrate_hp:
    sample_f = frame_cache if is_image else cap.read()[1]
    if sample_f is None and not is_image and is_live:
      for _ in range(80):
        time.sleep(0.025)
        ok_s, sample_f = cap.read()
        if ok_s and sample_f is not None:
          break
    if sample_f is not None:
      if calibrate:
        if detector.role == "spectator":
          detector.interactive_calibrate_hp_border(sample_f)
        else:
          detector.interactive_calibrate_slots(sample_f)
      if calibrate_hp:
        detector.interactive_calibrate_hp_border(sample_f)

  wait_for_stream_barrier(
    detector.server_url,
    detector.http_opener,
    detector.stream_id,
    sync_peers,
    timeout=barrier_timeout,
    api_key=detector.api_key
  )

  stream_tag = f" [{stream_id}]" if stream_id != "default" else ""
  base_title = f"Free Fire Live Scoreboard Tracker{stream_tag}"
  window_name = f"{base_title} ['q' Quit | 's' Slots | 'b'/'h' HP | 'g' Gear | 'l' Lock | 'c' Clear]"
  last_title_locked = None
  ui_click = {'action': None, 'btns': []}
  if display:
    disp_w, disp_h = 1180, 660
    if sys.platform == 'win32':
      try:
        import ctypes
        try:
          ctypes.windll.shcore.SetProcessDpiAwareness(2)
        except Exception:
          ctypes.windll.user32.SetProcessDPIAware()
        sw = int(ctypes.windll.user32.GetSystemMetrics(0) or 0)
        sh = int(ctypes.windll.user32.GetSystemMetrics(1) or 0)
        if sw > 300 and sh > 200:
          disp_w = min(disp_w, int(sw * 0.85))
          disp_h = min(disp_h, int(sh * 0.80))
      except Exception:
        pass

    def _on_preview_mouse(event, mx, my, _flags, _param):
      if event == cv2.EVENT_LBUTTONDOWN:
        for (x1, y1, x2, y2, act) in ui_click['btns']:
          if x1 <= mx <= x2 and y1 <= my <= y2:
            ui_click['action'] = act
            return

    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    cv2.resizeWindow(window_name, disp_w, disp_h)
    cv2.setMouseCallback(window_name, _on_preview_mouse)
    if stream_id == "stream_1":
      cv2.moveWindow(window_name, 20, 20)
    elif stream_id == "stream_2":
      cv2.moveWindow(window_name, 140, 80)
    elif stream_id == "spectator":
      cv2.moveWindow(window_name, 260, 140)

  winmm = None
  if sys.platform == 'win32':
    try:
      import ctypes
      winmm = ctypes.windll.winmm
      winmm.timeBeginPeriod(1)
    except Exception:
      winmm = None

  video_reader = None
  last_video_frame = None
  if not is_image and not is_live and cap is not None:
    video_reader = _AsyncVideoFileReader(cap, max_queue=4)

  print("\n[Tracker Active] Controls: 'l' = Lock Roster | 'w' = Capture Gun | 'g' = Gear Box | 's' = Slots | 'b'/'h' = HUD Calibrate | 'c' = Clear | 'q' = Quit\n")

  frame_interval = 1.0 / max(1.0, float(target_fps))
  last_frame_time = time.perf_counter()
  next_frame_t = last_frame_time
  last_preview_time = 0.0
  # Cap OpenCV GUI redraw + waitKey polling at 12-16 Hz for >30 FPS targets so HighGUI never caps --fps
  preview_interval = (1.0 / 12.0) if target_fps >= 90.0 else ((1.0 / 16.0) if target_fps > 30.0 else 0.0)
  last_seq = -1
  fps_timestamps: deque = deque(maxlen=32)

  def _record_frame_fps(ts_now: float):
    fps_timestamps.append(ts_now)
    if len(fps_timestamps) >= 2:
      span = fps_timestamps[-1] - fps_timestamps[0]
      if span > 1e-4:
        detector.fps_display = float(len(fps_timestamps) - 1) / span

  try:
    while True:
      loop_start = time.perf_counter()

      if is_image:
        frame = frame_cache.copy()
        ret = True
      elif video_reader is not None:
        read_wait = 0.0 if (last_video_frame is not None and target_fps > 60.0) else min(0.004, frame_interval * 0.4)
        ret, frm = video_reader.read(wait_timeout=read_wait)
        if not ret:
          print("[VideoSource] Reached end of video. Looping stream...")
          video_reader.rewind()
          last_video_frame = None
          detector.reset_kill_tracker()
          time.sleep(0.05)
          next_frame_t = time.perf_counter()
          continue
        if frm is not None:
          frame = frm
          last_video_frame = frm
        elif last_video_frame is not None:
          frame = last_video_frame
        else:
          time.sleep(0.002)
          continue
      else:
        ret, frame = cap.read()
        if not ret or frame is None:
          if is_live:
            if display and (loop_start - last_preview_time) >= 0.1:
              last_preview_time = loop_start
              wait_canvas = np.zeros((360, 640, 3), dtype=np.uint8)
              cv2.putText(wait_canvas, f"WAITING FOR LIVE SOURCE [{stream_id}]...", (35, 175),
                          cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 230, 255), 2, cv2.LINE_AA)
              cv2.imshow(window_name, wait_canvas)
            if display:
              wait_key = cv2.waitKey(1) & 0xFF
              if wait_key == ord('q'):
                break
              try:
                if cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) < 1:
                  break
              except Exception:
                pass
            time.sleep(0.005)
            continue
          print("[VideoSource] Reached end of video. Looping stream...")
          cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
          detector.reset_kill_tracker()
          time.sleep(0.1)
          continue

      if is_live and hasattr(cap, 'get_frame_seq'):
        cur_seq = cap.get_frame_seq()
        if cur_seq != last_seq:
          last_seq = cur_seq
          detector.feed_frame(frame)
          _record_frame_fps(loop_start)
      else:
        detector.feed_frame(frame)
        _record_frame_fps(loop_start)

      if display and ((loop_start - last_preview_time) >= preview_interval):
        last_preview_time = loop_start
        overlay = detector.draw_visual_overlay(frame)
        oh, ow = overlay.shape[:2]
        if ow > 1180 or oh > 660:
          scale = min(1180.0 / float(ow), 660.0 / float(oh))
          overlay = cv2.resize(overlay, (max(1, int(ow * scale)), max(1, int(oh * scale))), interpolation=cv2.INTER_LINEAR)
        uh, uw = overlay.shape[:2]
        with detector.lock:
          ui_locked = bool(detector.roster_locked)
        if ui_locked != last_title_locked:
          last_title_locked = ui_locked
          try:
            cv2.setWindowTitle(window_name, base_title if ui_locked else window_name)
          except Exception:
            pass
        btns = []
        if not ui_locked:
          bx_right = uw - 8
          if detector.hp_pipeline is not None:
            bx1, bx2 = max(4, bx_right - 96), bx_right
            cv2.rectangle(overlay, (bx1, 6), (bx2, 28), (18, 80, 110), -1)
            cv2.rectangle(overlay, (bx1, 6), (bx2, 28), (0, 230, 255), 1)
            btn_lbl = "[B] LEFT HUD"
            cv2.putText(overlay, btn_lbl, (bx1 + 6, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 255), 1, cv2.LINE_AA)
            btns.append((bx1, 6, bx2, 28, 'b'))
            bx_right = bx1 - 6

            gx1, gx2 = max(4, bx_right - 76), bx_right
            cv2.rectangle(overlay, (gx1, 6), (gx2, 28), (85, 45, 18), -1)
            cv2.rectangle(overlay, (gx1, 6), (gx2, 28), (0, 200, 255), 1)
            cv2.putText(overlay, "[G] GEAR", (gx1 + 6, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 255), 1, cv2.LINE_AA)
            btns.append((gx1, 6, gx2, 28, 'g'))
            bx_right = gx1 - 6
          if detector.role != "spectator":
            sx1, sx2 = max(4, bx_right - 88), bx_right
            cv2.rectangle(overlay, (sx1, 6), (sx2, 28), (20, 90, 45), -1)
            cv2.rectangle(overlay, (sx1, 6), (sx2, 28), (0, 255, 130), 1)
            cv2.putText(overlay, "[S] SLOTS", (sx1 + 8, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (255, 255, 255), 1, cv2.LINE_AA)
            btns.append((sx1, 6, sx2, 28, 's'))
            bx_right = sx1 - 6

        ui_click['btns'] = btns
        cv2.imshow(window_name, overlay)

        key = cv2.waitKey(1) & 0xFF
        key_ch = chr(key).lower() if 0 <= key < 128 else ''
        act = ui_click['action'] or key_ch
        ui_click['action'] = None
        if act == 'q':
          break
        elif act == 's' and detector.role != "spectator":
          detector.interactive_calibrate_slots(frame)
        elif act in ('b', 'h'):
          detector.interactive_calibrate_hp_border(frame)
        elif act == 'g':
          detector.interactive_calibrate_gear_border(frame)
        elif act == 'l':
          detector.toggle_roster_lock()
        elif act == 'w':
          detector.capture_weapon_template(frame)
        elif act == 'c':
          detector.clear_persistent_teams()

        try:
          if cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) < 1:
            break
        except Exception:
          pass

      next_frame_t += frame_interval
      now_t = time.perf_counter()
      rem = next_frame_t - now_t
      if rem > 0.0025:
        time.sleep(rem - 0.0015)
      while time.perf_counter() < next_frame_t:
        pass
      if (now_t - next_frame_t) > frame_interval:
        next_frame_t = time.perf_counter()

  except KeyboardInterrupt:
    print("\n[Stopped] Interrupted by user.")
  finally:
    detector.running = False
    if video_reader is not None:
      video_reader.release()
    elif cap is not None:
      cap.release()
    if display:
      cv2.destroyAllWindows()
    if winmm is not None:
      try:
        winmm.timeEndPeriod(1)
      except Exception:
        pass


if __name__ == '__main__':
  parser = argparse.ArgumentParser(description="Free Fire Live Scoreboard Tracker")
  parser.add_argument("--source", type=str, default="image", help="Camera index ('0', '1'), 'obs' (OBS Virtual Camera), video file (.mp4), or 'image'")
  parser.add_argument("--server", type=str, default="http://localhost:3001", help="Leaderboard server URL")
  parser.add_argument("--gap", type=float, default=1.2, help="Sync gap in seconds (default 1.2s)")
  parser.add_argument("--fps", type=float, default=60.0, help="Target capture/processing FPS (default 60.0; 0 = native video file FPS)")
  parser.add_argument("--list-cameras", action="store_true", help="List detected camera indices (e.g. OBS Virtual Camera) and exit")
  parser.add_argument("--list-windows", action="store_true", help="List visible non-terminal windows for 'window:<title>' WGC capture and exit")
  parser.add_argument("--display", action="store_true", default=True, help="Display OpenCV visual plotting window")
  parser.add_argument("--no-display", dest="display", action="store_false")
  parser.add_argument("--calibrate", action="store_true", help="Launch interactive 2-slot selector on startup")
  parser.add_argument("--calibrate-hp", action="store_true", help="Launch interactive Spectator HP dark-mask border selector on startup")
  parser.add_argument("--stream-id", type=str, default="default", help="Unique stream identifier (e.g. stream_1, stream_2)")
  parser.add_argument("--max-teams", type=int, default=12, help="Maximum persistent teams tracked by this stream (e.g. 6 for 6+6 split)")
  parser.add_argument("--no-local-json", dest="write_local_json", action="store_false", default=True, help="Disable direct live_state.json writes from Python (deprecated; server owns disk state)")
  parser.add_argument("--api-key", type=str, default=None, help="Shared VISION_API_KEY header for backend ingestion routes")
  parser.add_argument("--calibration", type=str, default=None, help="Optional per-stream slot calibration JSON path")
  parser.add_argument("--hp-config", type=str, default=None, help="Optional per-stream HP dark-mask config JSON path")
  parser.add_argument("--sync-peers", type=int, default=1, help="Wait for N total streams at startup barrier before reading frames")
  parser.add_argument("--barrier-timeout", type=float, default=15.0, help="Max seconds to wait at startup barrier")
  parser.add_argument("--role", type=str, default="scoreboard", choices=["scoreboard", "spectator"], help="Engine role: 'scoreboard' (6-team split) or 'spectator' (yellow eye + HP + squad stats)")
  parser.add_argument("--no-hp", dest="enable_hp", action="store_false", default=True, help="Disable HP pipeline on scoreboard-only engines")
  parser.add_argument("--team-names", type=str, default=None, help="Path to 12-team slot-color mapping JSON (default config/team_names.json)")
  parser.add_argument("--setup-teams", action="store_true", help="Prompt to enter all 12 team names by slot color before starting")

  args = parser.parse_args()
  if args.list_cameras:
    list_available_cameras()
    sys.exit(0)
  if args.list_windows:
    for w in list_capturable_windows():
      tag = " [TERMINAL-SKIPPED]" if w['is_terminal'] else ""
      print(f"  HWND={w['hwnd']} | Title='{w['title']}' | Process='{w['process']}' | {w['width']}x{w['height']}{tag}")
    sys.exit(0)
  run_live_scoreboard(
    source=args.source,
    server_url=args.server,
    sync_gap=args.gap,
    display=args.display,
    calibrate=args.calibrate,
    calibrate_hp=args.calibrate_hp,
    stream_id=args.stream_id,
    max_teams=args.max_teams,
    write_local_json=args.write_local_json,
    api_key=args.api_key,
    calibration_file=args.calibration,
    hp_config_file=args.hp_config,
    sync_peers=args.sync_peers,
    barrier_timeout=args.barrier_timeout,
    role=args.role,
    enable_hp=args.enable_hp,
    team_names_file=args.team_names,
    setup_teams=args.setup_teams,
    target_fps_override=args.fps
  )