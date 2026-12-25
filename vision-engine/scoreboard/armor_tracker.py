"""Helmet and vest level classification mixin for ThreadedScoreboardDetector."""

import cv2
import numpy as np
from typing import List, Optional, Tuple


class ArmorTrackerMixin:
  """Detects active player helmet/vest slots and levels from HUD armor crops."""

  @staticmethod
  def _count_corner_white_lines(crop_bgr: np.ndarray, max_level: int = 5) -> Optional[int]:
    """Counts 1-5 bright white level lines inside the bottom-right corner badge of an armor icon."""
    ch, cw = crop_bgr.shape[:2]
    if ch < 14 or cw < 14:
      return None
    corner = crop_bgr[int(ch * 0.44):, int(cw * 0.44):]
    if corner.size == 0:
      return None
    up = cv2.resize(corner, (64, 64), interpolation=cv2.INTER_CUBIC)
    gray = cv2.cvtColor(up, cv2.COLOR_BGR2GRAY)
    # Require a dark/shaded corner backdrop and crisp bright white strokes (avoids flat terrain false hits)
    if float(np.percentile(gray, 25)) > 155.0:
      return None
    tophat = cv2.morphologyEx(gray, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_RECT, (15, 15)))
    th_max = int(np.max(tophat))
    if th_max < 28:
      return None
    hsv_up = cv2.cvtColor(up, cv2.COLOR_BGR2HSV)
    stroke_mask = (
      (tophat >= max(24, int(round(th_max * 0.36))))
      & (gray >= max(135, int(np.percentile(gray, 45)) + 32))
      & (hsv_up[:, :, 1] < 110)
    ).astype(np.uint8) * 255
    stroke_mask = cv2.morphologyEx(stroke_mask, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))

    # Discard completely empty or flooded corner crops
    px_ratio = float(np.count_nonzero(stroke_mask)) / float(64 * 64)
    if px_ratio < 0.012 or px_ratio > 0.42:
      return None

    # 1. Measure multi-angle 1D projection peak separation across parallel strokes
    best_peaks = 0
    best_sep_score = -1.0
    for angle in (-40.0, -25.0, -12.0, 0.0, 12.0, 25.0, 40.0, 90.0):
      M = cv2.getRotationMatrix2D((32.0, 32.0), angle, 1.0)
      rot = cv2.warpAffine(stroke_mask, M, (64, 64), flags=cv2.INTER_NEAREST)
      prof = np.sum(rot > 0, axis=1).astype(np.float32)
      p_max = float(np.max(prof))
      if p_max < 5.0:
        continue
      active_thr = max(3.5, p_max * 0.36)
      valley_thr = p_max * 0.42
      peaks: List[Tuple[int, float]] = []
      i = 0
      n = len(prof)
      while i < n:
        if prof[i] >= active_thr:
          j = i
          pk_idx, pk_val = i, float(prof[i])
          while j < n and prof[j] >= active_thr * 0.72:
            if prof[j] > pk_val:
              pk_val = float(prof[j])
              pk_idx = j
            j += 1
          peaks.append((pk_idx, pk_val))
          i = j
        else:
          i += 1
      # Merge peaks without a clear dark valley between them
      merged: List[Tuple[int, float]] = []
      for idx_p, val_p in peaks:
        if not merged:
          merged.append((idx_p, val_p))
        else:
          prev_idx, prev_val = merged[-1]
          valley = float(np.min(prof[prev_idx:idx_p + 1])) if idx_p > prev_idx else prev_val
          if valley <= min(valley_thr, min(prev_val, val_p) * 0.55) and (idx_p - prev_idx) >= 3:
            merged.append((idx_p, val_p))
          elif val_p > prev_val:
            merged[-1] = (idx_p, val_p)
      if 1 <= len(merged) <= max_level:
        contrast = float(np.std(prof)) + float(sum(v for _, v in merged)) * 0.25
        if contrast > best_sep_score:
          best_sep_score = contrast
          best_peaks = len(merged)

    # 2. Connected components backup when strokes don't touch cleanly
    num_c, _, stats, _ = cv2.connectedComponentsWithStats(stroke_mask, connectivity=8)
    valid_comps = 0
    for cid in range(1, num_c):
      area = int(stats[cid, cv2.CC_STAT_AREA])
      bw = int(stats[cid, cv2.CC_STAT_WIDTH])
      bh = int(stats[cid, cv2.CC_STAT_HEIGHT])
      if 14 <= area <= 650 and max(bw, bh) >= 6:
        valid_comps += 1

    if 1 <= best_peaks <= max_level and 1 <= valid_comps <= max_level:
      return int(max(best_peaks, valid_comps)) if abs(best_peaks - valid_comps) <= 1 else int(best_peaks)
    if 1 <= best_peaks <= max_level:
      return int(best_peaks)
    if 1 <= valid_comps <= max_level:
      return int(valid_comps)
    return None

  @classmethod
  def _classify_armor_crop_level(cls, crop_bgr: np.ndarray, max_level: int = 5) -> Optional[int]:
    """
    Sub-millisecond Helmet/Vest level detector (0..5) using stacked white bars in bottom-right corner badge:
    - Returns None when slot is dark/dim/occluded so last confirmed level is retained.
    - Reads tilted stacked white bars strictly in bottom-right corner pill (y>=0.36, x>=0.44)
      so background sky/terrain above the icon never inflates bar counts and yellow + 2 bars = Lv.2.
    """
    if crop_bgr is None or crop_bgr.size == 0:
      return 0
    ch, cw = crop_bgr.shape[:2]
    if ch < 10 or cw < 10:
      return 0
    hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2GRAY)

    # Dim / darkened spectator card guard -> retain last confirmed armor level
    hsv_s = hsv[::2, ::2, 2]
    gray_s = gray[::2, ::2]
    p96_v = float(np.percentile(hsv_s, 96))
    dyn_range = float(np.percentile(gray_s, 96) - np.percentile(gray_s, 25))
    if p96_v < 95.0 or dyn_range < 32.0:
      return None

    # 1. Verify helmet/vest icon presence in left/center portion before counting bars
    iy0, iy1 = max(0, int(ch * 0.10)), min(ch, int(ch * 0.94))
    ix0, ix1 = max(0, int(cw * 0.04)), min(cw, int(cw * 0.66))
    icon_hsv = hsv[iy0:iy1:2, ix0:ix1:2]
    icon_px = float(max(1, icon_hsv.shape[0] * icon_hsv.shape[1]))
    icon_viv = (icon_hsv[:, :, 1] >= 90) & (icon_hsv[:, :, 2] >= 115)
    icon_white = (icon_hsv[:, :, 1] < 72) & (icon_hsv[:, :, 2] >= 180)
    viv_icon_ratio = float(np.count_nonzero(icon_viv)) / icon_px
    white_icon_ratio = float(np.count_nonzero(icon_white)) / icon_px

    # 2. Fast 2x-upscaled Morphological TopHat stacked bar counter in bottom-right corner badge (y>=0.34, x>=0.42)
    by0, bx0 = int(ch * 0.34), int(cw * 0.42)
    if (ch - by0) >= 12 and (cw - bx0) >= 12:
      bh_b, bw_b = ch - by0, cw - bx0
      uw, uh = bw_b * 2, bh_b * 2
      up_g = cv2.resize(gray[by0:, bx0:], (uw, uh), interpolation=cv2.INTER_CUBIC)
      up_s = cv2.resize(hsv[by0:, bx0:, 1], (uw, uh), interpolation=cv2.INTER_LINEAR)
      up_v = cv2.resize(hsv[by0:, bx0:, 2], (uw, uh), interpolation=cv2.INTER_LINEAR)
      k_th = cv2.getStructuringElement(cv2.MORPH_RECT, (max(9, int(uw * 0.28) | 1), max(7, int(uh * 0.16) | 1)))
      tophat = cv2.morphologyEx(up_g, cv2.MORPH_TOPHAT, k_th)
      bg_b = float(np.percentile(up_g[::2, ::2], 35))
      w_thr = max(140.0, min(195.0, bg_b + 34.0))
      wmask = (
        (up_s < 85)
        & (up_v >= 165)
        & (up_g >= w_thr)
        & (tophat >= 22)
      ).astype(np.uint8) * 255

      nc, lbls, stats, _ = cv2.connectedComponentsWithStats(wmask, connectivity=8)
      clean_m = np.zeros_like(wmask)
      min_bar_w = max(8, int(uw * 0.22))
      max_bar_h = max(8, int(uh * 0.50))
      valid_comps = 0
      for cid in range(1, nc):
        cx, cy, cbw, cbh, area = [int(v) for v in stats[cid]]
        if cbw >= min_bar_w and cbh <= max_bar_h and area >= 24:
          clean_m[lbls == cid] = 255
          valid_comps += 1

      if valid_comps > 0:
        best_peaks = 0
        best_score = -1.0
        half_w, half_h = uw * 0.5, uh * 0.5
        for ang in (-18.0, -24.0, -12.0, 0.0):
          if ang == 0.0:
            rot = clean_m
          else:
            M = cv2.getRotationMatrix2D((half_w, half_h), ang, 1.0)
            rot = cv2.warpAffine(clean_m, M, (uw, uh), flags=cv2.INTER_LINEAR)
          prof = np.sum(rot > 100, axis=1).astype(np.float32)
          pm = float(np.max(prof)) if prof.size else 0.0
          if pm < max(6.0, float(min_bar_w) * 0.65):
            continue
          thr = max(6.0, pm * 0.42)
          in_pk = False
          pks: List[Tuple[int, int, float]] = []
          cur_mx = 0.0
          cur_s = 0
          for yi, val in enumerate(prof):
            if val >= thr and not in_pk:
              in_pk = True
              cur_s = yi
              cur_mx = float(val)
            elif val >= thr and in_pk:
              if val > cur_mx:
                cur_mx = float(val)
            elif val < thr * 0.50 and in_pk:
              in_pk = False
              pks.append((cur_s, yi - 1, cur_mx))
          if in_pk:
            pks.append((cur_s, len(prof) - 1, cur_mx))

          merged_pks: List[Tuple[int, int, float]] = []
          for ps, pe, pmx in pks:
            if not merged_pks:
              merged_pks.append((ps, pe, pmx))
            else:
              prev_s, prev_e, prev_mx = merged_pks[-1]
              valley = float(np.min(prof[prev_e:ps + 1])) if ps >= prev_e else min(prev_mx, pmx)
              if valley <= min(thr * 0.50, min(prev_mx, pmx) * 0.30) and (ps - prev_e) >= 3:
                merged_pks.append((ps, pe, pmx))
              else:
                merged_pks[-1] = (prev_s, pe, max(prev_mx, pmx))

          if 1 <= len(merged_pks) <= max_level:
            sc = float(np.std(prof)) + sum(x[2] for x in merged_pks) * 0.15
            if sc > best_score:
              best_score = sc
              best_peaks = len(merged_pks)
            if ang == -18.0 and len(merged_pks) == valid_comps:
              break

        if (viv_icon_ratio >= 0.065 or white_icon_ratio >= 0.075):
          if 1 <= best_peaks <= max_level:
            return int(best_peaks)
          if 1 <= valid_comps <= max_level:
            return int(valid_comps)

    if viv_icon_ratio < 0.065 and white_icon_ratio < 0.075:
      return 0

    # 3. Backup corner line counter when bars are diagonal / corner-styled
    corner_lvl = cls._count_corner_white_lines(crop_bgr, max_level=max_level)
    if corner_lvl is not None and corner_lvl >= 1:
      return int(corner_lvl)

    # 4. Bare icon without readable bars (Lv. 5 purple / Lv. 4 red / Lv. 1 white/yellow fallback)
    if viv_icon_ratio >= 0.065:
      med_h = int(np.median(icon_hsv[:, :, 0][icon_viv]))
      if max_level >= 5 and (120 <= med_h <= 165):
        return 5
      if med_h <= 11 or med_h >= 166:
        return 4
      return 1

    if white_icon_ratio >= 0.075:
      return 1
    return 0

  @classmethod
  def _detect_armor_roi_level(
    cls,
    frame: np.ndarray,
    pixel_box: Optional[Tuple[int, int, int, int]],
    max_level: int = 5
  ) -> Optional[int]:
    if frame is None or frame.size == 0 or pixel_box is None:
      return None
    x1, y1, x2, y2 = pixel_box
    return cls._classify_armor_crop_level(frame[y1:y2, x1:x2], max_level=max_level)

  def detect_armor_slots(self, frame: np.ndarray) -> Tuple[Optional[int], Optional[int]]:
    """
    Stable Helmet (0-5) and Vest (0-5) level detector:
    - Instant 1-frame initial lock when first detected.
    - 3-frame hysteresis when changing an already-confirmed level (stops Vest/Helmet jitter).
    - Retains last confirmed level when slot darkens/dims (raw_lvl is None).
    """
    if self.hp_pipeline is None or frame is None or frame.size == 0:
      return self.armor_confirmed['helmet'], self.armor_confirmed['vest']

    boxes = {
      'helmet': self.hp_pipeline.get_helmet_pixel_box(frame),
      'vest': self.hp_pipeline.get_vest_pixel_box(frame),
    }
    for key, pbox in boxes.items():
      if pbox is None:
        self.armor_confirmed[key] = None
        continue
      raw_lvl = self._detect_armor_roi_level(frame, pbox, max_level=5)
      if raw_lvl is None:
        # Dark/dim/occluded slot: retain last confirmed armor level
        continue
      cur_confirmed = self.armor_confirmed.get(key)
      req_frames = 1 if (cur_confirmed is None and raw_lvl > 0) else 3
      if raw_lvl == self.armor_cand[key]:
        self.armor_cand_count[key] += 1
      else:
        self.armor_cand[key] = raw_lvl
        self.armor_cand_count[key] = 1
      if self.armor_cand_count[key] >= req_frames:
        self.armor_confirmed[key] = raw_lvl

    return self.armor_confirmed['helmet'], self.armor_confirmed['vest']

  def detect_helmet_level(self, frame: np.ndarray) -> Optional[int]:
    h_lvl, _ = self.detect_armor_slots(frame)
    return h_lvl

  def detect_vest_level(self, frame: np.ndarray) -> Optional[int]:
    _, v_lvl = self.detect_armor_slots(frame)
    return v_lvl
