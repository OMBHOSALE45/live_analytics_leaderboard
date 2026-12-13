import os
import json
import time
from typing import Dict, Any, Optional, List, Tuple
import cv2
import numpy as np

from .dark_masker import DarkMasker
from .bar_analyzer import BarAnalyzer
from .temporal_filter import TemporalFilter


class HPTrackerPipeline:
    """
    Unified Dark-Masked Health Bar Tracker:
    - Zero-training, CPU-only, ultra-fast (< 1.0 ms per frame).
    - Pipeline:
        Frame -> DarkMasker (Permanent-Lock White Bar Inner-Core Slicing)
              -> BarAnalyzer (Contiguous L-to-R Scan, Zero BG Bleed)
              -> TemporalFilter (Median Smoothing, Hysteresis, Debounce, Team Flush)
              -> Structured HP Output (0.0-100.0%, ALIVE/KNOCKED/DEAD)
    """

    def __init__(self, config_path: Optional[str] = None):
        if config_path is None:
            config_path = os.path.abspath(
                os.path.join(os.path.dirname(__file__), "..", "config", "hp_config.json")
            )

        self.config_path = config_path
        self.config = {}
        self._last_config_mtime: Optional[float] = None
        self._last_config_check: float = 0.0
        if os.path.exists(config_path):
            try:
                with open(config_path, "r", encoding="utf-8") as f:
                    self.config = json.load(f)
            except (json.JSONDecodeError, OSError) as err:
                print(f"[HPTracker Warning] Could not parse {config_path}: {err}; using fallback defaults.", flush=True)
                self.config = {}
            try:
                self._last_config_mtime = os.stat(config_path).st_mtime
            except OSError:
                pass

        self.dark_masker = DarkMasker(self.config)
        self.bar_analyzer = BarAnalyzer(self.config)
        self.temporal_filter = TemporalFilter(self.config, num_slots=4)

        self.total_frames_processed = 0
        self.avg_latency_ms = 0.0

    def reload_config(self):
        """Reloads configuration from disk, refreshes dark-mask lock, and flushes temporal buffers."""
        if self.config_path and os.path.exists(self.config_path):
            try:
                with open(self.config_path, "r", encoding="utf-8") as f:
                    self.config = json.load(f)
            except (json.JSONDecodeError, OSError) as err:
                print(f"[HPTracker Warning] Skipping reload of invalid {self.config_path}: {err}", flush=True)
                return
            try:
                self._last_config_mtime = os.stat(self.config_path).st_mtime
            except OSError:
                pass
            self.dark_masker._load_config_dict(self.config)
            self.bar_analyzer._load_config_dict(self.config)
            self.temporal_filter._load_config_dict(self.config)
            self.temporal_filter.flush_buffers()

    def check_and_reload_if_changed(self, min_interval: float = 1.0) -> bool:
        """Hot-reloads hp_config.json automatically when externally recalibrated."""
        now = time.time()
        if (now - self._last_config_check) < min_interval:
            return False
        self._last_config_check = now
        if not self.config_path or not os.path.exists(self.config_path):
            return False
        try:
            mtime = os.stat(self.config_path).st_mtime
        except OSError:
            return False
        if self._last_config_mtime is not None and mtime == self._last_config_mtime:
            return False
        self.reload_config()
        return True

    DEFAULT_HEAD_CORRIDOR_ROI = [0.35, 0.28, 0.65, 0.65]
    DEFAULT_WEAPON_PRIMARY_ROI = [0.785, 0.088, 0.858, 0.132]
    DEFAULT_WEAPON_SECONDARY_ROI = [0.86, 0.088, 0.933, 0.132]

    @staticmethod
    def _norm_to_pixel_box(
        norm: List[float],
        fw: int,
        fh: int,
        min_w: int = 2,
        min_h: int = 4
    ) -> Tuple[int, int, int, int]:
        nx1, ny1, nx2, ny2 = [float(v) for v in norm]
        x1 = max(0, min(fw - min_w, int(round(nx1 * fw))))
        y1 = max(0, min(fh - min_h, int(round(ny1 * fh))))
        x2 = max(x1 + min_w, min(fw, int(round(nx2 * fw))))
        y2 = max(y1 + min_h, min(fh, int(round(ny2 * fh))))
        return x1, y1, x2, y2

    def get_badges_norm(self) -> List[float]:
        """Returns resolution-independent [x1, y1, x2, y2] (0.0-1.0) for bottom-left 1-4 color badges."""
        raw = self.config.get("badges_roi")
        if isinstance(raw, list) and len(raw) == 4:
            return [float(v) for v in raw]
        canvas = self.config.get("canvas_roi") or self.dark_masker.canvas_roi or [0.017, 0.65, 0.24, 0.965]
        bars = self.config.get("bars_roi") or self.dark_masker.bars_roi
        cx1, cy1, cx2, cy2 = [float(v) for v in canvas]
        if isinstance(bars, list) and len(bars) >= 4:
            bx1 = min(float(b[0]) for b in bars)
            by1 = max(0.0, min(float(b[1]) for b in bars) - 0.025)
            by2 = min(1.0, max(float(b[3]) for b in bars) + 0.015)
            right_edge = max(cx1 + 0.012, bx1 - 0.004)
            left_edge = max(0.0, min(cx1, right_edge - 0.032))
            return [round(left_edge, 4), round(by1, 4), round(right_edge, 4), round(by2, 4)]
        return [round(cx1, 4), round(cy1, 4), round(min(1.0, cx1 + 0.035), 4), round(cy2, 4)]

    def get_badges_pixel_box(self, frame: np.ndarray) -> Tuple[int, int, int, int]:
        """Converts normalized bottom-left badges_roi to clamped native pixel (x1, y1, x2, y2)."""
        fh, fw = frame.shape[:2]
        return self._norm_to_pixel_box(self.get_badges_norm(), fw, fh, min_w=2, min_h=4)

    def get_head_corridor_norm(self) -> List[float]:
        """Returns normalized [x1, y1, x2, y2] vertical corridor above spectated player's head."""
        raw = self.config.get("head_corridor_roi")
        if isinstance(raw, list) and len(raw) == 4:
            return [float(v) for v in raw]
        return list(self.DEFAULT_HEAD_CORRIDOR_ROI)

    def get_head_corridor_pixel_box(self, frame: np.ndarray) -> Tuple[int, int, int, int]:
        """Converts normalized head_corridor_roi to clamped native pixel (x1, y1, x2, y2)."""
        fh, fw = frame.shape[:2]
        return self._norm_to_pixel_box(self.get_head_corridor_norm(), fw, fh, min_w=16, min_h=24)

    def get_helmet_pixel_box(self, frame: np.ndarray) -> Optional[Tuple[int, int, int, int]]:
        """Returns clamped pixel box for optional helmet_roi if configured, else None."""
        raw = self.config.get("helmet_roi")
        if not (isinstance(raw, list) and len(raw) == 4):
            return None
        fh, fw = frame.shape[:2]
        return self._norm_to_pixel_box(raw, fw, fh, min_w=8, min_h=8)

    def get_vest_pixel_box(self, frame: np.ndarray) -> Optional[Tuple[int, int, int, int]]:
        """Returns clamped pixel box for optional vest_roi if configured, else None."""
        raw = self.config.get("vest_roi")
        if not (isinstance(raw, list) and len(raw) == 4):
            return None
        fh, fw = frame.shape[:2]
        return self._norm_to_pixel_box(raw, fw, fh, min_w=8, min_h=8)

    def get_armor_pixel_box(self, frame: np.ndarray) -> Optional[Tuple[int, int, int, int]]:
        """Returns combined pixel box for armor_roi (Helmet + Vest) if configured, else None."""
        raw = self.config.get("armor_roi")
        if isinstance(raw, list) and len(raw) == 4:
            fh, fw = frame.shape[:2]
            return self._norm_to_pixel_box(raw, fw, fh, min_w=16, min_h=8)
        hlm = self.config.get("helmet_roi")
        vst = self.config.get("vest_roi")
        if isinstance(hlm, list) and len(hlm) == 4 and isinstance(vst, list) and len(vst) == 4:
            union_norm = [
                min(float(hlm[0]), float(vst[0])),
                min(float(hlm[1]), float(vst[1])),
                max(float(hlm[2]), float(vst[2])),
                max(float(hlm[3]), float(vst[3])),
            ]
            fh, fw = frame.shape[:2]
            return self._norm_to_pixel_box(union_norm, fw, fh, min_w=16, min_h=8)
        return None

    def get_weapon_norm(self, slot: str = "primary") -> List[float]:
        """Returns normalized [x1, y1, x2, y2] for top-right weapon slot ('primary' or 'secondary')."""
        is_primary = str(slot).strip().lower() == "primary"
        key = "weapon_primary_roi" if is_primary else "weapon_secondary_roi"
        default = self.DEFAULT_WEAPON_PRIMARY_ROI if is_primary else self.DEFAULT_WEAPON_SECONDARY_ROI
        raw = self.config.get(key)
        if isinstance(raw, list) and len(raw) == 4:
            return [float(v) for v in raw]
        return list(default)

    def get_weapons_pixel_box(self, frame: np.ndarray) -> Tuple[int, int, int, int]:
        """Converts combined weapons_roi (or union of primary + secondary) to pixel coords."""
        fh, fw = frame.shape[:2]
        raw = self.config.get("weapons_roi")
        if isinstance(raw, list) and len(raw) == 4:
            return self._norm_to_pixel_box(raw, fw, fh, min_w=16, min_h=8)
        p = self.get_weapon_norm("primary")
        s = self.get_weapon_norm("secondary")
        return self._norm_to_pixel_box([min(p[0], s[0]), min(p[1], s[1]), max(p[2], s[2]), max(p[3], s[3])], fw, fh, min_w=16, min_h=8)

    def get_weapon_pixel_box(self, frame: np.ndarray, slot: str = "primary") -> Tuple[int, int, int, int]:
        """Converts normalized weapon_primary_roi or weapon_secondary_roi to clamped pixel coords."""
        fh, fw = frame.shape[:2]
        return self._norm_to_pixel_box(self.get_weapon_norm(slot), fw, fh, min_w=12, min_h=8)

    @staticmethod
    def _split_box_to_pair_norm(
        box: Tuple[int, int, int, int],
        w: int,
        h: int
    ) -> Tuple[List[float], List[float], List[float]]:
        """Normalizes a single outer armor box and splits it 50/50 horizontally (if wide) or vertically (if tall)."""
        rx, ry, rw, rh = box
        x1 = round(max(0.0, rx / float(w)), 4)
        y1 = round(max(0.0, ry / float(h)), 4)
        x2 = round(min(1.0, (rx + rw) / float(w)), 4)
        y2 = round(min(1.0, (ry + rh) / float(h)), 4)
        whole = [x1, y1, x2, y2]
        if rw >= rh:
            mx = round((x1 + x2) * 0.5, 4)
            return whole, [x1, y1, mx, y2], [mx, y1, x2, y2]
        my = round((y1 + y2) * 0.5, 4)
        return whole, [x1, y1, x2, my], [x1, my, x2, y2]

    def _save_config_to_disk(self):
        if self.config_path:
            os.makedirs(os.path.dirname(self.config_path), exist_ok=True)
            with open(self.config_path, "w", encoding="utf-8") as f:
                json.dump(self.config, f, indent=2)
            try:
                self._last_config_mtime = os.stat(self.config_path).st_mtime
            except OSError:
                pass

    def _apply_gear_boxes_to_config(
        self,
        w: int,
        h: int,
        weapons_box: Optional[Tuple[int, int, int, int]] = None,
        armor_box: Optional[Tuple[int, int, int, int]] = None,
        weapon_primary_box: Optional[Tuple[int, int, int, int]] = None,
        weapon_secondary_box: Optional[Tuple[int, int, int, int]] = None,
    ):
        """Calibrates horizontal primary weapon box 1:1 (no secondary split) + paired armor box."""
        if weapons_box is not None and weapons_box[2] >= 16 and weapons_box[3] >= 8:
            rx, ry, rw, rh = weapons_box
            norm_box = [
                round(max(0.0, rx / float(w)), 4),
                round(max(0.0, ry / float(h)), 4),
                round(min(1.0, (rx + rw) / float(w)), 4),
                round(min(1.0, (ry + rh) / float(h)), 4),
            ]
            self.config["weapons_roi"] = list(norm_box)
            self.config["weapon_primary_roi"] = list(norm_box)
            self.config.pop("weapon_secondary_roi", None)
        else:
            if weapon_primary_box is not None and weapon_primary_box[2] >= 12 and weapon_primary_box[3] >= 8:
                rx, ry, rw, rh = weapon_primary_box
                norm_p = [
                    round(max(0.0, rx / float(w)), 4),
                    round(max(0.0, ry / float(h)), 4),
                    round(min(1.0, (rx + rw) / float(w)), 4),
                    round(min(1.0, (ry + rh) / float(h)), 4),
                ]
                self.config["weapon_primary_roi"] = norm_p
                self.config["weapons_roi"] = list(norm_p)
            elif "weapon_primary_roi" not in self.config:
                self.config["weapon_primary_roi"] = list(self.DEFAULT_WEAPON_PRIMARY_ROI)

        if armor_box is not None and armor_box[2] >= 16 and armor_box[3] >= 8:
            whole_a, h_norm, v_norm = self._split_box_to_pair_norm(armor_box, w, h)
            self.config["armor_roi"] = whole_a
            self.config["helmet_roi"] = h_norm
            self.config["vest_roi"] = v_norm

    def recalibrate_gear_hud(
        self,
        frame: np.ndarray,
        weapons_box: Optional[Tuple[int, int, int, int]] = None,
        armor_box: Optional[Tuple[int, int, int, int]] = None,
        save: bool = True
    ):
        """Calibrates 1 horizontal box for Primary Weapon and/or 1 whole box for Helmet + Vest."""
        h, w = frame.shape[:2]
        self._apply_gear_boxes_to_config(w, h, weapons_box=weapons_box, armor_box=armor_box)
        if save:
            self._save_config_to_disk()

    def reset_lock(self):
        """Manually unlocks the bar positions to allow re-acquisition."""
        self.dark_masker.reset_lock()

    def recalibrate_from_border(
        self,
        frame: np.ndarray,
        bx: int,
        by: int,
        bw: int,
        bh: int,
        save: bool = True
    ) -> Tuple[List[List[float]], List[float]]:
        """Recalibrates HP bar ROIs cleanly via recalibrate_left_hud."""
        bars_roi, canvas_roi, _ = self.recalibrate_left_hud(
            frame, (bx, by, bw, bh), badges_box=None, save=save
        )
        return bars_roi, canvas_roi

    def recalibrate_left_hud(
        self,
        frame: np.ndarray,
        hp_box: Tuple[int, int, int, int],
        badges_box: Optional[Tuple[int, int, int, int]] = None,
        head_corridor_box: Optional[Tuple[int, int, int, int]] = None,
        weapons_box: Optional[Tuple[int, int, int, int]] = None,
        armor_box: Optional[Tuple[int, int, int, int]] = None,
        weapon_primary_box: Optional[Tuple[int, int, int, int]] = None,
        weapon_secondary_box: Optional[Tuple[int, int, int, int]] = None,
        save: bool = True
    ) -> Tuple[List[List[float]], List[float], List[float]]:
        """
        Recalibrates bottom-left squad HUD (1-4 color badges ROI + 4 white health bars ROI),
        unlocks old positions, snaps/locks DarkMasker immediately onto new white bars,
        flushes stale temporal buffers, and persists normalized 0.0-1.0 coords to hp_config.json.
        """
        self.dark_masker.reset_lock()
        bx, by, bw, bh = hp_box
        bars_roi, canvas_roi = DarkMasker.extract_bars_from_border(frame, bx, by, bw, bh, num_bars=4)
        self.dark_masker.update_rois(bars_roi, canvas_roi, lock_immediately=True)
        h, w = frame.shape[:2]
        self.dark_masker.frame_dims = (w, h)
        self.dark_masker._lock_from_config_immediately(w, h)
        self.temporal_filter.flush_buffers()

        self.config["canvas_roi"] = canvas_roi
        self.config["bars_roi"] = bars_roi
        if badges_box is not None and badges_box[2] >= 6 and badges_box[3] >= 20:
            ux, uy, uw, uh = badges_box
            badges_norm = [
                round(max(0.0, ux / float(w)), 4),
                round(max(0.0, uy / float(h)), 4),
                round(min(1.0, (ux + uw) / float(w)), 4),
                round(min(1.0, (uy + uh) / float(h)), 4),
            ]
        else:
            # Refresh derived left badge strip if user skipped explicit badge box selection
            self.config.pop("badges_roi", None)
            badges_norm = self.get_badges_norm()

        self.config["badges_roi"] = badges_norm
        if head_corridor_box is not None and head_corridor_box[2] >= 16 and head_corridor_box[3] >= 24:
            rx, ry, rw, rh = head_corridor_box
            self.config["head_corridor_roi"] = [
                round(max(0.0, rx / float(w)), 4),
                round(max(0.0, ry / float(h)), 4),
                round(min(1.0, (rx + rw) / float(w)), 4),
                round(min(1.0, (ry + rh) / float(h)), 4),
            ]
        elif "head_corridor_roi" not in self.config:
            self.config["head_corridor_roi"] = list(self.DEFAULT_HEAD_CORRIDOR_ROI)

        self._apply_gear_boxes_to_config(
            w, h,
            weapons_box=weapons_box,
            armor_box=armor_box,
            weapon_primary_box=weapon_primary_box,
            weapon_secondary_box=weapon_secondary_box,
        )
        self.config["locked"] = True

        if save:
            self._save_config_to_disk()

        return bars_roi, canvas_roi, badges_norm

    def process_frame(
        self,
        frame: np.ndarray,
        team_id: Optional[Any] = None,
        slot_dimmed_flags: Optional[List[Optional[bool]]] = None
    ) -> Dict[str, Any]:
        """
        Executes end-to-end health bar extraction on a single frame.
        """
        t0 = time.perf_counter()

        # Step 1: Programmatic Dark Masking & Permanent-Lock Inner-Core Slicing
        dark_canvas, bar_cores, core_coords, canvas_box = self.dark_masker.mask_and_slice(frame)

        # Step 2: Contiguous Left-to-Right Scan per Bar
        raw_observations = []
        for core in bar_cores:
            analysis = self.bar_analyzer.analyze_bar(core)
            raw_observations.append(analysis)

        # Step 3: Temporal Filtering, Hysteresis & Debouncing
        filtered_players = self.temporal_filter.filter_observations(
            raw_observations,
            team_id=team_id,
            slot_dimmed_flags=slot_dimmed_flags
        )

        for i, p in enumerate(filtered_players):
            if i < len(core_coords):
                p['coords'] = core_coords[i]
            if i < len(raw_observations):
                p['binary_core'] = raw_observations[i]['binary_core']
                p['is_red'] = raw_observations[i]['is_red']
                p['is_occluded'] = raw_observations[i].get('is_occluded', False)

        t1 = time.perf_counter()
        latency_ms = (t1 - t0) * 1000.0

        self.total_frames_processed += 1
        self.avg_latency_ms = (
            self.avg_latency_ms * 0.9 + latency_ms * 0.1
            if self.total_frames_processed > 1 else latency_ms
        )

        is_locked, lock_cur, lock_req = self.dark_masker.get_lock_progress()

        return {
            'players': filtered_players,
            'latency_ms': round(latency_ms, 3),
            'avg_latency_ms': round(self.avg_latency_ms, 3),
            'dark_canvas': dark_canvas,
            'canvas_box': canvas_box,
            'bar_cores': bar_cores,
            'core_coords': core_coords,
            'team_id': team_id,
            'is_locked': is_locked,
            'lock_progress': (lock_cur, lock_req),
        }

    def draw_debug_overlay(
        self,
        frame: np.ndarray,
        hp_result: Dict[str, Any],
        show_canvas_preview: bool = True,
        in_place: bool = False
    ) -> np.ndarray:
        """
        Renders rich visual debug overlay on top of the frame.
        """
        preview = frame if in_place else frame.copy()
        h, w = preview.shape[:2]

        players = hp_result.get('players', [])
        canvas_box = hp_result.get('canvas_box', (0, 0, 0, 0))
        is_locked = hp_result.get('is_locked', False)
        lock_cur, lock_req = hp_result.get('lock_progress', (0, 5))

        # 1. Draw outer HUD canvas box + Lock badge
        cx1, cy1, cx2, cy2 = canvas_box
        cv2.rectangle(preview, (cx1, cy1), (cx2, cy2), (60, 40, 20), 1)
        lock_label = "LOCKED" if is_locked else f"ACQUIRING ({lock_cur}/{lock_req})"
        lock_color = (0, 255, 120) if is_locked else (0, 200, 255)
        cv2.putText(
            preview, f"HP TRACKER: {lock_label}",
            (cx1, max(20, cy1 - 6)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.42, lock_color, 1, cv2.LINE_AA
        )

        # 2. Draw each player bar meter and state badge
        for p in players:
            coords = p.get('coords')
            if not coords:
                continue
            x1, y1, x2, y2 = coords
            bw = x2 - x1
            bh = y2 - y1

            hp = p['hp']
            state = p['state']

            # Background dark bar
            cv2.rectangle(preview, (x1, y1), (x2, y2), (25, 25, 25), -1)

            # Health bar color logic
            if state == "DEAD":
                bar_bgr = (60, 60, 60)
                txt_bgr = (110, 110, 110)
                fill_w = 0
            elif state == "KNOCKED":
                bar_bgr = (0, 0, 220)
                txt_bgr = (255, 255, 255)
                fill_w = max(4, int(bw * (hp / 100.0)))
            else:
                if hp > 50.0:
                    bar_bgr = (0, 230, 80)     # Neon Green
                elif hp > 25.0:
                    bar_bgr = (0, 200, 255)    # Orange/Yellow
                else:
                    bar_bgr = (0, 50, 240)     # Red
                txt_bgr = (255, 255, 255)
                fill_w = max(0, int(bw * (hp / 100.0)))

            if fill_w > 0:
                cv2.rectangle(preview, (x1, y1), (x1 + fill_w, y2), bar_bgr, -1)

            border_bgr = (0, 255, 255) if p.get('is_debouncing') else (120, 120, 120)
            cv2.rectangle(preview, (x1, y1), (x2, y2), border_bgr, 1)

            status_text = f"P{p['slot']}: {hp:.1f}% [{state}]"
            cv2.putText(
                preview, status_text,
                (x2 + 8, y1 + bh + 2),
                cv2.FONT_HERSHEY_SIMPLEX, 0.40, txt_bgr, 1, cv2.LINE_AA
            )

        # 3. Telemetry HUD (Bottom-Left)
        lat = hp_result.get('latency_ms', 0.0)
        avg_lat = hp_result.get('avg_latency_ms', 0.0)
        hud_str = f"HP Engine: {lat:.2f}ms (avg: {avg_lat:.2f}ms) | {lock_label}"
        cv2.rectangle(preview, (10, h - 28), (430, h - 6), (15, 12, 22), -1)
        cv2.rectangle(preview, (10, h - 28), (430, h - 6), (80, 60, 100), 1)
        cv2.putText(
            preview, hud_str, (18, h - 12),
            cv2.FONT_HERSHEY_SIMPLEX, 0.38, (0, 255, 200), 1, cv2.LINE_AA
        )

        # 4. Optional Picture-in-Picture Dark Canvas Preview
        if show_canvas_preview:
            dark_canvas = hp_result.get('dark_canvas')
            if dark_canvas is not None and dark_canvas.size > 0:
                pip_w = 180
                scale = pip_w / float(dark_canvas.shape[1])
                pip_h = max(20, int(dark_canvas.shape[0] * scale))
                pip_canvas = cv2.resize(dark_canvas, (pip_w, pip_h), interpolation=cv2.INTER_NEAREST)

                py1 = h - pip_h - 40
                px1 = 10
                # Avoid covering the tracked HP canvas when HUD bars are in the bottom-left
                if not (px1 + pip_w < cx1 or px1 > cx2 or py1 + pip_h < cy1 or py1 > cy2):
                    alt_x = cx2 + 18
                    if alt_x + pip_w <= w - 10:
                        px1 = alt_x
                    else:
                        py1 = 56
                        px1 = max(10, (w - pip_w) // 2)

                py2 = py1 + pip_h
                px2 = px1 + pip_w

                if py1 > 0 and px2 < w:
                    cv2.rectangle(preview, (px1 - 2, py1 - 16), (px2 + 2, py2 + 2), (30, 20, 40), -1)
                    cv2.putText(
                        preview, "DARK MASK CORE PREVIEW",
                        (px1, py1 - 4),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.34, (200, 200, 255), 1, cv2.LINE_AA
                    )
                    preview[py1:py2, px1:px2] = pip_canvas
                    cv2.rectangle(preview, (px1, py1), (px2, py2), (0, 230, 255), 1)

        return preview