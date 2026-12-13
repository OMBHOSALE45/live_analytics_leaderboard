"""Interactive Windows Capture (WGC) -> OpenCV calibrator for HP and Active Player HUDs.

Captures any open desktop window directly via `windows_capture` (WGC) into a resizable
OpenCV window to calibrate:
  - Left Squad HP HUD: 1-4 color badges, 4 white HP bars, and above-head player corridor
  - Active Player Gear HUD: primary weapon rectangle and helmet/vest armor box
Saves normalized (0.0-1.0) coordinates to hp_config_spectator.json (and syncs hp_config.json)
so running trackers hot-reload immediately without restarting.
"""

import argparse
import json
import os
import sys
import time
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
for p in (SCRIPT_DIR, PROJECT_ROOT):
  if p not in sys.path:
    sys.path.insert(0, p)

from hp_tracker.core.hp_pipeline import HPTrackerPipeline
from scoreboard_detector import (
  DirectWindowCapture,
  ThreadedScoreboardDetector,
  list_capturable_windows,
)

ROI_KEYS = (
  "canvas_roi",
  "bars_roi",
  "badges_roi",
  "head_corridor_roi",
  "weapons_roi",
  "weapon_primary_roi",
  "armor_roi",
  "helmet_roi",
  "vest_roi",
  "locked",
)


def _sync_roi_keys(src_pipeline: HPTrackerPipeline, target_path: str) -> None:
  """Copies calibrated ROI fields from src_pipeline.config into target_path without clobbering tuning."""
  if not target_path or os.path.abspath(target_path) == os.path.abspath(src_pipeline.config_path):
    return
  try:
    data: Dict[str, object] = {}
    if os.path.exists(target_path):
      with open(target_path, "r", encoding="utf-8") as f:
        loaded = json.load(f)
        if isinstance(loaded, dict):
          data = loaded
    for key in ROI_KEYS:
      if key in src_pipeline.config:
        data[key] = src_pipeline.config[key]
    os.makedirs(os.path.dirname(target_path), exist_ok=True)
    with open(target_path, "w", encoding="utf-8") as f:
      json.dump(data, f, indent=2)
  except Exception as exc:
    print(f"[Warning] Failed to mirror ROIs to {target_path}: {exc}", flush=True)


def _visible_windows(include_terminals: bool = False) -> List[Dict]:
  wins = list_capturable_windows()
  if not include_terminals:
    non_term = [w for w in wins if not w.get("is_terminal")]
    if non_term:
      wins = non_term
  return sorted(wins, key=lambda w: (w.get("width", 0) * w.get("height", 0)), reverse=True)


def _prompt_window_choice(include_terminals: bool = False) -> Optional[str]:
  wins = _visible_windows(include_terminals=include_terminals)
  if not wins:
    print("[Error] No visible open Windows windows found. Open your game/emulator first.", flush=True)
    return None

  print("\n=== Open Windows (Windows Graphics Capture) ===", flush=True)
  for idx, w in enumerate(wins, start=1):
    tag = " [TERMINAL]" if w.get("is_terminal") else ""
    print(f"  [{idx:>2}] {w['title']}  ({w['process']} | {w['width']}x{w['height']} | HWND={w['hwnd']}){tag}")

  while True:
    raw = input("\nSelect window number, title fragment, or HWND (empty to cancel): ").strip()
    if not raw:
      return None
    if raw.isdigit():
      num = int(raw)
      if 1 <= num <= len(wins):
        return str(wins[num - 1]["hwnd"])
      return raw  # Treat larger integers as raw HWND
    return raw


def _open_window_capture(query: str, fps: float = 60.0) -> Tuple[DirectWindowCapture, str]:
  min_interval_ms = max(1, int(round(1000.0 / max(1.0, fps))))
  cap = DirectWindowCapture(query, min_interval_ms=min_interval_ms)
  win_label = query
  for w in list_capturable_windows():
    if int(w.get("hwnd", 0)) == int(cap.hwnd):
      win_label = f"{w['title']} ({w['process']})"
      break
  print(f"[WindowsCapture] Opened '{win_label}' via {cap.backend} (HWND={cap.hwnd})", flush=True)
  return cap, win_label


def _wait_first_frame(cap: DirectWindowCapture, timeout_sec: float = 5.0) -> Optional[np.ndarray]:
  deadline = time.perf_counter() + timeout_sec
  while time.perf_counter() < deadline:
    ok, frame = cap.read()
    if ok and frame is not None:
      return frame.copy()
    time.sleep(0.03)
  return None


def _draw_calibration_preview(
  frame: np.ndarray,
  pipeline: HPTrackerPipeline,
  win_label: str,
  backend: str
) -> Tuple[np.ndarray, List[Tuple[int, int, int, int, str]]]:
  hp_res = pipeline.process_frame(frame)
  out = pipeline.draw_debug_overlay(frame, hp_res, show_canvas_preview=False)

  # Left 1-4 badges ROI
  bx1, by1, bx2, by2 = pipeline.get_badges_pixel_box(out)
  cv2.rectangle(out, (bx1, by1), (bx2, by2), (255, 220, 0), 2)
  cv2.putText(out, "BADGES", (bx1, max(16, by1 - 5)), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 220, 0), 1, cv2.LINE_AA)

  # Above-head active player corridor ROI
  cx1, cy1, cx2, cy2 = pipeline.get_head_corridor_pixel_box(out)
  cv2.rectangle(out, (cx1, cy1), (cx2, cy2), (0, 165, 255), 2)
  cv2.putText(out, "CORRIDOR", (cx1 + 4, max(16, cy1 + 15)), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 165, 255), 1, cv2.LINE_AA)

  # Active player Primary Weapon ROI
  wx1, wy1, wx2, wy2 = pipeline.get_weapon_pixel_box(out, "primary")
  if wx2 > wx1 and wy2 > wy1:
    cv2.rectangle(out, (wx1, wy1), (wx2, wy2), (255, 200, 0), 2)
    cv2.putText(out, "WEAPON (W1)", (wx1, max(16, wy1 - 6)), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (255, 200, 0), 1, cv2.LINE_AA)

  # Active player Helmet & Vest ROIs
  ax1, ay1, ax2, ay2 = pipeline.get_armor_pixel_box(out)
  if ax2 > ax1 and ay2 > ay1:
    cv2.rectangle(out, (ax1, ay1), (ax2, ay2), (0, 210, 255), 1)
    for label, box in (("HELMET", pipeline.get_helmet_pixel_box(out)), ("VEST", pipeline.get_vest_pixel_box(out))):
      px0, py0, px1, py1 = box
      cv2.rectangle(out, (px0, py0), (px1, py1), (0, 240, 255), 2)
      cv2.putText(out, label, (px0 + 2, max(14, py0 - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (0, 240, 255), 1, cv2.LINE_AA)

  h, w = out.shape[:2]
  if w > 1280 or h > 720:
    scale = min(1280.0 / float(w), 720.0 / float(h))
    out = cv2.resize(out, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_LINEAR)
  uh, uw = out.shape[:2]

  cv2.rectangle(out, (0, 0), (uw, 34), (16, 10, 28), -1)
  cv2.line(out, (0, 34), (uw, 34), (0, 220, 255), 1)
  status = f"[{backend}] {win_label[:38]} | 'A' All | 'B' HP | 'G' Gear | 'W' Window | 'Q' Quit"
  cv2.putText(out, status, (10, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.43, (235, 245, 255), 1, cv2.LINE_AA)

  btns: List[Tuple[int, int, int, int, str]] = []
  bx_right = uw - 8
  for label, act_key, bg_col, edge_col in (
    ("[Q] QUIT", "q", (45, 30, 120), (140, 120, 255)),
    ("[W] WIN", "w", (45, 65, 95), (200, 210, 255)),
    ("[G] GEAR", "g", (85, 45, 18), (0, 200, 255)),
    ("[B] HP", "b", (18, 80, 110), (0, 230, 255)),
    ("[A] ALL", "a", (20, 105, 50), (0, 255, 130)),
  ):
    bw_px = max(68, len(label) * 9 + 14)
    bx1 = max(4, bx_right - bw_px)
    cv2.rectangle(out, (bx1, 5), (bx_right, 29), bg_col, -1)
    cv2.rectangle(out, (bx1, 5), (bx_right, 29), edge_col, 1)
    cv2.putText(out, label, (bx1 + 6, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.39, (255, 255, 255), 1, cv2.LINE_AA)
    btns.append((bx1, 5, bx_right, 29, act_key))
    bx_right = bx1 - 6

  return out, btns


def _calibrate_hp(frame: np.ndarray, pipeline: HPTrackerPipeline, mirror_path: Optional[str]) -> bool:
  select_roi = ThreadedScoreboardDetector._select_roi_fitted
  badges_roi = select_roi(
    "HP 1/3: Color Badges (1-4)",
    frame,
    banner_text="1/3: Drag box around bottom-left 1-4 COLOR BADGES -> CONFIRM (ESC keep auto)",
  )
  hp_roi = select_roi(
    "HP 2/3: 4 White Health Bars",
    frame,
    banner_text="2/3: Drag box around 4 WHITE HEALTH BARS -> CONFIRM (ESC cancel)",
  )
  if hp_roi[2] < 20 or hp_roi[3] < 20:
    print("[Calibrator] HP HUD calibration canceled.", flush=True)
    return False

  corridor_roi = select_roi(
    "HP 3/3: Above-Head Active Player Corridor",
    frame,
    banner_text="3/3: Drag narrow vertical corridor above head -> CONFIRM (ESC keep)",
  )

  bars_roi, canvas_roi, badges_norm = pipeline.recalibrate_left_hud(
    frame,
    hp_box=hp_roi,
    badges_box=badges_roi if (badges_roi[2] >= 6 and badges_roi[3] >= 20) else None,
    head_corridor_box=corridor_roi if (corridor_roi[2] >= 16 and corridor_roi[3] >= 24) else None,
    save=True,
  )
  _sync_roi_keys(pipeline, mirror_path)
  print(f"[Saved HP HUD -> {os.path.basename(pipeline.config_path)}]", flush=True)
  print(f"  badges_roi={badges_norm} | bars={len(bars_roi)} | canvas_roi={canvas_roi}", flush=True)
  return True


def _calibrate_gear(frame: np.ndarray, pipeline: HPTrackerPipeline, mirror_path: Optional[str]) -> bool:
  select_roi = ThreadedScoreboardDetector._select_roi_fitted
  weapons_roi = select_roi(
    "ACTIVE PLAYER 1/2: Primary Weapon",
    frame,
    banner_text="1/2: Drag box over PRIMARY WEAPON rectangle -> CONFIRM (ESC skip)",
  )
  armor_roi = select_roi(
    "ACTIVE PLAYER 2/2: Helmet & Vest",
    frame,
    banner_text="2/2: Drag 1 WHOLE box over Helmet + Vest -> CONFIRM (ESC skip)",
  )
  valid_w = weapons_roi if (weapons_roi[2] >= 16 and weapons_roi[3] >= 8) else None
  valid_a = armor_roi if (armor_roi[2] >= 16 and armor_roi[3] >= 8) else None
  if valid_w is None and valid_a is None:
    print("[Calibrator] Active Player Gear calibration skipped.", flush=True)
    return False

  pipeline.recalibrate_gear_hud(frame, weapons_box=valid_w, armor_box=valid_a, save=True)
  _sync_roi_keys(pipeline, mirror_path)
  print(f"[Saved Active Player HUD -> {os.path.basename(pipeline.config_path)}]", flush=True)
  print(
    f"  weapons_roi={pipeline.config.get('weapons_roi')} | armor_roi={pipeline.config.get('armor_roi')}",
    flush=True,
  )
  return True


def run_calibrator(
  window_query: Optional[str] = None,
  config_path: Optional[str] = None,
  sync_default: bool = True,
  mode: str = "interactive",
  fps: float = 60.0,
  all_windows: bool = False,
) -> int:
  spec_cfg = os.path.join(PROJECT_ROOT, "hp_tracker", "config", "hp_config_spectator.json")
  default_cfg = os.path.join(PROJECT_ROOT, "hp_tracker", "config", "hp_config.json")
  target_cfg = os.path.abspath(config_path) if config_path else spec_cfg
  mirror_cfg = default_cfg if (sync_default and not config_path) else None

  query = window_query or _prompt_window_choice(include_terminals=all_windows)
  if not query:
    return 0

  cap, win_label = _open_window_capture(query, fps=fps)
  pipeline = HPTrackerPipeline(config_path=target_cfg)

  win_name = "Windows Capture HUD Calibrator ['a' All | 'b' HP | 'g' Gear | 'w' Window | 'q' Quit]"
  ui_click = {"action": None, "btns": []}

  def _on_mouse(event, mx, my, _flags, _param):
    if event == cv2.EVENT_LBUTTONDOWN:
      for x1, y1, x2, y2, act in ui_click["btns"]:
        if x1 <= mx <= x2 and y1 <= my <= y2:
          ui_click["action"] = act
          return

  cv2.namedWindow(win_name, cv2.WINDOW_NORMAL)
  cv2.resizeWindow(win_name, 1280, 720)
  cv2.setMouseCallback(win_name, _on_mouse)

  try:
    if mode in ("hp", "gear", "all"):
      sample = _wait_first_frame(cap, timeout_sec=5.0)
      if sample is None:
        print("[Error] Timed out waiting for first Windows Capture frame.", flush=True)
        return 1
      if mode in ("hp", "all"):
        _calibrate_hp(sample, pipeline, mirror_cfg)
      if mode in ("gear", "all"):
        _calibrate_gear(sample, pipeline, mirror_cfg)

    last_frame: Optional[np.ndarray] = None
    while True:
      ok, frm = cap.read()
      if ok and frm is not None:
        last_frame = frm.copy()

      if last_frame is not None:
        preview, btns = _draw_calibration_preview(last_frame, pipeline, win_label, cap.backend)
        ui_click["btns"] = btns
      else:
        preview = np.zeros((360, 720, 3), dtype=np.uint8)
        cv2.putText(
          preview,
          f"WAITING FOR WINDOWS CAPTURE ({win_label[:35]})...",
          (30, 180),
          cv2.FONT_HERSHEY_SIMPLEX,
          0.65,
          (0, 230, 255),
          2,
          cv2.LINE_AA,
        )
        ui_click["btns"] = []

      cv2.imshow(win_name, preview)
      key = cv2.waitKey(16) & 0xFF
      key_ch = chr(key).lower() if 0 <= key < 128 else ""
      act = ui_click["action"] or key_ch
      ui_click["action"] = None

      if act == "q" or key == 27:
        break
      elif act == "b" and last_frame is not None:
        _calibrate_hp(last_frame, pipeline, mirror_cfg)
      elif act == "g" and last_frame is not None:
        _calibrate_gear(last_frame, pipeline, mirror_cfg)
      elif act == "a" and last_frame is not None:
        _calibrate_hp(last_frame, pipeline, mirror_cfg)
        _calibrate_gear(last_frame, pipeline, mirror_cfg)
      elif act == "w":
        next_q = _prompt_window_choice(include_terminals=all_windows)
        if next_q:
          cap.release()
          cap, win_label = _open_window_capture(next_q, fps=fps)
          last_frame = None

      try:
        if cv2.getWindowProperty(win_name, cv2.WND_PROP_VISIBLE) < 1:
          break
      except Exception:
        break
  finally:
    cap.release()
    cv2.destroyAllWindows()

  return 0


def main():
  parser = argparse.ArgumentParser(
    description="Open any open window via Windows Capture into OpenCV to calibrate HP and Active Player HUDs."
  )
  parser.add_argument("--window", "-w", type=str, default=None, help="Target window title substring or HWND")
  parser.add_argument("--list", action="store_true", help="List currently visible capturable windows and exit")
  parser.add_argument("--all-windows", action="store_true", help="Include terminal windows in window picker")
  parser.add_argument("--config", type=str, default=None, help="Output hp_config JSON path (default hp_config_spectator.json)")
  parser.add_argument("--no-sync-default", action="store_true", help="Do not mirror saved ROIs to hp_config.json")
  parser.add_argument(
    "--calibrate",
    choices=["interactive", "all", "hp", "gear"],
    default="interactive",
    help="Start interactively or auto-launch HP / Gear / All calibration immediately",
  )
  parser.add_argument("--fps", type=float, default=60.0, help="Target Windows Capture FPS (default 60)")
  args = parser.parse_args()

  if args.list:
    wins = _visible_windows(include_terminals=args.all_windows)
    for idx, w in enumerate(wins, start=1):
      print(f"[{idx:>2}] HWND={w['hwnd']} | {w['width']}x{w['height']} | {w['process']} | '{w['title']}'")
    return

  sys.exit(
    run_calibrator(
      window_query=args.window,
      config_path=args.config,
      sync_default=not args.no_sync_default,
      mode=args.calibrate,
      fps=args.fps,
      all_windows=args.all_windows,
    )
  )


if __name__ == "__main__":
  main()
