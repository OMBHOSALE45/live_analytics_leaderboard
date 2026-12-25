"""Esports 12-team badge color classification and temporal lock engine."""

import cv2
import numpy as np
from collections import Counter, deque
from typing import Dict, Optional, Tuple

"""Badge colour engine"""
class BadgeColorEngine:
  """
  Esports Badge Color Classifier:
  - 12-color Free Fire esports leaderboard palette in exact sequence:
    GRAY, COBALT BLUE, RED, PINK, PURPLE, BLUE, CYAN, MINT GREEN, GREEN, YELLOW, ORANGE, BROWN
  - Strict chroma + RGB-spread + brightness gating separates COBALT BLUE vs BLUE,
    ORANGE vs BROWN vs YELLOW, and MINT GREEN vs CYAN vs GREEN.
  - Dead / eliminated players are strictly categorized as DIMMED (#555555) unless hue recovery is enabled.
  """

  # Canonical Free Fire 12-team esports tournament palette (exact leaderboard sequence)
  CANONICAL_COLORS = (
    "GRAY", "COBALT BLUE", "RED", "PINK", "PURPLE", "BLUE",
    "CYAN", "MINT GREEN", "GREEN", "YELLOW", "ORANGE", "BROWN"
  )

  PALETTE_HEX = {
    "GRAY":        "#A49696",
    "COBALT BLUE": "#214997",
    "RED":         "#B90101",
    "PINK":        "#FD01AD",
    "PURPLE":      "#7A2AC3",
    "BLUE":        "#0056FE",
    "CYAN":        "#109BB6",
    "MINT GREEN":  "#01D9A0",
    "GREEN":       "#009D00",
    "YELLOW":      "#D6D602",
    "ORANGE":      "#FD6000",
    "BROWN":       "#946401",
    "DIMMED":      "#555555",
  }

  # OpenCV HSV bounds [H 0-180, S 0-255, V 0-255] per active team color for above-head badge masking
  PALETTE_HSV_RANGES = {
    "RED":         [((170, 90, 60), (180, 255, 255)), ((0, 90, 60), (8, 255, 255))],
    "ORANGE":      [((7, 110, 120), (19, 255, 255))],
    "BROWN":       [((8, 70, 45), (22, 230, 185))],
    "YELLOW":      [((21, 95, 110), (44, 255, 255))],
    "GREEN":       [((43, 85, 55), (71, 255, 255))],
    "MINT GREEN":  [((70, 75, 70), (89, 255, 255))],
    "CYAN":        [((88, 80, 70), (102, 255, 255))],
    "COBALT BLUE": [((101, 80, 55), (124, 255, 220))],
    "BLUE":        [((101, 110, 110), (124, 255, 255))],
    "PURPLE":      [((123, 70, 60), (149, 255, 255))],
    "PINK":        [((148, 80, 75), (171, 255, 255))],
    "GRAY":        [((0, 0, 105), (180, 65, 235))],
  }

  @classmethod
  def mask_for_team_color(cls, bgr_img: np.ndarray, team_color: str) -> np.ndarray:
    """Returns a binary mask of pixels inside bgr_img matching the single active team_color."""
    if bgr_img is None or bgr_img.size == 0:
      return np.zeros((1, 1), dtype=np.uint8)
    ranges = cls.PALETTE_HSV_RANGES.get(str(team_color or "").strip().upper())
    if not ranges:
      return np.zeros(bgr_img.shape[:2], dtype=np.uint8)
    hsv = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2HSV)
    mask = np.zeros(bgr_img.shape[:2], dtype=np.uint8)
    for lower, upper in ranges:
      m = cv2.inRange(hsv, np.array(lower, dtype=np.uint8), np.array(upper, dtype=np.uint8))
      mask = cv2.bitwise_or(mask, m)
    return mask

  @classmethod
  def mask_with_live_reference(
    cls,
    bgr_img: np.ndarray,
    team_color: str,
    ref_hsv: Optional[Tuple[float, float, float]] = None
  ) -> np.ndarray:
    """Masks pixels matching team_color using both palette bounds and live bottom-left HUD HSV sample."""
    base_mask = cls.mask_for_team_color(bgr_img, team_color)
    if ref_hsv is None or bgr_img is None or bgr_img.size == 0:
      return base_mask
    hsv = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2HSV)
    rh, rs, rv = ref_hsv
    if rs < 55.0:
      live_mask = cv2.inRange(
        hsv,
        np.array([0, 0, max(55, int(rv - 75))], dtype=np.uint8),
        np.array([180, 75, min(255, int(rv + 75))], dtype=np.uint8)
      )
      return cv2.bitwise_or(base_mask, live_mask)

    s_min = max(62, int(rs * 0.56))
    s_max = min(255, int(rs + 100))
    v_min = max(68, int(rv * 0.55))
    h_lo = int(round(rh)) - 10
    h_hi = int(round(rh)) + 10
    if h_lo < 0:
      m1 = cv2.inRange(hsv, np.array([180 + h_lo, s_min, v_min], dtype=np.uint8), np.array([180, s_max, 255], dtype=np.uint8))
      m2 = cv2.inRange(hsv, np.array([0, s_min, v_min], dtype=np.uint8), np.array([h_hi, s_max, 255], dtype=np.uint8))
      live_mask = cv2.bitwise_or(m1, m2)
    elif h_hi > 180:
      m1 = cv2.inRange(hsv, np.array([h_lo, s_min, v_min], dtype=np.uint8), np.array([180, s_max, 255], dtype=np.uint8))
      m2 = cv2.inRange(hsv, np.array([0, s_min, v_min], dtype=np.uint8), np.array([h_hi - 180, s_max, 255], dtype=np.uint8))
      live_mask = cv2.bitwise_or(m1, m2)
    else:
      live_mask = cv2.inRange(hsv, np.array([h_lo, s_min, v_min], dtype=np.uint8), np.array([h_hi, s_max, 255], dtype=np.uint8))
    return cv2.bitwise_or(base_mask, live_mask)

  def __init__(self, vote_window: int = 7, lock_threshold: int = 3):
    self.hex_map = self.PALETTE_HEX
    self.vote_window = vote_window
    self.lock_threshold = lock_threshold
    self.slot_votes: Dict[int, deque] = {}
    self.slot_locked: Dict[int, Tuple[str, str]] = {}

  @staticmethod
  def hex_to_bgr(hex_str: str) -> Tuple[int, int, int]:
    hx = hex_str.lstrip("#")
    if len(hx) < 6:
      return (85, 85, 85)
    return (int(hx[4:6], 16), int(hx[2:4], 16), int(hx[0:2], 16))

  def reset_cache(self):
    """Call this when recalibrating slots, scrolling, or starting a new match."""
    self.slot_votes.clear()
    self.slot_locked.clear()

  def estimate_hud_background_lab(self, slot1_bgr: np.ndarray) -> np.ndarray:
    if slot1_bgr is None or slot1_bgr.size == 0:
      return np.array([30.0, 0.0, 0.0], dtype=np.float32)
    lab = cv2.cvtColor(slot1_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    flat = lab.reshape(-1, 3)
    return np.median(flat, axis=0)

  @staticmethod
  def _crop_badge_interior(badge_bgr: np.ndarray) -> np.ndarray:
    """Trims outer borders to reject row dividers, highlights, and edge overlay bleed."""
    if badge_bgr is None or badge_bgr.size == 0:
      return badge_bgr
    bh, bw = badge_bgr.shape[:2]
    mx = max(2, int(bw * 0.22)) if bw >= 12 else 0
    my = max(1, int(bh * 0.15)) if bh >= 10 else 0
    inner = badge_bgr[my:bh - my, mx:bw - mx]
    return inner if inner.size > 0 else badge_bgr

  @classmethod
  def measure_badge_chroma(cls, badge_bgr: np.ndarray) -> Tuple[float, float, float]:
    """
    Measures chromatic strength of a badge interior.
    Returns: (vibrant_ratio, median_sat_of_bright, median_rgb_spread_of_bright)
    """
    if badge_bgr is None or badge_bgr.size == 0:
      return 0.0, 0.0, 0.0

    inner = cls._crop_badge_interior(badge_bgr)
    hsv = cv2.cvtColor(inner, cv2.COLOR_BGR2HSV)
    sat = hsv[:, :, 1].astype(np.float32)
    val = hsv[:, :, 2].astype(np.float32)

    b_ch = inner[:, :, 0].astype(np.int16)
    g_ch = inner[:, :, 1].astype(np.int16)
    r_ch = inner[:, :, 2].astype(np.int16)
    spread = (np.maximum(np.maximum(b_ch, g_ch), r_ch) - np.minimum(np.minimum(b_ch, g_ch), r_ch)).astype(np.float32)

    vibrant = (sat >= 105.0) & (val >= 65.0) & (spread >= 42.0)
    total_px = float(max(1, inner.shape[0] * inner.shape[1]))
    vibrant_ratio = float(np.count_nonzero(vibrant)) / total_px

    bright = val >= 75.0
    if np.any(bright):
      med_sat = float(np.median(sat[bright]))
      med_spread = float(np.median(spread[bright]))
    else:
      med_sat = 0.0
      med_spread = 0.0

    return vibrant_ratio, med_sat, med_spread

  @staticmethod
  def _classify_hue_to_palette(
    med_hue: int,
    med_sat: float,
    med_val: float,
    med_spread: float,
    is_alive: bool = True
  ) -> str:
    """
    Maps median HSV + RGB spread metrics of vibrant badge pixels to the exact 12-color palette.
    Separates COBALT BLUE (V~151, spread~118) vs BLUE (V~254, spread~254) at H~220,
    and ORANGE (H~22, V~253) vs BROWN (H~40, V~148) vs YELLOW (H~60, V~214).
    """
    if is_alive and (med_sat < 85.0 or med_spread < 38.0):
      return "GRAY"

    if med_hue >= 340 or med_hue <= 14:
      return "RED"
    elif 15 <= med_hue <= 51:
      if is_alive:
        if med_hue <= 30 and med_val >= 165:
          return "ORANGE"
        if med_val < 185 or (med_hue >= 31 and med_val < 205):
          return "BROWN"
        return "ORANGE" if med_hue <= 36 else "YELLOW"
      else:
        return "ORANGE" if med_hue <= 30 and med_val >= 105 else "BROWN"
    elif 52 <= med_hue <= 85:
      return "YELLOW"
    elif 86 <= med_hue <= 140:
      return "GREEN"
    elif 141 <= med_hue <= 176:
      return "MINT GREEN"
    elif 177 <= med_hue <= 203:
      return "CYAN"
    elif 204 <= med_hue <= 246:
      if is_alive:
        return "COBALT BLUE" if (med_val + med_spread) < 390.0 else "BLUE"
      else:
        return "COBALT BLUE" if (med_val + med_spread) < 215.0 else "BLUE"
    elif 247 <= med_hue <= 296:
      return "PURPLE"
    elif 297 <= med_hue <= 339:
      return "PINK"
    return "RED"

  def extract_row_color(
    self,
    badge_bgr: np.ndarray,
    bg_lab: Optional[np.ndarray],
    slot_idx: int,
    is_alive: bool = True,
    allow_dimmed_hue: bool = False,
    use_vote: bool = True,
    debug: bool = False
  ) -> Tuple[str, str]:
    """
    Extracts foreground badge color for a single row.
    - Recover muted team colors on dead rows when allow_dimmed_hue=True.
    - Separates GRAY (#A49696) from dark empty/header gaps ('DIMMED').
    """
    if badge_bgr is None or badge_bgr.size == 0:
      return "DIMMED", "#555555"
    if not is_alive and not allow_dimmed_hue:
      return "DIMMED", "#555555"

    inner = self._crop_badge_interior(badge_bgr)
    hsv = cv2.cvtColor(inner, cv2.COLOR_BGR2HSV)
    sat = hsv[:, :, 1]
    val = hsv[:, :, 2]
    hue = hsv[:, :, 0].astype(np.int32) * 2

    b_ch = inner[:, :, 0].astype(np.int16)
    g_ch = inner[:, :, 1].astype(np.int16)
    r_ch = inner[:, :, 2].astype(np.int16)
    spread = np.maximum(np.maximum(b_ch, g_ch), r_ch) - np.minimum(np.minimum(b_ch, g_ch), r_ch)

    total_px = max(1, inner.shape[0] * inner.shape[1])
    if is_alive:
      vibrant = (sat >= 85) & (val >= 55) & (spread >= 32)
      min_ratio = 0.15
    else:
      # Eliminated badges retain hue/saturation while luminance drops ~45%
      vibrant = (sat >= 65) & (val >= 35) & (spread >= 20)
      min_ratio = 0.14

    fg_count = int(np.count_nonzero(vibrant))
    fg_ratio = fg_count / float(total_px)

    if fg_count < 8 or fg_ratio < min_ratio:
      val_p75 = float(np.percentile(val, 75))
      min_gray_v = 85.0 if is_alive else 56.0
      if val_p75 < min_gray_v:
        return "DIMMED", "#555555"
      raw_name = "GRAY"
    else:
      med_hue = int(np.median(hue[vibrant]))
      med_sat = float(np.median(sat[vibrant]))
      med_val = float(np.median(val[vibrant]))
      med_spread = float(np.median(spread[vibrant]))
      raw_name = self._classify_hue_to_palette(med_hue, med_sat, med_val, med_spread, is_alive=is_alive)

    if not use_vote or not is_alive:
      return raw_name, self.hex_map.get(raw_name, "#555555")

    buf = self.slot_votes.setdefault(slot_idx, deque(maxlen=self.vote_window))
    buf.append(raw_name)
    winner, count = Counter(buf).most_common(1)[0]
    if count >= self.lock_threshold:
      self.slot_locked[slot_idx] = (winner, self.hex_map[winner])
    return winner, self.hex_map[winner]
