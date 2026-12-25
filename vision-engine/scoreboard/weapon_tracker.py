"""Weapon slot detection, silhouette matching, word-bank & async OCR mixin."""

import os
import re
import time
import difflib
import threading
import cv2
import numpy as np
from typing import Dict, List, Optional, Tuple

try:
  from PIL import Image as _PILImage, ImageDraw as _PILImageDraw, ImageFont as _PILImageFont
except Exception:
  _PILImage = None
  _PILImageDraw = None
  _PILImageFont = None


class WeaponTrackerMixin:
  """Detects active primary/secondary weapons using templates, word vectors, and async OCR."""

  @staticmethod
  def _normalize_weapon_key(raw: str) -> str:
    return re.sub(r'[^a-z0-9]+', '', str(raw or '').lower())

  @staticmethod
  def _normalize_mask_to_64(mask: np.ndarray) -> Optional[np.ndarray]:
    """Tight-crops a binary foreground mask and centers it onto a 64x64 canvas."""
    pts = cv2.findNonZero(mask)
    if pts is None:
      return None
    bx, by, bw, bh = cv2.boundingRect(pts)
    if bw < 4 or bh < 3:
      return None
    sil = mask[by:by + bh, bx:bx + bw]
    scale = min(64.0 / float(bw), 64.0 / float(bh))
    nw = max(1, min(64, int(round(bw * scale))))
    nh = max(1, min(64, int(round(bh * scale))))
    interp = cv2.INTER_AREA if scale < 1.0 else cv2.INTER_NEAREST
    resized = cv2.resize(sil, (nw, nh), interpolation=interp)
    _, resized = cv2.threshold(resized, 127, 255, cv2.THRESH_BINARY)
    canvas = np.zeros((64, 64), dtype=np.uint8)
    ox = (64 - nw) // 2
    oy = (64 - nh) // 2
    canvas[oy:oy + nh, ox:ox + nw] = resized
    if int(np.min(canvas)) == int(np.max(canvas)):
      return None
    return canvas

  @staticmethod
  def _normalize_word_vec(gray_crop: Optional[np.ndarray]) -> Optional[np.ndarray]:
    """Stretch-normalizes a tight weapon name crop into a 20x64 float32 unit vector."""
    if gray_crop is None or gray_crop.size == 0:
      return None
    h, w = gray_crop.shape[:2]
    if h < 3 or w < 4:
      return None
    interp = cv2.INTER_AREA if (w > 64 or h > 20) else cv2.INTER_LINEAR
    rs = cv2.resize(gray_crop, (64, 20), interpolation=interp).astype(np.float32)
    v = rs.ravel()
    v -= float(np.mean(v))
    n = float(np.linalg.norm(v))
    if n < 1e-6:
      return None
    return v / n

  @classmethod
  def _build_word_bank(
    cls,
    stems: List[str]
  ) -> Tuple[Optional[np.ndarray], List[str], Optional[np.ndarray]]:
    """Pre-renders tight normalized weapon name templates for sub-millisecond word matching."""
    vecs: List[np.ndarray] = []
    names: List[str] = []
    aspects: List[float] = []
    font_paths = [
      p for p in (
        r'C:\Windows\Fonts\segoeui.ttf',
        r'C:\Windows\Fonts\segoeuib.ttf',
        r'C:\Windows\Fonts\arial.ttf',
        r'C:\Windows\Fonts\arialbd.ttf',
        r'C:\Windows\Fonts\calibri.ttf',
        r'C:\Windows\Fonts\calibrib.ttf',
        r'C:\Windows\Fonts\tahoma.ttf',
      )
      if os.path.exists(p)
    ]

    def _labels_for_stem(stem: str) -> List[str]:
      up = stem.replace('_', '-').upper()
      base = stem.replace('_', ' ').strip()
      title = ' '.join(tok.capitalize() if not any(c.isdigit() for c in tok) else tok.upper() for tok in base.split())
      out = [up, title]
      if stem != up:
        out.append(base)
      if up == 'TROGUN':
        out.extend(['TROGON', 'Trogon'])
      elif up == 'MAG-7':
        out.extend(['MAG7', 'Mag-7'])
      elif up == 'HEALING PISTOL':
        out.extend(['TREATMENT PISTOL', 'Treatment Pistol'])
      return list(dict.fromkeys(out))

    if _PILImage is not None and font_paths:
      fonts = []
      for fp in font_paths:
        for sz in (14, 18):
          try:
            fonts.append(_PILImageFont.truetype(fp, sz))
          except Exception:
            pass
      for font in fonts:
        for stem in stems:
          for lbl in _labels_for_stem(stem):
            im = _PILImage.new('L', (280, 40), 0)
            _PILImageDraw.Draw(im).text((4, 4), lbl, fill=255, font=font)
            arr = np.asarray(im, dtype=np.uint8)
            pts = cv2.findNonZero(arr)
            if pts is None:
              continue
            bx, by, bw, bh = cv2.boundingRect(pts)
            vec = cls._normalize_word_vec(arr[by:by + bh, bx:bx + bw])
            if vec is not None:
              vecs.append(vec)
              names.append(stem)
              aspects.append(float(bw) / float(max(1, bh)))
    else:
      for stem in stems:
        for lbl in _labels_for_stem(stem):
          canvas = np.zeros((40, 280), dtype=np.uint8)
          cv2.putText(canvas, lbl, (4, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.75, 255, 2, cv2.LINE_AA)
          pts = cv2.findNonZero(canvas)
          if pts is None:
            continue
          bx, by, bw, bh = cv2.boundingRect(pts)
          vec = cls._normalize_word_vec(canvas[by:by + bh, bx:bx + bw])
          if vec is not None:
            vecs.append(vec)
            names.append(stem)
            aspects.append(float(bw) / float(max(1, bh)))

    if not vecs:
      return None, [], None
    return (
      np.vstack(vecs).astype(np.float32),
      names,
      np.asarray(aspects, dtype=np.float32),
    )

  def reload_weapon_templates(self) -> int:
    """Loads custom templates, Wepones PNG silhouettes (including Fist), and fast name bitmap bank."""
    loaded: Dict[str, np.ndarray] = {}
    catalog: Dict[str, str] = {}
    logo_templates: Dict[str, List[np.ndarray]] = {}
    logos_dir = getattr(self, 'weapon_logos_dir', os.path.join(os.path.dirname(os.path.dirname(__file__)), 'roster_input', 'LOGOS', 'Wepones'))

    try:
      if os.path.isdir(logos_dir):
        for fname in sorted(os.listdir(logos_dir)):
          if not fname.lower().endswith('.png'):
            continue
          stem = os.path.splitext(fname)[0].strip()
          nkey = self._normalize_weapon_key(stem)
          if not stem or not nkey:
            continue
          catalog[nkey] = stem
          rgba = cv2.imread(os.path.join(logos_dir, fname), cv2.IMREAD_UNCHANGED)
          if rgba is None or rgba.size == 0 or len(rgba.shape) < 3 or rgba.shape[2] < 4:
            continue
          alpha_mask = (rgba[:, :, 3] > 80).astype(np.uint8) * 255
          tpl_64 = self._normalize_mask_to_64(alpha_mask)
          variants: List[np.ndarray] = []
          if tpl_64 is not None:
            variants.extend([tpl_64, cv2.flip(tpl_64, 1)])
          if nkey == 'fist':
            # Add bright inner fist contour variant (for outline + solid white HUD fist icons)
            white_inner = (
              (rgba[:, :, 3] > 80)
              & (rgba[:, :, 0] > 155)
              & (rgba[:, :, 1] > 155)
              & (rgba[:, :, 2] > 155)
            ).astype(np.uint8) * 255
            wtpl = self._normalize_mask_to_64(white_inner)
            if wtpl is not None:
              variants.extend([wtpl, cv2.flip(wtpl, 1)])
          if variants:
            logo_templates[stem] = variants
    except Exception as e:
      print(f"[WeaponCatalog Warning] Failed scanning Wepones PNGs: {e}", flush=True)

    # Register common in-game spelling aliases mapping cleanly onto Wepones PNG stems
    for alias_k, target_k in (
      ('trogon', 'trogun'),
      ('mag7', 'mag7'),
      ('treatmentpistol', 'healingpistol'),
      ('fists', 'fist'),
      ('knuckle', 'fist'),
    ):
      if alias_k not in catalog and target_k in catalog:
        catalog[alias_k] = catalog[target_k]

    try:
      os.makedirs(self.weapon_templates_dir, exist_ok=True)
      for fname in sorted(os.listdir(self.weapon_templates_dir)):
        if not fname.lower().endswith('.png'):
          continue
        weapon_id = os.path.splitext(fname)[0].strip()
        if not weapon_id:
          continue
        nkey = self._normalize_weapon_key(weapon_id)
        if nkey and nkey not in catalog:
          catalog[nkey] = weapon_id
        img = cv2.imread(os.path.join(self.weapon_templates_dir, fname), cv2.IMREAD_GRAYSCALE)
        if img is None or img.size == 0:
          continue
        if img.shape != (64, 64):
          img = cv2.resize(img, (64, 64), interpolation=cv2.INTER_AREA)
        _, tpl = cv2.threshold(img, 127, 255, cv2.THRESH_BINARY)
        if int(np.min(tpl)) < int(np.max(tpl)):
          loaded[weapon_id] = tpl
    except Exception as e:
      print(f"[WeaponTpl Warning] Failed loading templates: {e}", flush=True)

    vecs: List[np.ndarray] = []
    names: List[str] = []
    is_custom: List[bool] = []
    for weapon_id, tpl in loaded.items():
      v = tpl.astype(np.float32).ravel()
      v -= float(np.mean(v))
      n = float(np.linalg.norm(v))
      if n > 1e-6:
        vecs.append(v / n)
        names.append(catalog.get(self._normalize_weapon_key(weapon_id), weapon_id))
        is_custom.append(True)
    for stem, variants in logo_templates.items():
      for tpl in variants:
        v = tpl.astype(np.float32).ravel()
        v -= float(np.mean(v))
        n = float(np.linalg.norm(v))
        if n > 1e-6:
          vecs.append(v / n)
          names.append(stem)
          is_custom.append(False)

    stems_for_words = sorted(set(catalog.values()))
    w_mat, w_names, w_aspects = self._build_word_bank(stems_for_words)

    with self.weapon_templates_lock:
      self.weapon_templates = loaded
      self.weapon_catalog = catalog
      self.weapon_logo_templates = logo_templates
      self._weapon_tpl_matrix = np.vstack(vecs).astype(np.float32) if vecs else None
      self._weapon_tpl_names = names
      self._weapon_tpl_is_custom = np.asarray(is_custom, dtype=bool) if is_custom else None
      self._weapon_word_matrix = w_mat
      self._weapon_word_names = w_names
      self._weapon_word_aspects = w_aspects
      if self._weapon_tpl_matrix is not None and len(self._weapon_tpl_matrix) > 0:
        _ = self._weapon_tpl_matrix @ self._weapon_tpl_matrix[0]
      if self._weapon_word_matrix is not None and len(self._weapon_word_matrix) > 0:
        _ = self._weapon_word_matrix @ self._weapon_word_matrix[0]
        _ = cv2.connectedComponentsWithStats(np.zeros((32, 64), dtype=np.uint8), connectivity=8)
    return len(loaded) + len(logo_templates)

  @classmethod
  def _extract_word_candidate_from_band(
    cls,
    crop_bgr: np.ndarray,
    hsv: np.ndarray,
    gray: np.ndarray,
    by0: int,
    by1: int,
    bx0: int,
    bx1: int,
  ) -> Tuple[Optional[np.ndarray], Optional[np.ndarray], Optional[Tuple[int, int, int, int]], float, int]:
    """Extracts tight normalized word vector + OCR crop + bbox + local top edge y0 inside a ROI band."""
    bh = by1 - by0
    bw = bx1 - bx0
    if bh < 6 or bw < 10:
      return None, None, None, 0.0, 999
    bgray = gray[by0:by1, bx0:bx1]
    bhsv = hsv[by0:by1, bx0:bx1]
    bg = float(np.percentile(bgray[::2, ::2], 25))
    thr = max(106.0, min(198.0, bg + 32.0))
    mask = ((bgray >= thr) & (bhsv[:, :, 1] < 95)).astype(np.uint8) * 255
    if bg > 75.0 or int(cv2.countNonZero(mask)) < 18:
      btop = cv2.morphologyEx(bgray, cv2.MORPH_TOPHAT, np.ones((9, 9), np.uint8))
      mask = (
        (bhsv[:, :, 1] < 95)
        & ((bgray >= thr) | ((btop >= 26) & (bhsv[:, :, 2] >= 120)))
      ).astype(np.uint8) * 255
    nc, _, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    glyphs: List[Tuple[int, int, int, int]] = []
    max_glyph_h = max(6, int(bh * 0.88))
    max_glyph_w = max(8, int(bw * 0.34))
    max_area = max(32, int(bh * bw * 0.22))
    for cid in range(1, nc):
      gx, gy, gw, gh, area = [int(v) for v in stats[cid]]
      if area < 3 or area > max_area or gh < 4 or gh > max_glyph_h or gw > max_glyph_w:
        continue
      if (gx <= 0 or (gx + gw) >= (bw - 1)) and gw <= 4 and gh >= int(bh * 0.55):
        continue
      glyphs.append((gx, gy, gw, gh))
    if len(glyphs) < 2:
      return None, None, None, 0.0, 999

    # Group by strongest horizontal baseline (exclude distant top icons when scanning full box)
    med_h = float(np.median([g[3] for g in glyphs]))
    cys = sorted(g[1] + g[3] * 0.5 for g in glyphs)
    best_line: List[Tuple[int, int, int, int]] = []
    for ref_cy in cys:
      cand_line = [g for g in glyphs if abs((g[1] + g[3] * 0.5) - ref_cy) <= max(5.0, med_h * 0.72)]
      # Prefer bottommost / left-aligned multi-glyph text line
      if len(cand_line) > len(best_line) or (len(cand_line) == len(best_line) and ref_cy > (best_line[0][1] if best_line else -1)):
        best_line = cand_line
    row_g = best_line if len(best_line) >= 2 else glyphs
    row_g.sort(key=lambda g: g[0])

    clusters: List[List[Tuple[int, int, int, int]]] = [[row_g[0]]]
    max_gap = max(8.0, med_h * 1.45)
    for g_item in row_g[1:]:
      prev_end = clusters[-1][-1][0] + clusters[-1][-1][2]
      if (g_item[0] - prev_end) <= max_gap:
        clusters[-1].append(g_item)
      else:
        clusters.append([g_item])

    valid_clusters = [c for c in clusters if len(c) >= 2]
    if not valid_clusters:
      return None, None, None, 0.0, 999
    best_c = max(valid_clusters, key=lambda c: len(c) * 100 - c[0][0])
    if len(valid_clusters[0]) >= 3 and (len(best_c) - len(valid_clusters[0])) <= 1:
      best_c = valid_clusters[0]

    x0 = min(c[0] for c in best_c)
    y0 = min(c[1] for c in best_c)
    x1 = max(c[0] + c[2] for c in best_c)
    y1 = max(c[1] + c[3] for c in best_c)
    ww = x1 - x0
    wh = y1 - y0
    if ww < 6 or wh < 4:
      return None, None, None, 0.0, 999

    contrast = np.clip(bgray[y0:y1, x0:x1].astype(np.float32) - bg, 0.0, 255.0).astype(np.uint8)
    word_vec = cls._normalize_word_vec(contrast)
    if word_vec is None:
      return None, None, None, 0.0, 999
    aspect = float(ww) / float(max(1, wh))
    abs_box = (bx0 + x0, by0 + y0, bx0 + x1, by0 + y1)
    px0 = max(0, x0 - 4)
    py0 = max(0, y0 - 3)
    px1 = min(bw, x1 + 4)
    py1 = min(bh, y1 + 3)
    ocr_patch = crop_bgr[by0 + py0:by0 + py1, bx0 + px0:bx0 + px1]
    return word_vec, ocr_patch, abs_box, aspect, y0

  @classmethod
  def _extract_weapon_word_info(
    cls,
    crop_bgr: np.ndarray,
    hsv: Optional[np.ndarray] = None,
    gray: Optional[np.ndarray] = None,
    allow_full: bool = False,
  ) -> Tuple[Optional[np.ndarray], Optional[np.ndarray], Optional[Tuple[int, int, int, int]], float]:
    """
    Extracts tight normalized word vector + padded OCR crop + bbox from weapon name label (~0.25ms).
    Automatically retries full box when lower-band crop misses or clips top of tightly boxed labels (e.g. 'Fist').
    """
    if crop_bgr is None or crop_bgr.size == 0:
      return None, None, None, 0.0
    ch, cw = crop_bgr.shape[:2]
    if ch < 8 or cw < 12:
      return None, None, None, 0.0
    if hsv is None:
      hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
    if gray is None:
      gray = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2GRAY)

    is_wide_card = cw >= int(ch * 1.35)
    if not is_wide_card:
      wv, patch, abox, wasp, _ = cls._extract_word_candidate_from_band(crop_bgr, hsv, gray, 0, ch, 0, cw)
      return wv, patch, abox, wasp

    wv1, patch1, abox1, wasp1, local_y0 = cls._extract_word_candidate_from_band(
      crop_bgr, hsv, gray, int(ch * 0.42), int(ch * 0.98), 0, int(cw * 0.86)
    )
    need_full = allow_full or (wv1 is None) or (local_y0 <= 3)
    if need_full:
      wv2, patch2, abox2, wasp2, _ = cls._extract_word_candidate_from_band(
        crop_bgr, hsv, gray, 0, ch, 0, int(cw * 0.88)
      )
      if wv2 is not None and (wv1 is None or local_y0 <= 3 or allow_full):
        return wv2, patch2, abox2, wasp2
    return wv1, patch1, abox1, wasp1

  @classmethod
  def extract_weapon_silhouette_mask(
    cls,
    crop_bgr: np.ndarray,
    exclude_box: Optional[Tuple[int, int, int, int]] = None,
    hsv: Optional[np.ndarray] = None,
    gray: Optional[np.ndarray] = None,
  ) -> Optional[np.ndarray]:
    """
    Isolates clean white/neutral gun or fist silhouette inside weapon ROI, masks out border strokes
    and any detected bottom label box, then returns a centered 64x64 binary mask.
    """
    if crop_bgr is None or crop_bgr.size == 0:
      return None
    ch, cw = crop_bgr.shape[:2]
    if hsv is None:
      hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
    if gray is None:
      gray = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2GRAY)
    pure_white = ((hsv[:, :, 1] < 50) & (hsv[:, :, 2] > 190)).astype(np.uint8) * 255
    pure_cnt = int(cv2.countNonZero(pure_white))
    min_white = max(14, int(round(ch * cw * 0.015)))

    local_bg = float(np.percentile(gray, 35))
    neutral_hud = (
      (hsv[:, :, 1] < 65)
      & (hsv[:, :, 2] >= 130)
      & (gray >= min(215.0, local_bg + 28.0))
    ).astype(np.uint8) * 255
    neutral_cnt = int(cv2.countNonZero(neutral_hud))

    if pure_cnt < int(round(ch * cw * 0.06)) and min_white <= neutral_cnt <= int(round(ch * cw * 0.45)):
      white = neutral_hud
    elif pure_cnt >= min_white:
      white = pure_white
    else:
      return None

    if exclude_box is not None and cw >= int(ch * 1.35):
      ex0, ey0, ex1, ey1 = exclude_box
      # Only suppress text rectangle if it sits in the bottom region (never zero out a tall centered FIST icon)
      if ey0 >= int(ch * 0.42):
        white = white.copy()
        white[max(0, ey0 - 2):min(ch, ey1 + 2), max(0, ex0 - 2):min(cw, ex1 + 2)] = 0

    n_lbl, labels, stats, _ = cv2.connectedComponentsWithStats(white, connectivity=8)
    non_border: List[Tuple[int, int]] = []
    for lbl in range(1, n_lbl):
      bx, by, bw, bh, area = [int(v) for v in stats[lbl]]
      if area < 4:
        continue
      touches_edge = (bx <= 1 or by <= 1 or (bx + bw) >= (cw - 1) or (by + bh) >= (ch - 1))
      is_border_line = touches_edge and min(bw, bh) <= 9 and (bw >= int(cw * 0.35) or bh >= int(ch * 0.35))
      if not is_border_line:
        non_border.append((lbl, area))

    clean = np.zeros_like(white)
    if non_border:
      max_area = max(a for _, a in non_border)
      area_floor = max(4, int(round(max_area * 0.14))) if max_area >= 120 else 4
      for lbl, area in non_border:
        if area < area_floor:
          continue
        bx, by, bw, bh, _ = [int(v) for v in stats[lbl]]
        if cw >= int(ch * 1.45) and max_area >= 120 and (bx + bw) <= int(cw * 0.42) and by >= int(ch * 0.42) and area < int(max_area * 0.45):
          continue
        clean[labels == lbl] = 255
      if int(cv2.countNonZero(clean)) < min_white:
        top_lbl = max(non_border, key=lambda x: x[1])[0]
        clean[labels == top_lbl] = 255
    if int(cv2.countNonZero(clean)) < min_white:
      clean = white

    return cls._normalize_mask_to_64(clean)

  def _match_weapon_word_fast(
    self,
    word_vec: Optional[np.ndarray],
    word_aspect: float
  ) -> Tuple[Optional[str], float, float, float]:
    """
    0.15ms vectorized word-template match against live stream cache + pre-rendered weapon name bank.
    Returns (best_stem, best_score, margin_vs_second_weapon, best_live_score).
    """
    if word_vec is None:
      return None, 0.0, 0.0, 0.0

    best_live_id: Optional[str] = None
    best_live_score = 0.0
    second_live_score = 0.0
    with self.weapon_templates_lock:
      live_entries = list(getattr(self, '_weapon_live_words', ()))
      mat = getattr(self, '_weapon_word_matrix', None)
      names = list(getattr(self, '_weapon_word_names', ()))
      aspects = getattr(self, '_weapon_word_aspects', None)

    for l_stem, l_aspect, l_vec in live_entries:
      asp_ratio = (word_aspect + 1e-3) / (float(l_aspect) + 1e-3)
      if asp_ratio < 0.65 or asp_ratio > 1.55:
        continue
      sc = float(np.dot(word_vec, l_vec))
      if sc > best_live_score:
        if best_live_id is not None and l_stem != best_live_id:
          second_live_score = max(second_live_score, best_live_score)
        best_live_score = sc
        best_live_id = l_stem
      elif l_stem != best_live_id and sc > second_live_score:
        second_live_score = sc

    if best_live_id is not None and best_live_score >= 0.80:
      return best_live_id, best_live_score, max(0.0, best_live_score - second_live_score), best_live_score

    if mat is None or len(names) == 0:
      return best_live_id, best_live_score, max(0.0, best_live_score - second_live_score), best_live_score

    raw_scores = mat @ word_vec
    if aspects is not None and len(aspects) == len(raw_scores) and word_aspect > 0.3:
      log_diff = np.abs(np.log((word_aspect + 1e-3) / (aspects + 1e-3)))
      penalties = np.maximum(0.0, log_diff - 0.28) * 0.25
      adj_scores = np.where(log_diff <= 0.56, raw_scores - penalties, -1.0)
    else:
      adj_scores = raw_scores

    best_per_stem: Dict[str, float] = {}
    top_indices = np.argsort(adj_scores)[::-1][:min(32, len(adj_scores))]
    for idx in top_indices:
      sc = float(adj_scores[idx])
      if sc <= 0.0:
        break
      st = names[idx]
      if st not in best_per_stem or sc > best_per_stem[st]:
        best_per_stem[st] = sc

    if best_live_id is not None and best_live_score > best_per_stem.get(best_live_id, 0.0):
      best_per_stem[best_live_id] = best_live_score

    if not best_per_stem:
      return None, 0.0, 0.0, best_live_score
    ranked = sorted(best_per_stem.items(), key=lambda x: x[1], reverse=True)
    top_id, top_sc = ranked[0]
    second_sc = ranked[1][1] if len(ranked) > 1 else 0.0
    return top_id, float(top_sc), float(top_sc - second_sc), best_live_score

  def _match_weapon_template(self, sil_64: Optional[np.ndarray]) -> Tuple[Optional[str], float, float]:
    """Vectorized 0.1ms L2 silhouette match returning (best_stem, best_score, margin_vs_second)."""
    if sil_64 is None:
      return None, 0.0, 0.0
    catalog = getattr(self, 'weapon_catalog', {})
    with self.weapon_templates_lock:
      mat = getattr(self, '_weapon_tpl_matrix', None)
      names = list(getattr(self, '_weapon_tpl_names', ()))
      is_custom = getattr(self, '_weapon_tpl_is_custom', None)
      templates = list(self.weapon_templates.items()) if mat is None else None
      logo_templates = list(getattr(self, 'weapon_logo_templates', {}).items()) if mat is None else None

    if mat is not None and len(names) > 0:
      v = sil_64.astype(np.float32).ravel()
      v -= float(np.mean(v))
      n = float(np.linalg.norm(v))
      if n < 1e-6:
        return None, 0.0, 0.0
      scores = mat @ (v / n)
      if is_custom is not None and bool(np.any(is_custom)):
        c_scores = np.where(is_custom, scores, -1.0)
        c_idx = int(np.argmax(c_scores))
        if float(c_scores[c_idx]) >= 0.72:
          c_best = float(c_scores[c_idx])
          c_name = names[c_idx]
          other = float(np.max(np.where(is_custom & (np.asarray(names) != c_name), scores, 0.0)))
          return c_name, c_best, max(0.0, c_best - other)

      top_indices = np.argsort(scores)[::-1][:min(24, len(scores))]
      best_per_stem: Dict[str, float] = {}
      for idx in top_indices:
        sc = float(scores[idx])
        st = names[idx]
        if st not in best_per_stem or sc > best_per_stem[st]:
          best_per_stem[st] = sc
      ranked = sorted(best_per_stem.items(), key=lambda x: x[1], reverse=True)
      if not ranked:
        return None, 0.0, 0.0
      l_id, l_score = ranked[0]
      second_sc = ranked[1][1] if len(ranked) > 1 else 0.0
      if l_score >= 0.62:
        return l_id, float(l_score), float(l_score - second_sc)
      return None, float(l_score), float(l_score - second_sc)

    best_id: Optional[str] = None
    best_score = -1.0
    for weapon_id, tpl in (templates or ()):
      score = float(cv2.matchTemplate(sil_64, tpl, cv2.TM_CCOEFF_NORMED)[0, 0])
      if score > best_score:
        best_score = score
        best_id = weapon_id
    if best_id is not None and best_score >= 0.72:
      return catalog.get(self._normalize_weapon_key(best_id), best_id), best_score, 0.1

    best_logo_id: Optional[str] = None
    best_logo_score = -1.0
    second_logo_score = 0.0
    for stem, variants in (logo_templates or ()):
      stem_best = max(float(cv2.matchTemplate(sil_64, tpl, cv2.TM_CCOEFF_NORMED)[0, 0]) for tpl in variants)
      if stem_best > best_logo_score:
        second_logo_score = max(second_logo_score, best_logo_score)
        best_logo_score = stem_best
        best_logo_id = stem
      elif stem_best > second_logo_score:
        second_logo_score = stem_best
    if best_logo_id is not None and best_logo_score >= 0.62:
      return best_logo_id, best_logo_score, max(0.0, best_logo_score - second_logo_score)
    return None, max(best_score, best_logo_score), 0.0

  def _match_ocr_text_to_weapon(self, txt: str, conf: float) -> Optional[str]:
    catalog = getattr(self, 'weapon_catalog', None)
    if not catalog or conf < 0.42:
      return None
    nkey = self._normalize_weapon_key(txt)
    if len(nkey) < 3:
      return None
    if nkey in catalog:
      return catalog[nkey]
    best_stem: Optional[str] = None
    best_rank = 0.0
    # Common 1-char OCR confusion cleanup (e.g. '01887' -> 'M1887')
    digit_tail = re.sub(r'[^0-9]+', '', nkey)
    for ckey, stem in catalog.items():
      if len(digit_tail) >= 3:
        ck_digits = re.sub(r'[^0-9]+', '', ckey)
        if digit_tail == ck_digits and abs(len(nkey) - len(ckey)) <= 1:
          return stem
      if len(nkey) <= 5 and len(ckey) >= 9:
        continue
      if len(nkey) >= 4 and (nkey in ckey or ckey in nkey):
        score = (float(min(len(nkey), len(ckey))) / float(max(len(nkey), len(ckey)))) * 0.96
      else:
        score = difflib.SequenceMatcher(None, nkey, ckey).ratio()
      if score >= 0.68 and score > best_rank:
        best_rank = score
        best_stem = stem
    return best_stem

  def _run_weapon_ocr_crop(
    self,
    crop_bgr: np.ndarray,
    ocr_patch_bgr: Optional[np.ndarray] = None
  ) -> Optional[str]:
    ocr = getattr(self, 'ocr', None)
    catalog = getattr(self, 'weapon_catalog', None)
    if ocr is None or crop_bgr is None or crop_bgr.size == 0 or not catalog:
      return None

    ch, cw = crop_bgr.shape[:2]
    fallback_roi = crop_bgr[:, :max(24, int(round(cw * 0.82)))] if cw >= int(ch * 1.35) else crop_bgr
    candidates = [p for p in (ocr_patch_bgr, fallback_roi) if p is not None and p.size > 0]
    has_fast_rec = callable(getattr(ocr, 'text_recognizer', None))

    for sub in candidates:
      gray = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
      norm = cv2.normalize(gray, None, 0, 255, cv2.NORM_MINMAX)
      if has_fast_rec:
        # 9ms direct recognizer path on crisp black-on-white padded text strip (skips 1000ms det stage)
        inv = 255 - norm
        up = cv2.resize(inv, None, fx=2.5, fy=2.5, interpolation=cv2.INTER_CUBIC)
        pad = cv2.copyMakeBorder(up, 12, 12, 16, 16, cv2.BORDER_CONSTANT, value=255)
        pad_bgr = cv2.cvtColor(pad, cv2.COLOR_GRAY2BGR)
        try:
          rec_res, _ = ocr.text_recognizer([pad_bgr])
        except Exception:
          rec_res = None
        if rec_res:
          for item in rec_res:
            if not item or len(item) < 2:
              continue
            matched = self._match_ocr_text_to_weapon(str(item[0] or ''), float(item[1] or 0.0))
            if matched is not None:
              return matched
        continue

      up_det = cv2.resize(norm, None, fx=3.0, fy=3.0, interpolation=cv2.INTER_CUBIC)
      try:
        res, _ = ocr(up_det)
      except Exception:
        res = None
      if not res:
        continue
      for item in res:
        if not item or len(item) < 3:
          continue
        matched = self._match_ocr_text_to_weapon(str(item[1] or ''), float(item[2] or 0.0))
        if matched is not None:
          return matched
    return None

  def _schedule_weapon_ocr_async(
    self,
    crop_bgr: np.ndarray,
    ocr_patch_bgr: Optional[np.ndarray] = None,
    word_vec: Optional[np.ndarray] = None,
    word_aspect: float = 0.0,
  ):
    """Non-blocking background OCR confirmer; caches verified game-font word vectors for 0.1ms reuse."""
    if getattr(self, 'ocr', None) is None or not getattr(self, 'weapon_catalog', None):
      return
    if getattr(self, '_weapon_ocr_inflight', False):
      return
    self._weapon_ocr_inflight = True
    seq = int(getattr(self, '_weapon_ocr_seq', 0))
    crop_copy = crop_bgr.copy()
    patch_copy = ocr_patch_bgr.copy() if (ocr_patch_bgr is not None and ocr_patch_bgr.size > 0) else None
    wvec_copy = word_vec.copy() if word_vec is not None else None

    def _worker():
      try:
        matched = self._run_weapon_ocr_crop(crop_copy, patch_copy)
        if int(getattr(self, '_weapon_ocr_seq', 0)) == seq:
          self._weapon_ocr_id['primary'] = matched
          if matched is not None and wvec_copy is not None and word_aspect > 0.3:
            with self.weapon_templates_lock:
              live = self._weapon_live_words
              dup = any(st == matched and float(np.dot(v, wvec_copy)) >= 0.94 for st, _, v in live)
              if not dup:
                live.append((matched, float(word_aspect), wvec_copy))
                if len(live) > 96:
                  del live[:len(live) - 96]
      finally:
        self._weapon_ocr_inflight = False

    threading.Thread(target=_worker, daemon=True).start()

  def _match_weapon_by_ocr(
    self,
    slot_key: str,
    crop_bgr: np.ndarray,
    ocr_patch_bgr: Optional[np.ndarray] = None,
    word_vec: Optional[np.ndarray] = None,
    word_aspect: float = 0.0,
    is_dim: bool = False,
  ) -> Optional[str]:
    """Reads cached/async OCR weapon name without blocking live frames or wiping during dim frames."""
    if slot_key != 'primary' or crop_bgr is None or crop_bgr.size == 0:
      return None
    if is_dim:
      return self._weapon_ocr_id.get('primary')
    if getattr(self, 'ocr', None) is None or not getattr(self, 'weapon_catalog', None):
      return None
    thumb = cv2.resize(cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2GRAY), (32, 12), interpolation=cv2.INTER_AREA)
    if not hasattr(self, '_weapon_ocr_thumb'):
      self._weapon_ocr_thumb = {'primary': None}
      self._weapon_ocr_ts = {'primary': 0.0}
      self._weapon_ocr_id = {'primary': None}
    now = time.time()
    prev_thumb = self._weapon_ocr_thumb.get('primary')
    diff_val = float(np.mean(cv2.absdiff(thumb, prev_thumb))) if prev_thumb is not None else 999.0
    if diff_val >= 4.5 or (diff_val >= 2.0 and (now - self._weapon_ocr_ts.get('primary', 0.0)) >= 0.35):
      self._weapon_ocr_thumb['primary'] = thumb
      self._weapon_ocr_ts['primary'] = now
      if diff_val >= 8.5:
        self._weapon_ocr_id['primary'] = None
        self._weapon_ocr_seq = int(getattr(self, '_weapon_ocr_seq', 0)) + 1
      self._schedule_weapon_ocr_async(crop_bgr, ocr_patch_bgr, word_vec, word_aspect)
    return self._weapon_ocr_id.get('primary')

  @staticmethod
  def _detect_gold_highlight_ratio(crop_bgr: np.ndarray) -> float:
    """Returns fraction of yellow/gold active-weapon highlight pixels (H 15-35, S > 100, V > 150)."""
    if crop_bgr is None or crop_bgr.size == 0:
      return 0.0
    hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
    gold = (hsv[:, :, 0] >= 15) & (hsv[:, :, 0] <= 35) & (hsv[:, :, 1] > 100) & (hsv[:, :, 2] > 150)
    cnt = int(np.count_nonzero(gold))
    if cnt < 12:
      return 0.0
    return float(cnt) / float(max(1, crop_bgr.shape[0] * crop_bgr.shape[1]))

  def detect_weapon_slots(self, frame: np.ndarray) -> Dict[str, Optional[str]]:
    """
    Sub-millisecond Primary Weapon & Fist detector using weapon_primary_roi:
    - Retains latest confirmed weapon PNG cleanly during dark/dim frames (< 0.1ms).
    - Prioritizes crisp weapon-name matching (live font cache + bitmap bank + async text_recognizer)
      over ambiguous silhouette lookalikes (e.g. M1887 vs M590), plus dedicated FIST detection.
    - Locks on Frame 1 when confident so PNG updates push within 1-2ms.
    """
    if self.hp_pipeline is None or frame is None or frame.size == 0:
      return {
        'primary': self.weapon_confirmed['primary'],
        'secondary': None,
        'activeSlot': 'primary' if self.weapon_confirmed['primary'] else None,
      }

    x1, y1, x2, y2 = self.hp_pipeline.get_weapon_pixel_box(frame, 'primary')
    crop = frame[y1:y2, x1:x2]
    if crop is None or crop.size == 0:
      return {
        'primary': self.weapon_confirmed['primary'],
        'secondary': None,
        'activeSlot': 'primary' if self.weapon_confirmed['primary'] else None,
      }

    now_ts = time.time()
    small_gray = cv2.cvtColor(
      cv2.resize(crop, (32, 16), interpolation=cv2.INTER_AREA),
      cv2.COLOR_BGR2GRAY
    )
    prev_small = getattr(self, '_last_weapon_crop_small', None)
    prev_ts = float(getattr(self, '_last_weapon_crop_ts', 0.0))
    confirmed_primary = self.weapon_confirmed['primary']
    ocr_cur = self._weapon_ocr_id.get('primary')
    cand_pending = (
      self.weapon_cand_count.get('primary', 0) > 0
      and self.weapon_cand.get('primary') != confirmed_primary
    )
    if (
      confirmed_primary is not None
      and prev_small is not None
      and prev_small.shape == small_gray.shape
      and (now_ts - prev_ts) < 0.5
      and not getattr(self, '_weapon_ocr_inflight', False)
      and not cand_pending
      and ocr_cur in (None, confirmed_primary)
    ):
      if float(np.mean(cv2.absdiff(small_gray, prev_small))) < 1.2:
        return {
          'primary': confirmed_primary,
          'secondary': None,
          'activeSlot': 'primary',
        }
    self._last_weapon_crop_small = small_gray
    self._last_weapon_crop_ts = now_ts

    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    p96_v = float(np.percentile(hsv[::2, ::2, 2], 96))
    gray_s = gray[::2, ::2]
    dyn_range = float(np.percentile(gray_s, 96) - np.percentile(gray_s, 25))
    is_dim = (p96_v < 118.0) or (dyn_range < 36.0)
    if is_dim:
      # Slot too dark/dim: retain latest confirmed weapon PNG without clearing or counting down
      return {
        'primary': self.weapon_confirmed['primary'],
        'secondary': None,
        'activeSlot': 'primary' if self.weapon_confirmed['primary'] else None,
      }

    word_vec, ocr_patch, word_box, word_aspect = self._extract_weapon_word_info(crop, hsv=hsv, gray=gray)
    word_id, word_score, word_margin, live_score = self._match_weapon_word_fast(word_vec, word_aspect)
    if (word_id is None or word_score < 0.56) and crop.shape[1] >= int(crop.shape[0] * 1.35):
      wv_f, p_f, b_f, a_f = self._extract_weapon_word_info(crop, hsv=hsv, gray=gray, allow_full=True)
      if wv_f is not None:
        fid, fsc, fmg, flsc = self._match_weapon_word_fast(wv_f, a_f)
        if fsc > word_score:
          word_vec, ocr_patch, word_box, word_aspect = wv_f, p_f, b_f, a_f
          word_id, word_score, word_margin, live_score = fid, fsc, fmg, flsc

    ocr_id = self._match_weapon_by_ocr(
      'primary', crop, ocr_patch_bgr=ocr_patch, word_vec=word_vec, word_aspect=word_aspect, is_dim=False
    )

    confident_word = (
      (ocr_id is not None)
      or (word_id is not None and live_score >= 0.80)
      or (word_id is not None and word_score >= 0.56 and word_margin >= 0.07)
    )
    if confident_word:
      sil_id, sil_score, sil_margin = None, 0.0, 0.0
    else:
      sil = self.extract_weapon_silhouette_mask(crop, exclude_box=word_box, hsv=hsv, gray=gray)
      sil_id, sil_score, sil_margin = self._match_weapon_template(sil) if sil is not None else (None, 0.0, 0.0)

    raw_val: Optional[str] = None
    req_frames = 1
    should_update = False

    if ocr_id is not None:
      raw_val = ocr_id
      req_frames = 1
      should_update = True
    elif word_id is not None and live_score >= 0.80:
      raw_val = word_id
      req_frames = 1
      should_update = True
    elif word_id is not None and word_score >= 0.56 and word_margin >= 0.07:
      raw_val = word_id
      req_frames = 1
      should_update = True
    elif word_id is not None and sil_id == word_id and word_score >= 0.44:
      raw_val = word_id
      req_frames = 1
      should_update = True
    elif sil_id is not None and sil_id != 'HEALING PISTOL' and (
      (sil_id == 'FIST' and sil_score >= 0.70 and sil_margin >= 0.06)
      or (sil_score >= 0.78 and sil_margin >= 0.07)
    ):
      raw_val = sil_id
      req_frames = 1
      should_update = True
    elif word_id is not None and word_score >= 0.50:
      raw_val = word_id
      req_frames = 2
      should_update = True
    elif sil_id is not None and (
      (sil_id == 'HEALING PISTOL' and sil_score >= 0.88)
      or (sil_id != 'HEALING PISTOL' and sil_score >= 0.72)
    ):
      raw_val = sil_id
      req_frames = 3 if sil_id == 'HEALING PISTOL' else 2
      should_update = True

    if should_update:
      if raw_val == self.weapon_cand['primary']:
        self.weapon_cand_count['primary'] += 1
      else:
        self.weapon_cand['primary'] = raw_val
        self.weapon_cand_count['primary'] = 1
      if self.weapon_cand_count['primary'] >= req_frames:
        self.weapon_confirmed['primary'] = raw_val
    else:
      self.weapon_cand_count['primary'] = 0

    self.weapon_confirmed['secondary'] = None
    self.active_weapon_slot = 'primary' if self.weapon_confirmed['primary'] else None
    return {
      'primary': self.weapon_confirmed['primary'],
      'secondary': None,
      'activeSlot': self.active_weapon_slot,
    }

  def capture_weapon_template(self, frame: np.ndarray) -> bool:
    """1-Key ('w') terminal helper to save clean 64x64 weapon masks to templates/weapons/*.png."""
    if self.hp_pipeline is None or frame is None or frame.size == 0:
      print("[WeaponCapture] HP Pipeline not active.", flush=True)
      return False

    slots = {}
    for num_key, slot_key in (('1', 'primary'), ('2', 'secondary')):
      x1, y1, x2, y2 = self.hp_pipeline.get_weapon_pixel_box(frame, slot_key)
      sil = self.extract_weapon_silhouette_mask(frame[y1:y2, x1:x2])
      slots[num_key] = (slot_key, sil)

    print("\n" + "-" * 60, flush=True)
    print(" WEAPON TEMPLATE CAPTURE ('w')", flush=True)
    print(f"  [1] Primary   : {'READY (silhouette found)' if slots['1'][1] is not None else 'EMPTY / NOT WHITE'}", flush=True)
    print(f"  [2] Secondary : {'READY (silhouette found)' if slots['2'][1] is not None else 'EMPTY / NOT WHITE'}", flush=True)
    try:
      choice = input(" Select slot [1 = Primary, 2 = Secondary, ENTER cancel]: ").strip()
    except EOFError:
      return False
    if choice not in ('1', '2'):
      print("[WeaponCapture] Canceled.", flush=True)
      return False

    slot_key, sil = slots[choice]
    if sil is None:
      print(f"[WeaponCapture] {slot_key} slot is empty or recalibrate box with [G] GEAR first.", flush=True)
      return False

    try:
      raw_id = input(" Enter weapon ID (e.g. m4a1, ump, m1887, mp40): ").strip()
    except EOFError:
      return False
    clean_id = ''.join(ch if (ch.isalnum() or ch in ('_', '-')) else '_' for ch in raw_id.lower()).strip('_')
    if not clean_id:
      print("[WeaponCapture] Empty weapon ID, canceled.", flush=True)
      return False

    os.makedirs(self.weapon_templates_dir, exist_ok=True)
    out_path = os.path.join(self.weapon_templates_dir, f"{clean_id}.png")
    cv2.imwrite(out_path, sil)
    total_cnt = self.reload_weapon_templates()
    print(f"[WeaponCapture] Saved {out_path} (64x64 mask). Loaded templates: {total_cnt}\n", flush=True)
    return True
