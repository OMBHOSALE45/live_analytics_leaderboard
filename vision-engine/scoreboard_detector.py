import os
import re
import sys
import math
import time
import json
import difflib
import itertools
import argparse
import threading
import subprocess
import socket
import http.client
import urllib.parse
import urllib.request
import cv2
import numpy as np
from collections import deque, Counter
from typing import Dict, List, Tuple, Optional, Any

try:
  from PIL import Image as _PILImage, ImageDraw as _PILImageDraw, ImageFont as _PILImageFont
except Exception:
  _PILImage = None
  _PILImageDraw = None
  _PILImageFont = None

try:
  from team_names import (
    default_team_names_path,
    load_team_names,
    load_vision_api_key,
    prompt_lobby_team_names,
    resolve_team_identity,
    resolve_team_logo,
    resolve_team_players,
  )
except ImportError:
  from .team_names import (
    default_team_names_path,
    load_team_names,
    load_vision_api_key,
    prompt_lobby_team_names,
    resolve_team_identity,
    resolve_team_logo,
    resolve_team_players,
  )

try:
  from import_roster import sync_roster_folder_if_changed
except ImportError:
  try:
    from .import_roster import sync_roster_folder_if_changed
  except ImportError:
    sync_roster_folder_if_changed = None

try:
  from rapidocr_onnxruntime import RapidOCR
except ImportError:
  RapidOCR = None

_TERMINAL_WINDOW_CLASSES = {
  "ConsoleWindowClass",
  "CASCADIA_HOSTING_WINDOW_CLASS",
  "Main HighGUI class",
}
_TERMINAL_PROCESS_NAMES = {
  "windowsterminal.exe",
  "cmd.exe",
  "powershell.exe",
  "pwsh.exe",
  "conhost.exe",
  "code.exe",
  "antigravity.exe",
  "cursor.exe",
}


def list_capturable_windows() -> list[dict]:
  """Enumerate visible top-level non-terminal Windows HWNDs available for window: WGC capture."""
  if sys.platform != 'win32':
    return []
  import ctypes
  from ctypes import wintypes

  user32 = ctypes.windll.user32
  kernel32 = ctypes.windll.kernel32
  EnumWindowsProc = ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)

  results: list[dict] = []

  def _proc_basename(hwnd) -> str:
    pid = wintypes.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    if not pid.value:
      return ""
    h_proc = kernel32.OpenProcess(0x1000, False, pid.value)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not h_proc:
      return ""
    try:
      buf = ctypes.create_unicode_buffer(512)
      size = wintypes.DWORD(512)
      if kernel32.QueryFullProcessImageNameW(h_proc, 0, buf, ctypes.byref(size)):
        return os.path.basename(buf.value).lower()
      return ""
    finally:
      kernel32.CloseHandle(h_proc)

  def _cb(hwnd, _lparam):
    if not user32.IsWindowVisible(hwnd):
      return True
    length = user32.GetWindowTextLengthW(hwnd)
    if length <= 0:
      return True
    t_buf = ctypes.create_unicode_buffer(length + 1)
    user32.GetWindowTextW(hwnd, t_buf, length + 1)
    title = t_buf.value.strip()
    if not title:
      return True

    c_buf = ctypes.create_unicode_buffer(128)
    user32.GetClassNameW(hwnd, c_buf, 128)
    cls_name = c_buf.value

    rect = wintypes.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(rect))
    rw = max(0, rect.right - rect.left)
    rh = max(0, rect.bottom - rect.top)
    if rw < 60 or rh < 60:
      return True

    proc_name = _proc_basename(hwnd)
    results.append({
      'hwnd': int(hwnd),
      'title': title,
      'class': cls_name,
      'process': proc_name,
      'width': rw,
      'height': rh,
      'is_terminal': (cls_name in _TERMINAL_WINDOW_CLASSES) or (proc_name in _TERMINAL_PROCESS_NAMES),
    })
    return True

  user32.EnumWindows(EnumWindowsProc(_cb), 0)
  return results


def _resolve_target_window_hwnd(window_query: str) -> Optional[dict]:
  """
  Resolve a target window title to its exact HWND while rejecting terminal/cmd/IDE windows
  (e.g. a cmd/PowerShell window whose title contains `--window-title="poco-phone"`).
  """
  q = window_query.strip()
  if not q:
    return None
  windows = list_capturable_windows()
  if q.isdigit():
    target_hwnd = int(q)
    for w in windows:
      if w['hwnd'] == target_hwnd:
        return w
    return {'hwnd': target_hwnd, 'title': q, 'class': 'HWND', 'process': '', 'width': 0, 'height': 0}

  q_low = q.lower()
  scored = []
  for w in windows:
    if w['is_terminal'] and q_low not in ("cmd", "powershell", "terminal"):
      continue
    title_l = w['title'].lower()
    if title_l == q_low:
      score = 1000
    elif title_l.startswith(q_low):
      score = 500
    elif q_low in title_l:
      score = 200
    else:
      continue

    if "scrcpy" in w['process'] or w['class'] == "SDL_app":
      score += 300
    if w['width'] >= 200 and w['height'] >= 200:
      score += 100
    scored.append((score, w))

  if not scored:
    return None
  scored.sort(key=lambda item: item[0], reverse=True)
  return scored[0][1]


class DirectWindowCapture:
  """Captures scrcpy, BlueStacks, or VDO.Ninja windows via WGC or Win32 PrintWindow/mss fallback."""
  def __init__(self, window_name: str, min_interval_ms: int = 16):
    self.lock = threading.Lock()
    self.latest_frame = None
    self._stop_flag = False
    self._control = None
    self._thread = None
    self._first_frame_ready = threading.Event()
    self._min_push_interval = max(0.001, float(min_interval_ms) / 1000.0)
    self._last_push_ts = 0.0
    self._frame_seq = 0
    self.backend = "unknown"

    resolved = _resolve_target_window_hwnd(window_name)
    if resolved is None:
      avail = [w for w in list_capturable_windows() if not w['is_terminal']]
      avail_str = ", ".join(f"'{w['title']}' ({w['process']})" for w in avail[:10]) or "none"
      raise RuntimeError(
        f"No non-terminal window matching '{window_name}' found. Open target app/scrcpy first. Visible windows: {avail_str}"
      )

    print(
      f"[VideoSource] Resolved '{window_name}' -> HWND={resolved['hwnd']} "
      f"Title='{resolved['title']}' Process='{resolved['process']}' ({resolved['width']}x{resolved['height']})",
      flush=True,
    )
    self.hwnd = int(resolved['hwnd'])

    try:
      from windows_capture import WindowsCapture, Frame, InternalCaptureControl
      self._start_wgc(WindowsCapture, Frame, InternalCaptureControl, min_interval_ms)
      self.backend = "WGC"
    except Exception as wgc_err:
      print(f"[VideoSource] WGC unavailable ({wgc_err}); falling back to Win32 PrintWindow/MSS capture.", flush=True)
      self._start_win32_capture()
      self.backend = "Win32+MSS"

    self._first_frame_ready.wait(timeout=1.0)

  def _start_wgc(self, WindowsCapture, Frame, InternalCaptureControl, min_interval_ms: int):
    kwargs = dict(
      cursor_capture=False,
      draw_border=False,
      monitor_index=None,
      window_hwnd=self.hwnd,
    )
    try:
      self.capture = WindowsCapture(**kwargs, minimum_update_interval=min_interval_ms)
    except TypeError:
      self.capture = WindowsCapture(**kwargs)

    @self.capture.event
    def on_frame_arrived(frame: Frame, capture_control: InternalCaptureControl):
      if self._stop_flag:
        capture_control.stop()
        return
      now_t = time.perf_counter()
      if (now_t - self._last_push_ts) < (self._min_push_interval * 0.75):
        return
      self._last_push_ts = now_t
      buf = frame.frame_buffer
      bgr = cv2.cvtColor(buf, cv2.COLOR_BGRA2BGR) if (buf.ndim == 3 and buf.shape[2] == 4) else np.ascontiguousarray(buf[:, :, :3])
      with self.lock:
        self.latest_frame = bgr
        self._frame_seq += 1
      self._first_frame_ready.set()

    @self.capture.event
    def on_closed():
      self._stop_flag = True

    self._control = self.capture.start_free_threaded()

  def _start_win32_capture(self):
    if sys.platform != 'win32':
      raise RuntimeError("Window capture fallback requires Windows.")
    import ctypes
    from ctypes import wintypes

    try:
      ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
      try:
        ctypes.windll.user32.SetProcessDPIAware()
      except Exception:
        pass

    user32 = ctypes.windll.user32
    gdi32 = ctypes.windll.gdi32
    hwnd = self.hwnd

    user32.GetWindowDC.argtypes = [wintypes.HWND]
    user32.GetWindowDC.restype = wintypes.HDC
    user32.ReleaseDC.argtypes = [wintypes.HWND, wintypes.HDC]
    user32.ReleaseDC.restype = ctypes.c_int
    user32.PrintWindow.argtypes = [wintypes.HWND, wintypes.HDC, wintypes.UINT]
    user32.PrintWindow.restype = wintypes.BOOL
    gdi32.CreateCompatibleDC.argtypes = [wintypes.HDC]
    gdi32.CreateCompatibleDC.restype = wintypes.HDC
    gdi32.CreateCompatibleBitmap.argtypes = [wintypes.HDC, ctypes.c_int, ctypes.c_int]
    gdi32.CreateCompatibleBitmap.restype = wintypes.HBITMAP
    gdi32.SelectObject.argtypes = [wintypes.HDC, wintypes.HGDIOBJ]
    gdi32.SelectObject.restype = wintypes.HGDIOBJ
    gdi32.DeleteObject.argtypes = [wintypes.HGDIOBJ]
    gdi32.DeleteObject.restype = wintypes.BOOL
    gdi32.DeleteDC.argtypes = [wintypes.HDC]
    gdi32.DeleteDC.restype = wintypes.BOOL
    gdi32.GetDIBits.argtypes = [
      wintypes.HDC, wintypes.HBITMAP, wintypes.UINT, wintypes.UINT,
      ctypes.c_void_p, ctypes.c_void_p, wintypes.UINT
    ]
    gdi32.GetDIBits.restype = ctypes.c_int

    class BITMAPINFOHEADER(ctypes.Structure):
      _fields_ = [
        ('biSize', wintypes.DWORD),
        ('biWidth', wintypes.LONG),
        ('biHeight', wintypes.LONG),
        ('biPlanes', wintypes.WORD),
        ('biBitCount', wintypes.WORD),
        ('biCompression', wintypes.DWORD),
        ('biSizeImage', wintypes.DWORD),
        ('biXPelsPerMeter', wintypes.LONG),
        ('biYPelsPerMeter', wintypes.LONG),
        ('biClrUsed', wintypes.DWORD),
        ('biClrImportant', wintypes.DWORD),
      ]

    def _capture_loop():
      mss_sct = None
      try:
        import mss
        mss_sct = mss.mss()
      except Exception:
        mss_sct = None

      try:
        while not self._stop_flag:
          t0 = time.perf_counter()
          if not user32.IsWindow(hwnd):
            self._stop_flag = True
            break
          if user32.IsIconic(hwnd):
            time.sleep(0.05)
            continue

          wrect = wintypes.RECT()
          crect = wintypes.RECT()
          if not user32.GetWindowRect(hwnd, ctypes.byref(wrect)) or not user32.GetClientRect(hwnd, ctypes.byref(crect)):
            time.sleep(0.03)
            continue

          ww = max(0, wrect.right - wrect.left)
          wh = max(0, wrect.bottom - wrect.top)
          cw = max(0, crect.right - crect.left)
          ch = max(0, crect.bottom - crect.top)
          if cw < 16 or ch < 16 or ww < 16 or wh < 16:
            time.sleep(0.03)
            continue

          pt = wintypes.POINT(0, 0)
          user32.ClientToScreen(hwnd, ctypes.byref(pt))
          ox = max(0, pt.x - wrect.left)
          oy = max(0, pt.y - wrect.top)
          cw = min(cw, ww - ox)
          ch = min(ch, wh - oy)
          if cw < 16 or ch < 16:
            time.sleep(0.03)
            continue

          bgr = None
          hdc_win = user32.GetWindowDC(hwnd)
          if hdc_win:
            hdc_mem = None
            hbmp = None
            old_obj = None
            try:
              hdc_mem = gdi32.CreateCompatibleDC(hdc_win)
              hbmp = gdi32.CreateCompatibleBitmap(hdc_win, ww, wh)
              if hdc_mem and hbmp:
                old_obj = gdi32.SelectObject(hdc_mem, hbmp)
                ok = user32.PrintWindow(hwnd, hdc_mem, 2)  # PW_RENDERFULLCONTENT
                if not ok:
                  ok = user32.PrintWindow(hwnd, hdc_mem, 0)
                if ok:
                  bmi = BITMAPINFOHEADER()
                  bmi.biSize = ctypes.sizeof(BITMAPINFOHEADER)
                  bmi.biWidth = ww
                  bmi.biHeight = -wh
                  bmi.biPlanes = 1
                  bmi.biBitCount = 32
                  bmi.biCompression = 0
                  buf = np.empty((wh, ww, 4), dtype=np.uint8)
                  lines = gdi32.GetDIBits(
                    hdc_mem, hbmp, 0, wh,
                    buf.ctypes.data_as(ctypes.c_void_p), ctypes.byref(bmi), 0
                  )
                  if lines > 0:
                    roi = buf[oy:oy + ch, ox:ox + cw]
                    if roi.size > 0 and int(roi[:, :, :3].max()) > 0:
                      bgr = cv2.cvtColor(roi, cv2.COLOR_BGRA2BGR)
            finally:
              if hdc_mem and old_obj:
                gdi32.SelectObject(hdc_mem, old_obj)
              if hbmp:
                gdi32.DeleteObject(hbmp)
              if hdc_mem:
                gdi32.DeleteDC(hdc_mem)
              user32.ReleaseDC(hwnd, hdc_win)

          if bgr is None and mss_sct is not None:
            try:
              shot = mss_sct.grab({'left': int(pt.x), 'top': int(pt.y), 'width': int(cw), 'height': int(ch)})
              bgr = cv2.cvtColor(np.asarray(shot), cv2.COLOR_BGRA2BGR)
            except Exception:
              bgr = None

          if bgr is not None:
            with self.lock:
              self.latest_frame = bgr
              self._frame_seq += 1
            self._first_frame_ready.set()

          elapsed = time.perf_counter() - t0
          rem = self._min_push_interval - elapsed
          if rem > 0.001:
            time.sleep(rem)
      finally:
        if mss_sct is not None:
          try:
            mss_sct.close()
          except Exception:
            pass

    self._thread = threading.Thread(target=_capture_loop, daemon=True)
    self._thread.start()

  def isOpened(self) -> bool:
    return not self._stop_flag

  def read(self):
    with self.lock:
      if self.latest_frame is None:
        return False, None
      return True, self.latest_frame

  def get_frame_seq(self) -> int:
    with self.lock:
      return self._frame_seq

  def release(self):
    self._stop_flag = True
    if self._control is not None:
      try:
        self._control.stop()
      except Exception:
        pass
    if self._thread is not None and self._thread.is_alive():
      self._thread.join(timeout=1.0)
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


class ThreadedScoreboardDetector:
  """
  High-Performance Asynchronous Free Fire Scoreboard AI Tracker:
  - Lobby Registration -> Match Lock ('l' key): Scroll through all teams in the lobby
    to register them permanently, then press 'l' to lock the roster for the match.
  - Zero Duplicates: Canonical color keying updates existing teams in-place on return.
  - Permanent Dead Teams: Eliminated squads stay on the leaderboard at 0 alive / 0.0 HP [DEAD].
  - 12-Team OpenCV Leaderboard: Displays up to 12 tracked teams simultaneously on screen.
  """
  def __init__(
    self,
    server_url: str = "http://localhost:3001",
    sync_interval: float = 1.2,
    max_display_teams: int = 12,
    stream_id: str = "default",
    write_local_json: bool = True,
    calibration_file: Optional[str] = None,
    hp_config_file: Optional[str] = None,
    role: str = "scoreboard",
    enable_hp: bool = True,
    team_names_file: Optional[str] = None,
    api_key: Optional[str] = None
  ):
    os.environ['NO_PROXY'] = 'localhost,127.0.0.1'
    os.environ['no_proxy'] = 'localhost,127.0.0.1'
    self.server_url = server_url.replace("localhost", "127.0.0.1")
    self.sync_interval = sync_interval
    self.max_display_teams = max(1, int(max_display_teams))
    self.stream_id = (stream_id or "default").strip() or "default"
    self.write_local_json = bool(write_local_json)
    self.calibration_file = calibration_file
    self.hp_config_file = hp_config_file
    self.role = (role or "scoreboard").strip().lower()
    self.enable_hp = bool(enable_hp)
    self.project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    self.api_key = load_vision_api_key(self.project_root, api_key)
    self.team_names_file = team_names_file or default_team_names_path(self.project_root)
    self._roster_folder_sig = None
    self._team_names_mtime: Optional[float] = None
    self._last_roster_check = 0.0
    self.team_name_map = {}
    self._refresh_roster_if_changed(force=True, push_server=False)
    if self.team_name_map:
      print(f"[Roster:{self.stream_id}] Loaded {len(self.team_name_map)} slot-color team names from {os.path.basename(self.team_names_file)}.")
    self.color_engine = BadgeColorEngine(vote_window=7, lock_threshold=3)

    self.http_opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    self._ensure_server_running()

    self.ocr = RapidOCR() if RapidOCR is not None else None

    self.slot1_norm = [0.693, 0.075, 0.889, 0.968]
    self.slot2_norm = [0.879, 0.075, 0.945, 0.968]
    self._load_saved_calibration()

    base_dir = os.path.dirname(__file__)
    tpl_dirs = [
      os.path.join(base_dir, 'templates'),
      os.path.join(base_dir, '..', 'templates'),
      r"C:\Users\ASUS\OneDrive\Desktop\Esport\live_analytics_leaderboard\vision-engine\templates"
    ]
    self.kill_engine = KillCountEngine(num_rows=12, ocr_engine=self.ocr, template_dirs=tpl_dirs)

    self.cached_player_names = {}
    self.cached_team_colors = {}
    self.squad_locks = {}
    self.has_initial_roster = False
    self.ocr_attempts = 0

    # Persistent team memory across scoreboard scrolls: canonical colorName -> team dict
    self.persistent_teams: Dict[str, Dict[str, Any]] = {}
    self.manual_eliminated_colors = set()
    self.locked_team_colors: set = set()
    self.candidate_team_streaks: Dict[str, int] = {}
    self.team_alive_streaks: Dict[str, Dict[str, Any]] = {}
    self.roster_locked: bool = False  # False = Auto ASAP Lock up to 12 teams, True = Strictly Frozen Roster
    self.prev_slot1_small: Optional[np.ndarray] = None
    self.prev_slot2_small: Optional[np.ndarray] = None
    self.scroll_settling_frames: int = 0
    self.scroll_diff_threshold: float = 8.5
    self.last_synced_alive_sig: Optional[Tuple[Any, ...]] = None

    self.hp_lock = threading.Lock()
    self.hp_pipeline = None
    if self.enable_hp:
      try:
        sys.path.append(os.path.abspath(self.project_root))
        sys.path.append(os.path.abspath(os.path.join(self.project_root, '..')))
        from hp_tracker.core.hp_pipeline import HPTrackerPipeline
        hp_cfg_path = self._resolve_hp_config_path()
        self.hp_pipeline = HPTrackerPipeline(config_path=hp_cfg_path)
        print(f"[HPTracker:{self.stream_id}] Dark-Masked Health Bar Pipeline initialized ({os.path.basename(hp_cfg_path)}).")
      except Exception as e:
        print(f"[HPTracker Info] HP Pipeline not active: {e}")

    self.running = True
    self.lock = threading.Lock()
    self.current_frame = None
    self.hp_frame = None
    self.latest_result = None
    self.latest_hp_result = None
    self.latest_spectator_hp = None
    self.latest_spectated_team = None
    self.spectated_row: Optional[int] = None
    self.spectated_color: Optional[str] = None
    self.spectated_ref_hsv: Optional[Tuple[float, float, float]] = None
    self.spectated_ref_bgr: Optional[Tuple[float, float, float]] = None
    self.spectated_badge_slots: List[Dict[str, Any]] = []
    self.spectated_color_votes: deque = deque(maxlen=6)
    self.spectated_switch_cand: Optional[str] = None
    self.spectated_switch_streak: int = 0
    self.last_synced_spectated_color: Optional[str] = None
    self.active_player_slot: Optional[int] = None
    self.active_player_cand: Optional[int] = None
    self.active_player_cand_count: int = 0
    self.active_player_box: Optional[Tuple[int, int, int, int]] = None
    self.active_player_helmet: Optional[int] = None
    self.active_player_vest: Optional[int] = None
    self.armor_confirmed: Dict[str, Optional[int]] = {'helmet': None, 'vest': None}
    self.armor_cand: Dict[str, Optional[int]] = {'helmet': None, 'vest': None}
    self.armor_cand_count: Dict[str, int] = {'helmet': 0, 'vest': 0}
    self.weapon_templates_dir = os.path.join(os.path.dirname(__file__), 'templates', 'weapons')
    self.weapon_logos_dir = os.path.join(os.path.dirname(__file__), 'roster_input', 'LOGOS', 'Wepones')
    self.weapon_templates_lock = threading.Lock()
    self.weapon_templates: Dict[str, np.ndarray] = {}
    self.weapon_logo_templates: Dict[str, List[np.ndarray]] = {}
    self.weapon_catalog: Dict[str, str] = {}
    self._weapon_tpl_matrix: Optional[np.ndarray] = None
    self._weapon_tpl_names: List[str] = []
    self._weapon_tpl_is_custom: Optional[np.ndarray] = None
    self._weapon_word_matrix: Optional[np.ndarray] = None
    self._weapon_word_names: List[str] = []
    self._weapon_word_aspects: Optional[np.ndarray] = None
    self._weapon_live_words: List[Tuple[str, float, np.ndarray]] = []
    self.weapon_confirmed: Dict[str, Optional[str]] = {'primary': None, 'secondary': None}
    self.weapon_cand: Dict[str, Optional[str]] = {'primary': None, 'secondary': None}
    self.weapon_cand_count: Dict[str, int] = {'primary': 0, 'secondary': 0}
    self.active_weapon_slot: Optional[str] = None
    self.active_weapon_cand: Optional[str] = None
    self.active_weapon_cand_count: int = 0
    self._weapon_ocr_thumb: Dict[str, Optional[np.ndarray]] = {'primary': None, 'secondary': None}
    self._weapon_ocr_ts: Dict[str, float] = {'primary': 0.0, 'secondary': 0.0}
    self._weapon_ocr_id: Dict[str, Optional[str]] = {'primary': None, 'secondary': None}
    self._weapon_ocr_seq: int = 0
    self._weapon_ocr_inflight: bool = False
    self.reload_weapon_templates()
    self.prev_spectator_sq_small: Optional[np.ndarray] = None
    self.cached_spectator_sq_names: List[str] = []
    self.last_spectated_sq_key: Optional[Tuple[int, str]] = None
    self.fps_display = 30.0
    self.total_synced_events = 0
    self.last_sync_time = 0.0
    self.last_hp_sync_time = 0.0
    self.last_synced_total_kills = -1
    self.last_synced_hp_sig = None
    self.last_synced_spectator_sig = None
    self.server_reset_epoch: Optional[int] = None
    self._zone_started_by_me: bool = False

    parsed_srv = urllib.parse.urlparse(self.server_url)
    self._server_host = parsed_srv.hostname or '127.0.0.1'
    self._server_port = parsed_srv.port or 3001
    self._http_conn: Optional[http.client.HTTPConnection] = None
    self._http_lock = threading.Lock()

    self.ai_event = threading.Event()
    self.hp_event = threading.Event()

    self.worker_thread = threading.Thread(target=self._ai_worker_loop, daemon=True)
    self.worker_thread.start()
    self.hp_thread = threading.Thread(target=self._hp_worker_loop, daemon=True)
    self.hp_thread.start()

  def reset_kill_tracker(self):
    with self.lock:
      self.kill_engine.reset()
      self.last_synced_total_kills = -1

  def clear_persistent_teams(self):
    """Clears all stored teams and unlocks back to Lobby Registration Mode."""
    with self.lock:
      self.persistent_teams.clear()
      self.manual_eliminated_colors.clear()
      self.locked_team_colors.clear()
      self.candidate_team_streaks.clear()
      self.team_alive_streaks.clear()
      self.roster_locked = False
      self.kill_engine.reset()
      self.color_engine.reset_cache()
      self.squad_locks.clear()
      self.cached_player_names.clear()
      self.last_synced_total_kills = -1
      self.last_synced_alive_sig = None
    print("[Leaderboard] Cleared teams -> LOBBY REGISTRATION MODE.", flush=True)

  def toggle_roster_lock(self):
    """Locks registered lobby teams for the match (press 'l')."""
    with self.lock:
      self.roster_locked = not self.roster_locked
      state = "MATCH LOCKED" if self.roster_locked else "LOBBY REGISTRATION"
      print(f"[Leaderboard] Mode -> {state} ({len(self.persistent_teams)} teams registered)", flush=True)

  def _send_control_action(self, route_prefix: str, tag: str, action: str, sync: bool = False):
    """Sends a display/HUD trigger ('start', 'reset', etc.) to the backend server."""
    base_url = (self.server_url or 'http://127.0.0.1:3001').rstrip('/')
    target_url = f"{base_url}{route_prefix}/{action}"

    def _send():
      try:
        req_headers = {'Content-Type': 'application/json'}
        if self.api_key:
          req_headers['X-Vision-Key'] = self.api_key
        req = urllib.request.Request(
          target_url,
          data=b'{}',
          headers=req_headers,
          method='POST'
        )
        with self.http_opener.open(req, timeout=0.6) as resp:
          resp.read()
        print(f"[{tag}:{self.stream_id}] {action.upper()} via POST {target_url}", flush=True)
      except Exception as e:
        print(f"[{tag}:{self.stream_id}] {action.upper()} failed ({target_url}): {e}", flush=True)

    if sync:
      _send()
    else:
      threading.Thread(target=_send, daemon=True).start()

  def start_match_timer(self):
    """Starts the display-only match stopwatch from 00:00 (press 't')."""
    self._send_control_action('/api/timer', 'Timer', 'start', sync=False)

  def reset_match_timer(self, sync: bool = True):
    """Resets the display-only match stopwatch back to 00:00 on OpenCV close."""
    self._send_control_action('/api/timer', 'Timer', 'reset', sync=sync)

  def start_zone_timer(self):
    """Starts the Safe Zone phase/shrinking countdown timer from Zone 1 (press 'z')."""
    self._zone_started_by_me = True
    self._send_control_action('/api/zone', 'Zone', 'start', sync=False)

  def reset_zone_timer(self, sync: bool = True):
    """Resets the Safe Zone phase/shrinking countdown timer back to standby."""
    self._zone_started_by_me = False
    self._send_control_action('/api/zone', 'Zone', 'reset', sync=sync)

  def _resolve_hp_config_path(self, for_save: bool = False) -> str:
    if self.hp_config_file:
      return self.hp_config_file if os.path.isabs(self.hp_config_file) else os.path.join(self.project_root, self.hp_config_file)
    cfg_dir = os.path.join(self.project_root, 'hp_tracker', 'config')
    default_cfg = os.path.join(cfg_dir, 'hp_config.json')
    if self.stream_id != "default":
      stream_cfg = os.path.join(cfg_dir, f'hp_config_{self.stream_id}.json')
      if for_save or os.path.exists(stream_cfg):
        return stream_cfg
    return default_cfg

  def _resolve_calibration_path(self, for_save: bool = False) -> str:
    if self.calibration_file:
      return self.calibration_file if os.path.isabs(self.calibration_file) else os.path.join(self.project_root, self.calibration_file)
    default_path = os.path.join(self.project_root, 'slot_calibration.json')
    if self.stream_id != "default":
      stream_path = os.path.join(self.project_root, f'slot_calibration_{self.stream_id}.json')
      if for_save or os.path.exists(stream_path):
        return stream_path
    return default_path

  def _load_saved_calibration(self):
    calib_file = self._resolve_calibration_path(for_save=False)
    if os.path.exists(calib_file):
      try:
        with open(calib_file, 'r', encoding='utf-8') as f:
          data = json.load(f)
          if 'slot1' in data and 'slot2' in data:
            self.slot1_norm = data['slot1']
            self.slot2_norm = data['slot2']
            print(f"[Calibration:{self.stream_id}] Loaded saved slots from {os.path.basename(calib_file)}")
      except Exception:
        pass

  def _save_calibration(self):
    calib_file = self._resolve_calibration_path(for_save=True)
    try:
      with open(calib_file, 'w', encoding='utf-8') as f:
        json.dump({'slot1': self.slot1_norm, 'slot2': self.slot2_norm}, f, indent=2)
      print(f"[Calibration:{self.stream_id}] Saved slots to {os.path.basename(calib_file)}")
    except Exception:
      pass

  def _ensure_server_running(self):
    if (urllib.parse.urlparse(self.server_url).port or 3001) != 3001:
      return
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(0.3)
    is_listening = False
    try:
      s.connect(('127.0.0.1', 3001))
      is_listening = True
    except Exception:
      is_listening = False
    finally:
      s.close()

    if not is_listening:
      server_dir = os.path.join(self.project_root, 'server')
      server_file = os.path.join(server_dir, 'server.js')
      if os.path.exists(server_file):
        print("[AutoServer] Port 3001 is not active. Auto-starting Node.js server...")
        try:
          subprocess.Popen(
            ['node', 'server.js'],
            cwd=server_dir,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            shell=True
          )
          time.sleep(1.2)
          print("[AutoServer] Backend server successfully running on http://localhost:3001!")
        except Exception as e:
          print(f"[AutoServer Warning] Could not auto-launch server: {e}")

  def extract_exact_badge_color(self, badge_bgr: np.ndarray) -> Tuple[str, str]:
    if badge_bgr is None or badge_bgr.size == 0:
      return "UNKNOWN", "#888888"

    inner = self.color_engine._crop_badge_interior(badge_bgr)
    hsv = cv2.cvtColor(inner, cv2.COLOR_BGR2HSV)
    sat = hsv[:, :, 1]
    val = hsv[:, :, 2]

    b_ch = inner[:, :, 0].astype(np.int16)
    g_ch = inner[:, :, 1].astype(np.int16)
    r_ch = inner[:, :, 2].astype(np.int16)
    spread = np.maximum(np.maximum(b_ch, g_ch), r_ch) - np.minimum(np.minimum(b_ch, g_ch), r_ch)

    total_px = max(1, inner.shape[0] * inner.shape[1])
    chroma_mask = (sat >= 95) & (val >= 60) & (spread >= 38)
    fg_count = int(np.count_nonzero(chroma_mask))
    if fg_count < 8 or (fg_count / float(total_px)) < 0.16:
      val_p75 = float(np.percentile(val, 75))
      if val_p75 < 100.0:
        return "DIMMED", "#555555"
      return "GRAY", self.color_engine.hex_map["GRAY"]

    hues = hsv[:, :, 0][chroma_mask].astype(int) * 2
    med_hue = int(np.median(hues))
    med_sat = float(np.median(sat[chroma_mask]))
    med_val = float(np.median(val[chroma_mask]))
    med_spread = float(np.median(spread[chroma_mask]))
    cname = self.color_engine._classify_hue_to_palette(med_hue, med_sat, med_val, med_spread)
    return cname, self.color_engine.hex_map.get(cname, "#9EA7B0")

  def _post_sync_fast(self, sync_body: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Sends sync payload over a persistent TCP_NODELAY HTTP connection (< 1ms on loopback)."""
    if self.server_reset_epoch is not None and 'resetEpoch' not in sync_body:
      sync_body = {**sync_body, 'resetEpoch': self.server_reset_epoch}
    payload_bytes = json.dumps(sync_body).encode('utf-8')
    headers = {'Content-Type': 'application/json', 'Connection': 'keep-alive'}
    if self.api_key:
      headers['X-Vision-Key'] = self.api_key
    resp_data: Optional[Dict[str, Any]] = None
    with self._http_lock:
      for _ in range(2):
        try:
          if self._http_conn is None:
            self._http_conn = http.client.HTTPConnection(self._server_host, self._server_port, timeout=1.0)
            self._http_conn.connect()
            if self._http_conn.sock is not None:
              self._http_conn.sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
          self._http_conn.request('POST', '/api/scoreboard/sync', body=payload_bytes, headers=headers)
          resp = self._http_conn.getresponse()
          raw = resp.read()
          if 200 <= resp.status < 300:
            try:
              resp_data = json.loads(raw.decode('utf-8')) if raw else {}
            except Exception:
              resp_data = {}
            break
          break
        except Exception:
          try:
            if self._http_conn is not None:
              self._http_conn.close()
          except Exception:
            pass
          self._http_conn = None

    if resp_data and 'resetEpoch' in resp_data and resp_data['resetEpoch'] is not None:
      srv_epoch = int(resp_data['resetEpoch'])
      if self.server_reset_epoch is None:
        self.server_reset_epoch = srv_epoch
      elif srv_epoch != self.server_reset_epoch:
        self.server_reset_epoch = srv_epoch
        self.clear_persistent_teams()
        self.last_synced_hp_sig = None
        self.last_synced_spectator_sig = None
        return None
    if resp_data and isinstance(resp_data.get('manualEliminatedColors'), list):
      man_dead = {str(c).strip().upper() for c in resp_data['manualEliminatedColors'] if c}
      if man_dead:
        self.manual_eliminated_colors.update(man_dead)
        for dead_col in man_dead:
          p_team = self.persistent_teams.get(dead_col)
          if isinstance(p_team, dict):
            p_team['alive'] = 0
            p_team['eliminated'] = True
            p_team['hp'] = 0.0
            for pl in p_team.get('players', []):
              pl['alive'] = False
              pl['hp'] = 0.0
              pl['color'] = 'DEAD'
              pl['hex'] = '#555555'
    return resp_data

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
    return {
      'streamId': self.stream_id,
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

  def _reset_weapon_state(self):
    self._reset_gear_state()

  def _reset_active_player_state(self, reset_gear: bool = True):
    """Flushes above-head player slot and (optionally) weapon/armor tracking."""
    self.active_player_slot = None
    self.active_player_cand = None
    self.active_player_cand_count = 0
    self.active_player_box = None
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
    logos_dir = getattr(self, 'weapon_logos_dir', os.path.join(os.path.dirname(__file__), 'roster_input', 'LOGOS', 'Wepones'))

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
        prev_slot = self.active_player_slot
        active_slot, active_box = self.detect_above_head_player_slot(frame, spectated_color)
        if prev_slot is not None and active_slot is not None and active_slot != prev_slot:
          self._reset_gear_state()
        weapons_info = self.detect_weapon_slots(frame)
        helmet_level, vest_level = self.detect_armor_slots(frame)
        with self.lock:
          self.active_player_box = active_box
          self.active_player_helmet = helmet_level
          self.active_player_vest = vest_level

        spectator_hp = self._build_spectator_hp(hp_result)
        with self.lock:
          self.latest_hp_result = hp_result
          self.latest_spectator_hp = spectator_hp

        now = time.time()
        if spectator_hp is not None:
          hp_sig = (
            spectated_color,
            active_slot,
            helmet_level,
            vest_level,
            weapons_info.get('primary'),
            weapons_info.get('secondary'),
            weapons_info.get('activeSlot'),
            tuple((p['slot'], round(p['hp'] * 2.0), p['state'], p['isRed']) for p in spectator_hp['players'])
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
              effective_slot = active_slot
              if effective_slot is None:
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
                'weapons': weapons_info,
                **({'helmetLevel': int(helmet_level)} if helmet_level is not None else {}),
                **({'vestLevel': int(vest_level)} if vest_level is not None else {}),
              }
            resp_data = self._post_sync_fast(sync_body)
            if color_changed and spectated_color:
              t_lbl = (resp_data.get('spectatedTeamName') if resp_data else None) or spectated_color
              print(f"[MainStream:{self.stream_id}] Active Team -> {t_lbl} ({spectated_color}) | HP Filter Flushed", flush=True)
      except Exception:
        pass

  def stop(self):
    self.running = False
    self.hp_event.set()
    self.ai_event.set()

  def get_slot_pixels(self, frame: np.ndarray) -> Tuple[Tuple[int, int, int, int], Tuple[int, int, int, int]]:
    h, w = frame.shape[:2]
    s1 = (
      int(self.slot1_norm[0] * w),
      int(self.slot1_norm[1] * h),
      int(self.slot1_norm[2] * w),
      int(self.slot1_norm[3] * h)
    )
    s2 = (
      int(self.slot2_norm[0] * w),
      int(self.slot2_norm[1] * h),
      int(self.slot2_norm[2] * w),
      int(self.slot2_norm[3] * h)
    )
    return s1, s2

  @staticmethod
  def _select_roi_fitted(
    win_title: str,
    frame: np.ndarray,
    banner_text: Optional[str] = None,
    max_w: int = 1280,
    max_h: int = 720
  ) -> Tuple[int, int, int, int]:
    """
    Custom foreground OpenCV mouse-drag ROI selector (replaces cv2.selectROI which fails/zooms
    with HighGUI DPI scaling & WINDOW_NORMAL on Windows OpenCV 5).
    Left-drag to draw box; ENTER / SPACE / Right-Click / Double-Click / [CONFIRM] confirms;
    ESC / C / [CANCEL] / [X] cancels. Returns (x, y, w, h) in native frame coordinates.
    """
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
          max_w = min(max_w, int(sw * 0.85))
          max_h = min(max_h, int(sh * 0.78))
      except Exception:
        pass

    top_pad = 40
    fh, fw = frame.shape[:2]
    scale = min(1.0, max_w / float(max(1, fw)), (max_h - top_pad) / float(max(1, fh)))
    dw = max(1, int(round(fw * scale)))
    dh = max(1, int(round(fh * scale)))
    disp = cv2.resize(frame, (dw, dh), interpolation=cv2.INTER_AREA) if scale < 1.0 else frame.copy()

    canvas_w = max(dw, 560)
    canvas_h = top_pad + dh
    base_canvas = np.zeros((canvas_h, canvas_w, 3), dtype=np.uint8)
    base_canvas[:] = (16, 10, 26)
    base_canvas[top_pad:top_pad + dh, 0:dw] = disp

    btn_confirm = (canvas_w - 178, 6, canvas_w - 94, 33)
    btn_cancel = (canvas_w - 86, 6, canvas_w - 8, 33)

    state = {
      'drawing': False,
      'start': None,
      'end': None,
      'cursor': None,
      'confirmed': False,
      'canceled': False,
    }

    def _current_box():
      if not state['start'] or not state['end']:
        return None
      x0, y0 = state['start']
      x1, y1 = state['end']
      lx, rx = min(x0, x1), max(x0, x1)
      ty, by = min(y0, y1), max(y0, y1)
      if (rx - lx) < 5 or (by - ty) < 5:
        return None
      return (lx, ty, rx - lx, by - ty)

    def _clamp_pt(mx, my):
      return (max(0, min(dw - 1, int(mx))), max(0, min(dh - 1, int(my) - top_pad)))

    def _on_mouse(event, mx, my, flags, _param):
      if my < top_pad and not state['drawing']:
        if event == cv2.EVENT_LBUTTONDOWN:
          if btn_confirm[0] <= mx <= btn_confirm[2] and btn_confirm[1] <= my <= btn_confirm[3]:
            if _current_box() is not None:
              state['confirmed'] = True
          elif btn_cancel[0] <= mx <= btn_cancel[2] and btn_cancel[1] <= my <= btn_cancel[3]:
            state['canceled'] = True
        return

      pt = _clamp_pt(mx, my)
      state['cursor'] = pt
      if event == cv2.EVENT_LBUTTONDOWN:
        state['drawing'] = True
        state['start'] = pt
        state['end'] = pt
      elif event == cv2.EVENT_MOUSEMOVE:
        if state['drawing']:
          state['end'] = pt
      elif event == cv2.EVENT_LBUTTONUP:
        if state['drawing']:
          state['drawing'] = False
          state['end'] = pt
      elif event == cv2.EVENT_LBUTTONDBLCLK or event == cv2.EVENT_RBUTTONDOWN:
        if _current_box() is not None:
          state['confirmed'] = True

    cv2.namedWindow(win_title, cv2.WINDOW_AUTOSIZE)
    cv2.moveWindow(win_title, 40, 20)
    cv2.setMouseCallback(win_title, _on_mouse)
    try:
      cv2.setWindowProperty(win_title, cv2.WND_PROP_TOPMOST, 1)
    except Exception:
      pass

    brought_front = False
    while not state['confirmed'] and not state['canceled']:
      frame_out = base_canvas.copy()
      cv2.rectangle(frame_out, (0, 0), (canvas_w, top_pad), (22, 14, 36), -1)
      cv2.line(frame_out, (0, top_pad - 1), (canvas_w, top_pad - 1), (0, 230, 255), 1)

      box = _current_box()
      if box is not None and not state['drawing']:
        hdr = "Box Ready -> ENTER / SPACE / Right-Click / CONFIRM (or Drag again)"
        hdr_col = (0, 255, 140)
      else:
        hdr = banner_text or "Drag box with Left Mouse -> ENTER / SPACE to Confirm | ESC Cancel"
        hdr_col = (0, 240, 255)
      cv2.putText(frame_out, hdr[:62], (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.46, hdr_col, 1, cv2.LINE_AA)

      conf_col = (0, 175, 80) if box is not None else (55, 55, 70)
      cv2.rectangle(frame_out, (btn_confirm[0], btn_confirm[1]), (btn_confirm[2], btn_confirm[3]), conf_col, -1)
      cv2.putText(frame_out, "CONFIRM", (btn_confirm[0] + 9, btn_confirm[1] + 19),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.44, (255, 255, 255), 1, cv2.LINE_AA)
      cv2.rectangle(frame_out, (btn_cancel[0], btn_cancel[1]), (btn_cancel[2], btn_cancel[3]), (45, 45, 170), -1)
      cv2.putText(frame_out, "CANCEL", (btn_cancel[0] + 11, btn_cancel[1] + 19),
                  cv2.FONT_HERSHEY_SIMPLEX, 0.44, (255, 255, 255), 1, cv2.LINE_AA)

      if state['cursor'] is not None:
        cx, cy = state['cursor'][0], state['cursor'][1] + top_pad
        cv2.line(frame_out, (0, cy), (dw - 1, cy), (70, 110, 120), 1)
        cv2.line(frame_out, (cx, top_pad), (cx, top_pad + dh - 1), (70, 110, 120), 1)

      if box is not None:
        bx, by, bw, bh = box
        box_col = (0, 255, 255) if state['drawing'] else (0, 255, 110)
        cv2.rectangle(frame_out, (bx, by + top_pad), (bx + bw, by + bh + top_pad), box_col, 2)
        nat_w = max(1, int(round(bw / scale)))
        nat_h = max(1, int(round(bh / scale)))
        cv2.putText(frame_out, f"{nat_w}x{nat_h}px", (bx + 4, max(top_pad + 16, by + top_pad - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.46, box_col, 1, cv2.LINE_AA)

      cv2.imshow(win_title, frame_out)
      if not brought_front:
        brought_front = True
        try:
          cv2.setWindowProperty(win_title, cv2.WND_PROP_TOPMOST, 0)
        except Exception:
          pass

      try:
        if cv2.getWindowProperty(win_title, cv2.WND_PROP_VISIBLE) < 1:
          state['canceled'] = True
          break
      except Exception:
        pass

      k = cv2.waitKey(15) & 0xFF
      if k in (13, 10, 32, ord('y'), ord('Y')):
        if box is not None:
          state['confirmed'] = True
      elif k in (27, ord('q'), ord('Q'), ord('c'), ord('C')):
        state['canceled'] = True

    try:
      cv2.destroyWindow(win_title)
    except Exception:
      pass

    box = _current_box()
    if state['canceled'] or not state['confirmed'] or box is None:
      return (0, 0, 0, 0)
    rx, ry, rw, rh = box
    ox = max(0, min(fw - 1, int(round(rx / scale))))
    oy = max(0, min(fh - 1, int(round(ry / scale))))
    ow = max(1, min(fw - ox, int(round(rw / scale))))
    oh = max(1, min(fh - oy, int(round(rh / scale))))
    return (ox, oy, ow, oh)

  def interactive_calibrate_slots(self, frame: np.ndarray):
    h, w = frame.shape[:2]
    changed = False
    if self.role == "spectator":
      print("\n[Calibration:spectator] Select SLOT 1: Teams & Player Names area...")
      win1 = "Select Slot 1: Teams & Player Names"
    else:
      print("\n[Calibration] Select SLOT 1: Team Slot Colors area...")
      win1 = "Select Slot 1: Team Colors Area"
    roi1 = self._select_roi_fitted(win1, frame, banner_text=f"{win1} -> Drag + CONFIRM")

    if roi1[2] > 20 and roi1[3] > 20:
      self.slot1_norm = [
        roi1[0] / float(w),
        roi1[1] / float(h),
        (roi1[0] + roi1[2]) / float(w),
        (roi1[1] + roi1[3]) / float(h)
      ]
      self.has_initial_roster = False
      self.ocr_attempts = 0
      self.cached_player_names.clear()
      self.color_engine.reset_cache()
      self.squad_locks.clear()
      self.prev_slot1_small = None
      self.prev_slot2_small = None
      self.prev_spectator_sq_small = None
      self.cached_spectator_sq_names = []
      self.reset_kill_tracker()
      changed = True

    print("\n[Calibration] Select SLOT 2: Kills column area...")
    win2 = "Select Slot 2: Kills Area"
    roi2 = self._select_roi_fitted(win2, frame, banner_text=f"{win2} -> Drag + CONFIRM")

    if roi2[2] > 10 and roi2[3] > 20:
      self.slot2_norm = [
        roi2[0] / float(w),
        roi2[1] / float(h),
        (roi2[0] + roi2[2]) / float(w),
        (roi2[1] + roi2[3]) / float(h)
      ]
      self.prev_slot2_small = None
      self.reset_kill_tracker()
      changed = True

    if changed:
      self._save_calibration()

  def interactive_calibrate_hp_border(self, frame: np.ndarray) -> bool:
    """
    Calibrates strictly the bottom-left squad HP HUD & above-head corridor ('b'/'h'):
      1/3: Bottom-Left 1-4 Color Badges ROI (for active team color identification)
      2/3: Bottom-Left 4 White Health Bars ROI (for DarkMasker permanent lock)
      3/3: Above-Head Player Corridor ROI (for active spectated slot)
    Weapon and vest/helmet calibration are handled independently via 'g' (GEAR).
    """
    if self.hp_pipeline is None:
      print("[HPTracker Warning] HP Pipeline is not active; cannot recalibrate Left HUD.", flush=True)
      return False

    badges_roi = self._select_roi_fitted(
      f"HUD 1/3: Color Badges [{self.stream_id}]",
      frame,
      banner_text="HUD 1/3: Drag box around 1-4 COLOR BADGES -> CONFIRM (ESC keep auto)"
    )

    win_title = f"HUD 2/3: 4 White HP Bars [{self.stream_id}]"
    roi = self._select_roi_fitted(
      win_title,
      frame,
      banner_text="HUD 2/3: Drag box around 4 WHITE HP BARS -> CONFIRM (ESC cancel)"
    )

    bx, by, bw, bh = roi
    if bw < 20 or bh < 20:
      print(f"[HPTracker:{self.stream_id}] HUD recalibration canceled.", flush=True)
      return False

    corridor_roi = self._select_roi_fitted(
      f"HUD 3/3: Above-Head Corridor [{self.stream_id}]",
      frame,
      banner_text="HUD 3/3: Drag narrow vertical corridor above head -> CONFIRM (ESC keep)"
    )

    save_path = self._resolve_hp_config_path(for_save=True)
    with self.hp_lock:
      self.hp_pipeline.config_path = save_path
      bars_roi, canvas_roi, badges_norm = self.hp_pipeline.recalibrate_left_hud(
        frame,
        hp_box=(bx, by, bw, bh),
        badges_box=badges_roi if (badges_roi[2] >= 6 and badges_roi[3] >= 20) else None,
        head_corridor_box=corridor_roi if (corridor_roi[2] >= 16 and corridor_roi[3] >= 24) else None,
        save=True
      )
    with self.lock:
      self.spectated_color_votes.clear()
      self.spectated_switch_cand = None
      self.spectated_switch_streak = 0
      self.spectated_color = None
      self._reset_active_player_state(reset_gear=False)
      self.last_synced_hp_sig = None
      self.last_synced_spectated_color = None
    print(f"[HPTracker:{self.stream_id}] HP HUD recalibrated & locked -> {os.path.basename(save_path)}", flush=True)
    print(f"  badges_roi={badges_norm}", flush=True)
    print(f"  canvas_roi={canvas_roi}", flush=True)
    print(f"  bars_roi={bars_roi}", flush=True)
    print(f"  head_corridor_roi={self.hp_pipeline.get_head_corridor_norm()}", flush=True)
    return True

  def _select_gear_rois(
    self,
    frame: np.ndarray,
    prefix: str = "GEAR",
    step_offset: int = 0,
    total_steps: int = 2
  ) -> Tuple[Optional[Tuple[int, int, int, int]], Optional[Tuple[int, int, int, int]]]:
    """Prompts for 1 horizontal box for Primary Weapon and 1 whole box covering Helmet & Vest."""
    w_step = step_offset + 1
    a_step = step_offset + 2
    weapons_roi = self._select_roi_fitted(
      f"{prefix} {w_step}/{total_steps}: Primary Weapon [{self.stream_id}]",
      frame,
      banner_text=f"{prefix} {w_step}/{total_steps}: Drag 1 box over PRIMARY WEAPON rectangle -> CONFIRM (ESC keep)"
    )
    armor_roi = self._select_roi_fitted(
      f"{prefix} {a_step}/{total_steps}: Helmet & Vest [{self.stream_id}]",
      frame,
      banner_text=f"{prefix} {a_step}/{total_steps}: Drag 1 WHOLE box over Helmet + Vest -> CONFIRM (ESC keep)"
    )
    valid_w = weapons_roi if (weapons_roi[2] >= 16 and weapons_roi[3] >= 8) else None
    valid_a = armor_roi if (armor_roi[2] >= 16 and armor_roi[3] >= 8) else None
    return valid_w, valid_a

  def interactive_calibrate_gear_border(self, frame: np.ndarray) -> bool:
    """1-shot Gear HUD calibration ('g'): 1 box for Both Weapons + 1 box for Helmet & Vest."""
    if self.hp_pipeline is None:
      print("[HPTracker Warning] HP Pipeline is not active; cannot calibrate Gear HUD.", flush=True)
      return False
    weapons_box, armor_box = self._select_gear_rois(frame, prefix="GEAR", step_offset=0, total_steps=2)
    if weapons_box is None and armor_box is None:
      print(f"[GearHUD:{self.stream_id}] Gear calibration canceled / unchanged.", flush=True)
      return False
    save_path = self._resolve_hp_config_path(for_save=True)
    with self.hp_lock:
      self.hp_pipeline.config_path = save_path
      self.hp_pipeline.recalibrate_gear_hud(frame, weapons_box=weapons_box, armor_box=armor_box, save=True)
    with self.lock:
      self._reset_gear_state()
      self.last_synced_hp_sig = None
    print(f"[GearHUD:{self.stream_id}] Saved whole Weapon & Armor ROIs -> {os.path.basename(save_path)}", flush=True)
    print(f"  weapons_roi={self.hp_pipeline.config.get('weapons_roi')} (P={self.hp_pipeline.get_weapon_norm('primary')}, S={self.hp_pipeline.get_weapon_norm('secondary')})", flush=True)
    print(f"  armor_roi={self.hp_pipeline.config.get('armor_roi')} (H={self.hp_pipeline.config.get('helmet_roi')}, V={self.hp_pipeline.config.get('vest_roi')})", flush=True)
    return True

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
          if cur_pl.get('killLocked', False):
            cur_pl['kills'] = cur_pl['kills']
          else:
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

    # Guard an already-ALIVE GRAY/WHITE team against ambiguous all-dead achromatic match
    if is_achromatic_dead and prev.get('alive', 0) > 0:
      tracker['dead_streak'] += 1
      if tracker['dead_streak'] < 4:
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
          if tracker['pl_dead'][p_idx] < 2:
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

  def _apply_roster_map_to_team_obj(self, t_obj: Optional[Dict[str, Any]]):
    if not isinstance(t_obj, dict):
      return
    sq_color = t_obj.get('colorName')
    if not sq_color:
      return
    team_display, team_tag = resolve_team_identity(self.team_name_map, sq_color, self.stream_id)
    cfg_players = resolve_team_players(self.team_name_map, sq_color, self.stream_id)
    team_logo = resolve_team_logo(self.team_name_map, sq_color, self.stream_id)
    t_obj['name'] = team_display
    t_obj['clanTag'] = team_tag
    if team_logo:
      t_obj['logo'] = team_logo
    else:
      t_obj.pop('logo', None)
    if cfg_players:
      for idx, pl in enumerate(t_obj.get('players', [])):
        if idx < len(cfg_players):
          pl['name'] = cfg_players[idx]

  def _refresh_roster_if_changed(self, force: bool = False, push_server: bool = True) -> bool:
    """Sync dropped files in vision-engine/roster_input/ and hot-reload team_names.json."""
    now = time.time()
    if not force and (now - self._last_roster_check) < 1.5:
      return False
    self._last_roster_check = now

    if sync_roster_folder_if_changed is not None and self.role != "spectator":
      try:
        self._roster_folder_sig, _ = sync_roster_folder_if_changed(
          self.project_root,
          self.team_names_file,
          server_url=(self.server_url if push_server else None),
          last_sig=self._roster_folder_sig,
        )
      except Exception:
        pass

    try:
      mtime = os.stat(self.team_names_file).st_mtime
    except OSError:
      mtime = None

    if mtime is None:
      return False
    if not force and self._team_names_mtime is not None and mtime == self._team_names_mtime:
      return False

    self._team_names_mtime = mtime
    self.team_name_map = load_team_names(self.team_names_file)

    persisted = getattr(self, 'persistent_teams', None)
    if isinstance(persisted, dict):
      for t_obj in persisted.values():
        self._apply_roster_map_to_team_obj(t_obj)
    latest_spec = getattr(self, 'latest_spectated_team', None)
    if isinstance(latest_spec, dict):
      self._apply_roster_map_to_team_obj(latest_spec)
    if hasattr(self, 'last_sync_time'):
      self.last_sync_time = 0.0
    if not force:
      print(f"[Roster:{self.stream_id}] Hot-reloaded {len(self.team_name_map)} teams from {os.path.basename(self.team_names_file)}.")
    return True

  def _ai_worker_loop(self):
    if self.role == "spectator":
      return
    last_ai_run = 0.0
    min_ai_period = 0.035  # ~28 Hz fast lock on scoreboard changes; HP + yellow-eye run at full 60 Hz in _hp_worker_loop
    last_static_s1 = None
    last_static_s2 = None
    static_skip_count = 0
    last_detected_rows = 12
    while self.running:
      try:
        self.ai_event.wait(timeout=min_ai_period)
        self.ai_event.clear()
        if not self.running:
          break

        self._refresh_roster_if_changed(force=False, push_server=True)

        now = time.time()
        elapsed_ai = now - last_ai_run
        if elapsed_ai < min_ai_period:
          time.sleep(min_ai_period - elapsed_ai)
          now = time.time()

        frame = None
        with self.lock:
          if self.current_frame is not None:
            frame = self.current_frame
        if frame is None:
          continue
        last_ai_run = now
        s1_coords, s2_coords = self.get_slot_pixels(frame)
        slot1 = frame[s1_coords[1]:s1_coords[3], s1_coords[0]:s1_coords[2]]
        slot2 = frame[s2_coords[1]:s2_coords[3], s2_coords[0]:s2_coords[2]]

        if slot1.size == 0 or slot2.size == 0:
          time.sleep(0.05)
          continue

        # Fast static-frame gate: skip heavy processing only once all visible kill rows have locked
        s1_thumb = cv2.resize(cv2.cvtColor(slot1, cv2.COLOR_BGR2GRAY), (24, 96), interpolation=cv2.INTER_AREA)
        s2_thumb = cv2.resize(cv2.cvtColor(slot2, cv2.COLOR_BGR2GRAY), (16, 96), interpolation=cv2.INTER_AREA)
        kills_settled = all(
          self.kill_engine.states[idx].initialized
          for idx in range(last_detected_rows)
          if idx in self.kill_engine.states
        )
        if (
          last_static_s1 is not None
          and last_static_s2 is not None
          and self.scroll_settling_frames == 0
          and len(self.persistent_teams) > 0
          and self.total_synced_events > 0
          and kills_settled
          and static_skip_count < 6
          and (now - self.last_sync_time) < self.sync_interval
        ):
          d1 = float(np.mean(cv2.absdiff(s1_thumb, last_static_s1)))
          d2 = float(np.mean(cv2.absdiff(s2_thumb, last_static_s2)))
          if d1 < 0.75 and d2 < 0.75:
            static_skip_count += 1
            continue
        last_static_s1 = s1_thumb
        last_static_s2 = s2_thumb
        static_skip_count = 0

        # Scroll Guard: detect scoreboard scroll and keep persistent_teams frozen at last-seen stats
        is_moving = self._detect_scoreboard_scroll(slot1, slot2)
        if is_moving:
          self.ai_event.wait(timeout=0.02)
          self.ai_event.clear()
          continue

        if self.scroll_settling_frames > 0:
          self.scroll_settling_frames -= 1
          self.ai_event.wait(timeout=0.015)
          self.ai_event.clear()
          continue

        s1_h, s1_w = slot1.shape[:2]
        s2_h = max(1, s2_coords[3] - s2_coords[1])
        blocks, unit_h, dyn_rows = self._detect_dynamic_rows_and_blocks(slot1)
        num_rows = max(1, len(dyn_rows))
        last_detected_rows = num_rows
        badge_w = s1_w if s1_w <= max(48, int(unit_h * 1.6)) else min(s1_w, max(20, int(unit_h * 0.85)))

        # Compute strict trimmed white-text alive/dead status & mapped Slot 2 bounds per real row
        alive_flags: List[bool] = []
        row_bounds: List[Tuple[int, int, int, float]] = []
        s2_row_y_ranges: List[Tuple[int, int]] = []
        for (blk_id, y_start, y_end, y_center) in dyn_rows:
          row_bounds.append((blk_id, y_start, y_end, y_center))
          is_alive, _ = self._is_row_alive(
            frame, s1_coords, s2_coords, s1_coords[1] + y_start, s1_coords[1] + y_end
          )
          alive_flags.append(is_alive)
          s2_y0 = s2_coords[1] + int(round(y_start * s2_h / float(max(1, s1_h))))
          s2_y1 = s2_coords[1] + int(round(y_end * s2_h / float(max(1, s1_h))))
          s2_row_y_ranges.append((s2_y0, max(s2_y0 + 6, s2_y1)))

        kill_outputs = self.kill_engine.process_frame(
          frame, s2_coords, alive_flags=alive_flags, row_y_ranges=s2_row_y_ranges
        )
        scoreboard_valid = self._is_valid_scoreboard_frame(
          frame, s1_coords, s2_coords, self.kill_engine.last_valid_rows, num_detected_rows=num_rows
        )

        raw_players = []
        bg_lab = self.color_engine.estimate_hud_background_lab(slot1[:, :badge_w])
        for i, (blk_id, y_start, y_end, y_center) in enumerate(row_bounds):
          is_alive = alive_flags[i]
          my_pad = max(2, int((y_end - y_start) * 0.14))
          badge_crop = slot1[min(y_end - 1, y_start + my_pad): max(y_start + my_pad + 1, y_end - my_pad), :badge_w]
          player_name = f"Player_{(i % 4) + 1}"

          k_info = kill_outputs[i] if i < len(kill_outputs) else {'kills': 0, 'locked': False, 'conf': 0.0}
          kills = int(k_info['kills'])
          s2_y0, s2_y1 = s2_row_y_ranges[i]

          raw_players.append({
            'slot': i + 1,
            'blk_id': blk_id,
            'squad_idx': blk_id,
            'slot_in_squad': (i % 4) + 1,
            'badge_crop': badge_crop,
            'name': player_name,
            'alive': is_alive,
            'kills': kills,
            'kill_locked': bool(k_info.get('locked', False)),
            'y_center': y_center,
            'y_range': (y_start, y_end),
            's2_y_center': ((s2_y0 + s2_y1) * 0.5) - s2_coords[1]
          })

        parsed_players = []
        visible_teams: Dict[str, Dict[str, Any]] = {}
        spectated_team_obj: Optional[Dict[str, Any]] = None
        spectated_color_now: Optional[str] = None
        eye_row = None
        team_registered_now = False

        if scoreboard_valid:
          squad_drafts = self._group_dynamic_squads(
            blocks, raw_players, bg_lab, self.kill_engine.last_valid_mask, s1_h, unit_h=unit_h
          )

          # Anti-Merge Duplicate Color Resolution across visible squads on this frame
          color_groups: Dict[str, List[Dict[str, Any]]] = {}
          for d in squad_drafts:
            color_groups.setdefault(d['color'], []).append(d)

          used_colors = set(d['color'] for d in squad_drafts)
          for col_name, group in color_groups.items():
            if len(group) <= 1:
              continue
            group.sort(key=lambda g: (0 if g.get('is_achromatic_dead') else 1, g['chroma']), reverse=True)
            for loser in group[1:]:
              if "GRAY" not in used_colors and loser['chroma'] < 45.0 and not loser.get('is_achromatic_dead'):
                loser['color'] = "GRAY"
                loser['hex'] = self.color_engine.hex_map["GRAY"]
                used_colors.add("GRAY")
              else:
                loser['skip_persist'] = True

          eye_row = self.detect_yellow_eye_row(
            frame, s2_coords, num_rows=num_rows, row_y_ranges=s2_row_y_ranges
          ) if self.role == "spectator" else None

          for d in squad_drafts:
            squad_rows = d['rows']
            sq_color = d['color']
            sq_hex = d['hex']
            team_display, team_tag = resolve_team_identity(self.team_name_map, sq_color, self.stream_id)
            cfg_players = resolve_team_players(self.team_name_map, sq_color, self.stream_id)
            team_logo = resolve_team_logo(self.team_name_map, sq_color, self.stream_id)
            row_slot_indices = [p['slot'] - 1 for p in squad_rows]
            is_spectated_squad = (eye_row is not None and eye_row in row_slot_indices)
            badge_slots = self._assign_squad_badge_slots(squad_rows)

            for idx_in_sq, p in enumerate(squad_rows):
              badge_slot = badge_slots[idx_in_sq] if idx_in_sq < len(badge_slots) else (idx_in_sq + 1)
              slot_idx = max(0, min(3, badge_slot - 1))
              p['slot_in_squad'] = badge_slot
              p['name'] = cfg_players[slot_idx] if slot_idx < len(cfg_players) else f"Player_{badge_slot}"
              if p['alive']:
                p['color'] = sq_color
                p['hex'] = sq_hex
              else:
                p['color'] = 'DEAD'
                p['hex'] = '#555555'
              p['squadColor'] = sq_color
              p['squadHex'] = sq_hex
              parsed_players.append(p)

            sq_names = None
            if self.role == "spectator" and is_spectated_squad and not cfg_players:
              sq_y0 = s1_coords[1] + squad_rows[0]['y_range'][0]
              sq_y1 = s1_coords[1] + squad_rows[-1]['y_range'][1]
              sq_names = self._extract_spectated_squad_names(
                frame, s1_coords, s2_coords, d['sq_idx'], sq_color,
                num_rows=num_rows, squad_size=len(squad_rows), y_bounds_abs=(sq_y0, sq_y1)
              )

            sq_kills = sum(p['kills'] for p in squad_rows)
            sq_alive = sum(1 for p in squad_rows if p['alive'])
            color_slug = sq_color.lower().replace(' ', '-')
            team_id = f"{self.stream_id}-team-{color_slug}" if self.stream_id != "default" else f"team-{color_slug}"
            players_payload = sorted([{
              'slot': int(p['slot_in_squad']),
              'name': (
                cfg_players[p['slot_in_squad'] - 1]
                if (p['slot_in_squad'] - 1) < len(cfg_players)
                else (sq_names[p['slot_in_squad'] - 1] if (sq_names and (p['slot_in_squad'] - 1) < len(sq_names)) else p['name'])
              ),
              'kills': p['kills'],
              'alive': p['alive'],
              'killLocked': p['kill_locked'],
              'color': p['color'],
              'hex': p['hex'],
              'hp': p.get('hp', 100.0 if p['alive'] else 0.0)
            } for p in squad_rows], key=lambda item: item['slot'])
            team_payload = {
              'id': team_id,
              'streamId': self.stream_id,
              'name': team_display,
              'clanTag': team_tag,
              'logo': team_logo or '',
              'color': sq_hex,
              'colorName': sq_color,
              'kills': sq_kills,
              'alive': sq_alive,
              'eliminated': (sq_alive == 0),
              'locked': True,
              'isVisible': True,
              'isSpectated': is_spectated_squad,
              'lastSeen': now,
              'players': players_payload
            }

            if is_spectated_squad:
              spectated_team_obj = team_payload
              spectated_color_now = sq_color

            if d.get('skip_persist') or sq_color not in self.color_engine.CANONICAL_COLORS:
              continue

            team_payload['_meta'] = d
            visible_teams[sq_color] = team_payload

        if self.role == "spectator":
          with self.lock:
            if eye_row is not None:
              self.spectated_row = eye_row
            if spectated_team_obj is not None:
              self.latest_spectated_team = spectated_team_obj
              self.spectated_color = spectated_color_now

        # Reset candidate streaks for colors absent on this valid frame
        if scoreboard_valid:
          for c_key in list(self.candidate_team_streaks.keys()):
            if c_key not in visible_teams:
              self.candidate_team_streaks.pop(c_key, None)

        # Keep scrolled-off teams displaying their exact last-seen stats
        for t_key, t_obj in self.persistent_teams.items():
          if t_key not in visible_teams:
            t_obj['isVisible'] = False

        max_cap = min(self.max_display_teams, len(self.color_engine.CANONICAL_COLORS))
        for t_key, t_obj in visible_teams.items():
          draft_meta = t_obj.pop('_meta', {})
          is_achrom_dead = bool(draft_meta.get('is_achromatic_dead', False))
          unanimous = bool(draft_meta.get('unanimous', False))
          is_edge_clipped = bool(draft_meta.get('is_edge_clipped', False))
          at_border = bool(draft_meta.get('at_border', False))

          if t_key not in self.persistent_teams:
            if self.roster_locked or len(self.persistent_teams) >= max_cap or is_edge_clipped:
              continue
            streak = self.candidate_team_streaks.get(t_key, 0) + 1
            self.candidate_team_streaks[t_key] = streak
            # Register ASAP & lock: 1 frame if unanimous multi-row with strong digits; 2 frames for vivid partial; 3 frames for dead achromatic
            needed_confirm = 3 if is_achrom_dead else (1 if (unanimous and self.kill_engine.last_valid_rows >= 4) else 2)
            if streak < needed_confirm:
              continue
            stabilized = self._apply_team_state_hysteresis(
              t_key, t_obj, is_achromatic_dead=is_achrom_dead, is_edge_clipped=is_edge_clipped, at_border=at_border
            )
            if stabilized is None:
              continue
            self.persistent_teams[t_key] = stabilized
            self.locked_team_colors.add(t_key)
            team_registered_now = True
            if not self.roster_locked and len(self.persistent_teams) >= max_cap:
              self.roster_locked = True
              print(f"[Leaderboard:{self.stream_id}] All {len(self.persistent_teams)} teams registered -> MATCH LOCKED.", flush=True)
          else:
            stabilized = self._apply_team_state_hysteresis(
              t_key, t_obj, is_achromatic_dead=is_achrom_dead, is_edge_clipped=is_edge_clipped, at_border=at_border
            )
            if stabilized is not None:
              self.persistent_teams[t_key] = stabilized

        # Clean fallback parsed_players list when scrolled partially so draw overlay stays informative
        if not parsed_players:
          for p in raw_players:
            p['color'] = '#555555' if not p['alive'] else '#00E5FF'
            p['hex'] = '#555555' if not p['alive'] else '#00E5FF'
            parsed_players.append(p)

        # Build unified ranked leaderboard from all persistent teams (live + scrolled-off + dead)
        ranked_teams = [dict(t) for t in self.persistent_teams.values()]
        ranked_teams.sort(key=lambda t: (t['kills'], t['alive']), reverse=True)
        for rank_idx, t in enumerate(ranked_teams):
          t['rank'] = rank_idx + 1

        with self.lock:
          hp_result = self.latest_hp_result
          spectator_hp = self.latest_spectator_hp
          spectated_team = self.latest_spectated_team

        if hp_result is None and self.hp_pipeline is not None:
          try:
            with self.hp_lock:
              hp_result = self.hp_pipeline.process_frame(frame, team_id=self.spectated_color)
            spectator_hp = self._build_spectator_hp(hp_result)
          except Exception:
            pass

        detection_result = {
          'matchId': 'ffws-live-match',
          'teams': ranked_teams,
          'parsed_players': parsed_players,
          'hp_result': hp_result,
          'spectatorHp': spectator_hp,
          'spectatorTeam': spectated_team,
          'spectatedRow': self.spectated_row,
          's1_coords': s1_coords,
          's2_coords': s2_coords
        }

        with self.lock:
          self.latest_result = detection_result

        total_k = sum(t['kills'] for t in ranked_teams)
        alive_sig = tuple((t['id'], t['alive'], t.get('eliminated', False)) for t in ranked_teams)
        kill_event_changed = (self.last_synced_total_kills != -1 and total_k != self.last_synced_total_kills)
        alive_event_changed = (self.last_synced_alive_sig is not None and alive_sig != self.last_synced_alive_sig)

        spec_sig = (
          spectated_team['name'],
          spectated_team['kills'],
          tuple((p['name'], p['kills']) for p in spectated_team['players'])
        ) if spectated_team else None
        spec_changed = (spec_sig is not None and spec_sig != self.last_synced_spectator_sig)

        if self.role == "spectator":
          if spec_changed or (now - self.last_sync_time >= self.sync_interval and (spectated_team is not None or spectator_hp is not None)):
            self.last_sync_time = now
            if spec_sig is not None:
              self.last_synced_spectator_sig = spec_sig
            self.total_synced_events += 1
            sync_body = {
              'matchId': 'ffws-live-match',
              'streamId': self.stream_id,
              'hpOnly': True,
            }
            if spectated_team is not None:
              sync_body['spectatorTeam'] = spectated_team
            if spectator_hp is not None:
              sync_body['spectatorHp'] = spectator_hp
            resp_data = self._post_sync_fast(sync_body)
            if resp_data and (self.total_synced_events % 10 == 1 or spec_changed):
              t_lbl = resp_data.get('spectatedTeamName') or (spectated_team['name'] if spectated_team else 'N/A')
              p_lbls = [p['name'] for p in spectated_team['players']] if spectated_team else []
              print(f"[SpectatorEye:{self.stream_id}] Active={t_lbl} | EyeRow={self.spectated_row} | Players={p_lbls}", flush=True)
        elif (
          (now - self.last_sync_time >= self.sync_interval)
          or (self.total_synced_events == 0 and (len(ranked_teams) > 0 or spectator_hp is not None))
          or team_registered_now
          or kill_event_changed
          or alive_event_changed
        ):
          self.last_sync_time = now
          self.last_synced_total_kills = total_k
          self.last_synced_alive_sig = alive_sig
          self.total_synced_events += 1

          total_a = sum(t['alive'] for t in ranked_teams)
          live_state_obj = {
            'match': {
              'id': 'ffws-live-match',
              'map': 'BERMUDA',
              'status': 'LIVE',
              'lastSync': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
              'visionEngineActive': True,
              'spectatorHp': spectator_hp,
              'stats': {
                'totalKills': total_k,
                'squadsAlive': sum(1 for t in ranked_teams if t['alive'] > 0),
                'totalSquads': len(ranked_teams)
              }
            },
            'leaderboard': ranked_teams,
            'spectatorHp': spectator_hp,
            'killFeed': []
          }

          # Node backend is the sole source of truth for live_state.json (preserves admin overrides).

          sync_body = {
            'matchId': 'ffws-live-match',
            'streamId': self.stream_id,
            'teams': ranked_teams
          }
          if spectator_hp is not None:
            sync_body['spectatorHp'] = spectator_hp
          ok = self._post_sync_fast(sync_body)
          if ok:
            if self.total_synced_events % 5 == 1 or self.total_synced_events <= 3 or kill_event_changed:
              print(f"[VisionEngine:{self.stream_id}] Synced #{self.total_synced_events}: {len(ranked_teams)} teams to backend (Kills: {total_k}, Alive: {total_a})", flush=True)
          elif self.total_synced_events % 10 == 1:
            print(f"[VisionEngine:{self.stream_id} Sync Warning] Ensure Node server is running on {self.server_url}.", flush=True)

        self.ai_event.clear()
      except Exception as e:
        print(f"[_ai_worker_loop Error] {e}", flush=True)
        time.sleep(0.05)

  def feed_frame(self, frame: np.ndarray):
    with self.lock:
      self.current_frame = frame
      self.hp_frame = frame
    self.hp_event.set()
    self.ai_event.set()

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
        preview = self.hp_pipeline.draw_debug_overlay(preview, hp_res, show_canvas_preview=True)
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
          preview = self.hp_pipeline.draw_debug_overlay(preview, hp_res, show_canvas_preview=True)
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
        preview = self.hp_pipeline.draw_debug_overlay(preview, hp_res, show_canvas_preview=True, in_place=True)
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


def wait_for_stream_barrier(
  server_url: str,
  http_opener: urllib.request.OpenerDirector,
  stream_id: str,
  expected_peers: int,
  timeout: float = 15.0,
  api_key: str = ''
):
  """Block briefly until all expected peer streams finish warm-up so frame 0 aligns."""
  if expected_peers <= 1:
    return
  deadline = time.time() + max(1.0, timeout)
  payload = json.dumps({'streamId': stream_id, 'expected': expected_peers}).encode('utf-8')
  headers = {'Content-Type': 'application/json'}
  if api_key:
    headers['X-Vision-Key'] = api_key
  print(f"[Barrier:{stream_id}] Warm-up ready, waiting for {expected_peers} peer stream(s)...", flush=True)
  while time.time() < deadline:
    try:
      req = urllib.request.Request(
        f"{server_url}/api/streams/barrier",
        data=payload,
        headers=headers,
        method='POST'
      )
      with http_opener.open(req, timeout=1.0) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        if data.get('ready'):
          print(f"[Barrier:{stream_id}] All {expected_peers} stream(s) ready. Starting frame loop!", flush=True)
          return
    except Exception:
      pass
    time.sleep(0.025)
  print(f"[Barrier:{stream_id}] Barrier timeout ({timeout:.1f}s) reached; starting stream immediately.", flush=True)


def _resolve_video_source_path(source: str) -> str:
  if os.path.exists(source):
    return source
  clean_rel = source.lstrip('.\\/').replace('/', os.sep).replace('\\', os.sep)
  base_dir = os.path.dirname(__file__)
  candidates = [
    os.path.join(base_dir, source),
    os.path.join(base_dir, clean_rel),
    os.path.join(base_dir, 'Assets', os.path.basename(source)),
  ]
  for cand in candidates:
    if os.path.exists(cand):
      return os.path.abspath(cand)
  return source


def _get_windows_camera_names() -> list[str]:
  """Return FriendlyName list of active camera/imaging PnP devices on Windows when available."""
  if sys.platform != 'win32':
    return []
  try:
    import subprocess
    ps_cmd = (
      "Get-CimInstance Win32_PnPEntity -Filter \"PNPClass='Camera' OR PNPClass='Image'\" "
      "| Select-Object -ExpandProperty Name"
    )
    out = subprocess.check_output(
      ["powershell", "-NoProfile", "-Command", ps_cmd],
      stderr=subprocess.DEVNULL,
      timeout=3.0,
      text=True,
    )
    return [line.strip() for line in out.splitlines() if line.strip()]
  except Exception:
    return []


def _parse_camera_index(source: str) -> Optional[int]:
  s = source.strip().lower()
  if s.isdigit():
    return int(s)
  for prefix in ("cam:", "camera:", "cam", "camera", "obs:", "source:"):
    if s.startswith(prefix) and s[len(prefix):].isdigit():
      return int(s[len(prefix):])
  return None


def _is_virtual_cam_alias(source: str) -> bool:
  return source.strip().lower() in ("obs", "obs_cam", "obscam", "virtual", "virtualcam", "virtual_cam", "source3")


def _probe_camera_index(idx: int, backend: Optional[int] = None) -> Optional[tuple[int, int, float, str]]:
  cap = None
  if backend == getattr(cv2, 'CAP_DSHOW', -1):
    backend_name = "DSHOW"
  elif backend == getattr(cv2, 'CAP_MSMF', -1):
    backend_name = "MSMF"
  else:
    backend_name = "AUTO"
  try:
    cap = cv2.VideoCapture(idx, backend) if backend is not None else cv2.VideoCapture(idx)
    if not cap.isOpened():
      return None
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    return (w, h, fps, backend_name)
  except Exception:
    return None
  finally:
    if cap is not None:
      cap.release()


def list_available_cameras(max_index: int = 6) -> list[dict]:
  """Probe available camera indices (DirectShow / MSMF on Windows) for OBS Virtual Camera setup."""
  backends = (
    [getattr(cv2, 'CAP_DSHOW', None), getattr(cv2, 'CAP_MSMF', None), None]
    if sys.platform == 'win32'
    else [None]
  )
  pnp_names = _get_windows_camera_names()
  if pnp_names:
    print(f"[Cameras] Detected Windows PnP camera devices: {', '.join(pnp_names)}", flush=True)
  found = []
  for idx in range(max_index):
    info = None
    for backend in backends:
      info = _probe_camera_index(idx, backend)
      if info is not None:
        break
    if info is not None:
      w, h, fps, backend_name = info
      found.append({'index': idx, 'width': w, 'height': h, 'fps': fps, 'backend': backend_name})
      print(f"  [Camera index {idx}] {w}x{h} @ {fps:.1f} FPS (backend={backend_name})", flush=True)
  if not found:
    print("[Cameras] No active camera devices opened across indices 0..5.", flush=True)
  return found


def _open_camera_capture(cam_index: int, target_fps: float) -> tuple[Optional[cv2.VideoCapture], float]:
  """Open live/virtual camera at lowest latency (buffersize=1) and requested FPS."""
  backends = [getattr(cv2, 'CAP_DSHOW', None), getattr(cv2, 'CAP_MSMF', None), None] if sys.platform == 'win32' else [None]
  seen = set()
  cap = None
  used_backend = "AUTO"
  for backend in backends:
    if backend in seen and backend is not None:
      continue
    seen.add(backend)
    candidate = cv2.VideoCapture(cam_index, backend) if backend is not None else cv2.VideoCapture(cam_index)
    if candidate is not None and candidate.isOpened():
      cap = candidate
      if backend == getattr(cv2, 'CAP_DSHOW', -1):
        used_backend = "DSHOW"
      elif backend == getattr(cv2, 'CAP_MSMF', -1):
        used_backend = "MSMF"
      break
    if candidate is not None:
      candidate.release()

  if cap is None:
    return None, target_fps

  try:
    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
  except Exception:
    pass
  if target_fps > 0:
    try:
      cap.set(cv2.CAP_PROP_FPS, float(target_fps))
    except Exception:
      pass

  actual_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
  actual_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
  if actual_w > 0 and actual_w < 1280:
    try:
      cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1920)
      cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 1080)
      actual_w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or actual_w)
      actual_h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or actual_h)
    except Exception:
      pass

  reported_fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
  effective_fps = float(target_fps) if target_fps > 0 else (reported_fps if reported_fps > 0 else 60.0)
  print(
    f"[VideoSource] Camera index {cam_index} opened ({used_backend}, {actual_w}x{actual_h}, "
    f"driver_fps={reported_fps:.1f}, Target FPS: {effective_fps:.1f})",
    flush=True,
  )
  return cap, effective_fps


def _find_obs_camera_index(max_index: int = 6) -> Optional[int]:
  """Pick highest-res active virtual/capture camera when alias 'obs'/'virtual' is requested."""
  backends = (
    [getattr(cv2, 'CAP_DSHOW', None), getattr(cv2, 'CAP_MSMF', None), None]
    if sys.platform == 'win32'
    else [None]
  )
  candidates = []
  for idx in range(max_index):
    info = None
    for backend in backends:
      info = _probe_camera_index(idx, backend)
      if info is not None:
        break
    if info is not None:
      w, h, fps, _ = info
      # Prefer 1920x1080 (typical OBS Virtual Camera output) or higher index virtual cam over built-in webcam 0
      score = (10 if w >= 1920 and h >= 1080 else 1) * 100 + idx
      candidates.append((score, idx))
  if not candidates:
    return None
  candidates.sort(reverse=True)
  return candidates[0][1]


class _AsyncVideoFileReader:
  """Background video file pre-decoder so H264 decode overlaps with frame feed & GUI rendering."""
  def __init__(self, cap: cv2.VideoCapture, max_queue: int = 4):
    self.cap = cap
    self._queue: deque = deque()
    self._lock = threading.Lock()
    self._not_full = threading.Condition(self._lock)
    self._stop = False
    self._eof = False
    self._seek_pending = False
    self._max_queue = max(2, int(max_queue))
    self._thread = threading.Thread(target=self._run, daemon=True)
    self._thread.start()

  def _run(self):
    while not self._stop:
      with self._lock:
        if self._seek_pending:
          self._queue.clear()
          self._eof = False
          self._seek_pending = False
          self._not_full.notify_all()
          do_seek = True
        else:
          do_seek = False
      if do_seek:
        try:
          self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        except Exception:
          pass
        continue

      with self._lock:
        while not self._stop and not self._seek_pending and (len(self._queue) >= self._max_queue or self._eof):
          self._not_full.wait(timeout=0.02)
        if self._stop:
          break
        if self._seek_pending or self._eof:
          continue

      ok, frame = self.cap.read()
      with self._lock:
        if self._seek_pending or self._stop:
          continue
        if not ok or frame is None:
          self._eof = True
        else:
          self._queue.append(frame)

  def read(self, wait_timeout: float = 0.0) -> Tuple[bool, Optional[np.ndarray]]:
    deadline = time.perf_counter() + max(0.0, wait_timeout)
    while True:
      with self._lock:
        if self._queue:
          frm = self._queue.popleft()
          self._not_full.notify_all()
          return True, frm
        if self._eof:
          return False, None
      if time.perf_counter() >= deadline:
        return True, None
      time.sleep(0.001)

  def rewind(self):
    with self._lock:
      self._queue.clear()
      self._eof = False
      self._seek_pending = True
      self._not_full.notify_all()

  def release(self):
    self._stop = True
    with self._lock:
      self._queue.clear()
      self._not_full.notify_all()
    if self._thread.is_alive():
      self._thread.join(timeout=0.5)
    try:
      self.cap.release()
    except Exception:
      pass


def run_live_scoreboard(
  source: str = "image",
  server_url: str = "http://localhost:3001",
  sync_gap: float = 1.2,
  display: bool = True,
  calibrate: bool = False,
  calibrate_hp: bool = False,
  stream_id: str = "default",
  max_teams: int = 12,
  write_local_json: bool = True,
  calibration_file: Optional[str] = None,
  hp_config_file: Optional[str] = None,
  sync_peers: int = 1,
  barrier_timeout: float = 15.0,
  role: str = "scoreboard",
  enable_hp: bool = True,
  team_names_file: Optional[str] = None,
  setup_teams: bool = False,
  target_fps_override: float = 60.0,
  api_key: Optional[str] = None
):
  if api_key and str(api_key).strip():
    os.environ['VISION_API_KEY'] = str(api_key).strip()
  if setup_teams:
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    prompt_lobby_team_names(team_names_file or default_team_names_path(root_dir), server_url=server_url)

  print("=" * 72, flush=True)
  print(f" FREE FIRE LIVE SCOREBOARD VISION TRACKER [{stream_id} | {role}]", flush=True)
  print(f" Source: {source} | Max Teams: {max_teams} | Sync Cadence: {sync_gap}s | Backend: {server_url}", flush=True)
  print("=" * 72, flush=True)

  detector = ThreadedScoreboardDetector(
    server_url=server_url,
    sync_interval=sync_gap,
    max_display_teams=max_teams,
    stream_id=stream_id,
    write_local_json=write_local_json,
    calibration_file=calibration_file,
    hp_config_file=hp_config_file,
    role=role,
    enable_hp=enable_hp,
    team_names_file=team_names_file,
    api_key=api_key
  )

  is_image = False
  is_live = False
  is_camera = False
  cap = None
  frame_cache = None
  target_fps = float(target_fps_override) if target_fps_override and target_fps_override > 0 else 60.0

  if source.lower().startswith("window:"):
    is_live = True
    win_title = source.split(":", 1)[1].strip()
    min_interval_ms = max(1, int(round(1000.0 / max(1.0, target_fps))))
    try:
      cap = DirectWindowCapture(window_name=win_title, min_interval_ms=min_interval_ms)
      print(f"[VideoSource] Window capture ({cap.backend}) attached to: '{win_title}' (Target FPS: {target_fps:.1f}, min_interval={min_interval_ms}ms)", flush=True)
    except Exception as e:
      print(f"[Error:{stream_id}] WGC capture failed for window '{win_title}': {e}", flush=True)
      detector.running = False
      return
  else:
    cam_idx = _parse_camera_index(source)

    if cam_idx is None and _is_virtual_cam_alias(source):
      cam_idx = _find_obs_camera_index()
      if cam_idx is None:
        print(f"[Error:{stream_id}] OBS Virtual Camera not detected (Start Virtual Camera in OBS first, or pass --source <index>).", flush=True)
        detector.running = False
        return
      print(f"[VideoSource] Alias '{source}' resolved to camera index {cam_idx}", flush=True)

    if cam_idx is not None:
      is_live = True
      is_camera = True
      cap, target_fps = _open_camera_capture(cam_idx, target_fps)
    elif source.lower() == "image" or source.endswith(('.jpg', '.jpeg', '.png')):
      is_image = True
      img_candidates = [
        source,
        os.path.join(os.path.dirname(__file__), '..', 'Assets', 'video_4.mp4'),
        os.path.join(os.path.dirname(__file__), 'Assets', 'video_4.mp4'),
        r"C:\Users\ASUS\.gemini\antigravity\brain\a120a3e1-ce4b-467c-add4-2d6988cc4804\.user_uploaded\media_1795341829235_6f6dddd3.jpg"
      ]
      img_path = None
      for cand in img_candidates:
        if os.path.exists(cand) and cand.endswith(('.jpg', '.jpeg', '.png')):
          img_path = cand
          break
      if img_path:
        frame_cache = cv2.imread(img_path)
      if frame_cache is None:
        v4_candidates = [
          os.path.join(os.path.dirname(__file__), 'Assets', 'video_4.mp4'),
          os.path.join(os.path.dirname(__file__), '..', 'Assets', 'video_4.mp4')
        ]
        for v4 in v4_candidates:
          if os.path.exists(v4):
            is_image = False
            cap = cv2.VideoCapture(v4)
            if cap.isOpened():
              v_fps = cap.get(cv2.CAP_PROP_FPS)
              if (not target_fps_override or target_fps_override <= 0) and v_fps > 0:
                target_fps = v_fps
              print(f"[VideoSource] Image fallback: streaming video from {v4} (Target FPS: {target_fps:.1f})")
              break
        if is_image and frame_cache is None:
          print("[Error] Failed to load any input image or fallback video.")
          return
      else:
        print(f"[VideoSource] Streaming static screenshot: {img_path}")
    else:
      resolved_path = _resolve_video_source_path(source)
      cap = cv2.VideoCapture(resolved_path)
      if cap.isOpened():
        v_fps = cap.get(cv2.CAP_PROP_FPS)
        if (not target_fps_override or target_fps_override <= 0) and v_fps > 0:
          target_fps = v_fps
        print(f"[VideoSource] Reading from video file: {resolved_path} (Native FPS: {v_fps:.1f} -> Target FPS: {target_fps:.1f})")
      else:
        print(f"[VideoSource] Reading from video file: {resolved_path} (Target FPS: {target_fps:.1f})")

  if not is_image and (cap is None or not cap.isOpened()):
    print(f"[Error:{stream_id}] Failed to open video/camera source: {source}", flush=True)
    detector.running = False
    return

  if calibrate or calibrate_hp:
    sample_f = frame_cache if is_image else cap.read()[1]
    if sample_f is None and not is_image and is_live:
      for _ in range(80):
        time.sleep(0.025)
        ok_s, sample_f = cap.read()
        if ok_s and sample_f is not None:
          break
    if sample_f is not None:
      if calibrate:
        if detector.role == "spectator":
          detector.interactive_calibrate_hp_border(sample_f)
        else:
          detector.interactive_calibrate_slots(sample_f)
      if calibrate_hp:
        detector.interactive_calibrate_hp_border(sample_f)

  wait_for_stream_barrier(
    detector.server_url,
    detector.http_opener,
    detector.stream_id,
    sync_peers,
    timeout=barrier_timeout,
    api_key=detector.api_key
  )

  stream_tag = f" [{stream_id}]" if stream_id != "default" else ""
  window_name = f"Free Fire Live Scoreboard Tracker{stream_tag} ['q' Quit | 's' Slots | 'b'/'h' HP | 'g' Gear | 'l' Lock | 't' Timer | 'z' Zone | 'c' Clear]"
  ui_click = {'action': None, 'btns': []}
  if display:
    disp_w, disp_h = 1180, 660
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
          disp_w = min(disp_w, int(sw * 0.85))
          disp_h = min(disp_h, int(sh * 0.80))
      except Exception:
        pass

    def _on_preview_mouse(event, mx, my, _flags, _param):
      if event == cv2.EVENT_LBUTTONDOWN:
        for (x1, y1, x2, y2, act) in ui_click['btns']:
          if x1 <= mx <= x2 and y1 <= my <= y2:
            ui_click['action'] = act
            return

    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    cv2.resizeWindow(window_name, disp_w, disp_h)
    cv2.setMouseCallback(window_name, _on_preview_mouse)
    if stream_id == "stream_1":
      cv2.moveWindow(window_name, 20, 20)
    elif stream_id == "stream_2":
      cv2.moveWindow(window_name, 140, 80)
    elif stream_id == "spectator":
      cv2.moveWindow(window_name, 260, 140)

  winmm = None
  if sys.platform == 'win32':
    try:
      import ctypes
      winmm = ctypes.windll.winmm
      winmm.timeBeginPeriod(1)
    except Exception:
      winmm = None

  video_reader = None
  last_video_frame = None
  if not is_image and not is_live and cap is not None:
    video_reader = _AsyncVideoFileReader(cap, max_queue=4)

  print("\n[Tracker Active] Controls: 'l' = Lock Roster | 't' = Topbar Timer | 'z' = Zone Timer | 'w' = Capture Gun | 'g' = Gear Box | 's' = Slots | 'b'/'h' = HUD Calibrate | 'c' = Clear | 'q' = Quit\n")

  frame_interval = 1.0 / max(1.0, float(target_fps))
  last_frame_time = time.perf_counter()
  next_frame_t = last_frame_time
  last_preview_time = 0.0
  # Cap OpenCV GUI redraw + waitKey polling at 12-16 Hz for >30 FPS targets so HighGUI never caps --fps
  preview_interval = (1.0 / 12.0) if target_fps >= 90.0 else ((1.0 / 16.0) if target_fps > 30.0 else 0.0)
  last_seq = -1
  fps_timestamps: deque = deque(maxlen=32)

  def _record_frame_fps(ts_now: float):
    fps_timestamps.append(ts_now)
    if len(fps_timestamps) >= 2:
      span = fps_timestamps[-1] - fps_timestamps[0]
      if span > 1e-4:
        detector.fps_display = float(len(fps_timestamps) - 1) / span

  try:
    while True:
      loop_start = time.perf_counter()

      if is_image:
        frame = frame_cache.copy()
        ret = True
      elif video_reader is not None:
        read_wait = 0.0 if (last_video_frame is not None and target_fps > 60.0) else min(0.004, frame_interval * 0.4)
        ret, frm = video_reader.read(wait_timeout=read_wait)
        if not ret:
          print("[VideoSource] Reached end of video. Looping stream...")
          video_reader.rewind()
          last_video_frame = None
          detector.reset_kill_tracker()
          time.sleep(0.05)
          next_frame_t = time.perf_counter()
          continue
        if frm is not None:
          frame = frm
          last_video_frame = frm
        elif last_video_frame is not None:
          frame = last_video_frame
        else:
          time.sleep(0.002)
          continue
      else:
        ret, frame = cap.read()
        if not ret or frame is None:
          if is_live:
            if display and (loop_start - last_preview_time) >= 0.1:
              last_preview_time = loop_start
              wait_canvas = np.zeros((360, 640, 3), dtype=np.uint8)
              cv2.putText(wait_canvas, f"WAITING FOR LIVE SOURCE [{stream_id}]...", (35, 175),
                          cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 230, 255), 2, cv2.LINE_AA)
              cv2.imshow(window_name, wait_canvas)
            if display:
              wait_key = cv2.waitKey(1) & 0xFF
              if wait_key == ord('q'):
                break
              elif wait_key in (ord('t'), ord('T')):
                detector.start_match_timer()
              elif wait_key in (ord('z'), ord('Z')):
                detector.start_zone_timer()
              try:
                if cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) < 1:
                  break
              except Exception:
                pass
            time.sleep(0.005)
            continue
          print("[VideoSource] Reached end of video. Looping stream...")
          cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
          detector.reset_kill_tracker()
          time.sleep(0.1)
          continue

      if is_live and hasattr(cap, 'get_frame_seq'):
        cur_seq = cap.get_frame_seq()
        if cur_seq != last_seq:
          last_seq = cur_seq
          detector.feed_frame(frame)
          _record_frame_fps(loop_start)
      else:
        detector.feed_frame(frame)
        _record_frame_fps(loop_start)

      if display and ((loop_start - last_preview_time) >= preview_interval):
        last_preview_time = loop_start
        overlay = detector.draw_visual_overlay(frame)
        oh, ow = overlay.shape[:2]
        if ow > 1180 or oh > 660:
          scale = min(1180.0 / float(ow), 660.0 / float(oh))
          overlay = cv2.resize(overlay, (max(1, int(ow * scale)), max(1, int(oh * scale))), interpolation=cv2.INTER_LINEAR)
        uh, uw = overlay.shape[:2]
        btns = []
        bx_right = uw - 8
        if detector.hp_pipeline is not None:
          bx1, bx2 = max(4, bx_right - 96), bx_right
          cv2.rectangle(overlay, (bx1, 6), (bx2, 28), (18, 80, 110), -1)
          cv2.rectangle(overlay, (bx1, 6), (bx2, 28), (0, 230, 255), 1)
          btn_lbl = "[B] LEFT HUD"
          cv2.putText(overlay, btn_lbl, (bx1 + 6, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 255), 1, cv2.LINE_AA)
          btns.append((bx1, 6, bx2, 28, 'b'))
          bx_right = bx1 - 6

          gx1, gx2 = max(4, bx_right - 76), bx_right
          cv2.rectangle(overlay, (gx1, 6), (gx2, 28), (85, 45, 18), -1)
          cv2.rectangle(overlay, (gx1, 6), (gx2, 28), (0, 200, 255), 1)
          cv2.putText(overlay, "[G] GEAR", (gx1 + 6, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (255, 255, 255), 1, cv2.LINE_AA)
          btns.append((gx1, 6, gx2, 28, 'g'))
          bx_right = gx1 - 6
        if detector.role != "spectator":
          sx1, sx2 = max(4, bx_right - 88), bx_right
          cv2.rectangle(overlay, (sx1, 6), (sx2, 28), (20, 90, 45), -1)
          cv2.rectangle(overlay, (sx1, 6), (sx2, 28), (0, 255, 130), 1)
          cv2.putText(overlay, "[S] SLOTS", (sx1 + 8, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (255, 255, 255), 1, cv2.LINE_AA)
          btns.append((sx1, 6, sx2, 28, 's'))
          bx_right = sx1 - 6

        zx1, zx2 = max(4, bx_right - 82), bx_right
        cv2.rectangle(overlay, (zx1, 6), (zx2, 28), (75, 20, 110), -1)
        cv2.rectangle(overlay, (zx1, 6), (zx2, 28), (190, 120, 255), 1)
        cv2.putText(overlay, "[Z] ZONE", (zx1 + 8, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.40, (255, 255, 255), 1, cv2.LINE_AA)
        btns.append((zx1, 6, zx2, 28, 'z'))
        ui_click['btns'] = btns
        cv2.imshow(window_name, overlay)

        key = cv2.waitKey(1) & 0xFF
        key_ch = chr(key).lower() if 0 <= key < 128 else ''
        act = ui_click['action'] or key_ch
        ui_click['action'] = None
        if act == 'q':
          break
        elif act == 's' and detector.role != "spectator":
          detector.interactive_calibrate_slots(frame)
        elif act in ('b', 'h'):
          detector.interactive_calibrate_hp_border(frame)
        elif act == 'g':
          detector.interactive_calibrate_gear_border(frame)
        elif act == 'l':
          detector.toggle_roster_lock()
        elif act == 't':
          detector.start_match_timer()
        elif act == 'z':
          detector.start_zone_timer()
        elif act == 'w':
          detector.capture_weapon_template(frame)
        elif act == 'c':
          detector.clear_persistent_teams()

        try:
          if cv2.getWindowProperty(window_name, cv2.WND_PROP_VISIBLE) < 1:
            break
        except Exception:
          pass

      next_frame_t += frame_interval
      now_t = time.perf_counter()
      rem = next_frame_t - now_t
      if rem > 0.0025:
        time.sleep(rem - 0.0015)
      while time.perf_counter() < next_frame_t:
        pass
      if (now_t - next_frame_t) > frame_interval:
        next_frame_t = time.perf_counter()

  except KeyboardInterrupt:
    print("\n[Stopped] Interrupted by user.")
  finally:
    detector.running = False
    detector.reset_match_timer(sync=True)
    if detector._zone_started_by_me:
      detector.reset_zone_timer(sync=True)
    if video_reader is not None:
      video_reader.release()
    elif cap is not None:
      cap.release()
    if display:
      cv2.destroyAllWindows()
    if winmm is not None:
      try:
        winmm.timeEndPeriod(1)
      except Exception:
        pass


if __name__ == '__main__':
  parser = argparse.ArgumentParser(description="Free Fire Live Scoreboard Tracker")
  parser.add_argument("--source", type=str, default="image", help="Camera index ('0', '1'), 'obs' (OBS Virtual Camera), video file (.mp4), or 'image'")
  parser.add_argument("--server", type=str, default="http://localhost:3001", help="Leaderboard server URL")
  parser.add_argument("--gap", type=float, default=1.2, help="Sync gap in seconds (default 1.2s)")
  parser.add_argument("--fps", type=float, default=60.0, help="Target capture/processing FPS (default 60.0; 0 = native video file FPS)")
  parser.add_argument("--list-cameras", action="store_true", help="List detected camera indices (e.g. OBS Virtual Camera) and exit")
  parser.add_argument("--list-windows", action="store_true", help="List visible non-terminal windows for 'window:<title>' WGC capture and exit")
  parser.add_argument("--display", action="store_true", default=True, help="Display OpenCV visual plotting window")
  parser.add_argument("--no-display", dest="display", action="store_false")
  parser.add_argument("--calibrate", action="store_true", help="Launch interactive 2-slot selector on startup")
  parser.add_argument("--calibrate-hp", action="store_true", help="Launch interactive Spectator HP dark-mask border selector on startup")
  parser.add_argument("--stream-id", type=str, default="default", help="Unique stream identifier (e.g. stream_1, stream_2)")
  parser.add_argument("--max-teams", type=int, default=12, help="Maximum persistent teams tracked by this stream (e.g. 6 for 6+6 split)")
  parser.add_argument("--no-local-json", dest="write_local_json", action="store_false", default=True, help="Disable direct live_state.json writes from Python (deprecated; server owns disk state)")
  parser.add_argument("--api-key", type=str, default=None, help="Shared VISION_API_KEY header for backend ingestion routes")
  parser.add_argument("--calibration", type=str, default=None, help="Optional per-stream slot calibration JSON path")
  parser.add_argument("--hp-config", type=str, default=None, help="Optional per-stream HP dark-mask config JSON path")
  parser.add_argument("--sync-peers", type=int, default=1, help="Wait for N total streams at startup barrier before reading frames")
  parser.add_argument("--barrier-timeout", type=float, default=15.0, help="Max seconds to wait at startup barrier")
  parser.add_argument("--role", type=str, default="scoreboard", choices=["scoreboard", "spectator"], help="Engine role: 'scoreboard' (6-team split) or 'spectator' (yellow eye + HP + squad stats)")
  parser.add_argument("--no-hp", dest="enable_hp", action="store_false", default=True, help="Disable HP pipeline on scoreboard-only engines")
  parser.add_argument("--team-names", type=str, default=None, help="Path to 12-team slot-color mapping JSON (default config/team_names.json)")
  parser.add_argument("--setup-teams", action="store_true", help="Prompt to enter all 12 team names by slot color before starting")

  args = parser.parse_args()
  if args.list_cameras:
    list_available_cameras()
    sys.exit(0)
  if args.list_windows:
    for w in list_capturable_windows():
      tag = " [TERMINAL-SKIPPED]" if w['is_terminal'] else ""
      print(f"  HWND={w['hwnd']} | Title='{w['title']}' | Process='{w['process']}' | {w['width']}x{w['height']}{tag}")
    sys.exit(0)
  run_live_scoreboard(
    source=args.source,
    server_url=args.server,
    sync_gap=args.gap,
    display=args.display,
    calibrate=args.calibrate,
    calibrate_hp=args.calibrate_hp,
    stream_id=args.stream_id,
    max_teams=args.max_teams,
    write_local_json=args.write_local_json,
    api_key=args.api_key,
    calibration_file=args.calibration,
    hp_config_file=args.hp_config,
    sync_peers=args.sync_peers,
    barrier_timeout=args.barrier_timeout,
    role=args.role,
    enable_hp=args.enable_hp,
    team_names_file=args.team_names,
    setup_teams=args.setup_teams,
    target_fps_override=args.fps
  )