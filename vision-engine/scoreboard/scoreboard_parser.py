"""Dynamic scoreboard row/squad grouping, scroll detection, and hysteresis mixin."""

import itertools
import cv2
import numpy as np
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple


class ScoreboardParserMixin:
  """Parses dynamic scoreboard frames into stable squads with alive/dead hysteresis."""

  def _detect_scoreboard_scroll(self, slot1_bgr: np.ndarray, slot2_bgr: Optional[np.ndarray] = None) -> bool:
    """
    Detects when the scoreboard scrolls up or down across Slot 1 AND Slot 2.
    On scroll, resets transient row-indexed kill/color buffers and holds `scroll_settling_frames`
    while keeping `persistent_teams` frozen at their last-seen stats.
    """
    gray1 = cv2.cvtColor(slot1_bgr, cv2.COLOR_BGR2GRAY)
    small1 = cv2.resize(gray1, (32, 120), interpolation=cv2.INTER_AREA)

    small2 = None
    if slot2_bgr is not None and slot2_bgr.size > 0:
      gray2 = cv2.cvtColor(slot2_bgr, cv2.COLOR_BGR2GRAY)
      small2 = cv2.resize(gray2, (16, 120), interpolation=cv2.INTER_AREA)

    if self.prev_slot1_small is None:
      self.prev_slot1_small = small1
      self.prev_slot2_small = small2
      return False

    diff1 = float(np.mean(cv2.absdiff(small1, self.prev_slot1_small)))
    self.prev_slot1_small = small1

    diff2 = 0.0
    if small2 is not None and self.prev_slot2_small is not None and small2.shape == self.prev_slot2_small.shape:
      diff2 = float(np.mean(cv2.absdiff(small2, self.prev_slot2_small)))
    self.prev_slot2_small = small2

    if diff1 >= self.scroll_diff_threshold or diff2 >= 7.5:
      # Scroll motion detected: reset row-indexed state and settle briefly before reading
      self.scroll_settling_frames = 3
      self.kill_engine.reset()
      self.color_engine.reset_cache()
      self.squad_locks.clear()
      self.cached_player_names.clear()
      self.has_initial_roster = False
      self.ocr_attempts = 0
      self.prev_spectator_sq_small = None
      return True

    return False

  @staticmethod
  def _is_row_alive(
    frame: np.ndarray,
    s1_coords: Tuple[int, int, int, int],
    s2_coords: Tuple[int, int, int, int],
    y_abs_start: int,
    y_abs_end: int
  ) -> Tuple[bool, int]:
    """
    Classifies a single scoreboard row as ALIVE vs DEAD using vertical interior trimming
    and low-saturation bright white glyph pixel counts (eliminating row borders, yellow
    spectator highlight edges, and H.264 background bleed that falsely mark dead rows ALIVE).
    Returns (is_alive, white_text_px_count).
    """
    fh, fw = frame.shape[:2]
    row_h = max(1, y_abs_end - y_abs_start)
    my = max(2, int(row_h * 0.22))
    ry0 = max(0, y_abs_start + my)
    ry1 = min(fh, y_abs_end - my)
    if ry1 <= ry0:
      ry0, ry1 = max(0, y_abs_start), min(fh, y_abs_end)

    skull_pad = max(12, int(0.025 * fw))
    narrow_gap_start = s1_coords[2] + 6
    narrow_gap_end = max(narrow_gap_start, s2_coords[0] - skull_pad)
    if narrow_gap_end - narrow_gap_start >= 24:
      nx0, nx1 = narrow_gap_start, narrow_gap_end
    else:
      # Wide Slot 1 calibration covering badge + name: skip leftmost ~22% badge strip
      s1_w = max(1, s1_coords[2] - s1_coords[0])
      nx0 = min(fw - 1, s1_coords[0] + max(18, int(s1_w * 0.22)))
      nx1 = max(nx0 + 1, min(fw, s1_coords[2] - 4))

    name_zone = frame[ry0:ry1, nx0:nx1]
    if name_zone.size == 0:
      return True, 0

    gray = cv2.cvtColor(name_zone, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(name_zone, cv2.COLOR_BGR2HSV)
    sat = hsv[:, :, 1]

    # Dead rows in Free Fire dim gray text (px >= 165 <= 2, px >= 185 == 0); alive white names have 14..590+ px
    bright_185 = int(np.count_nonzero((gray >= 185) & (sat <= 95)))
    bright_168 = int(np.count_nonzero((gray >= 168) & (sat <= 95)))
    is_alive = (bright_185 >= 5) or (bright_168 >= 9 and float(np.percentile(gray, 99)) >= 168.0)
    return is_alive, bright_185

  @staticmethod
  def _is_valid_scoreboard_frame(
    frame: np.ndarray,
    s1_coords: Tuple[int, int, int, int],
    s2_coords: Tuple[int, int, int, int],
    kill_valid_rows: int,
    num_detected_rows: int = 12
  ) -> bool:
    """
    Validates that a real Free Fire scoreboard is currently open and aligned in view.
    Supports variable visible row counts (<4-player squads) while rejecting gameplay/map frames.
    """
    min_valid = max(2, min(4, max(2, num_detected_rows) // 2))
    if kill_valid_rows < min_valid:
      return False

    fh, fw = frame.shape[:2]
    mx0 = min(fw - 1, max(0, s1_coords[2] + 6))
    mx1 = min(fw, max(mx0 + 1, s2_coords[0] - 8))
    my0 = max(0, s1_coords[1])
    my1 = min(fh, s1_coords[3])
    if mx1 - mx0 < 20 or my1 - my0 < 40:
      return True

    mid_panel = frame[my0:my1, mx0:mx1]
    mid_gray = cv2.cvtColor(mid_panel, cv2.COLOR_BGR2GRAY)
    dark_ratio = float(np.count_nonzero(mid_gray <= 115)) / float(max(1, mid_gray.size))
    return dark_ratio >= 0.35

  @staticmethod
  def _detect_dynamic_rows_and_blocks(slot1: np.ndarray) -> Tuple[List[Tuple[int, int]], float, List[Tuple[int, int, int, float]]]:
    """
    Detects real player rows & squad blocks inside Slot 1 without assuming 4 players/team or 12 rows.
    Uses median-luminance divider valleys (immune to center white digits) + resolution-scaled gap splits.
    Returns: (blocks [(bs, be)], unit_row_h, rows [(blk_id, y_start, y_end, y_center)])
    """
    h, w = slot1.shape[:2]
    if h < 40 or w < 8:
      return [], max(24.0, h / 12.0), []

    est_badge_w = w if w <= max(48, int(h * 0.14)) else min(w, max(22, int(h * 0.085)))
    badge_strip = slot1[:, :est_badge_w]
    mx = max(2, badge_strip.shape[1] // 5)
    core = badge_strip[:, mx:badge_strip.shape[1] - mx] if badge_strip.shape[1] > 2 * mx + 4 else badge_strip
    hsv = cv2.cvtColor(core, cv2.COLOR_BGR2HSV)
    row_v75 = np.percentile(hsv[:, :, 2], 75, axis=1)
    # 50th percentile ignores narrow bright center digits so valleys occur cleanly at row dividers
    row_v50 = cv2.GaussianBlur(
      np.percentile(hsv[:, :, 2], 50, axis=1).astype(np.float32).reshape(-1, 1), (1, 3), 0
    ).ravel()

    gap_thr = min(60.0, max(44.0, float(np.percentile(row_v75, 5)) + 19.0))
    min_step = max(20, int(h / 15.0))

    valleys = []
    for y in range(2, h - 2):
      win_med = float(np.median(row_v50[max(0, y - min_step // 2):min(h, y + min_step // 2 + 1)]))
      if row_v50[y] <= win_med * 0.80 and row_v50[y] <= row_v50[y - 1] and row_v50[y] <= row_v50[y + 1]:
        if not valleys or (y - valleys[-1]) >= int(min_step * 0.72):
          valleys.append(y)
        elif row_v50[y] < row_v50[valleys[-1]]:
          valleys[-1] = y
    valley_diffs = [b - a for a, b in zip(valleys, valleys[1:]) if min_step <= (b - a) <= int(h / 4.2)]

    raw_active = row_v75 >= max(gap_thr, 48.0)
    raw_bands: List[Tuple[int, int]] = []
    s = None
    for y, a in enumerate(raw_active):
      if a and s is None:
        s = y
      elif not a and s is not None:
        if y - s >= min_step:
          raw_bands.append((s, y))
        s = None
    if s is not None and h - s >= min_step:
      raw_bands.append((s, h))

    closed = (row_v75 >= gap_thr).copy()
    all_gaps = []
    gs = None
    for y, a in enumerate(closed):
      if not a and gs is None:
        gs = y
      elif a and gs is not None:
        if gs > 2 and y < h - 2:
          all_gaps.append((gs, y, y - gs))
        gs = None

    gap_cut = 1 if h < 600 else 2
    if all_gaps:
      g_lens = sorted([gl for _, _, gl in all_gaps])
      if g_lens[-1] >= 7 and g_lens[0] <= 3:
        gap_cut = min(4, max(2, g_lens[-1] // 2))
    for gs, ge, gl in all_gaps:
      if gl <= gap_cut:
        closed[gs:ge] = True

    blocks: List[Tuple[int, int]] = []
    s = None
    for y, a in enumerate(closed):
      if a and s is None:
        s = y
      elif not a and s is not None:
        if y - s >= min_step:
          blocks.append((s, y))
        s = None
    if s is not None and h - s >= min_step:
      blocks.append((s, h))

    cand_uh = None
    pool = sorted([rh for rh in ([be - bs for bs, be in raw_bands] + valley_diffs) if min_step <= rh <= int(h / 4.2)])
    if pool:
      base = pool[min(1, len(pool) - 1)] if len(pool) > 2 and pool[0] < 0.78 * pool[1] else pool[0]
      clust = [x for x in pool if 0.82 * base <= x <= 1.24 * base]
      if len(clust) >= 2:
        cand_uh = float(np.median(clust))
      elif valley_diffs:
        cand_uh = float(np.median(valley_diffs))

    if not blocks:
      uh = cand_uh or (h / 12.0)
      k = max(1, min(12, int(round(h / uh))))
      sub_h = h / float(k)
      return [(0, h)], uh, [(0, int(round(i * sub_h)), int(round((i + 1) * sub_h)), (i + 0.5) * sub_h) for i in range(k)]

    interior_blocks = [(bs, be) for (bs, be) in blocks if bs > 4 and be < h - 4]
    fit_blocks = interior_blocks if interior_blocks else blocks

    max_row_cap = min(int(h / 4.2), int(est_badge_w * 2.3)) if w <= max(48, int(h * 0.14)) else int(h / 4.2)
    lo = max(20, int(h / 14.0))
    hi = max(lo + 1, min(max_row_cap, int((cand_uh or max_row_cap) * 1.35)))
    best_uh = cand_uh or (h / 12.0)
    best_cost = 1e9
    for uh in range(lo, hi + 1):
      err = 0.0
      total_k = 0
      for (bs, be) in fit_blocks:
        bh = be - bs
        if (bs <= 4 or be >= h - 4) and bh < uh * 0.90:
          total_k += 1
          continue
        k = max(1, min(4, int(round(bh / float(uh)))))
        err += abs(bh - k * uh) / float(uh)
        total_k += k
      reg = (abs(uh - cand_uh) / cand_uh * 0.30) if cand_uh else 0.0
      cost = err + reg + (0.5 if total_k > 13 else 0.0)
      if cost < best_cost:
        best_cost = cost
        best_uh = float(uh)

    rows_out: List[Tuple[int, int, int, float]] = []
    for blk_id, (bs, be) in enumerate(blocks):
      s_bs, s_be = bs, be
      in_v = [v for v in valleys if bs + 3 < v < be - 3]
      if bs <= 4 and in_v and (in_v[0] - s_bs) < 0.58 * best_uh and (s_be - in_v[0]) >= 0.75 * best_uh:
        s_bs = in_v[0]
      if be >= h - 4 and in_v and (s_be - in_v[-1]) < 0.58 * best_uh and (in_v[-1] - s_bs) >= 0.75 * best_uh:
        s_be = in_v[-1]
      bh = s_be - s_bs
      k = max(1, min(12, int(round(bh / best_uh))))
      sub_h = bh / float(k)
      for j in range(k):
        ry0 = int(round(s_bs + j * sub_h))
        ry1 = int(round(s_bs + (j + 1) * sub_h))
        if ry1 > ry0 + 6:
          rows_out.append((blk_id, ry0, ry1, (ry0 + ry1) / 2.0))
    return blocks, best_uh, rows_out

  def _score_squad_slice(
    self,
    rows: List[Dict[str, Any]],
    bg_lab: np.ndarray,
    kill_valid_mask: List[bool],
    blk_bounds: Tuple[int, int],
    s1_h: int,
    unit_h: float = 0.0
  ) -> Optional[Dict[str, Any]]:
    """
    Scores a cohesive squad slice of ANY size (1 to 4 players) detected inside a scoreboard block,
    supporting full alive squads, mixed alive+dead squads, and 100%-dead dimmed squads.
    """
    if not rows or len(rows) > 4:
      return None

    alive_rows = [r for r in rows if r['alive']]
    row_colors: List[str] = []
    vivid_colors: List[str] = []
    chroma_vals: List[float] = []
    badge_v75_vals: List[float] = []
    valid_dead_mates = 0

    for r in rows:
      badge = r['badge_crop']
      slot_id = (r['slot'] - 1)
      has_digit = slot_id < len(kill_valid_mask) and kill_valid_mask[slot_id]
      v_ratio, m_sat, _ = self.color_engine.measure_badge_chroma(badge)
      v75 = 0.0
      if badge is not None and badge.size > 0:
        inner = self.color_engine._crop_badge_interior(badge)
        bhsv = cv2.cvtColor(inner, cv2.COLOR_BGR2HSV)
        v75 = float(np.percentile(bhsv[:, :, 2], 75))
      badge_v75_vals.append(v75)

      cname, _ = self.color_engine.extract_row_color(
        badge, bg_lab, slot_idx=slot_id, is_alive=r['alive'], allow_dimmed_hue=True, use_vote=False
      )
      row_colors.append(cname)
      if cname in self.color_engine.CANONICAL_COLORS:
        vivid_colors.append(cname)
      elif not r['alive'] and v75 >= 56.0 and has_digit:
        valid_dead_mates += 1
      if r['alive']:
        chroma_vals.append(v_ratio * m_sat)

    sq_chroma = float(np.median(chroma_vals)) if chroma_vals else 0.0
    mean_v75 = float(np.mean(badge_v75_vals)) if badge_v75_vals else 0.0
    digit_hits = sum(1 for r in rows if (r['slot'] - 1) < len(kill_valid_mask) and kill_valid_mask[r['slot'] - 1])

    sq_color = "UNKNOWN"
    is_achromatic_dead = False
    n_len = len(rows)

    if vivid_colors:
      counts = Counter(vivid_colors)
      winner, win_cnt = counts.most_common(1)[0]
      if n_len == 1 and mean_v75 < 58.0:
        return None
      if winner == "GRAY" and not alive_rows and mean_v75 < 56.0:
        return None
      effective_matches = win_cnt + (valid_dead_mates if winner == "GRAY" else 0)
      req_matches = 1 if n_len == 1 else max(2, (n_len + 1) // 2)
      if effective_matches < req_matches:
        return None
      sq_color = winner
    elif not alive_rows:
      if mean_v75 < 56.0 or (n_len >= 2 and digit_hits < 1):
        return None
      is_achromatic_dead = True
      sq_color = "GRAY"
      effective_matches = valid_dead_mates
    else:
      return None

    sq_hex = self.color_engine.hex_map.get(sq_color, "#9EA7B0")
    row_span = (rows[0]['y_range'][1] - rows[0]['y_range'][0]) if rows else 0
    clipped_h = (unit_h > 0 and row_span < 0.88 * unit_h)
    is_edge_clipped = ((blk_bounds[0] <= 4 or blk_bounds[1] >= s1_h - 4) and n_len == 1 and (clipped_h or blk_bounds[0] <= 2))
    return {
      'sq_idx': rows[0].get('squad_idx', 0),
      'start_row': rows[0]['slot'] - 1,
      'rows': rows,
      'color': sq_color,
      'hex': sq_hex,
      'chroma': sq_chroma,
      'unanimous': (effective_matches >= n_len and n_len >= 2),
      'is_achromatic_dead': is_achromatic_dead,
      'is_edge_clipped': is_edge_clipped,
      'at_border': bool(blk_bounds[0] <= 4 or blk_bounds[1] >= s1_h - 4),
      'digit_hits': digit_hits,
      'quality_score': effective_matches * 10 + n_len,
    }

  def _group_dynamic_squads(
    self,
    blocks: List[Tuple[int, int]],
    raw_players: List[Dict[str, Any]],
    bg_lab: np.ndarray,
    kill_valid_mask: List[bool],
    s1_h: int,
    unit_h: float = 0.0
  ) -> List[Dict[str, Any]]:
    """
    Groups detected player rows into squads of size 1..4 using inter-team block gaps
    and chromatic consistency (splits distinct vivid colors inside one block, and merges
    consecutive same-color fragments split only by narrow intra-team dividers).
    """
    by_blk: Dict[int, List[Dict[str, Any]]] = {}
    for p in raw_players:
      by_blk.setdefault(p['blk_id'], []).append(p)

    pre_runs: List[Tuple[List[Dict[str, Any]], Optional[str], Tuple[int, int]]] = []
    for blk_id in sorted(by_blk.keys()):
      blk_rows = by_blk[blk_id]
      blk_bounds = blocks[blk_id] if blk_id < len(blocks) else (0, s1_h)

      row_cnames = []
      for r in blk_rows:
        cn, _ = self.color_engine.extract_row_color(
          r['badge_crop'], bg_lab, slot_idx=r['slot'] - 1, is_alive=r['alive'], allow_dimmed_hue=True, use_vote=False
        )
        row_cnames.append(cn)

      cur_run: List[Dict[str, Any]] = []
      cur_chrom: Optional[str] = None
      for r, cn in zip(blk_rows, row_cnames):
        is_chrom = cn in self.color_engine.CANONICAL_COLORS and cn != "GRAY"
        if cur_run and (len(cur_run) >= 4 or (is_chrom and cur_chrom is not None and cn != cur_chrom)):
          pre_runs.append((cur_run, cur_chrom, (cur_run[0]['y_range'][0], cur_run[-1]['y_range'][1])))
          cur_run = []
          cur_chrom = None
        cur_run.append(r)
        if is_chrom and cur_chrom is None:
          cur_chrom = cn
      if cur_run:
        pre_runs.append((cur_run, cur_chrom, blk_bounds))

    # Re-merge consecutive runs separated by small intra-team gap (<=12px) that share exact chromatic color
    merged_runs: List[Tuple[List[Dict[str, Any]], Optional[str], Tuple[int, int]]] = []
    for run, chrom, bnd in pre_runs:
      if (
        merged_runs
        and chrom is not None
        and len(merged_runs[-1][0]) + len(run) <= 4
      ):
        prev_run, prev_chrom, prev_bnd = merged_runs[-1]
        if prev_chrom == chrom and (run[0]['y_range'][0] - prev_run[-1]['y_range'][1]) <= 12:
          combined = prev_run + run
          merged_runs[-1] = (combined, chrom, (prev_bnd[0], bnd[1]))
          continue
      merged_runs.append((run, chrom, bnd))

    selected: List[Dict[str, Any]] = []
    for sq_counter, (run, _chrom, blk_bounds) in enumerate(merged_runs):
      draft = self._score_squad_slice(run, bg_lab, kill_valid_mask, blk_bounds, s1_h, unit_h=unit_h)
      if draft is not None:
        draft['sq_idx'] = sq_counter
        selected.append(draft)
    return selected

  def _assign_squad_badge_slots(self, squad_rows: List[Dict[str, Any]]) -> List[int]:
    """
    Reads player badge digits (1-4) for every row in a scoreboard squad and solves the
    optimal unique {1,2,3,4} permutation so kills follow the player's fixed left-HUD slot
    even when scoreboard rows re-order by kills.
    """
    n_rows = len(squad_rows)
    if n_rows == 0:
      return []
    k = min(4, n_rows)
    row_scores = [self.kill_engine.classify_badge_number_scores(r.get('badge_crop')) for r in squad_rows[:k]]

    best_perm = tuple(range(1, k + 1))
    best_total = -1e9
    for perm in itertools.permutations((1, 2, 3, 4), k):
      # Tiny tie-break favors identity 1..k when badge digits are blank/unreadable
      score_sum = sum(row_scores[i].get(perm[i], 0.0) for i in range(k))
      tie_bonus = sum(1e-4 for i in range(k) if perm[i] == i + 1)
      total = score_sum + tie_bonus
      if total > best_total:
        best_total = total
        best_perm = perm

    assigned = list(best_perm)
    while len(assigned) < n_rows:
      assigned.append(min(4, len(assigned) + 1))
    return assigned

  def _apply_team_state_hysteresis(
    self,
    t_key: str,
    t_obj: Dict[str, Any],
    is_achromatic_dead: bool = False,
    is_edge_clipped: bool = False,
    at_border: bool = False
  ) -> Optional[Dict[str, Any]]:
    """
    Applies temporal latching to prevent dead players/teams from flickering back to ALIVE,
    reads & locks dead players' kills monotonically once confirmed, and keeps dead/eliminated
    teams locked to their latest highest kills throughout the match.
    """
    prev = self.persistent_teams.get(t_key)
    if t_key in getattr(self, 'manual_eliminated_colors', ()):
      prev_players = prev.get('players', []) if prev else []
      for p_idx, pl in enumerate(t_obj.get('players', [])):
        if p_idx < len(prev_players):
          pl['kills'] = max(prev_players[p_idx].get('kills', 0), pl.get('kills', 0))
        pl['alive'] = False
        pl['hp'] = 0.0
        pl['color'] = 'DEAD'
        pl['hex'] = '#555555'
      t_obj['alive'] = 0
      t_obj['eliminated'] = True
      t_obj['hp'] = 0.0
      t_obj['kills'] = max(prev.get('kills', 0) if prev else 0, sum(pl.get('kills', 0) for pl in t_obj.get('players', [])))
      return t_obj
    tracker = self.team_alive_streaks.setdefault(
      t_key, {'dead_streak': 0, 'revive_streak': 0, 'pl_revive': [0, 0, 0, 0], 'pl_dead': [0, 0, 0, 0]}
    )

    if prev is None:
      if t_obj['alive'] == 0:
        t_obj['eliminated'] = True
        for pl in t_obj['players']:
          pl['alive'] = False
          pl['hp'] = 0.0
          pl['color'] = 'DEAD'
          pl['hex'] = '#555555'
      else:
        t_obj['eliminated'] = False
      return t_obj

    # Protect already-registered teams against partial top/bottom edge scroll clips (1..3 missing rows)
    prev_players = prev.get('players', [])
    if (is_edge_clipped or at_border) and len(prev_players) > len(t_obj['players']):
      return None

    # If team is confirmed dead on screen: keep latest dead kills (accept clean locked updates, preserve on dropout)
    was_eliminated = bool(prev.get('eliminated', prev.get('alive', 0) == 0))
    if was_eliminated and t_obj['alive'] == 0:
      merged_players = []
      max_cnt = max(len(prev_players), len(t_obj['players']))
      all_cur_locked = len(t_obj['players']) > 0 and all(p.get('killLocked', False) for p in t_obj['players'])
      for p_idx in range(max_cnt):
        prev_pl = dict(prev_players[p_idx]) if p_idx < len(prev_players) else None
        cur_pl = dict(t_obj['players'][p_idx]) if p_idx < len(t_obj['players']) else None
        if cur_pl is not None and prev_pl is not None:
          cur_pl['alive'] = False
          cur_pl['hp'] = 0.0
          cur_pl['color'] = 'DEAD'
          cur_pl['hex'] = '#555555'
          if not cur_pl.get('killLocked', False):
            cur_pl['kills'] = prev_pl.get('kills', 0)
          merged_players.append(cur_pl)
        elif prev_pl is not None:
          merged_players.append(prev_pl)
        elif cur_pl is not None:
          merged_players.append(cur_pl)
      t_obj['players'] = merged_players
      t_obj['alive'] = 0
      t_obj['eliminated'] = True
      t_obj['hp'] = 0.0
      cur_sum = sum(pl['kills'] for pl in merged_players)
      t_obj['kills'] = cur_sum if all_cur_locked else max(prev.get('kills', 0), cur_sum)
      return t_obj

    raw_alive_now = sum(1 for pl in t_obj['players'] if pl.get('alive', False))

    # Guard an already-ALIVE GRAY/WHITE team against ambiguous all-dead achromatic match
    if is_achromatic_dead and prev.get('alive', 0) > 0:
      tracker['dead_streak'] += 1
      if tracker['dead_streak'] < 3:
        return None
    else:
      for p_idx, pl in enumerate(t_obj['players']):
        was_alive = prev_players[p_idx].get('alive', True) if p_idx < len(prev_players) else True
        now_alive = pl.get('alive', False)
        if not was_alive and now_alive:
          tracker['pl_revive'][p_idx] += 1
          tracker['pl_dead'][p_idx] = 0
          if tracker['pl_revive'][p_idx] < 2:
            pl['alive'] = False
            pl['hp'] = 0.0
            pl['color'] = 'DEAD'
            pl['hex'] = '#555555'
        elif was_alive and not now_alive:
          tracker['pl_dead'][p_idx] += 1
          tracker['pl_revive'][p_idx] = 0
          # Do not mask a full-squad wipe on frame 1 or pl_dead + dead_streak double-stack (3-4 cycles).
          if tracker['pl_dead'][p_idx] < 2 and raw_alive_now > 0:
            pl['alive'] = True
            pl['color'] = t_obj['colorName']
            pl['hex'] = t_obj['color']
        else:
          tracker['pl_revive'][p_idx] = 0
          tracker['pl_dead'][p_idx] = 0

    stabilized_alive = sum(1 for pl in t_obj['players'] if pl['alive'])

    if was_eliminated and stabilized_alive > 0:
      tracker['revive_streak'] += 1
      tracker['dead_streak'] = 0
      if tracker['revive_streak'] < 2:
        stabilized_alive = 0
    elif not was_eliminated and stabilized_alive == 0:
      tracker['dead_streak'] += 1
      tracker['revive_streak'] = 0
      if tracker['dead_streak'] < 2 and not is_achromatic_dead:
        stabilized_alive = prev['alive']
        t_obj['players'] = [dict(p) for p in prev['players']]
    else:
      tracker['dead_streak'] = 0
      tracker['revive_streak'] = 0

    t_obj['alive'] = stabilized_alive
    if t_obj['alive'] == 0:
      t_obj['eliminated'] = True
      t_obj['hp'] = 0.0
      for pl in t_obj['players']:
        pl['alive'] = False
        pl['hp'] = 0.0
        pl['color'] = 'DEAD'
        pl['hex'] = '#555555'
    else:
      t_obj['eliminated'] = False

    # Preserve kills monotonically on dead players & guard uninitialized scroll frames
    for p_idx, pl in enumerate(t_obj['players']):
      if p_idx < len(prev_players):
        prev_pl = prev_players[p_idx]
        is_locked = pl.get('killLocked', False)
        if not pl.get('alive', True):
          if is_locked or pl['kills'] > prev_pl.get('kills', 0):
            pl['kills'] = max(prev_pl.get('kills', 0), pl['kills'])
          else:
            pl['kills'] = prev_pl.get('kills', pl['kills'])
        elif not is_locked:
          pl['kills'] = prev_pl.get('kills', pl['kills'])
    t_obj['kills'] = sum(pl['kills'] for pl in t_obj['players'])
    if t_obj['alive'] == 0 and t_obj['kills'] < prev.get('kills', 0):
      t_obj['kills'] = prev['kills']

    return t_obj
