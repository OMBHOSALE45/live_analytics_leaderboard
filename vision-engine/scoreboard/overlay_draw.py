"""OpenCV live diagnostic HUD overlay drawing mixin for ThreadedScoreboardDetector."""

import cv2
import numpy as np
from typing import Any, Dict, List, Optional, Tuple

try:
  from team_names import resolve_team_identity
except ImportError:
  from ..team_names import resolve_team_identity


class OverlayDrawMixin:
  """Draws live scoreboard, HP, gear, and team diagnostic borders on OpenCV preview frames."""

  def draw_visual_overlay(self, frame: np.ndarray) -> np.ndarray:
    preview = frame.copy()
    h, w = preview.shape[:2]

    res = None
    hp_res = None
    spec_col = None
    badge_slots: List[Dict[str, Any]] = []
    act_slot = None
    act_box = None
    with self.lock:
      if self.roster_locked:
        return preview
      hp_res = self.latest_hp_result
      spec_col = self.spectated_color
      badge_slots = list(self.spectated_badge_slots)
      act_slot = self.active_player_slot
      act_box = self.active_player_box
      if self.role != "spectator":
        if self.latest_result is not None:
          res = self.latest_result
        if hp_res is None and res is not None:
          hp_res = res.get('hp_result')

    if self.role == "spectator":
      if hp_res is not None and self.hp_pipeline is not None:
        preview = self.hp_pipeline.draw_debug_overlay(preview, hp_res, show_canvas_preview=False)
        self._draw_left_hud_borders(preview, spec_col, badge_slots, act_slot, act_box, spectator_banner=True)
      else:
        cv2.putText(preview, "MAIN STREAM: WAITING FOR LEFT HUD...", (30, 50),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 230, 255), 2)
      return preview

    if res is None:
      cv2.putText(preview, "INITIALIZING AI VISION ENGINE...", (40, 60),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 230, 255), 2)
      if self.hp_pipeline is not None:
        if hp_res is not None:
          preview = self.hp_pipeline.draw_debug_overlay(preview, hp_res, show_canvas_preview=False)
        self._draw_left_hud_borders(preview, spec_col, badge_slots, act_slot, act_box, spectator_banner=False)
      return preview

    s1 = res.get('s1_coords', (0, 0, 0, 0))
    s2 = res.get('s2_coords', (0, 0, 0, 0))
    s2_row_h = max(1.0, (s2[3] - s2[1]) / 12.0)

    s1_label = "SLOT 1: TEAMS & PLAYER NAMES" if self.role == "spectator" else "SLOT 1: TEAM COLORS"
    cv2.rectangle(preview, (s1[0], s1[1]), (s1[2], s1[3]), (0, 255, 0), 2)
    cv2.putText(preview, s1_label, (s1[0], max(20, s1[1] - 8)),
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 0), 1, cv2.LINE_AA)

    cv2.rectangle(preview, (s2[0], s2[1]), (s2[2], s2[3]), (0, 230, 255), 2)
    cv2.putText(preview, "SLOT 2: KILLS", (s2[0] - 15, max(20, s2[1] - 8)),
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 230, 255), 1, cv2.LINE_AA)

    for idx_p, p in enumerate(res.get('parsed_players', [])):
      y0, y1 = p.get('y_range', (0, 0))
      y_center = p.get('y_center', (y0 + y1) / 2.0)
      y_abs = s1[1] + int(y_center)

      dot_x = s1[0] + 12
      if p['alive']:
        color_bgr = self.color_engine.hex_to_bgr(p.get('hex', '#00E5FF'))
        cv2.circle(preview, (dot_x, y_abs), 5, color_bgr, -1)
        cv2.circle(preview, (dot_x, y_abs), 5, (255, 255, 255), 1)
        cv2.rectangle(preview, (s1[0], s1[1] + y0), (s1[2], s1[1] + y1), (0, 200, 0), 1)
        text_color = (255, 255, 255)
        status_txt = f"#{p.get('slot_in_squad', idx_p + 1)} {p['name']} ({p['kills']}k)"
      else:
        cv2.circle(preview, (dot_x, y_abs), 5, (55, 55, 55), -1)
        cv2.circle(preview, (dot_x, y_abs), 5, (95, 95, 95), 1)
        cv2.rectangle(preview, (s1[0], s1[1] + y0), (s1[2], s1[1] + y1), (45, 45, 45), 1)
        text_color = (110, 110, 110)
        status_txt = f"#{p.get('slot_in_squad', idx_p + 1)} {p['name']} ({p['kills']}k) [DEAD]"

      cv2.putText(preview, status_txt, (s1[0] + 25, y_abs + 4),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.42, text_color, 1, cv2.LINE_AA)

      k_y = s2[1] + int(p.get('s2_y_center', y_center)) + 4
      k_x = max(0, s2[0] - 26)
      k_col = (0, 255, 120) if p.get('kill_locked', False) else (0, 220, 255)
      cv2.putText(preview, f"{p['kills']}", (k_x, k_y),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.44, k_col, 1, cv2.LINE_AA)

      if res.get('spectatedRow') == idx_p:
        cv2.rectangle(preview, (s1[0], s1[1] + y0), (s2[2], s1[1] + y1), (0, 215, 255), 2)
        cv2.putText(preview, "EYE", (s2[2] + 6, y_abs + 4),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 215, 255), 1, cv2.LINE_AA)

    hud_end_x = max(200, s1[0] - 15) if s1[0] > 200 else w
    cv2.rectangle(preview, (0, 0), (hud_end_x, 36), (15, 10, 25), -1)
    cv2.line(preview, (0, 36), (hud_end_x, 36), (70, 50, 100), 1)

    teams = res.get('teams', [])
    total_kills = sum(t['kills'] for t in teams)
    total_alive = sum(t['alive'] for t in teams)
    hud_text = (
      f"LIVE SCOREBOARD AI TRACKER | FPS: {self.fps_display:.1f} | "
      f"TEAMS: {len(teams)} | ALIVE: {total_alive} | KILLS: {total_kills}"
    )
    cv2.putText(preview, hud_text, (18, 24),
                cv2.FONT_HERSHEY_SIMPLEX, 0.48, (230, 230, 255), 1, cv2.LINE_AA)

    # 12-Team Persistent Leaderboard Sidebar (Lobby Registration & Match-Locked Mode)
    display_teams = teams[:self.max_display_teams]
    row_step = 22
    panel_w = 365
    panel_h = 38 + (max(1, len(display_teams)) * row_step)
    cv2.rectangle(preview, (15, 44), (15 + panel_w, 44 + panel_h), (20, 14, 32), -1)
    cv2.rectangle(preview, (15, 44), (15 + panel_w, 44 + panel_h), (120, 80, 180), 1)

    mode_tag = "LOCKED" if self.roster_locked else "LOBBY ['l' LOCK]"
    cv2.putText(
      preview,
      f"LEADERBOARD ({len(teams)} TEAMS) | {mode_tag}",
      (25, 64),
      cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 255, 140) if self.roster_locked else (0, 230, 255), 1, cv2.LINE_AA
    )

    for idx, t in enumerate(display_teams):
      y_pos = 86 + (idx * row_step)
      t_bgr = self.color_engine.hex_to_bgr(t['color'])
      is_vis = t.get('isVisible', True)
      is_dead = (t.get('alive', 0) == 0)

      cv2.rectangle(preview, (25, y_pos - 10), (32, y_pos + 3), (65, 65, 65) if is_dead else t_bgr, -1)
      if is_dead:
        txt_col = (110, 110, 115)
        tag = " [DEAD]"
      else:
        txt_col = (255, 255, 255) if is_vis else (175, 180, 195)
        tag = "" if is_vis else " [SAVED]"

      row_str = f"#{t['rank']:<2} {t['name']:15s} {t['kills']}K ({t['alive']} alive){tag}"
      cv2.putText(preview, row_str, (38, y_pos),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.40, txt_col, 1, cv2.LINE_AA)

    if self.hp_pipeline is not None:
      if hp_res:
        preview = self.hp_pipeline.draw_debug_overlay(preview, hp_res, show_canvas_preview=False, in_place=True)
      self._draw_left_hud_borders(
        preview, spec_col, badge_slots, act_slot, act_box,
        spectator_banner=False,
        max_banner_x=max(220, s1[0] - 8) if s1[0] > 220 else None
      )

    return preview

  def _draw_left_hud_borders(
    self,
    preview: np.ndarray,
    spec_col: Optional[str],
    badge_slots: List[Dict[str, Any]],
    act_slot: Optional[int],
    act_box: Optional[Tuple[int, int, int, int]],
    spectator_banner: bool = False,
    max_banner_x: Optional[int] = None
  ):
    """Draws calibration borders for Left HUD 1-4 color badges and above-head player corridor."""
    if self.hp_pipeline is None:
      return
    h, w = preview.shape[:2]
    b_x1, b_y1, b_x2, b_y2 = self.hp_pipeline.get_badges_pixel_box(preview)
    cv2.rectangle(preview, (b_x1, b_y1), (b_x2, b_y2), (255, 220, 0), 2)
    for bs in badge_slots:
      sx0, sy0, sx1, sy1 = bs['box']
      c_bgr = self.color_engine.hex_to_bgr(self.color_engine.hex_map.get(bs['color'], '#555555'))
      cv2.rectangle(preview, (sx0, sy0), (sx1, sy1), c_bgr, 1)

    hx1, hy1, hx2, hy2 = self.hp_pipeline.get_head_corridor_pixel_box(preview)
    cv2.rectangle(preview, (hx1, hy1), (hx2, hy2), (0, 165, 255), 1)
    cv2.putText(preview, "CORRIDOR", (hx1 + 4, max(16, hy1 + 13)),
                cv2.FONT_HERSHEY_SIMPLEX, 0.36, (0, 165, 255), 1, cv2.LINE_AA)

    wx1, wy1, wx2, wy2 = self.hp_pipeline.get_weapon_pixel_box(preview, 'primary')
    wx_o1, wy_o1, wx_o2, wy_o2 = wx1, wy1, wx2, wy2
    w_name = self.weapon_confirmed.get('primary') or ''
    w_col = (0, 215, 255) if w_name else (230, 180, 70)
    cv2.rectangle(preview, (wx1, wy1), (wx2, wy2), w_col, 2 if w_name else 1)
    w_lbl = f"W1:{w_name}" if w_name else "W1"
    w_lbl_y = (wy2 + 13) if (wy2 + 15) < h else max(16, wy1 - 5)
    cv2.putText(preview, w_lbl, (wx1, w_lbl_y),
                cv2.FONT_HERSHEY_SIMPLEX, 0.40, w_col, 1, cv2.LINE_AA)

    armor_outer = self.hp_pipeline.get_armor_pixel_box(preview)
    if armor_outer is not None:
      ax_o1, ay_o1, ax_o2, ay_o2 = armor_outer
      cv2.rectangle(preview, (ax_o1, ay_o1), (ax_o2, ay_o2), (0, 210, 255), 1)
      for a_key, a_tag, pbox in (
        ('helmet', 'H', self.hp_pipeline.get_helmet_pixel_box(preview)),
        ('vest', 'V', self.hp_pipeline.get_vest_pixel_box(preview)),
      ):
        if pbox is None:
          continue
        px0, py0, px1, py1 = pbox
        cv2.rectangle(preview, (px0, py0), (px1, py1), (0, 240, 255), 1)
        lvl = self.armor_confirmed.get(a_key)
        a_lbl = f"{a_tag}:{lvl}" if lvl is not None else a_tag
        cv2.putText(preview, a_lbl, (px0 + 2, max(12, py0 - 3)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.35, (0, 240, 255), 1, cv2.LINE_AA)

    if act_box is not None:
      ax1, ay1, ax2, ay2 = act_box
      cv2.rectangle(preview, (ax1, ay1), (ax2, ay2), (0, 255, 120), 2)
      if act_slot is not None:
        cv2.putText(preview, f"P#{act_slot}", (ax1, max(16, ay1 - 5)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 255, 120), 1, cv2.LINE_AA)

    if spec_col:
      t_disp, _ = resolve_team_identity(self.team_name_map, spec_col, self.stream_id)
      s_bgr = self.color_engine.hex_to_bgr(self.color_engine.hex_map.get(spec_col, '#00E5FF'))
      slot_lbl = f" | P#{act_slot}" if act_slot is not None else ""
      label_txt = f"SPECTATING: {t_disp} ({spec_col}){slot_lbl}"
      (tw, _), _ = cv2.getTextSize(label_txt, cv2.FONT_HERSHEY_SIMPLEX, 0.43, 1)
      box_w = tw + 18
      if spectator_banner:
        bx0, by0, bx1_box, by1_box = 15, 10, max(320, 15 + box_w), 42
      else:
        limit_x = min(w - 10, max_banner_x) if max_banner_x is not None else (w - 10)
        gear_rects = [(wx_o1 - 6, wy_o1 - 14, wx_o2 + 6, wy_o2 + 18)]
        if armor_outer is not None:
          ax_o1, ay_o1, ax_o2, ay_o2 = armor_outer
          gear_rects.append((ax_o1 - 6, ay_o1 - 16, ax_o2 + 6, ay_o2 + 14))
        min_gear_x = min(r[0] for r in gear_rects)
        candidates = [
          (max(15, min(limit_x - box_w, hx2 - box_w)), min(h - 32, max(44, hy2 + 6))),
          (max(15, min_gear_x - box_w - 8), min(h - 32, max(44, wy_o1))),
          (max(15, min(limit_x - box_w, hx1)), max(12, hy1 - 32)),
        ]
        bx0, by0 = candidates[0]
        for cx0, cy0 in candidates:
          cx1, cy1 = min(w - 10, cx0 + box_w), min(h - 6, cy0 + 26)
          if not any(cx0 < gx1 and cx1 > gx0 and cy0 < gy1 and cy1 > gy0 for (gx0, gy0, gx1, gy1) in gear_rects):
            bx0, by0 = cx0, cy0
            break
        bx1_box, by1_box = min(w - 10, bx0 + box_w), min(h - 6, by0 + 26)
      cv2.rectangle(preview, (bx0, by0), (bx1_box, by1_box), (18, 12, 30), -1)
      cv2.rectangle(preview, (bx0, by0), (bx1_box, by1_box), s_bgr, 2)
      cv2.putText(preview, label_txt, (bx0 + 8, by1_box - 7),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.43, (255, 255, 255), 1, cv2.LINE_AA)
