"""Spectator squad HP, badge color, active player, and HP worker mixin."""

import time
import threading
import cv2
import numpy as np
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

from .badge_color import BadgeColorEngine

try:
  from team_names import (
    resolve_team_identity,
    resolve_team_logo,
    resolve_team_players,
  )
except ImportError:
  from ..team_names import (
    resolve_team_identity,
    resolve_team_logo,
    resolve_team_players,
  )


class SpectatorHudMixin:
  """Detects left-side squad HP bars, knocked state, yellow eye icon, and active player."""

  def _extract_spectated_squad_names(
    self,
    frame: np.ndarray,
    s1_coords: Tuple[int, int, int, int],
    s2_coords: Tuple[int, int, int, int],
    sq_idx: int,
    sq_color: str,
    num_rows: int = 12,
    squad_size: int = 4,
    y_bounds_abs: Optional[Tuple[int, int]] = None
  ) -> List[str]:
    """
    Extracts the player names of ONLY the yellow-eye spectated squad from the
    single scoreboard selection (spanning Slot 1 through the left edge of Slot 2).
    Change-gated so static frames skip RapidOCR in <0.2ms.
    """
    if self.ocr is None or frame is None or frame.size == 0:
      return self.cached_spectator_sq_names or [f"Player_{k + 1}" for k in range(squad_size)]

    if y_bounds_abs is not None:
      y0 = max(0, int(y_bounds_abs[0]))
      y1 = min(frame.shape[0], int(y_bounds_abs[1]))
    else:
      s1_h = max(1, s1_coords[3] - s1_coords[1])
      row_h = s1_h / float(max(1, num_rows))
      y0 = max(0, s1_coords[1] + int(sq_idx * squad_size * row_h))
      y1 = min(frame.shape[0], s1_coords[1] + int((sq_idx + 1) * squad_size * row_h))
    x0 = max(0, s1_coords[0])
    # Cover both wide Slot 1 (badges+names) and narrow Slot 1 (badges only, names up to Slot 2)
    x1 = min(frame.shape[1], max(s1_coords[2], s2_coords[0]))
    if y1 <= y0 or x1 <= x0 + 20:
      return self.cached_spectator_sq_names or [f"Player_{k + 1}" for k in range(squad_size)]

    crop = frame[y0:y1, x0:x1]
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    small = cv2.resize(gray, (48, 48), interpolation=cv2.INTER_AREA)

    sq_key = (sq_idx, sq_color)
    if (
      self.last_spectated_sq_key == sq_key
      and self.prev_spectator_sq_small is not None
      and len(self.cached_spectator_sq_names) == squad_size
      and any(not n.startswith("Player_") for n in self.cached_spectator_sq_names)
    ):
      diff = float(np.mean(cv2.absdiff(small, self.prev_spectator_sq_small)))
      if diff < 7.5:
        return self.cached_spectator_sq_names

    self.prev_spectator_sq_small = small
    self.last_spectated_sq_key = sq_key

    try:
      ocr_res, _ = self.ocr(crop)
    except Exception:
      ocr_res = None

    # Ignore the left-most ~18% badge/slot-number column so only player names are picked
    min_name_x = crop.shape[1] * 0.14
    ch = max(1.0, float(crop.shape[0]))
    sq_row_h = ch / float(squad_size)
    names = [""] * squad_size

    for item in (ocr_res or []):
      text = str(item[1]).strip()
      if len(text) < 2 or text in ("ALL", "NEARBY") or text.isdigit():
        continue
      cx = (item[0][0][0] + item[0][2][0]) / 2.0
      if cx < min_name_x:
        continue
      cy = (item[0][0][1] + item[0][2][1]) / 2.0
      r_idx = max(0, min(squad_size - 1, int(cy / sq_row_h)))
      if not names[r_idx]:
        names[r_idx] = text
      else:
        names[r_idx] = f"{names[r_idx]} {text}".strip()

    resolved = [
      names[k] if names[k] else (self.cached_spectator_sq_names[k] if k < len(self.cached_spectator_sq_names) and self.last_spectated_sq_key == sq_key else f"Player_{k + 1}")
      for k in range(squad_size)
    ]
    self.cached_spectator_sq_names = resolved
    return resolved

  def _build_spectator_hp(self, hp_result: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not hp_result or not hp_result.get('players'):
      return None
    seq = int(getattr(self, '_spectator_hp_seq', 0)) + 1
    self._spectator_hp_seq = seq
    boot_id = getattr(self, '_hp_stream_boot_id', 0)
    return {
      'streamId': self.stream_id,
      'bootId': boot_id,
      'seq': seq,
      'isLocked': bool(hp_result.get('is_locked', False)),
      'latencyMs': float(hp_result.get('latency_ms', 0.0)),
      'players': [
        {
          'slot': int(p['slot']),
          'hp': round(float(p['hp']), 1),
          'state': str(p['state']),
          'isRed': bool(p.get('is_red', False)),
          'alive': str(p['state']) != 'DEAD'
        }
        for p in hp_result['players']
      ]
    }

  @staticmethod
  def detect_yellow_eye_row(
    frame: np.ndarray,
    s2_coords: Tuple[int, int, int, int],
    num_rows: int = 12,
    row_y_ranges: Optional[List[Tuple[int, int]]] = None
  ) -> Optional[int]:
    """
    Sub-1ms vectorized detector for the golden-yellow spectator eye badge
    sitting along the right edge of Slot 2. Returns detected row index or None.
    """
    if frame is None or frame.size == 0:
      return None
    h, w = frame.shape[:2]
    sx1, sy1, sx2, sy2 = s2_coords
    if sy2 <= sy1 or sx2 <= sx1:
      return None

    pad_left = max(10, int((sx2 - sx1) * 0.25))
    pad_right = max(44, int(0.07 * w))
    ex1 = max(0, sx2 - pad_left)
    ex2 = min(w, sx2 + pad_right)
    if ex2 <= ex1:
      return None

    strip = frame[sy1:sy2, ex1:ex2]
    b = strip[:, :, 0].astype(np.int16)
    g = strip[:, :, 1].astype(np.int16)
    r = strip[:, :, 2].astype(np.int16)
    yellow_mask = (r >= 175) & (g >= 135) & (b <= 95) & ((r - b) >= 85) & ((g - b) >= 55)

    sh = strip.shape[0]
    if row_y_ranges:
      scores = [
        int(np.count_nonzero(yellow_mask[max(0, y0 - sy1):min(sh, y1 - sy1)]))
        for (y0, y1) in row_y_ranges
      ]
    else:
      row_h = sh / float(max(1, num_rows))
      scores = [int(np.count_nonzero(yellow_mask[int(i * row_h):int((i + 1) * row_h)])) for i in range(num_rows)]
    if not scores:
      return None
    best_idx = int(np.argmax(scores))
    best_score = scores[best_idx]
    sorted_scores = sorted(scores, reverse=True)
    second = sorted_scores[1] if len(sorted_scores) > 1 else 0
    if best_score >= 18 and best_score >= second * 1.4:
      return best_idx
    return None

  @staticmethod
  def _detect_slot_knocked_red(
    frame: np.ndarray,
    sy0: int,
    sy1: int,
    bx2: int,
    bw: int,
    canvas_x2: Optional[int] = None,
    prev_hp_player: Optional[Dict[str, Any]] = None
  ) -> bool:
    """
    Detects whether a bottom-left squad slot is currently in the Free Fire KNOCKED state.
    When knocked, Free Fire paints a wide crimson-red bar behind the player's name right next
    to the badge box while healthy alive players (even on Team RED) have a neutral dark nameplate.
    """
    if prev_hp_player is not None:
      prev_state = str(prev_hp_player.get('state', '')).upper()
      if prev_state == 'KNOCKED' or bool(prev_hp_player.get('is_red', False)):
        return True

    fh, fw = frame.shape[:2]
    nx0 = min(fw - 4, bx2 + max(2, int(round(bw * 0.2))))
    right_limit = int(canvas_x2 - max(4, int(round(bw * 0.4)))) if canvas_x2 else int(bx2 + max(48, bw * 5))
    nx1 = min(fw, max(nx0 + 18, right_limit))
    slot_h = max(6, sy1 - sy0)
    ry0 = max(0, min(fh - 2, sy0 + max(1, int(round(slot_h * 0.08)))))
    ry1 = max(ry0 + 2, min(fh, sy0 + max(4, int(round(slot_h * 0.62)))))
    row_strip = frame[ry0:ry1, nx0:nx1]
    if row_strip.size == 0:
      return False

    b_ch = row_strip[:, :, 0].astype(np.int16)
    g_ch = row_strip[:, :, 1].astype(np.int16)
    r_ch = row_strip[:, :, 2].astype(np.int16)
    red_bg = (r_ch >= 135) & ((r_ch - np.maximum(g_ch, b_ch)) >= 45)
    return bool(float(np.mean(red_bg)) >= 0.25)

  def _analyze_bottom_left_badge_slot(
    self,
    frame: np.ndarray,
    idx: int,
    bx1: int,
    bx2: int,
    by1: float,
    by2: float,
    bw: int,
    slot_h: float,
    canvas_x2: Optional[int],
    prev_hp_player: Optional[Dict[str, Any]]
  ) -> Dict[str, Any]:
    """Extracts clean interior fill color, brightness, purity, and knocked state for one badge slot."""
    sy0 = int(round(by1 + idx * slot_h))
    sy1 = int(round(by1 + (idx + 1) * slot_h))
    pad_x = min(max(1, int(round(bw * 0.22))), max(1, (bw - 4) // 2))
    pad_y = min(max(1, int(round(slot_h * 0.18))), max(1, (int(round(slot_h)) - 4) // 2))

    y0 = min(int(by2) - 2, sy0 + pad_y)
    y1 = max(y0 + 2, sy1 - pad_y)
    x0 = min(bx2 - 2, bx1 + pad_x)
    x1 = max(x0 + 2, bx2 - pad_x)
    crop = frame[y0:y1, x0:x1]
    is_knocked = self._detect_slot_knocked_red(
      frame, sy0, sy1, bx2, bw, canvas_x2=canvas_x2, prev_hp_player=prev_hp_player
    )
    if crop.size == 0:
      return {
        'slot': idx + 1, 'box': (x0, y0, x1, y1), 'color': 'DIMMED', 'score': 0.0,
        'body_v': 0.0, 'peak_v': 0.0, 'sp_p65': 0.0, 'body_fg_ratio': 0.0,
        'purity': 0.0, 'knocked': is_knocked, 'hsv': None, 'bgr': None, 'dimmed': True
      }

    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    sat = hsv[:, :, 1]
    val = hsv[:, :, 2]
    hue = hsv[:, :, 0].astype(np.int32) * 2
    b_ch = crop[:, :, 0].astype(np.int16)
    g_ch = crop[:, :, 1].astype(np.int16)
    r_ch = crop[:, :, 2].astype(np.int16)
    spread = np.maximum(np.maximum(b_ch, g_ch), r_ch) - np.minimum(np.minimum(b_ch, g_ch), r_ch)

    # Exclude bright white numeric digits ('1'..'4') so measurements reflect badge fill color alone
    white_digit = (val >= 190) & (sat <= 52) & (spread <= 32)
    body_mask = ~white_digit
    body_px = int(np.count_nonzero(body_mask))
    if body_px < 6:
      body_mask = np.ones_like(sat, dtype=bool)
      body_px = max(1, crop.shape[0] * crop.shape[1])

    body_sat = sat[body_mask]
    body_val = val[body_mask]
    body_hue = hue[body_mask]
    body_sp = spread[body_mask]
    body_bgr = crop[body_mask]
    body_h_raw = hsv[:, :, 0][body_mask]

    vibrant_body = (body_sat >= 82) & (body_val >= 60) & (body_sp >= 32)
    fg_count = int(np.count_nonzero(vibrant_body))
    body_fg_ratio = fg_count / float(body_px)

    body_med_v = float(np.median(body_val))
    slot_body_v = float(np.percentile(body_val, 65))
    slot_peak_v = float(np.percentile(body_val, 95))
    slot_sp_p65 = float(np.percentile(body_sp, 65))
    body_med_sat = float(np.median(body_sat))
    body_med_sp = float(np.median(body_sp))

    slot_color = "DIMMED"
    purity = 0.0
    slot_ref_hsv: Optional[Tuple[float, float, float]] = None
    slot_ref_bgr: Optional[Tuple[float, float, float]] = None

    hue_coherence = 0.0
    if fg_count >= 6 and body_fg_ratio >= 0.45 and body_med_sat >= 65.0 and body_med_sp >= 28.0:
      fg_hues = body_hue[vibrant_body]
      # Circular-safe median hue near 0/360 boundary for RED vs PINK/ORANGE
      if int(np.ptp(fg_hues)) > 180:
        shifted = np.where(fg_hues < 180, fg_hues + 360, fg_hues)
        med_hue = int(np.median(shifted)) % 360
      else:
        med_hue = int(np.median(fg_hues))
      hue_diff = np.abs(fg_hues - med_hue)
      hue_diff = np.minimum(hue_diff, 360 - hue_diff)
      hue_coherence = float(np.mean(hue_diff <= 28))

    if (
      fg_count >= 6
      and body_fg_ratio >= 0.45
      and body_med_sat >= 65.0
      and body_med_sp >= 28.0
      and hue_coherence >= 0.55
    ):
      med_sat = float(np.median(body_sat[vibrant_body]))
      med_val = float(np.median(body_val[vibrant_body]))
      med_spread = float(np.median(body_sp[vibrant_body]))
      med_bgr = np.median(body_bgr[vibrant_body], axis=0)
      raw_h_vals = body_h_raw[vibrant_body].astype(np.float32)
      if int(np.ptp(raw_h_vals)) > 90:
        raw_h_vals = np.where(raw_h_vals < 90, raw_h_vals + 180.0, raw_h_vals)
      med_h_cv = float(np.median(raw_h_vals)) % 180.0
      slot_ref_hsv = (med_h_cv, med_sat, med_val)
      slot_ref_bgr = (float(med_bgr[0]), float(med_bgr[1]), float(med_bgr[2]))
      slot_color = self.color_engine._classify_hue_to_palette(
        med_hue, med_sat, med_val, med_spread, is_alive=True
      )
      if slot_color == "GRAY":
        if body_med_v >= 95.0:
          purity = min(1.0, 0.72 + (body_med_v - 95.0) / 180.0)
        else:
          slot_color = "DIMMED"
      else:
        purity = max(0.45, min(1.0, (0.55 * body_fg_ratio) + (0.45 * hue_coherence)))
    else:
      body_v_non_glare = body_val[body_val < 225]
      p75_v = float(np.percentile(body_v_non_glare if body_v_non_glare.size > 0 else body_val, 75))
      if p75_v >= 105.0 and body_fg_ratio < 0.45:
        slot_color = "GRAY"
        purity = max(0.55, min(0.95, 0.95 - body_fg_ratio * 0.85))
        med_bgr = np.median(body_bgr, axis=0)
        slot_ref_hsv = (0.0, body_med_sat, p75_v)
        slot_ref_bgr = (float(med_bgr[0]), float(med_bgr[1]), float(med_bgr[2]))

    if is_knocked and slot_color == "DIMMED":
      slot_color = "RED"

    return {
      'slot': idx + 1,
      'box': (x0, y0, x1, y1),
      'color': slot_color,
      'score': round(purity * 100.0, 1),
      'body_v': slot_body_v,
      'peak_v': slot_peak_v,
      'sp_p65': slot_sp_p65,
      'body_fg_ratio': round(body_fg_ratio, 3),
      'purity': round(purity, 3),
      'knocked': bool(is_knocked or (slot_color == "RED" and prev_hp_player is not None and str(prev_hp_player.get('state', '')).upper() == 'KNOCKED')),
      'hsv': slot_ref_hsv,
      'bgr': slot_ref_bgr,
      'dimmed': (slot_color == "DIMMED"),
    }

  def detect_bottom_left_team_color(
    self,
    frame: np.ndarray
  ) -> Tuple[Optional[str], Optional[str], List[Dict[str, Any]]]:
    """
    Samples slots 1-4 inside the calibrated bottom-left color badges ROI, excludes knocked-red
    player flashes and dimmed dead badges, and uses cross-slot consensus + hysteresis to track
    the active spectated team without fluctuating on translucent background bleed or knocks.
    """
    if self.hp_pipeline is None or frame is None or frame.size == 0:
      return None, None, []

    bx1, by1, bx2, by2 = self.hp_pipeline.get_badges_pixel_box(frame)
    bh = by2 - by1
    bw = bx2 - bx1
    if bh < 16 or bw < 6:
      return None, None, []

    slot_h = bh / 4.0
    canvas_x2: Optional[int] = None
    try:
      _, _, canvas_x2, _ = self.hp_pipeline.dark_masker.get_canvas_pixel_box(frame)
    except Exception:
      canvas_x2 = None

    with self.lock:
      prev_hp_players = list((self.latest_hp_result or {}).get('players') or [])

    slot_results: List[Dict[str, Any]] = []
    for idx in range(4):
      prev_p = prev_hp_players[idx] if idx < len(prev_hp_players) else None
      slot_results.append(
        self._analyze_bottom_left_badge_slot(
          frame, idx, bx1, bx2, float(by1), float(by2), bw, slot_h, canvas_x2, prev_p
        )
      )

    # Compute dimmed thresholds strictly from non-knocked slots so a knocked RED flash
    # never makes healthy GRAY teammates appear "dimmed" / DEAD.
    non_knocked_alive = [
      s for s in slot_results
      if not s.get('knocked', False) and s.get('color') != "DIMMED"
    ]
    brightest_body_v = max((s.get('body_v', 0.0) for s in non_knocked_alive), default=0.0)
    brightest_sp_p65 = max((s.get('sp_p65', 0.0) for s in non_knocked_alive), default=0.0)
    ref_candidates = non_knocked_alive
    if len(ref_candidates) >= 2:
      # Guard against a single outlier frame spike distorting reference brightness
      sorted_v = sorted((s.get('body_v', 0.0) for s in ref_candidates), reverse=True)
      if len(sorted_v) >= 2 and sorted_v[0] > sorted_v[1] * 1.35:
        brightest_body_v = sorted_v[1]
        brightest_sp_p65 = max(
          (s.get('sp_p65', 0.0) for s in ref_candidates if s.get('body_v', 0.0) <= brightest_body_v * 1.1),
          default=brightest_sp_p65
        )

    for s in slot_results:
      if s.get('knocked', False):
        s['dimmed'] = False
        continue
      if brightest_sp_p65 >= 48.0:
        rel_dimmed = (
          s.get('sp_p65', 0.0) < (brightest_sp_p65 * 0.65)
          and s.get('body_v', 0.0) < (brightest_body_v * 0.88)
        )
      else:
        rel_dimmed = (
          brightest_body_v >= 100.0
          and s.get('body_v', 0.0) < (brightest_body_v * 0.76)
        )
      s['dimmed'] = bool(s['color'] == "DIMMED" or rel_dimmed)
      if s['dimmed']:
        s['color'] = "DIMMED"

    healthy_slots = [
      s for s in slot_results
      if not s.get('dimmed', False)
      and not s.get('knocked', False)
      and s.get('color') in self.color_engine.CANONICAL_COLORS
    ]

    if not healthy_slots:
      if self.spectated_color is not None:
        return self.spectated_color, self.color_engine.hex_map.get(self.spectated_color, "#00E5FF"), slot_results
      return None, None, slot_results

    color_weights: Dict[str, float] = {}
    color_counts: Dict[str, int] = {}
    for s in healthy_slots:
      c = s['color']
      w = max(0.35, float(s.get('purity', 0.7)))
      color_weights[c] = color_weights.get(c, 0.0) + w
      color_counts[c] = color_counts.get(c, 0) + 1

    ranked = sorted(
      color_weights.keys(),
      key=lambda c: (color_weights[c], color_counts[c], 1 if c == self.spectated_color else 0),
      reverse=True
    )
    frame_winner = ranked[0]
    total_w = max(1e-6, sum(color_weights.values()))
    win_share = color_weights[frame_winner] / total_w
    win_cnt = color_counts[frame_winner]
    cur_cnt = color_counts.get(self.spectated_color, 0) if self.spectated_color else 0

    # Team-Inertia Invariant: a squad never keeps healthy slots of the old team's color
    # simultaneously with a new team. Hold current team whenever healthy current-color slots remain.
    if self.spectated_color is not None and frame_winner != self.spectated_color:
      if cur_cnt >= 1 and not (win_cnt >= 2 and cur_cnt == 0):
        frame_winner = self.spectated_color

    is_clear_consensus = (win_cnt >= 2 and win_share >= 0.60) or (len(healthy_slots) == 1 and color_weights[frame_winner] >= 0.72)

    if self.spectated_color is None:
      if is_clear_consensus:
        self.spectated_color_votes.append(frame_winner)
      winner, vote_cnt = Counter(self.spectated_color_votes).most_common(1)[0] if self.spectated_color_votes else (frame_winner, 1)
      active_col = winner if vote_cnt >= 2 else None
      if active_col is None:
        return None, None, slot_results
    elif frame_winner == self.spectated_color:
      self.spectated_color_votes.append(frame_winner)
      self.spectated_switch_cand = None
      self.spectated_switch_streak = 0
      active_col = self.spectated_color
    else:
      if is_clear_consensus:
        self.spectated_color_votes.append(frame_winner)
        if frame_winner == self.spectated_switch_cand:
          self.spectated_switch_streak += 1
        else:
          self.spectated_switch_cand = frame_winner
          self.spectated_switch_streak = 1
      else:
        self.spectated_switch_cand = None
        self.spectated_switch_streak = 0

      vote_cnt = self.spectated_color_votes.count(frame_winner)
      if self.spectated_switch_streak >= 4 or vote_cnt >= 5:
        active_col = frame_winner
        self.spectated_switch_cand = None
        self.spectated_switch_streak = 0
        self.spectated_color_votes.clear()
        self.spectated_color_votes.extend([active_col] * 3)
      else:
        active_col = self.spectated_color

    ref_slots = [
      s for s in healthy_slots
      if s.get('hsv') is not None and s.get('color') == active_col
    ]
    if not ref_slots:
      ref_slots = [s for s in healthy_slots if s.get('hsv') is not None]
    if ref_slots:
      self.spectated_ref_hsv = tuple(float(np.median([s['hsv'][i] for s in ref_slots])) for i in range(3))
      self.spectated_ref_bgr = tuple(float(np.median([s['bgr'][i] for s in ref_slots])) for i in range(3))
    return active_col, self.color_engine.hex_map.get(active_col, "#00E5FF"), slot_results

  def _reset_gear_state(self):
    """Flushes weapon & armor debouncers on player or team change."""
    self.weapon_confirmed = {'primary': None, 'secondary': None}
    self.weapon_cand = {'primary': None, 'secondary': None}
    self.weapon_cand_count = {'primary': 0, 'secondary': 0}
    self.active_weapon_slot = None
    self.active_weapon_cand = None
    self.active_weapon_cand_count = 0
    self._weapon_ocr_thumb = {'primary': None, 'secondary': None}
    self._weapon_ocr_ts = {'primary': 0.0, 'secondary': 0.0}
    self._weapon_ocr_id = {'primary': None, 'secondary': None}
    self._weapon_ocr_seq = int(getattr(self, '_weapon_ocr_seq', 0)) + 1
    self.armor_confirmed = {'helmet': None, 'vest': None}
    self.armor_cand = {'helmet': None, 'vest': None}
    self.armor_cand_count = {'helmet': 0, 'vest': 0}
    self._last_weapon_crop_small = None
    self._last_weapon_crop_ts = 0.0

  def _reset_weapon_state(self):
    self._reset_gear_state()

  def _reset_active_player_state(self, reset_gear: bool = True):
    """Flushes above-head player slot and (optionally) weapon/armor tracking."""
    self.active_player_slot = None
    self.active_player_cand = None
    self.active_player_cand_count = 0
    self.active_player_box = None
    self._last_effective_slot = None
    if reset_gear:
      self.active_player_helmet = None
      self.active_player_vest = None
      self._reset_gear_state()

  @staticmethod
  def _has_right_distance_text(
    frame: np.ndarray,
    abs_x: int,
    abs_y: int,
    bw: int,
    bh: int
  ) -> bool:
    """
    Checks a narrow strip immediately right of a badge for small distance glyphs (e.g. '1 m', '5 m', '47 m')
    using neutral luminance delta + top-hat + edge density while ignoring large scenery/backpack blobs.
    """
    fh, fw = frame.shape[:2]
    sx1 = min(fw, abs_x + bw + 2)
    sx2 = min(fw, abs_x + int(bw * 3.2))
    sy1 = max(0, abs_y)
    sy2 = min(fh, abs_y + bh)
    sw, sh = sx2 - sx1, sy2 - sy1
    if sw < 6 or sh < 6:
      return False

    strip = frame[sy1:sy2, sx1:sx2]
    hsv = cv2.cvtColor(strip, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(strip, cv2.COLOR_BGR2GRAY)
    local_bg = float(np.median(gray))
    neutral_px = (hsv[:, :, 1] < 80) & (hsv[:, :, 2] >= 128) & (gray >= min(220.0, local_bg + 20.0))
    k_sz = max(5, min(11, int(bh * 0.65) | 1))
    tophat = cv2.morphologyEx(gray, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_RECT, (k_sz, k_sz)))
    text_mask = (neutral_px & (tophat >= 20)).astype(np.uint8) * 255

    area_px = float(max(1, sw * sh))
    text_cnt = int(cv2.countNonZero(text_mask))
    text_ratio = float(text_cnt) / area_px
    # Distance labels ('1 m', '4 m', '47 m') stay compact (<=26% strip ink); huge bright regions are backpacks/walls
    if text_cnt < max(5, int(round(area_px * 0.025))) or text_ratio > 0.26:
      return False

    edge_cnt = int(cv2.countNonZero(cv2.Canny(gray, 60, 155)))
    if edge_cnt < max(5, int(round(area_px * 0.03))):
      return False

    n_c, _, stats, _ = cv2.connectedComponentsWithStats(text_mask, connectivity=8)
    glyph_comps = 0
    max_glyph_area = max(65, int(round(bw * bh * 0.30)))
    max_glyph_w = max(12, int(round(bw * 0.62)))
    max_glyph_h = bh
    min_gh = max(4, int(round(bh * 0.24)))
    tall_glyph = False
    for cid in range(1, n_c):
      c_area = int(stats[cid, cv2.CC_STAT_AREA])
      cw_c = int(stats[cid, cv2.CC_STAT_WIDTH])
      ch_c = int(stats[cid, cv2.CC_STAT_HEIGHT])
      if 3 <= c_area <= max_glyph_area and cw_c <= max_glyph_w and ch_c <= max_glyph_h:
        glyph_comps += 1
        if ch_c >= min_gh:
          tall_glyph = True
    return tall_glyph and glyph_comps >= 2

  def detect_above_head_player_slot(
    self,
    frame: np.ndarray,
    team_color: Optional[str]
  ) -> Tuple[Optional[int], Optional[Tuple[int, int, int, int]]]:
    """
    Detects the active spectated player's slot (1-4) inside the head corridor with:
    1) Right-side distance-text rejection ('Xm' filter -> teammate rejected)
    2) Sticky lock holding previous spectated player across multi-badge occlusion & 2/3 digit jitter
    3) Strict 4-frame switch + saturation/opacity & area tiebreaker.
    """
    if not team_color or self.hp_pipeline is None or frame is None or frame.size == 0:
      return self.active_player_slot, None

    fh, _ = frame.shape[:2]
    cx1, cy1, cx2, cy2 = self.hp_pipeline.get_head_corridor_pixel_box(frame)
    corr_bgr = frame[cy1:cy2, cx1:cx2]
    if corr_bgr.size == 0:
      return self.active_player_slot, None

    ch, cw = corr_bgr.shape[:2]
    corr_mid_x = cw * 0.5
    color_mask = BadgeColorEngine.mask_with_live_reference(corr_bgr, team_color, ref_hsv=self.spectated_ref_hsv)
    closed = cv2.morphologyEx(color_mask, cv2.MORPH_CLOSE, np.ones((3, 3), dtype=np.uint8))

    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_side = max(11, int(round(fh * 0.019)))
    max_side = max(36, int(round(fh * 0.054)))

    candidates: List[Dict[str, Any]] = []

    for cnt in contours:
      bx, by, bw, bh = cv2.boundingRect(cnt)
      if bw < min_side or bh < min_side or bw > max_side or bh > max_side:
        continue
      # Skip lower leg/shoe/pants zone at bottom of tall corridors when corridor extends near HUD bottom
      if ch >= 120 and by > int(round(ch * 0.72)):
        continue
      aspect = bw / float(max(1, bh))
      if not (0.58 <= aspect <= 1.25):
        continue
      if (bx <= 1 or (bx + bw) >= (cw - 1)) and aspect < 0.72:
        continue
      area = float(cv2.contourArea(cnt))
      if (area / float(bw * bh)) < 0.42:
        continue

      crop = corr_bgr[by:by + bh, bx:bx + bw]
      crop_mask = color_mask[by:by + bh, bx:bx + bw]
      fg_px = crop_mask > 0
      if int(np.count_nonzero(fg_px)) < max(8, int(bw * bh * 0.18)):
        continue

      chsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
      c_h = float(np.median(chsv[:, :, 0][fg_px]))
      c_s = float(np.median(chsv[:, :, 1][fg_px]))
      c_v = float(np.median(chsv[:, :, 2][fg_px]))
      sat_opacity = (c_s * 0.70 + c_v * 0.30)

      sim_weight = 1.0
      if self.spectated_ref_hsv is not None:
        rh, rs, rv = self.spectated_ref_hsv
        dh = min(abs(c_h - rh), 180.0 - abs(c_h - rh))
        bgr_dist = 0.0
        if self.spectated_ref_bgr is not None:
          c_bgr = np.median(crop[fg_px], axis=0)
          bgr_dist = float(np.linalg.norm(c_bgr - np.array(self.spectated_ref_bgr, dtype=np.float32))) / 441.67
        if rs >= 55.0:
          if dh > 18.0 or c_v < 95.0:
            continue
          sim_weight = max(0.25, 1.0 - (dh / 20.0) * 0.40 - (abs(c_v - rv) / 255.0) * 0.35 - bgr_dist * 0.45)
        else:
          if c_s > 85.0 or c_v < 90.0:
            continue
          sat_opacity = c_v
          sim_weight = max(0.30, 1.0 - (abs(c_v - rv) / 255.0) * 0.40 - bgr_dist * 0.40)

      head_h = bh if bh <= int(round(bw * 1.15)) else min(bh, max(bw, int(round(bw * 1.08))))
      digit_crop = crop[:head_h, :]
      mx = max(1, int(bw * 0.14))
      my = max(1, int(head_h * 0.14))
      interior = digit_crop[my:max(my + 2, head_h - my), mx:max(mx + 2, bw - mx)]
      if interior.size == 0:
        continue

      ihsv = cv2.cvtColor(interior, cv2.COLOR_BGR2HSV)
      white_px = (ihsv[:, :, 1] <= 85) & (ihsv[:, :, 2] >= 165)
      white_ratio = float(np.count_nonzero(white_px)) / float(max(1, interior.shape[0] * interior.shape[1]))
      gray_int = cv2.cvtColor(interior, cv2.COLOR_BGR2GRAY)
      contrast_delta = float(np.percentile(gray_int, 95) - np.percentile(gray_int, 15))
      if white_ratio < 0.035 and contrast_delta < 36.0:
        continue

      abs_x, abs_y = cx1 + bx, cy1 + by
      is_teammate = self._has_right_distance_text(frame, abs_x, abs_y, bw, bh)

      cx_center = bx + bw * 0.5
      center_offset = abs(cx_center - corr_mid_x) / max(1.0, corr_mid_x)
      area_norm = min(1.0, area / float(max(120, (min_side * 2) ** 2)))
      shape_prior = 1.0 if aspect <= 1.12 else 0.78
      candidates.append({
        'digit_crop': digit_crop,
        'abs_box': (abs_x, abs_y, abs_x + bw, abs_y + bh),
        'is_teammate': is_teammate,
        'sat_opacity': sat_opacity,
        'area': area,
        'area_norm': area_norm,
        'sim_weight': sim_weight,
        'shape_prior': shape_prior,
        'center_offset': center_offset,
      })

    # Classify all valid non-teammate badge candidates
    non_teammate_hits: List[Dict[str, Any]] = []
    for c in candidates:
      if c['is_teammate']:
        continue
      scores = self.kill_engine.classify_badge_number_scores(c['digit_crop'])
      top_digit = max(scores, key=scores.get)
      top_conf = float(scores[top_digit])
      if top_conf < 0.50:
        continue
      c['scores'] = scores
      c['digit'] = int(top_digit)
      c['top_conf'] = top_conf
      c['tie_score'] = (
        (c['sat_opacity'] / 255.0) * 2.0
        + c['area_norm'] * 0.80
        + top_conf * c['sim_weight'] * c['shape_prior'] * 0.45
        - 0.15 * min(1.0, c['center_offset'])
      )
      non_teammate_hits.append(c)

    # Rule 2: Sticky lock — retain locked player whenever their digit remains visible or head badge stays in place
    if self.active_player_slot is not None:
      locked_matches: List[Dict[str, Any]] = []
      for h in non_teammate_hits:
        locked_score = float(h['scores'].get(self.active_player_slot, -1.0))
        is_exact_digit = (h['digit'] == self.active_player_slot)
        # Prevent stationary/moving single-badge flip-flop (e.g. '1'<->'3' or '2'<->'3') on the same head badge
        is_same_head_box = False
        if self.active_player_box is not None:
          ax0, ay0, ax1, ay1 = self.active_player_box
          hx0, hy0, hx1, hy1 = h['abs_box']
          acx, acy = (ax0 + ax1) * 0.5, (ay0 + ay1) * 0.5
          hcx, hcy = (hx0 + hx1) * 0.5, (hy0 + hy1) * 0.5
          max_d = max(36.0, max(ax1 - ax0, hx1 - hx0) * 1.8)
          iw_o = max(0, min(ax1, hx1) - max(ax0, hx0))
          ih_o = max(0, min(ay1, hy1) - max(ay0, hy0))
          inter = float(iw_o * ih_o)
          union = float(max(1, (ax1 - ax0) * (ay1 - ay0) + (hx1 - hx0) * (hy1 - hy0) - inter))
          iou = inter / union
          near_box = ((acx - hcx) ** 2 + (acy - hcy) ** 2) <= (max_d ** 2)
          if (iou >= 0.30 and locked_score >= 0.22) or (
            near_box and (locked_score >= 0.60 or locked_score >= max(0.38, h['top_conf'] - 0.30))
          ):
            is_same_head_box = True
        if is_exact_digit or is_same_head_box:
          locked_matches.append(h)

      if locked_matches:
        best_locked = max(
          locked_matches,
          key=lambda h: (1 if h['digit'] == self.active_player_slot else 0, h['sat_opacity'], h['area'], h['top_conf'])
        )
        self.active_player_box = best_locked['abs_box']
        self.active_player_cand = None
        self.active_player_cand_count = 0
        return self.active_player_slot, best_locked['abs_box']

    # Rule 3: Previous slot absent (or marked teammate) -> pick highest saturation/opacity & area non-teammate
    detected_digit: Optional[int] = None
    best_abs_box: Optional[Tuple[int, int, int, int]] = None
    if non_teammate_hits:
      winner = max(non_teammate_hits, key=lambda h: h['tie_score'])
      detected_digit = int(winner['digit'])
      best_abs_box = winner['abs_box']

    if detected_digit is not None:
      if detected_digit == self.active_player_cand:
        self.active_player_cand_count += 1
      else:
        self.active_player_cand = detected_digit
        self.active_player_cand_count = 1
      if self.active_player_cand_count >= 4:
        self.active_player_slot = detected_digit
        self.active_player_box = best_abs_box
    else:
      self.active_player_cand = None
      self.active_player_cand_count = 0

    return self.active_player_slot, best_abs_box


  @staticmethod
  def _quantize_hp_sig_val(player_entry: Dict[str, Any]) -> int:
    """Quantizes ALIVE HP into 2-HP buckets to cut shimmer, keeping KNOCKED at exact 1-HP resolution."""
    st = str(player_entry.get('state', 'ALIVE')).upper()
    raw = float(player_entry.get('hp', 0.0)) * 2.0
    if st == 'DEAD' or raw <= 0.0:
      return 0
    if st == 'KNOCKED':
      return max(1, min(200, int(round(raw))))
    if raw >= 199.0:
      return 200
    return max(1, int(round(raw / 2.0)) * 2)

  def _ensure_hp_sync_worker(self):
    """Lazily initializes the 1-slot latest-only non-blocking HP HTTP sender."""
    if getattr(self, '_hp_sync_lock', None) is None:
      self._hp_sync_lock = threading.Lock()
    if getattr(self, '_hp_sync_event', None) is None:
      self._hp_sync_event = threading.Event()
    if not hasattr(self, '_hp_sync_pending'):
      self._hp_sync_pending = None
    t = getattr(self, '_hp_sync_thread', None)
    if t is None or not t.is_alive():
      t = threading.Thread(target=self._hp_sync_worker_loop, daemon=True)
      self._hp_sync_thread = t
      t.start()

  def _hp_sync_worker_loop(self):
    """Drains the latest coalesced HP payload without blocking _hp_worker_loop."""
    while getattr(self, 'running', False):
      self._hp_sync_event.wait(timeout=0.2)
      self._hp_sync_event.clear()
      while getattr(self, 'running', False):
        with self._hp_sync_lock:
          item = self._hp_sync_pending
          self._hp_sync_pending = None
        if item is None:
          break
        sync_body, color_changed, spectated_color = item
        try:
          resp_data = self._post_sync_fast(sync_body)
          if color_changed and spectated_color:
            t_lbl = (resp_data.get('spectatedTeamName') if resp_data else None) or spectated_color
            print(f"[MainStream:{self.stream_id}] Active Team -> {t_lbl} ({spectated_color}) | HP Filter Flushed", flush=True)
        except Exception:
          pass

  def _enqueue_hp_sync(
    self,
    sync_body: Dict[str, Any],
    color_changed: bool = False,
    spectated_color: Optional[str] = None
  ):
    """Coalesces outbound HP updates to a 1-slot latest-only buffer (never blocks sampling)."""
    self._ensure_hp_sync_worker()
    with self._hp_sync_lock:
      prev = self._hp_sync_pending
      merged_color_changed = bool(color_changed or (prev[1] if prev is not None else False))
      self._hp_sync_pending = (sync_body, merged_color_changed, spectated_color)
    self._hp_sync_event.set()

  def _hp_worker_loop(self):
    """Main Stream HP, Bottom-Left Badge Color, Above-Head Active Player, and 2-Slot Weapon tracker."""
    while self.running:
      self.hp_event.wait(timeout=0.05)
      self.hp_event.clear()
      if not self.running or self.hp_pipeline is None:
        continue
      frame = None
      with self.lock:
        if self.hp_frame is not None:
          frame = self.hp_frame
          self.hp_frame = None
        spectated_color = self.spectated_color
      if frame is None:
        continue
      try:
        self.hp_pipeline.check_and_reload_if_changed()
        slot_dimmed_flags = None
        if self.role == "spectator":
          self._refresh_roster_if_changed(force=False, push_server=False)
        detected_color, detected_hex, badge_slots = self.detect_bottom_left_team_color(frame)
        if len(badge_slots) == 4 and any(not bs.get('dimmed', True) for bs in badge_slots):
          slot_dimmed_flags = [bool(bs.get('dimmed', False)) for bs in badge_slots]
        with self.lock:
          self.spectated_badge_slots = badge_slots
          if detected_color is not None:
            if detected_color != self.spectated_color:
              self._reset_active_player_state()
            self.spectated_color = detected_color
            spectated_color = detected_color

        with self.hp_lock:
          hp_result = self.hp_pipeline.process_frame(
            frame,
            team_id=spectated_color,
            slot_dimmed_flags=slot_dimmed_flags
          )
        spectator_hp = self._build_spectator_hp(hp_result)
        prev_slot = self.active_player_slot
        active_slot, active_box = self.detect_above_head_player_slot(frame, spectated_color)

        effective_slot = active_slot
        if effective_slot is None and spectated_color is not None and spectator_hp is not None:
          alive_slots = [p for p in spectator_hp['players'] if str(p.get('state', 'ALIVE')).upper() != 'DEAD']
          non_knocked = [p for p in alive_slots if str(p.get('state', 'ALIVE')).upper() == 'ALIVE']
          prev_ok = next((p for p in alive_slots if prev_slot is not None and int(p['slot']) == int(prev_slot)), None)
          if len(alive_slots) == 1:
            effective_slot = int(alive_slots[0]['slot'])
          elif prev_ok is not None:
            effective_slot = int(prev_ok['slot'])
          elif non_knocked:
            effective_slot = int(non_knocked[0]['slot'])
          elif alive_slots:
            effective_slot = int(alive_slots[0]['slot'])
          else:
            effective_slot = 1

        last_eff = getattr(self, '_last_effective_slot', None)
        if effective_slot is not None and last_eff is not None and int(effective_slot) != int(last_eff):
          self._reset_gear_state()
        if effective_slot is not None:
          self._last_effective_slot = int(effective_slot)

        weapons_info = self.detect_weapon_slots(frame)
        helmet_level, vest_level = self.detect_armor_slots(frame)
        with self.lock:
          self.active_player_box = active_box
          self.active_player_helmet = helmet_level
          self.active_player_vest = vest_level
          self.latest_hp_result = hp_result
          self.latest_spectator_hp = spectator_hp

        now = time.time()
        if spectator_hp is not None:
          hp_sig = (
            spectated_color,
            effective_slot,
            helmet_level,
            vest_level,
            weapons_info.get('primary'),
            weapons_info.get('secondary'),
            weapons_info.get('activeSlot'),
            tuple((p['slot'], self._quantize_hp_sig_val(p), p['state'], p['isRed']) for p in spectator_hp['players'])
          )
          color_changed = (spectated_color is not None and spectated_color != self.last_synced_spectated_color)
          periodic_due = (spectated_color is not None and (now - self.last_hp_sync_time) >= self.sync_interval)
          if hp_sig != self.last_synced_hp_sig or color_changed or periodic_due:
            self.last_synced_hp_sig = hp_sig
            if spectated_color is not None:
              self.last_synced_spectated_color = spectated_color
            self.last_hp_sync_time = now
            sync_body: Dict[str, Any] = {
              'matchId': 'ffws-live-match',
              'streamId': self.stream_id,
              'spectatorHp': spectator_hp,
              'hpOnly': True
            }
            if spectated_color is not None:
              team_display, team_tag = resolve_team_identity(self.team_name_map, spectated_color, self.stream_id)
              team_logo = resolve_team_logo(self.team_name_map, spectated_color, self.stream_id)
              cfg_players = resolve_team_players(self.team_name_map, spectated_color, self.stream_id)
              spec_players_payload = [
                {
                  'slot': idx + 1,
                  'name': cfg_players[idx] if idx < len(cfg_players) else f"Player_{idx + 1}",
                }
                for idx in range(4)
              ]
              sync_body['spectatorTeamColor'] = spectated_color
              sync_body['spectatorTeam'] = {
                'colorName': spectated_color,
                'name': team_display,
                'clanTag': team_tag,
                'logo': team_logo or '',
                'color': self.color_engine.hex_map.get(spectated_color, '#00E5FF'),
                'isSpectated': True,
                'players': spec_players_payload,
              }
              if effective_slot is None:
                effective_slot = 1

              slot_idx = int(effective_slot) - 1
              slot_p = next((p for p in spectator_hp['players'] if int(p['slot']) == int(effective_slot)), None)
              slot_hp_pct = float(slot_p['hp']) if slot_p is not None else 0.0
              slot_state = str(slot_p['state']) if slot_p is not None else 'ALIVE'
              resolved_p_name = cfg_players[slot_idx] if 0 <= slot_idx < len(cfg_players) else f"Player_{int(effective_slot)}"
              sync_body['activePlayer'] = {
                'teamColor': spectated_color,
                'slot': int(effective_slot),
                'name': resolved_p_name,
                'hp': int(round(slot_hp_pct * 2.0)),
                'hpPct': round(slot_hp_pct, 1),
                'state': slot_state,
                'isRed': bool(slot_p.get('isRed', False)) if slot_p is not None else False,
                'weapons': weapons_info,
                **({'helmetLevel': int(helmet_level)} if helmet_level is not None else {}),
                **({'vestLevel': int(vest_level)} if vest_level is not None else {}),
              }
            self._enqueue_hp_sync(sync_body, color_changed=color_changed, spectated_color=spectated_color)
      except Exception:
        pass
