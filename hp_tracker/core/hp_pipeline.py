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
            with open(config_path, "r", encoding="utf-8") as f:
                self.config = json.load(f)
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
            with open(self.config_path, "r", encoding="utf-8") as f:
                self.config = json.load(f)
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
        nx1, ny1, nx2, ny2 = self.get_badges_norm()
        x1 = max(0, min(fw - 2, int(round(nx1 * fw))))
        y1 = max(0, min(fh - 2, int(round(ny1 * fh))))
        x2 = max(x1 + 2, min(fw, int(round(nx2 * fw))))
        y2 = max(y1 + 4, min(fh, int(round(ny2 * fh))))
        return x1, y1, x2, y2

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
        self.config["locked"] = True

        if save and self.config_path:
            os.makedirs(os.path.dirname(self.config_path), exist_ok=True)
            with open(self.config_path, "w", encoding="utf-8") as f:
                json.dump(self.config, f, indent=2)
            try:
                self._last_config_mtime = os.stat(self.config_path).st_mtime
            except OSError:
                pass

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
        show_canvas_preview: bool = True
    ) -> np.ndarray:
        """
        Renders rich visual debug overlay on top of the frame.
        """
        preview = frame.copy()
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