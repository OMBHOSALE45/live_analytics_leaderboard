"""Window capture (WGC/Win32), camera discovery, and async video reader."""

import os
import sys
import time
import threading
import cv2
import numpy as np
from collections import deque
from typing import Optional, Tuple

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
