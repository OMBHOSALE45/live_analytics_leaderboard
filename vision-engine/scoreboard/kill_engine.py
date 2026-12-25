"""Per-row temporal kill state machine and digit OCR/template engine."""

import os
import cv2
import numpy as np
from collections import deque
from typing import Any, Dict, List, Optional, Tuple

class PlayerKillState:
  """
  Per-row temporal kill state machine:
  - Eliminates single-frame hallucinations (never locks on a single spike)
  - Fast confirmation for realistic +1 increments (~0.15-0.25s)
  - Strict verification for multi-kill jumps (+2..+4 or larger)
  - Self-healing downward correction if an initial reading was ever wrong
  """
  def __init__(self):
    self.confirmed_kills: int = 0
    self.initialized: bool = False
    self.recent_reads: deque = deque(maxlen=11)  # (val, weight, is_ocr)
    self.candidate_val: Optional[int] = None
    self.candidate_streak: int = 0
    self.candidate_ocr_confirmed: bool = False
    self.lower_val: Optional[int] = None
    self.lower_streak: int = 0
    self.lower_ocr_confirmed: bool = False
    self.last_raw: Optional[int] = None
    self.last_conf: float = 0.0

  def reset(self):
    self.confirmed_kills = 0
    self.initialized = False
    self.recent_reads.clear()
    self.candidate_val = None
    self.candidate_streak = 0
    self.candidate_ocr_confirmed = False
    self.lower_val = None
    self.lower_streak = 0
    self.lower_ocr_confirmed = False
    self.last_raw = None
    self.last_conf = 0.0

  def update(
    self,
    raw_val: Optional[int],
    conf: float,
    ocr_val: Optional[int] = None,
    ocr_conf: float = 0.0,
    row_alive: bool = True
  ) -> int:
    if raw_val is None and ocr_val is None:
      return self.confirmed_kills

    fused_val = raw_val
    fused_conf = conf
    ocr_agrees = False

    if ocr_val is not None and ocr_conf >= 0.72:
      if raw_val is None:
        fused_val = ocr_val
        fused_conf = ocr_conf
        ocr_agrees = True
      elif ocr_val == raw_val:
        fused_val = raw_val
        fused_conf = min(1.0, max(conf, ocr_conf) + 0.15)
        ocr_agrees = True
      else:
        if ocr_conf >= 0.90 and conf < 0.80:
          fused_val = ocr_val
          fused_conf = ocr_conf
          ocr_agrees = True
        elif conf >= 0.88 and ocr_conf < 0.82:
          fused_val = raw_val
          fused_conf = conf
        else:
          return self.confirmed_kills

    if fused_val is None or fused_val < 0 or fused_val > 45:
      return self.confirmed_kills

    # Reject weak noise reads unless OCR confirmed
    if not ocr_agrees and fused_conf < 0.48:
      return self.confirmed_kills

    self.last_raw = fused_val
    self.last_conf = fused_conf
    weight = 2.0 if ocr_agrees else max(0.5, fused_conf)
    self.recent_reads.append((fused_val, weight, ocr_agrees))

    if not self.initialized:
      scores: Dict[int, float] = {}
      counts: Dict[int, int] = {}
      has_ocr: Dict[int, bool] = {}
      for v, w, is_o in self.recent_reads:
        scores[v] = scores.get(v, 0.0) + w
        counts[v] = counts.get(v, 0) + 1
        if is_o:
          has_ocr[v] = True
      best_v = max(scores, key=scores.get)
      req_count = 3 if row_alive else 2
      if counts[best_v] >= req_count or (counts[best_v] >= 2 and (has_ocr.get(best_v, False) or fused_conf >= 0.65)):
        self.confirmed_kills = best_v
        self.initialized = True
        self.candidate_val = None
        self.candidate_streak = 0
        self.lower_val = None
        self.lower_streak = 0
      return self.confirmed_kills

    if fused_val == self.confirmed_kills:
      self.candidate_val = None
      self.candidate_streak = 0
      self.candidate_ocr_confirmed = False
      self.lower_val = None
      self.lower_streak = 0
      self.lower_ocr_confirmed = False
      return self.confirmed_kills

    if fused_val > self.confirmed_kills:
      # Dead rows read dimmed kills via template confidence (>=0.52) even without RapidOCR
      if not row_alive and not ocr_agrees and fused_conf < 0.52:
        return self.confirmed_kills

      self.lower_val = None
      self.lower_streak = 0
      self.lower_ocr_confirmed = False

      delta = fused_val - self.confirmed_kills
      if self.candidate_val == fused_val:
        self.candidate_streak += 1
        if ocr_agrees or fused_conf >= 0.72:
          self.candidate_ocr_confirmed = True
      else:
        self.candidate_val = fused_val
        self.candidate_streak = 1
        self.candidate_ocr_confirmed = (ocr_agrees or fused_conf >= 0.72)

      if not row_alive:
        needed = 2 if self.candidate_ocr_confirmed else 3
      elif delta == 1:
        needed = 2 if self.candidate_ocr_confirmed else 3
      elif delta <= 3:
        needed = 3 if self.candidate_ocr_confirmed else 5
      else:
        needed = 5 if self.candidate_ocr_confirmed else 10

      if self.candidate_streak >= needed:
        self.confirmed_kills = fused_val
        self.candidate_val = None
        self.candidate_streak = 0
        self.candidate_ocr_confirmed = False
      return self.confirmed_kills

    if fused_val < self.confirmed_kills:
      # Keep dead player's kills locked against noisy/dim dropouts, allowing correction only on sustained strong reads
      if not row_alive and self.confirmed_kills > 0 and not ocr_agrees and fused_conf < 0.62:
        return self.confirmed_kills
      self.candidate_val = None
      self.candidate_streak = 0
      self.candidate_ocr_confirmed = False

      if self.lower_val == fused_val:
        self.lower_streak += 1
        if ocr_agrees or fused_conf >= 0.72:
          self.lower_ocr_confirmed = True
      else:
        self.lower_val = fused_val
        self.lower_streak = 1
        self.lower_ocr_confirmed = (ocr_agrees or fused_conf >= 0.72)

      needed_down = 6 if (not row_alive and self.lower_ocr_confirmed) else (8 if self.lower_ocr_confirmed else 16)
      if self.lower_streak >= needed_down:
        self.confirmed_kills = fused_val
        self.lower_val = None
        self.lower_streak = 0
        self.lower_ocr_confirmed = False

    return self.confirmed_kills


class KillCountEngine:
  """
  Bulletproof Free Fire Scoreboard Kill Recognition Engine:
  1. Per-row dimming-invariant segmentation (works on bright alive AND dimmed dead rows).
  2. Padded vertical extraction + strict centroid ownership (zero digit clipping).
  3. High-chroma icon rejection (ignores orange spectator eye & left edge artifacts).
  4. Aspect-preserving Normalized Cross-Correlation against multi-style condensed templates
     + topological hole geometry + 6-zone ink profile (eliminates 4->0 and 3->8/9 confusions).
  5. Optional RapidOCR recognition-only verification on clean padded black-on-white crops.
  6. Per-row anti-poisoning temporal state machine with scoreboard-occlusion guard.
  """

  CANVAS_W = 28
  CANVAS_H = 36

  OCR_CHAR_MAP = {
    'O': '0', 'o': '0', 'D': '0', 'Q': '0',
    'I': '1', 'l': '1', 'i': '1', '|': '1', '!': '1', ']': '1', '[': '1',
    'Z': '2', 'z': '2',
    'S': '5', 's': '5',
    'G': '6', 'b': '6',
    'T': '7',
    'B': '8',
    'g': '9', 'q': '9',
  }

  def __init__(self, num_rows: int = 12, ocr_engine: Optional[Any] = None, template_dirs: Optional[List[str]] = None):
    self.num_rows = num_rows
    self.ocr = ocr_engine
    self.states: Dict[int, PlayerKillState] = {i: PlayerKillState() for i in range(num_rows)}
    self.template_bank: Dict[int, List[np.ndarray]] = {d: [] for d in range(10)}
    self.rr_cursor: int = 0
    self.frame_counter: int = 0
    self.last_valid_rows: int = 0
    self.last_valid_mask: List[bool] = [False] * num_rows
    self._build_template_bank(template_dirs or [])

  def reset(self):
    for st in self.states.values():
      st.reset()
    self.rr_cursor = 0
    self.frame_counter = 0
    self.last_valid_rows = 0
    self.last_valid_mask = [False] * self.num_rows

  @classmethod
  def _normalize_to_canvas(cls, mask_u8: np.ndarray) -> np.ndarray:
    h, w = mask_u8.shape[:2]
    if h == 0 or w == 0:
      return np.zeros((cls.CANVAS_H, cls.CANVAS_W), dtype=np.float32)

    target_h = cls.CANVAS_H - 4
    target_w = cls.CANVAS_W - 4
    scale = min(target_h / float(h), target_w / float(w))
    new_w = max(2, min(target_w, int(round(w * scale))))
    new_h = max(4, min(target_h, int(round(h * scale))))

    interp = cv2.INTER_AREA if scale < 1.0 else cv2.INTER_CUBIC
    resized = cv2.resize(mask_u8, (new_w, new_h), interpolation=interp)

    canvas = np.zeros((cls.CANVAS_H, cls.CANVAS_W), dtype=np.float32)
    x0 = (cls.CANVAS_W - new_w) // 2
    y0 = (cls.CANVAS_H - new_h) // 2
    canvas[y0:y0 + new_h, x0:x0 + new_w] = resized.astype(np.float32) / 255.0
    canvas = cv2.GaussianBlur(canvas, (3, 3), 0.7)
    return canvas

  def _draw_condensed_vector_digit(self, digit: int, variant: int = 0) -> np.ndarray:
    img = np.zeros((72, 48), dtype=np.uint8)
    t = 7 if variant == 0 else 6

    if digit == 0:
      cv2.ellipse(img, (24, 18), (13, 11), 0, 180, 360, 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (24, 54), (13, 11), 0, 0, 180, 255, t, cv2.LINE_AA)
      cv2.line(img, (11, 18), (11, 54), 255, t, cv2.LINE_AA)
      cv2.line(img, (37, 18), (37, 54), 255, t, cv2.LINE_AA)
    elif digit == 1:
      cv2.line(img, (26, 8), (26, 64), 255, t, cv2.LINE_AA)
      if variant == 0:
        cv2.line(img, (17, 17), (26, 8), 255, t - 1, cv2.LINE_AA)
      else:
        cv2.line(img, (16, 15), (26, 9), 255, t - 1, cv2.LINE_AA)
        cv2.line(img, (16, 64), (35, 64), 255, t - 1, cv2.LINE_AA)
    elif digit == 2:
      cv2.ellipse(img, (24, 20), (13, 12), 0, 195, 360, 255, t, cv2.LINE_AA)
      cv2.line(img, (37, 20), (37, 25), 255, t, cv2.LINE_AA)
      cv2.line(img, (37, 25), (11, 62), 255, t, cv2.LINE_AA)
      cv2.line(img, (11, 63), (38, 63), 255, t, cv2.LINE_AA)
    elif digit == 3:
      cv2.ellipse(img, (23, 19), (13, 11), 0, 200, 360, 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (23, 25), (13, 10), 0, 0, 90, 255, t, cv2.LINE_AA)
      cv2.line(img, (19, 35), (27, 35), 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (23, 47), (14, 11), 0, 270, 360, 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (23, 53), (14, 11), 0, 0, 165, 255, t, cv2.LINE_AA)
    elif digit == 4:
      if variant == 0:
        cv2.line(img, (32, 8), (32, 64), 255, t, cv2.LINE_AA)
        cv2.line(img, (31, 9), (9, 46), 255, t, cv2.LINE_AA)
        cv2.line(img, (9, 46), (39, 46), 255, t, cv2.LINE_AA)
      else:
        cv2.line(img, (12, 8), (12, 45), 255, t, cv2.LINE_AA)
        cv2.line(img, (12, 45), (38, 45), 255, t, cv2.LINE_AA)
        cv2.line(img, (32, 8), (32, 64), 255, t, cv2.LINE_AA)
    elif digit == 5:
      cv2.line(img, (12, 9), (37, 9), 255, t, cv2.LINE_AA)
      cv2.line(img, (12, 9), (12, 34), 255, t, cv2.LINE_AA)
      cv2.line(img, (12, 34), (27, 34), 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (24, 49), (13, 15), 0, 270, 360, 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (24, 51), (13, 13), 0, 0, 165, 255, t, cv2.LINE_AA)
    elif digit == 6:
      cv2.ellipse(img, (24, 20), (13, 12), 0, 180, 340, 255, t, cv2.LINE_AA)
      cv2.line(img, (11, 20), (11, 52), 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (24, 48), (13, 15), 0, 0, 360, 255, t, cv2.LINE_AA)
    elif digit == 7:
      cv2.line(img, (10, 9), (38, 9), 255, t, cv2.LINE_AA)
      cv2.line(img, (37, 10), (18, 64), 255, t, cv2.LINE_AA)
    elif digit == 8:
      cv2.ellipse(img, (24, 21), (12, 13), 0, 0, 360, 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (24, 49), (13, 15), 0, 0, 360, 255, t, cv2.LINE_AA)
    elif digit == 9:
      cv2.ellipse(img, (24, 24), (13, 15), 0, 0, 360, 255, t, cv2.LINE_AA)
      cv2.line(img, (37, 24), (37, 52), 255, t, cv2.LINE_AA)
      cv2.ellipse(img, (24, 52), (13, 12), 0, 0, 165, 255, t, cv2.LINE_AA)

    ys, xs = np.where(img > 40)
    if len(xs) == 0 or len(ys) == 0:
      return np.zeros((self.CANVAS_H, self.CANVAS_W), dtype=np.float32)
    crop = img[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return self._normalize_to_canvas(crop)

  def _render_opencv_font_digit(self, digit: int, font_face: int, thickness: int, condense_x: float = 0.72) -> np.ndarray:
    canvas = np.zeros((90, 90), dtype=np.uint8)
    cv2.putText(canvas, str(digit), (18, 68), font_face, 2.0, 255, thickness, cv2.LINE_AA)
    ys, xs = np.where(canvas > 40)
    if len(xs) == 0 or len(ys) == 0:
      return np.zeros((self.CANVAS_H, self.CANVAS_W), dtype=np.float32)
    crop = canvas[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    if condense_x < 0.99 and digit != 1:
      ch, cw = crop.shape[:2]
      new_cw = max(3, int(round(cw * condense_x)))
      crop = cv2.resize(crop, (new_cw, ch), interpolation=cv2.INTER_AREA)
    return self._normalize_to_canvas(crop)

  def _build_template_bank(self, candidate_dirs: List[str]):
    tpl_dir = None
    for cd in candidate_dirs:
      if os.path.isdir(cd) and os.path.exists(os.path.join(cd, 'tpl_0.png')):
        tpl_dir = cd
        break

    for d in range(10):
      if tpl_dir is not None:
        p = os.path.join(tpl_dir, f'tpl_{d}.png')
        if os.path.exists(p):
          img = cv2.imread(p, cv2.IMREAD_GRAYSCALE)
          if img is not None and img.size > 0:
            ys, xs = np.where(img > 90)
            if len(xs) > 0 and len(ys) > 0:
              crop = img[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
              self.template_bank[d].append(self._normalize_to_canvas(crop))

      self.template_bank[d].append(self._draw_condensed_vector_digit(d, variant=0))
      if d in (1, 4):
        self.template_bank[d].append(self._draw_condensed_vector_digit(d, variant=1))

      self.template_bank[d].append(self._render_opencv_font_digit(d, cv2.FONT_HERSHEY_SIMPLEX, 4, condense_x=0.72))
      self.template_bank[d].append(self._render_opencv_font_digit(d, cv2.FONT_HERSHEY_DUPLEX, 3, condense_x=0.74))

  def _structural_adjustments(self, bin_patch: np.ndarray, orig_w: int, orig_h: int) -> Dict[int, float]:
    adj = {d: 0.0 for d in range(10)}
    h, w = bin_patch.shape[:2]
    aspect = orig_w / float(max(1, orig_h))

    padded = cv2.copyMakeBorder(bin_patch, 2, 2, 2, 2, cv2.BORDER_CONSTANT, value=0)
    cnts, hier = cv2.findContours(padded, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)

    holes = []
    if hier is not None and len(cnts) > 1:
      patch_area = float(max(1, h * w))
      for idx in range(len(cnts)):
        if hier[0][idx][3] != -1:
          area = cv2.contourArea(cnts[idx])
          hx, hy, hw, hh = cv2.boundingRect(cnts[idx])
          if area >= max(6.0, 0.018 * patch_area) and hh >= max(3, int(0.10 * h)):
            cy_rel = ((hy - 2) + hh / 2.0) / float(max(1, h))
            h_rel = hh / float(max(1, h))
            holes.append((cy_rel, h_rel, area / patch_area))

    num_holes = len(holes)

    grid = (cv2.resize(bin_patch, (18, 24), interpolation=cv2.INTER_AREA) > 100).astype(np.float32)
    top_left = float(np.mean(grid[0:7, 0:7]))
    top_bar = float(np.mean(grid[0:5, 3:15]))
    mid_left = float(np.mean(grid[7:17, 0:6]))
    mid_right = float(np.mean(grid[7:17, 12:18]))
    bot_left = float(np.mean(grid[17:24, 0:7]))
    bot_bar = float(np.mean(grid[19:24, 3:15]))
    upper_left_gap = float(np.mean(grid[5:11, 0:5]))
    lower_left_gap = float(np.mean(grid[13:19, 0:5]))
    upper_right_gap = float(np.mean(grid[5:11, 13:18]))
    center_core = float(np.mean(grid[7:17, 6:12]))

    if aspect <= 0.42:
      adj[1] += 0.35
      for d in (0, 2, 3, 4, 5, 6, 8, 9):
        adj[d] -= 0.25
    elif aspect >= 0.56:
      adj[1] -= 0.30

    if num_holes == 0:
      for d in (1, 2, 3, 5, 7):
        adj[d] += 0.10
      adj[8] -= 0.28
      adj[0] -= 0.22
    elif num_holes == 1:
      cy_rel, h_rel, _ = holes[0]
      adj[8] -= 0.12
      adj[1] -= 0.25
      adj[2] -= 0.14
      adj[3] -= 0.18
      adj[5] -= 0.14
      adj[7] -= 0.20

      if h_rel >= 0.42 and 0.36 <= cy_rel <= 0.64:
        if bot_left >= 0.25 and top_left >= 0.25 and center_core <= 0.18:
          adj[0] += 0.28
        else:
          adj[0] -= 0.18

      if cy_rel <= 0.56:
        adj[6] -= 0.16
        if bot_left <= 0.16 and bot_bar <= 0.28:
          adj[4] += 0.28
          adj[0] -= 0.32
          adj[9] -= 0.10
        if top_bar >= 0.45 and top_left >= 0.28:
          adj[9] += 0.16
          adj[4] -= 0.08
      else:
        adj[6] += 0.24
        adj[9] -= 0.18
        adj[4] -= 0.22
        adj[0] -= 0.14
    elif num_holes >= 2:
      adj[8] += 0.28
      for d in (1, 2, 3, 4, 5, 7):
        adj[d] -= 0.22
      adj[0] -= 0.18

    if upper_left_gap <= 0.16 and lower_left_gap <= 0.16 and mid_right >= 0.38 and bot_bar >= 0.30 and bot_left >= 0.18:
      adj[3] += 0.20
      adj[8] -= 0.22
      adj[0] -= 0.24
      adj[6] -= 0.20
      adj[9] -= 0.14

    if bot_left <= 0.12 and mid_left <= 0.12 and center_core >= 0.45 and num_holes == 0:
      adj[1] += 0.24
      adj[3] -= 0.18

    if bot_left <= 0.14 and bot_bar <= 0.30:
      adj[4] += 0.16
      adj[0] -= 0.24
      adj[2] -= 0.20
      adj[3] -= 0.12
      adj[6] -= 0.22
      adj[8] -= 0.22

    if top_bar >= 0.48 and mid_left <= 0.14 and bot_bar <= 0.28 and num_holes == 0:
      adj[7] += 0.18
      adj[2] -= 0.14
      adj[3] -= 0.10

    if upper_right_gap <= 0.16 and bot_bar >= 0.35:
      adj[6] += 0.12
      adj[8] -= 0.10
      adj[0] -= 0.12

    return adj

  def classify_digit_patch(self, gray_patch: np.ndarray, bin_patch: np.ndarray, orig_w: int, orig_h: int) -> Tuple[int, float]:
    if bin_patch is None or bin_patch.size == 0:
      return 0, 0.0

    canvas_bin = self._normalize_to_canvas(bin_patch)
    if float(np.std(canvas_bin)) < 1e-4:
      return 0, 0.0

    g_min, g_max = float(gray_patch.min()), float(gray_patch.max())
    if g_max - g_min > 10.0:
      soft_u8 = np.clip((gray_patch.astype(np.float32) - g_min) * (255.0 / (g_max - g_min)), 0, 255).astype(np.uint8)
      canvas_soft = self._normalize_to_canvas(soft_u8)
      use_soft = float(np.std(canvas_soft)) >= 1e-4
    else:
      canvas_soft = canvas_bin
      use_soft = False

    struct_adj = self._structural_adjustments(bin_patch, orig_w, orig_h)
    best_scores: Dict[int, float] = {}

    for d, tpls in self.template_bank.items():
      max_ncc = -1.0
      for tpl in tpls:
        if float(np.std(tpl)) < 1e-4:
          continue
        res_b = cv2.matchTemplate(canvas_bin, tpl, cv2.TM_CCOEFF_NORMED)
        val_b = float(res_b[0, 0]) if np.isfinite(res_b[0, 0]) else -1.0
        if use_soft:
          res_s = cv2.matchTemplate(canvas_soft, tpl, cv2.TM_CCOEFF_NORMED)
          val_s = float(res_s[0, 0]) if np.isfinite(res_s[0, 0]) else val_b
          val = 0.65 * val_b + 0.35 * val_s
        else:
          val = val_b
        if val > max_ncc:
          max_ncc = val
      best_scores[d] = max_ncc + struct_adj[d]

    ranked = sorted(best_scores.items(), key=lambda kv: kv[1], reverse=True)
    best_d, best_s = ranked[0]
    second_s = ranked[1][1] if len(ranked) > 1 else -1.0

    margin = max(0.0, best_s - second_s)
    conf = float(np.clip(0.55 * max(0.0, best_s) + 0.90 * min(0.5, margin), 0.0, 1.0))
    return best_d, conf

  def classify_badge_number_scores(self, badge_bgr: Optional[np.ndarray]) -> Dict[int, float]:
    """
    Recognizes player badge number (1, 2, 3, or 4) inside a Slot-1 squad color badge crop.
    Handles both bright white digits on dark badges (Red/Blue/Brown) and dark black digits
    on bright badges (Yellow/Mint/Cyan/Gray). Returns normalized score per digit {1..4}.
    """
    zero_scores = {1: 0.0, 2: 0.0, 3: 0.0, 4: 0.0}
    if badge_bgr is None or badge_bgr.size == 0:
      return zero_scores

    bh, bw = badge_bgr.shape[:2]
    if bh < 8 or bw < 8:
      return zero_scores

    px0 = max(1, int(round(bw * 0.14)))
    px1 = max(px0 + 4, bw - px0)
    py0 = max(1, int(round(bh * 0.12)))
    py1 = max(py0 + 4, bh - py0)
    inner = badge_bgr[py0:py1, px0:px1]
    ih, iw = inner.shape[:2]
    if ih < 6 or iw < 6:
      return zero_scores

    up = cv2.resize(inner, (iw * 3, ih * 3), interpolation=cv2.INTER_CUBIC)
    gray = cv2.cvtColor(up, cv2.COLOR_BGR2GRAY).astype(np.float32)
    uh, uw = gray.shape[:2]

    # Sample outer ring to capture true badge fill luminance regardless of bright vs dark palette
    b_t = max(2, int(uh * 0.18))
    b_w = max(2, int(uw * 0.18))
    ring = np.concatenate([
      gray[:b_t, :].ravel(),
      gray[-b_t:, :].ravel(),
      gray[:, :b_w].ravel(),
      gray[:, -b_w:].ravel(),
    ])
    bg_luma = float(np.median(ring)) if ring.size > 0 else float(np.median(gray))

    cx0, cx1 = int(uw * 0.25), max(int(uw * 0.25) + 2, int(uw * 0.75))
    cy0, cy1 = int(uh * 0.22), max(int(uh * 0.22) + 2, int(uh * 0.78))
    center = gray[cy0:cy1, cx0:cx1]
    bright_delta = float(np.percentile(center, 90)) - bg_luma
    dark_delta = bg_luma - float(np.percentile(center, 10))

    if max(bright_delta, dark_delta) < 18.0:
      return zero_scores

    diff = np.clip(gray - bg_luma, 0.0, 255.0) if bright_delta >= dark_delta else np.clip(bg_luma - gray, 0.0, 255.0)
    d_max = float(diff.max())
    if d_max < 18.0:
      return zero_scores

    diff_u8 = np.clip(diff * (255.0 / d_max), 0, 255).astype(np.uint8)
    otsu_val, _ = cv2.threshold(diff_u8, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    use_t = max(45, min(140, int(round(otsu_val * 0.85))))
    _, thresh_bin = cv2.threshold(diff_u8, use_t, 255, cv2.THRESH_BINARY)

    n_lbl, labels, stats, centroids = cv2.connectedComponentsWithStats(thresh_bin, connectivity=8)
    min_area = max(8, int(uh * uw * 0.005))
    central_boxes = []
    merged_mask = np.zeros_like(thresh_bin)

    for lbl in range(1, n_lbl):
      x, y, cw, ch, area = [int(v) for v in stats[lbl]]
      if area < min_area or ch > int(uh * 0.94) or cw > int(uw * 0.90):
        continue
      cx_c, cy_c = centroids[lbl]
      # Keep strokes whose centroids fall cleanly inside the inner digit region
      if (0.14 * uw) <= cx_c <= (0.86 * uw) and (0.12 * uh) <= cy_c <= (0.88 * uh):
        central_boxes.append((x, y, cw, ch))
        merged_mask[labels == lbl] = 255

    if not central_boxes:
      return zero_scores

    x0 = min(b[0] for b in central_boxes)
    y0 = min(b[1] for b in central_boxes)
    x1 = max(b[0] + b[2] for b in central_boxes)
    y1 = max(b[1] + b[3] for b in central_boxes)
    bcw, bch = x1 - x0, y1 - y0
    if bch < max(6, int(uh * 0.28)) or bcw < 2:
      return zero_scores
    best_mask = merged_mask[y0:y1, x0:x1]
    bx, by = x0, y0
    canvas_bin = self._normalize_to_canvas(best_mask)
    if float(np.std(canvas_bin)) < 1e-4:
      return zero_scores

    soft_patch = diff_u8[by:by + bch, bx:bx + bcw]
    canvas_soft = self._normalize_to_canvas(soft_patch)
    use_soft = float(np.std(canvas_soft)) >= 1e-4
    struct_adj = self._structural_adjustments(best_mask, bcw, bch)

    aspect = bcw / float(max(1, bch))
    aspect_adj = {1: 0.0, 2: 0.0, 3: 0.0, 4: 0.0}
    if aspect <= 0.46:
      aspect_adj[1] = 0.22
      aspect_adj[2] = -0.10
      aspect_adj[3] = -0.10
      aspect_adj[4] = -0.14
    elif aspect >= 0.58:
      aspect_adj[1] = -0.14

    scores: Dict[int, float] = {}
    for d in (1, 2, 3, 4):
      max_ncc = -1.0
      for tpl in self.template_bank.get(d, []):
        if float(np.std(tpl)) < 1e-4:
          continue
        res_b = cv2.matchTemplate(canvas_bin, tpl, cv2.TM_CCOEFF_NORMED)
        val_b = float(res_b[0, 0]) if np.isfinite(res_b[0, 0]) else -1.0
        if use_soft:
          res_s = cv2.matchTemplate(canvas_soft, tpl, cv2.TM_CCOEFF_NORMED)
          val_s = float(res_s[0, 0]) if np.isfinite(res_s[0, 0]) else val_b
          val = 0.65 * val_b + 0.35 * val_s
        else:
          val = val_b
        if val > max_ncc:
          max_ncc = val
      scores[d] = max_ncc + struct_adj.get(d, 0.0) + aspect_adj[d]

    return scores

  def _ocr_verify_cluster(self, clean_bin_cluster: np.ndarray) -> Tuple[Optional[int], float]:
    if self.ocr is None or clean_bin_cluster is None or clean_bin_cluster.size == 0:
      return None, 0.0

    ch, cw = clean_bin_cluster.shape[:2]
    if ch < 4 or cw < 2:
      return None, 0.0

    target_h = 36
    target_w = max(8, int(round(cw * (target_h / float(ch)))))
    fg = cv2.resize(clean_bin_cluster, (target_w, target_h), interpolation=cv2.INTER_CUBIC)
    inv = 255 - fg
    padded = cv2.copyMakeBorder(inv, 18, 18, 22, 22, cv2.BORDER_CONSTANT, value=255)
    padded_bgr = cv2.cvtColor(padded, cv2.COLOR_GRAY2BGR)

    res = None
    try:
      res, _ = self.ocr(padded_bgr, use_det=False, use_cls=False, use_rec=True)
    except TypeError:
      try:
        res, _ = self.ocr(padded_bgr)
      except Exception:
        return None, 0.0
    except Exception:
      return None, 0.0

    if not res:
      return None, 0.0

    raw_txt = ""
    score = 0.0
    first = res[0]
    if isinstance(first, (list, tuple)):
      if len(first) == 2 and isinstance(first[0], str):
        raw_txt, score = first[0], float(first[1])
      elif len(first) >= 3 and isinstance(first[1], str):
        raw_txt, score = first[1], float(first[2])

    cleaned = ""
    for ch_c in raw_txt.strip():
      if ch_c.isdigit():
        cleaned += ch_c
      elif ch_c in self.OCR_CHAR_MAP:
        cleaned += self.OCR_CHAR_MAP[ch_c]

    if not cleaned or len(cleaned) > 2:
      return None, 0.0

    val = int(cleaned)
    if val < 0 or val > 45:
      return None, 0.0
    return val, score

  def _extract_row_observation(
    self,
    frame: np.ndarray,
    s2_coords: Tuple[int, int, int, int],
    row_idx: int,
    row_alive: bool = True,
    row_bounds_abs: Optional[Tuple[int, int]] = None
  ) -> Tuple[Optional[int], float, Optional[np.ndarray]]:
    fh, fw = frame.shape[:2]
    sx0, sy0, sx1, sy1 = s2_coords
    sx0 = max(0, min(fw - 1, sx0))
    sx1 = max(sx0 + 2, min(fw, sx1))
    sy0 = max(0, min(fh - 1, sy0))
    sy1 = max(sy0 + max(1, self.num_rows), min(fh, sy1))

    if row_bounds_abs is not None:
      own_y0, own_y1 = float(row_bounds_abs[0]), float(row_bounds_abs[1])
      row_h = max(8.0, own_y1 - own_y0)
    else:
      s2_h = sy1 - sy0
      row_h = s2_h / float(max(1, self.num_rows))
      own_y0 = sy0 + row_idx * row_h
      own_y1 = sy0 + (row_idx + 1) * row_h
    s2_w = sx1 - sx0

    pad_y = max(3, int(round(row_h * 0.20)))
    ext_y0 = max(0, int(np.floor(own_y0)) - pad_y)
    ext_y1 = min(fh, int(np.ceil(own_y1)) + pad_y)

    row_bgr = frame[ext_y0:ext_y1, sx0:sx1]
    if row_bgr.size == 0:
      return None, 0.0, None

    scale = 3
    up_bgr = cv2.resize(row_bgr, (s2_w * scale, (ext_y1 - ext_y0) * scale), interpolation=cv2.INTER_CUBIC)
    up_gray = cv2.cvtColor(up_bgr, cv2.COLOR_BGR2GRAY)
    up_hsv = cv2.cvtColor(up_bgr, cv2.COLOR_BGR2HSV)

    bg_val = float(np.percentile(up_gray, 25))
    sat = up_hsv[:, :, 1]
    colored_icon_mask = (sat > 90)
    clean_gray = up_gray.copy()
    clean_gray[colored_icon_mask] = int(bg_val)

    rel_own_y0 = (own_y0 - ext_y0) * scale
    rel_own_y1 = (own_y1 - ext_y0) * scale
    iy0 = max(0, int(round(rel_own_y0)))
    iy1 = min(clean_gray.shape[0], int(round(rel_own_y1)))
    core_gray = clean_gray[iy0:iy1, :]
    if core_gray.size == 0:
      return None, 0.0, None

    local_bg = float(np.percentile(core_gray, 25))
    local_fg = float(np.percentile(core_gray, 98.5))
    contrast = local_fg - local_bg
    min_contrast = 16.0 if not row_alive else 20.0
    if contrast < min_contrast:
      return None, 0.0, None

    thr_ratio = 0.46 if row_alive else 0.40
    thr_val = local_bg + thr_ratio * contrast
    thr_val = max(local_bg + 12.0, min(local_fg - 8.0, thr_val))
    bin_mask = (clean_gray >= thr_val).astype(np.uint8) * 255

    cnts, _ = cv2.findContours(bin_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    up_row_h = row_h * scale
    up_w = s2_w * scale

    min_h = max(8.0, 0.34 * up_row_h)
    max_h = 0.88 * up_row_h
    min_w = max(4.0, 0.06 * up_row_h)
    max_w = 0.78 * up_row_h

    candidates = []
    for c in cnts:
      bx, by, bw, bh = cv2.boundingRect(c)
      if bh < min_h or bh > max_h or bw < min_w or bw > max_w:
        continue
      ar = bh / float(max(1, bw))
      if ar < 0.95 or ar > 6.5:
        continue
      cy = by + bh * 0.5
      if cy < rel_own_y0 or cy >= rel_own_y1:
        continue
      if (bx <= 1 or (bx + bw) >= up_w - 1) and bw < 0.18 * up_row_h:
        continue
      # Reject left-side diamond-skull icon fragments when Slot 2 spans both icon and digit
      if up_w > 1.35 * up_row_h and (bx + bw * 0.5) < 0.34 * up_w:
        continue
      fill = cv2.contourArea(c) / float(max(1, bw * bh))
      if fill < 0.14:
        continue
      candidates.append((bx, by, bw, bh))

    if not candidates:
      return None, 0.0, None

    # Drop clipped skull/border blobs flush against left/right Slot 2 edges when clean interior digits exist
    interior = [b for b in candidates if b[0] > 2 and (b[0] + b[2]) < (up_w - 2)]
    if interior:
      candidates = interior

    candidates.sort(key=lambda b: b[0])

    while len(candidates) > 1:
      b0 = candidates[0]
      b1 = candidates[1]
      gap = b1[0] - (b0[0] + b0[2])
      # Any left-half blob separated by >=0.20*row_h is a skull icon (real 2-digit gaps are <0.16*row_h)
      if gap > 0.45 * up_row_h or ((b0[0] + b0[2] * 0.5) < 0.54 * up_w and gap >= 0.20 * up_row_h):
        candidates.pop(0)
      else:
        break

    # Reject standalone wide diamond-skull icon when only 1 blob exists in a wide Slot 2 crop
    if len(candidates) == 1:
      bx, by, bw, bh = candidates[0]
      if up_w > 1.15 * up_row_h and (bx + bw * 0.5) < 0.44 * up_w and (bh / float(max(1, bw))) < 1.24:
        return None, 0.0, None

    if len(candidates) > 2:
      candidates = candidates[-2:]

    if len(candidates) == 2:
      b0, b1 = candidates[0], candidates[1]
      gap = b1[0] - (b0[0] + b0[2])
      h_ratio = min(b0[3], b1[3]) / float(max(b0[3], b1[3]))
      if gap > 0.45 * up_row_h or h_ratio < 0.72:
        center_x = up_w * 0.55
        candidates = [min(candidates, key=lambda b: abs((b[0] + b[2] * 0.5) - center_x))]

    digits = []
    confs = []
    for bx, by, bw, bh in candidates:
      g_patch = clean_gray[by:by + bh, bx:bx + bw]
      b_patch = bin_mask[by:by + bh, bx:bx + bw]
      d, c_score = self.classify_digit_patch(g_patch, b_patch, bw, bh)
      digits.append(d)
      confs.append(c_score)

    if not digits:
      return None, 0.0, None

    detected_val = int("".join(str(d) for d in digits))
    min_conf = float(min(confs))
    if min_conf < 0.48:
      return None, 0.0, None

    cx0 = min(b[0] for b in candidates)
    cy0 = min(b[1] for b in candidates)
    cx1 = max(b[0] + b[2] for b in candidates)
    cy1 = max(b[1] + b[3] for b in candidates)
    cluster_mask = bin_mask[cy0:cy1, cx0:cx1]

    return detected_val, min_conf, cluster_mask

  def process_frame(
    self,
    frame: np.ndarray,
    s2_coords: Tuple[int, int, int, int],
    alive_flags: Optional[List[bool]] = None,
    row_y_ranges: Optional[List[Tuple[int, int]]] = None
  ) -> List[Dict[str, Any]]:
    self.frame_counter += 1
    total_rows = len(row_y_ranges) if row_y_ranges is not None else self.num_rows
    for idx in range(total_rows):
      if idx not in self.states:
        self.states[idx] = PlayerKillState()

    observations = []
    valid_rows = 0

    for i in range(total_rows):
      row_alive = alive_flags[i] if (alive_flags is not None and i < len(alive_flags)) else True
      rb = row_y_ranges[i] if row_y_ranges is not None else None
      raw_val, conf, cluster_mask = self._extract_row_observation(
        frame, s2_coords, i, row_alive=row_alive, row_bounds_abs=rb
      )
      observations.append((raw_val, conf, cluster_mask))
      if raw_val is not None:
        valid_rows += 1

    self.last_valid_rows = valid_rows
    self.last_valid_mask = [obs[0] is not None for obs in observations]
    min_valid_gate = max(2, min(4, total_rows // 2)) if total_rows > 0 else 4
    if valid_rows < min_valid_gate:
      return [
        {
          'kills': self.states[i].confirmed_kills,
          'raw': None,
          'conf': 0.0,
          'locked': self.states[i].initialized
        }
        for i in range(total_rows)
      ]

    ocr_budget = 2 if self.ocr is not None else 0
    ocr_targets = set()

    if ocr_budget > 0:
      for i in range(total_rows):
        raw_val, conf, cluster_mask = observations[i]
        if raw_val is None or cluster_mask is None:
          continue
        st = self.states[i]
        needs_check = (
          (not st.initialized and raw_val > 0) or
          (st.initialized and raw_val != st.confirmed_kills) or
          (conf < 0.68)
        )
        if needs_check:
          ocr_targets.add(i)
          if len(ocr_targets) >= ocr_budget:
            break

      if len(ocr_targets) < ocr_budget and total_rows > 0:
        for _ in range(total_rows):
          idx = self.rr_cursor % total_rows
          self.rr_cursor += 1
          if idx not in ocr_targets and observations[idx][2] is not None:
            ocr_targets.add(idx)
            if len(ocr_targets) >= ocr_budget:
              break

    results = []
    for i in range(total_rows):
      row_alive = alive_flags[i] if (alive_flags is not None and i < len(alive_flags)) else True
      raw_val, conf, cluster_mask = observations[i]
      ocr_val, ocr_conf = None, 0.0
      if i in ocr_targets and cluster_mask is not None:
        ocr_val, ocr_conf = self._ocr_verify_cluster(cluster_mask)

      confirmed = self.states[i].update(raw_val, conf, ocr_val=ocr_val, ocr_conf=ocr_conf, row_alive=row_alive)
      results.append({
        'kills': confirmed,
        'raw': raw_val,
        'conf': conf,
        'locked': self.states[i].initialized
      })

    return results
