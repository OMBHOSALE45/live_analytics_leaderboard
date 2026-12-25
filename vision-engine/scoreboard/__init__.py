"""Modular Vision Engine package extracted cleanly from scoreboard_detector.py."""

from .capture import (
  DirectWindowCapture,
  _AsyncVideoFileReader,
  _TERMINAL_PROCESS_NAMES,
  _TERMINAL_WINDOW_CLASSES,
  _find_obs_camera_index,
  _get_windows_camera_names,
  _is_virtual_cam_alias,
  _open_camera_capture,
  _parse_camera_index,
  _probe_camera_index,
  _resolve_target_window_hwnd,
  list_available_cameras,
  list_capturable_windows,
)
from .badge_color import BadgeColorEngine
from .kill_engine import KillCountEngine, PlayerKillState
from .armor_tracker import ArmorTrackerMixin
from .weapon_tracker import WeaponTrackerMixin
from .overlay_draw import OverlayDrawMixin
from .spectator_hud import SpectatorHudMixin
from .calibration import CalibrationMixin
from .scoreboard_parser import ScoreboardParserMixin

__all__ = [
  "ArmorTrackerMixin",
  "BadgeColorEngine",
  "CalibrationMixin",
  "DirectWindowCapture",
  "KillCountEngine",
  "OverlayDrawMixin",
  "PlayerKillState",
  "ScoreboardParserMixin",
  "SpectatorHudMixin",
  "WeaponTrackerMixin",
  "_AsyncVideoFileReader",
  "_TERMINAL_PROCESS_NAMES",
  "_TERMINAL_WINDOW_CLASSES",
  "_find_obs_camera_index",
  "_get_windows_camera_names",
  "_is_virtual_cam_alias",
  "_open_camera_capture",
  "_parse_camera_index",
  "_probe_camera_index",
  "_resolve_target_window_hwnd",
  "list_available_cameras",
  "list_capturable_windows",
]
