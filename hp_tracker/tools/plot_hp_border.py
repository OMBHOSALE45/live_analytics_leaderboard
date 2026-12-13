import os
import sys
import json
import argparse
import cv2
import numpy as np

# Ensure root is in path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
from hp_tracker.core.dark_masker import DarkMasker


def select_roi_fitted(
    win_title: str,
    frame: np.ndarray,
    banner_text: str = "Drag box -> ENTER/SPACE or Right-Click / CONFIRM",
    max_w=None,
    max_h=None
):
    """Mouse-drag ROI selector (avoids OpenCV selectROI DPI/scaling bugs; scales cleanly when maximized)."""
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
    st = {'drawing': False, 'start': None, 'end': None, 'confirmed': False, 'canceled': False}

    def _box():
        if not st['start'] or not st['end']:
            return None
        x0, y0 = st['start']
        x1, y1 = st['end']
        lx, rx = min(x0, x1), max(x0, x1)
        ty, by = min(y0, y1), max(y0, y1)
        return (lx, ty, rx - lx, by - ty) if (rx - lx) >= 5 and (by - ty) >= 5 else None

    def _on_mouse(event, mx, my, _flags, _param):
        if my < top_pad and not st['drawing']:
            if event == cv2.EVENT_LBUTTONDOWN:
                if btn_confirm[0] <= mx <= btn_confirm[2] and btn_confirm[1] <= my <= btn_confirm[3] and _box() is not None:
                    st['confirmed'] = True
                elif btn_cancel[0] <= mx <= btn_cancel[2] and btn_cancel[1] <= my <= btn_cancel[3]:
                    st['canceled'] = True
            return
        pt = (max(0, min(dw - 1, int(mx))), max(0, min(dh - 1, int(my) - top_pad)))
        if event == cv2.EVENT_LBUTTONDOWN:
            st['drawing'], st['start'], st['end'] = True, pt, pt
        elif event == cv2.EVENT_MOUSEMOVE and st['drawing']:
            st['end'] = pt
        elif event == cv2.EVENT_LBUTTONUP and st['drawing']:
            st['drawing'], st['end'] = False, pt
        elif event in (cv2.EVENT_LBUTTONDBLCLK, cv2.EVENT_RBUTTONDOWN) and _box() is not None:
            st['confirmed'] = True

    cv2.namedWindow(win_title, cv2.WINDOW_NORMAL | cv2.WINDOW_KEEPRATIO)
    cv2.resizeWindow(win_title, canvas_w, canvas_h)
    cv2.moveWindow(win_title, 40, 20)
    cv2.setMouseCallback(win_title, _on_mouse)
    while not st['confirmed'] and not st['canceled']:
        out = base_canvas.copy()
        cv2.putText(out, banner_text[:62], (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 240, 255), 1, cv2.LINE_AA)
        b = _box()
        cv2.rectangle(out, (btn_confirm[0], btn_confirm[1]), (btn_confirm[2], btn_confirm[3]), (0, 175, 80) if b else (55, 55, 70), -1)
        cv2.putText(out, "CONFIRM", (btn_confirm[0] + 9, btn_confirm[1] + 19), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (255, 255, 255), 1, cv2.LINE_AA)
        cv2.rectangle(out, (btn_cancel[0], btn_cancel[1]), (btn_cancel[2], btn_cancel[3]), (45, 45, 170), -1)
        cv2.putText(out, "CANCEL", (btn_cancel[0] + 11, btn_cancel[1] + 19), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (255, 255, 255), 1, cv2.LINE_AA)
        if b is not None:
            cv2.rectangle(out, (b[0], b[1] + top_pad), (b[0] + b[2], b[1] + b[3] + top_pad), (0, 255, 110), 2)
        cv2.imshow(win_title, out)
        if cv2.getWindowProperty(win_title, cv2.WND_PROP_VISIBLE) < 1:
            st['canceled'] = True
            break
        k = cv2.waitKey(15) & 0xFF
        if k in (13, 10, 32, ord('y'), ord('Y')) and b is not None:
            st['confirmed'] = True
        elif k in (27, ord('q'), ord('Q'), ord('c'), ord('C')):
            st['canceled'] = True
    try:
        cv2.destroyWindow(win_title)
    except Exception:
        pass
    b = _box()
    if st['canceled'] or not st['confirmed'] or b is None:
        return (0, 0, 0, 0)
    return (
        max(0, min(fw - 1, int(round(b[0] / scale)))),
        max(0, min(fh - 1, int(round(b[1] / scale)))),
        max(1, int(round(b[2] / scale))),
        max(1, int(round(b[3] / scale))),
    )


def interactive_plot_border(source: str = "image", config_path: str = None) -> bool:
    """
    Interactive Border Plotting Tool:
    - User drags a single bounding box around the Spectator Health Bar HUD.
    - System automatically snaps onto the 4 white HP bars using HSV contiguity
      and uniform 4-bar grid fitting.
    - Saves exact locked coordinates to hp_config.json (locked=True) so they
      stay frozen forever across the entire stream.
    """
    if config_path is None:
        config_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "config", "hp_config.json"))

    print("=" * 72)
    print(" FREE FIRE SPECTATOR HP BORDER PLOTTER & PERMANENT LOCK CALIBRATOR")
    print(f" Source: {source} | Config: {config_path}")
    print("=" * 72)

    cap = None
    frame = None
    if str(source).isdigit():
        cap = cv2.VideoCapture(int(source))
        ret, frame = cap.read()
    elif str(source).endswith(('.mp4', '.avi', '.mov', '.mkv')):
        cap = cv2.VideoCapture(source)
        cap.set(cv2.CAP_PROP_POS_FRAMES, 50)
        ret, frame = cap.read()
    elif source.lower() == "image":
        candidates = [
            os.path.join(os.path.dirname(__file__), "..", "..", "vision-engine", "Assets", "video_4.mp4"),
            os.path.join(os.path.dirname(__file__), "..", "..", "Assets", "video_4.mp4"),
            os.path.join(os.path.dirname(__file__), "..", "..", "live_analytics_leaderboard", "vision-engine", "Assets", "video_4.mp4"),
            r"C:\Users\ASUS\.gemini\antigravity\brain\a120a3e1-ce4b-467c-add4-2d6988cc4804\.user_uploaded\media_1795346901821_baac37ad.jpg",
            r"C:\Users\ASUS\.gemini\antigravity\brain\a120a3e1-ce4b-467c-add4-2d6988cc4804\.user_uploaded\media_1795351169972_11ac2576.jpg"
        ]
        for c in candidates:
            if os.path.exists(c):
                if c.endswith(('.mp4', '.avi')):
                    cap = cv2.VideoCapture(c)
                    cap.set(cv2.CAP_PROP_POS_FRAMES, 50)
                    ret, frame = cap.read()
                else:
                    frame = cv2.imread(c)
                if frame is not None:
                    break
    else:
        frame = cv2.imread(source)

    if frame is None:
        print(f"[Error] Could not load sample frame from '{source}'.")
        return False

    h, w = frame.shape[:2]
    print(f"[Loaded Frame] Dimensions: {w}x{h}")

    badges_roi_px = select_roi_fitted(
        "Left HUD 1/2: Color Badges (1-4)",
        frame,
        banner_text="LEFT HUD 1/2: Drag box around 1-4 COLOR BADGES -> CONFIRM (ESC keep auto)"
    )

    win_title = "Left HUD 2/2: 4 White Health Bars"
    roi = select_roi_fitted(
        win_title,
        frame,
        banner_text="LEFT HUD 2/2: Drag box around 4 WHITE HP BARS -> CONFIRM / ENTER"
    )

    bx, by, bw, bh = roi
    if bw < 20 or bh < 20:
        print("[Warning] HP Border selection canceled or too small. No changes made.")
        if cap is not None:
            cap.release()
        return False

    print(f"[HP Border Selected] Box: x={bx}, y={by}, w={bw}, h={bh}")

    from hp_tracker.core.hp_pipeline import HPTrackerPipeline
    pipeline = HPTrackerPipeline(config_path=config_path)
    bars_roi, canvas_roi, badges_norm = pipeline.recalibrate_left_hud(
        frame,
        hp_box=(bx, by, bw, bh),
        badges_box=badges_roi_px if (badges_roi_px[2] >= 6 and badges_roi_px[3] >= 20) else None,
        save=True
    )

    print("\n[Derived Locked Normalized Coordinates (0.0-1.0)]")
    print(f"Badges ROI: {badges_norm}")
    print(f"Canvas ROI: {canvas_roi}")
    for idx, b in enumerate(bars_roi):
        print(f"  Bar {idx + 1} ROI: {b} -> px x=[{int(b[0]*w)}..{int(b[2]*w)}], y=[{int(b[1]*h)}..{int(b[3]*h)}]")

    print(f"\n[Success] Saved permanently locked Left HUD coordinates to {config_path}!")

    dark_canvas, cores, coords, cbox = pipeline.dark_masker.mask_and_slice(frame)
    b_x1, b_y1, b_x2, b_y2 = pipeline.get_badges_pixel_box(frame)

    verify_frame = frame.copy()
    cv2.rectangle(verify_frame, (b_x1, b_y1), (b_x2, b_y2), (255, 220, 0), 2)
    slot_h = (b_y2 - b_y1) / 4.0
    for idx in range(4):
        sy = int(round(b_y1 + idx * slot_h))
        cv2.line(verify_frame, (b_x1, sy), (b_x2, sy), (255, 220, 0), 1)
    for idx, (x1, y1, x2, y2) in enumerate(coords):
        cv2.rectangle(verify_frame, (x1, y1), (x2, y2), (0, 255, 0), 1)
        cv2.putText(verify_frame, f"P{idx+1} LOCKED", (x2 + 6, y2), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 0), 1)

    vx1 = max(0, min(cbox[0], b_x1) - 10)
    vy1 = max(0, min(cbox[1], b_y1) - 10)
    vx2 = min(w, max(cbox[2], b_x2) + 110)
    vy2 = min(h, max(cbox[3], b_y2) + 10)
    cv2.namedWindow("Left HUD Verification [Cyan=Badges | Green=HP Bars]", cv2.WINDOW_NORMAL)
    cv2.imshow("Left HUD Verification [Cyan=Badges | Green=HP Bars]", verify_frame[vy1:vy2, vx1:vx2])

    preview_win = "Dark Mask Preview [Pure Black Canvas] - Press any key to close"
    cv2.namedWindow(preview_win, cv2.WINDOW_NORMAL)
    cv2.imshow(preview_win, dark_canvas)
    cv2.waitKey(0)
    cv2.destroyAllWindows()

    if cap is not None:
        cap.release()

    return True


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Plot Spectator HP Border and Calibrate Dark Mask")
    parser.add_argument("--source", type=str, default="image", help="Video file, camera index, or image path")
    parser.add_argument("--config", type=str, default=None, help="Path to hp_config.json")
    args = parser.parse_args()

    interactive_plot_border(source=args.source, config_path=args.config)