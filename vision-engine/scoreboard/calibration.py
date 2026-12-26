"""Interactive OpenCV ROI calibration mixin for slots, HP border, and gear HUD."""

import os
import sys
import cv2
import numpy as np
from typing import Optional, Tuple


class CalibrationMixin:
  """Provides fitted ROI selector and interactive slot/HP/gear calibration wizards."""

  @staticmethod
  def _select_roi_fitted(
    win_title: str,
    frame: np.ndarray,
    banner_text: Optional[str] = None,
    max_w: Optional[int] = None,
    max_h: Optional[int] = None
  ) -> Tuple[int, int, int, int]:
    """
    Custom foreground OpenCV mouse-drag ROI selector (replaces cv2.selectROI which fails/zooms
    with HighGUI DPI scaling on Windows OpenCV 5).
    Resizable & maximizable cleanly; left-drag to draw box; ENTER / SPACE / Right-Click /
    Double-Click / [CONFIRM] confirms; ESC / C / [CANCEL] / [X] cancels.
    Returns (x, y, w, h) in native frame coordinates.
    """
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
          sw_cap = int(sw * 0.88)
          sh_cap = int(sh * 0.84)
          max_w = sw_cap if max_w is None else min(max_w, sw_cap)
          max_h = sh_cap if max_h is None else min(max_h, sh_cap)
      except Exception:
        pass
    max_w = int(max_w or 1440)
    max_h = int(max_h or 820)

    top_pad = 40
    fh, fw = frame.shape[:2]
    scale = min(2.0, max_w / float(max(1, fw)), (max_h - top_pad) / float(max(1, fh)))
    dw = max(1, int(round(fw * scale)))
    dh = max(1, int(round(fh * scale)))
    if scale < 1.0:
      disp = cv2.resize(frame, (dw, dh), interpolation=cv2.INTER_AREA)
    elif scale > 1.0:
      disp = cv2.resize(frame, (dw, dh), interpolation=cv2.INTER_LINEAR)
    else:
      disp = frame.copy()

    canvas_w = max(dw, 560)
    canvas_h = top_pad + dh
    base_canvas = np.zeros((canvas_h, canvas_w, 3), dtype=np.uint8)
    base_canvas[:] = (16, 10, 26)
    base_canvas[top_pad:top_pad + dh, 0:dw] = disp

    btn_confirm = (canvas_w - 178, 6, canvas_w - 94, 33)
    btn_cancel = (canvas_w - 86, 6, canvas_w - 8, 33)

    state = {
      'drawing': False,
      'start': None,
      'end': None,
      'cursor': None,
      'confirmed': False,
      'canceled': False,
    }

    def _current_box():
      if not state['start'] or not state['end']:
        return None
      x0, y0 = state['start']
      x1, y1 = state['end']
      lx, rx = min(x0, x1), max(x0, x1)
      ty, by = min(y0, y1), max(y0, y1)
      if (rx - lx) < 5 or (by - ty) < 5:
        return None
      return (lx, ty, rx - lx, by - ty)

    def _clamp_pt(mx, my):
      return (max(0, min(dw - 1, int(mx))), max(0, min(dh - 1, int(my) - top_pad)))

    def _on_mouse(event, mx, my, flags, _param):
      if my < top_pad and not state['drawing']:
        if event == cv2.EVENT_LBUTTONDOWN:
          if btn_confirm[0] <= mx <= btn_confirm[2] and btn_confirm[1] <= my <= btn_confirm[3]:
            if _current_box() is not None:
              state['confirmed'] = True
          elif btn_cancel[0] <= mx <= btn_cancel[2] and btn_cancel[1] <= my <= btn_cancel[3]:
            state['canceled'] = True
        return

      pt = _clamp_pt(mx, my)
      state['cursor'] = pt
      if event == cv2.EVENT_LBUTTONDOWN:
        state['drawing'] = True
        state['start'] = pt
        state['end'] = pt
      elif event == cv2.EVENT_MOUSEMOVE:
        if state['drawing']:
          state['end'] = pt
      elif event == cv2.EVENT_LBUTTONUP:
        if state['drawing']:
          state['drawing'] = False
          state['end'] = pt
      elif event == cv2.EVENT_LBUTTONDBLCLK or event == cv2.EVENT_RBUTTONDOWN:
        if _current_box() is not None:
          state['confirmed'] = True

    cv2.namedWindow(win_title, cv2.WINDOW_NORMAL | cv2.WINDOW_KEEPRATIO)
    cv2.resizeWindow(win_title, canvas_w, canvas_h)
    cv2.moveWindow(win_title, 40, 20)
    cv2.setMouseCallback(win_title, _on_mouse)
    try:
      cv2.setWindowProperty(win_title, cv2.WND_PROP_TOPMOST, 1)
    except Exception:
      pass

    brought_front = False
    while not state['confirmed'] and not state['canceled']:
      frame_out = base_canvas.copy()
      cv2.rectangle(frame_out, (0, 0), (canvas_w, top_pad), (22, 14, 36), -1)
      cv2.line(frame_out, (0, top_pad - 1), (canvas_w, top_pad - 1), (0, 230, 255), 1)

      box = _current_box()
      if box is not None and not state['drawing']:
        hdr = "Box Ready -> ENTER / SPACE / Right-Click / CONFIRM (or Drag again)"
        hdr_col = (0, 255, 140)
      else:
        hdr = banner_text or "Drag box with Left Mouse -> ENTER / SPACE to Confirm | ESC Cancel"
        hdr_col = (0, 240, 255)
      cv2.putText(frame_out, hdr[:62], (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.46, hdr_col, 1, cv2.LINE_AA)

      conf_col = (0, 175, 80) if box is not None else (55, 55, 70)
      cv2.rectangle(frame_out, (btn_confirm[0], btn_confirm[1]), (btn_confirm[2], btn_confirm[3]), conf_col, -1)
      cv2.putText(frame_out, "CONFIRM", (btn_confirm[0] + 9, btn_confirm[1] + 19),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.44, (255, 255, 255), 1, cv2.LINE_AA)
      cv2.rectangle(frame_out, (btn_cancel[0], btn_cancel[1]), (btn_cancel[2], btn_cancel[3]), (45, 45, 170), -1)
      cv2.putText(frame_out, "CANCEL", (btn_cancel[0] + 11, btn_cancel[1] + 19),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.44, (255, 255, 255), 1, cv2.LINE_AA)

      if state['cursor'] is not None:
        cx, cy = state['cursor'][0], state['cursor'][1] + top_pad
        cv2.line(frame_out, (0, cy), (dw - 1, cy), (70, 110, 120), 1)
        cv2.line(frame_out, (cx, top_pad), (cx, top_pad + dh - 1), (70, 110, 120), 1)

      if box is not None:
        bx, by, bw, bh = box
        box_col = (0, 255, 255) if state['drawing'] else (0, 255, 110)
        cv2.rectangle(frame_out, (bx, by + top_pad), (bx + bw, by + bh + top_pad), box_col, 2)
        nat_w = max(1, int(round(bw / scale)))
        nat_h = max(1, int(round(bh / scale)))
        cv2.putText(frame_out, f"{nat_w}x{nat_h}px", (bx + 4, max(top_pad + 16, by + top_pad - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.46, box_col, 1, cv2.LINE_AA)

      cv2.imshow(win_title, frame_out)
      if not brought_front:
        brought_front = True
        try:
          cv2.setWindowProperty(win_title, cv2.WND_PROP_TOPMOST, 0)
        except Exception:
          pass

      try:
        if cv2.getWindowProperty(win_title, cv2.WND_PROP_VISIBLE) < 1:
          state['canceled'] = True
          break
      except Exception:
        pass

      k = cv2.waitKey(15) & 0xFF
      if k in (13, 10, 32, ord('y'), ord('Y')):
        if box is not None:
          state['confirmed'] = True
      elif k in (27, ord('q'), ord('Q'), ord('c'), ord('C')):
        state['canceled'] = True

    try:
      cv2.destroyWindow(win_title)
    except Exception:
      pass

    box = _current_box()
    if state['canceled'] or not state['confirmed'] or box is None:
      return (0, 0, 0, 0)
    rx, ry, rw, rh = box
    ox = max(0, min(fw - 1, int(round(rx / scale))))
    oy = max(0, min(fh - 1, int(round(ry / scale))))
    ow = max(1, min(fw - ox, int(round(rw / scale))))
    oh = max(1, min(fh - oy, int(round(rh / scale))))
    return (ox, oy, ow, oh)

  def interactive_calibrate_slots(self, frame: np.ndarray):
    h, w = frame.shape[:2]
    changed = False
    if self.role == "spectator":
      print("\n[Calibration:spectator] Select SLOT 1: Teams & Player Names area...")
      win1 = "Select Slot 1: Teams & Player Names"
    else:
      print("\n[Calibration] Select SLOT 1: Team Slot Colors area...")
      win1 = "Select Slot 1: Team Colors Area"
    roi1 = self._select_roi_fitted(win1, frame, banner_text=f"{win1} -> Drag + CONFIRM")

    if roi1[2] > 20 and roi1[3] > 20:
      self.slot1_norm = [
        roi1[0] / float(w),
        roi1[1] / float(h),
        (roi1[0] + roi1[2]) / float(w),
        (roi1[1] + roi1[3]) / float(h)
      ]
      self.has_initial_roster = False
      self.ocr_attempts = 0
      self.cached_player_names.clear()
      self.color_engine.reset_cache()
      self.squad_locks.clear()
      self.prev_slot1_small = None
      self.prev_slot2_small = None
      self.prev_spectator_sq_small = None
      self.cached_spectator_sq_names = []
      self.reset_kill_tracker()
      changed = True

    print("\n[Calibration] Select SLOT 2: Kills column area...")
    win2 = "Select Slot 2: Kills Area"
    roi2 = self._select_roi_fitted(win2, frame, banner_text=f"{win2} -> Drag + CONFIRM")

    if roi2[2] > 10 and roi2[3] > 20:
      self.slot2_norm = [
        roi2[0] / float(w),
        roi2[1] / float(h),
        (roi2[0] + roi2[2]) / float(w),
        (roi2[1] + roi2[3]) / float(h)
      ]
      self.prev_slot2_small = None
      self.reset_kill_tracker()
      changed = True

    if changed:
      self._save_calibration()

  def interactive_calibrate_hp_border(self, frame: np.ndarray) -> bool:
    """
    Calibrates strictly the bottom-left squad HP HUD & above-head corridor ('b'/'h'):
      1/3: Bottom-Left 1-4 Color Badges ROI (for active team color identification)
      2/3: Bottom-Left 4 White Health Bars ROI (for DarkMasker permanent lock)
      3/3: Above-Head Player Corridor ROI (for active spectated slot)
    Weapon and vest/helmet calibration are handled independently via 'g' (GEAR).
    """
    if self.hp_pipeline is None:
      print("[HPTracker Warning] HP Pipeline is not active; cannot recalibrate Left HUD.", flush=True)
      return False

    badges_roi = self._select_roi_fitted(
      f"HUD 1/3: Color Badges [{self.stream_id}]",
      frame,
      banner_text="HUD 1/3: Drag box around 1-4 COLOR BADGES -> CONFIRM (ESC keep auto)"
    )

    win_title = f"HUD 2/3: 4 White HP Bars [{self.stream_id}]"
    roi = self._select_roi_fitted(
      win_title,
      frame,
      banner_text="HUD 2/3: Drag box around 4 WHITE HP BARS -> CONFIRM (ESC cancel)"
    )

    bx, by, bw, bh = roi
    if bw < 20 or bh < 20:
      print(f"[HPTracker:{self.stream_id}] HUD recalibration canceled.", flush=True)
      return False

    corridor_roi = self._select_roi_fitted(
      f"HUD 3/3: Above-Head Corridor [{self.stream_id}]",
      frame,
      banner_text="HUD 3/3: Drag narrow vertical corridor above head -> CONFIRM (ESC keep)"
    )

    save_path = self._resolve_hp_config_path(for_save=True)
    with self.hp_lock:
      self.hp_pipeline.config_path = save_path
      bars_roi, canvas_roi, badges_norm = self.hp_pipeline.recalibrate_left_hud(
        frame,
        hp_box=(bx, by, bw, bh),
        badges_box=badges_roi if (badges_roi[2] >= 6 and badges_roi[3] >= 20) else None,
        head_corridor_box=corridor_roi if (corridor_roi[2] >= 16 and corridor_roi[3] >= 24) else None,
        save=True
      )
    with self.lock:
      self.spectated_color_votes.clear()
      self.spectated_switch_cand = None
      self.spectated_switch_streak = 0
      self.spectated_color = None
      self._reset_active_player_state(reset_gear=False)
      self.last_synced_hp_sig = None
      self.last_synced_spectated_color = None
    print(f"[HPTracker:{self.stream_id}] HP HUD recalibrated & locked -> {os.path.basename(save_path)}", flush=True)
    print(f"  badges_roi={badges_norm}", flush=True)
    print(f"  canvas_roi={canvas_roi}", flush=True)
    print(f"  bars_roi={bars_roi}", flush=True)
    print(f"  head_corridor_roi={self.hp_pipeline.get_head_corridor_norm()}", flush=True)
    return True

  def _select_gear_rois(
    self,
    frame: np.ndarray,
    prefix: str = "GEAR",
    step_offset: int = 0,
    total_steps: int = 2
  ) -> Tuple[Optional[Tuple[int, int, int, int]], Optional[Tuple[int, int, int, int]]]:
    """Prompts for 1 horizontal box for Primary Weapon and 1 whole box covering Helmet & Vest."""
    w_step = step_offset + 1
    a_step = step_offset + 2
    weapons_roi = self._select_roi_fitted(
      f"{prefix} {w_step}/{total_steps}: Primary Weapon [{self.stream_id}]",
      frame,
      banner_text=f"{prefix} {w_step}/{total_steps}: Drag 1 box over PRIMARY WEAPON rectangle -> CONFIRM (ESC keep)"
    )
    armor_roi = self._select_roi_fitted(
      f"{prefix} {a_step}/{total_steps}: Helmet & Vest [{self.stream_id}]",
      frame,
      banner_text=f"{prefix} {a_step}/{total_steps}: Drag 1 WHOLE box over Helmet + Vest -> CONFIRM (ESC keep)"
    )
    valid_w = weapons_roi if (weapons_roi[2] >= 16 and weapons_roi[3] >= 8) else None
    valid_a = armor_roi if (armor_roi[2] >= 16 and armor_roi[3] >= 8) else None
    return valid_w, valid_a

  def interactive_calibrate_gear_border(self, frame: np.ndarray) -> bool:
    """1-shot Gear HUD calibration ('g'): 1 box for Both Weapons + 1 box for Helmet & Vest."""
    if self.hp_pipeline is None:
      print("[HPTracker Warning] HP Pipeline is not active; cannot calibrate Gear HUD.", flush=True)
      return False
    weapons_box, armor_box = self._select_gear_rois(frame, prefix="GEAR", step_offset=0, total_steps=2)
    if weapons_box is None and armor_box is None:
      print(f"[GearHUD:{self.stream_id}] Gear calibration canceled / unchanged.", flush=True)
      return False
    save_path = self._resolve_hp_config_path(for_save=True)
    with self.hp_lock:
      self.hp_pipeline.config_path = save_path
      self.hp_pipeline.recalibrate_gear_hud(frame, weapons_box=weapons_box, armor_box=armor_box, save=True)
    with self.lock:
      self._reset_gear_state()
      self.last_synced_hp_sig = None
    print(f"[GearHUD:{self.stream_id}] Saved whole Weapon & Armor ROIs -> {os.path.basename(save_path)}", flush=True)
    print(f"  weapons_roi={self.hp_pipeline.config.get('weapons_roi')} (P={self.hp_pipeline.get_weapon_norm('primary')}, S={self.hp_pipeline.get_weapon_norm('secondary')})", flush=True)
    print(f"  armor_roi={self.hp_pipeline.config.get('armor_roi')} (H={self.hp_pipeline.config.get('helmet_roi')}, V={self.hp_pipeline.config.get('vest_roi')})", flush=True)
    return True
