"""Manual lobby team-name mapping keyed by Free Fire scoreboard slot color."""

import json
import os
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

SLOT_COLORS_12 = [
  "GRAY",
  "COBALT BLUE",
  "RED",
  "PINK",
  "PURPLE",
  "BLUE",
  "CYAN",
  "MINT GREEN",
  "GREEN",
  "YELLOW",
  "ORANGE",
  "BROWN",
]


def default_team_names_path(project_root: str) -> str:
  return os.path.join(project_root, 'config', 'team_names.json')


def load_vision_api_key(project_root: Optional[str] = None, cli_key: Optional[str] = None) -> str:
  """Resolves VISION_API_KEY from CLI override, environment variable, or server/.env."""
  if cli_key and str(cli_key).strip():
    return str(cli_key).strip()
  env_key = os.environ.get('VISION_API_KEY', '').strip()
  if env_key:
    return env_key
  root = project_root or os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
  env_path = os.path.join(root, 'server', '.env')
  if os.path.exists(env_path):
    try:
      with open(env_path, 'r', encoding='utf-8') as f:
        for raw in f:
          line = raw.strip()
          if not line or line.startswith('#') or '=' not in line:
            continue
          k, v = line.split('=', 1)
          if k.strip() == 'VISION_API_KEY':
            return v.strip().strip('"').strip("'")
    except Exception:
      pass
  return ''


def _derive_tag(name: str) -> str:
  cleaned = name.strip().upper()
  if cleaned.startswith("TEAM "):
    cleaned = cleaned[5:].strip()
  words = [w for w in cleaned.replace('-', ' ').split() if w]
  if not words:
    return "TAG"
  if len(words) == 1:
    return words[0][:5]
  if len(words) >= 3:
    return "".join(w[0] for w in words[:4])
  return words[0][:4]


def _normalize_players(raw_players: Any) -> List[str]:
  if not raw_players:
    return []
  if isinstance(raw_players, str):
    items = [p.strip() for p in raw_players.replace('\n', ',').replace('|', ',').split(',')]
  elif isinstance(raw_players, list):
    items = [
      str(p.get('name', '') if isinstance(p, dict) else p).strip()
      for p in raw_players
    ]
  else:
    return []
  return [p for p in items if p][:4]


def load_team_names(config_path: str) -> Dict[str, Dict[str, Any]]:
  if config_path and os.path.exists(config_path):
    pass
  else:
    return {}
  try:
    with open(config_path, 'r', encoding='utf-8') as f:
      raw = json.load(f)
    if not isinstance(raw, dict):
      return {}
    normalized: Dict[str, Dict[str, Any]] = {}
    for k, v in raw.items():
      key = str(k).strip().upper()
      if isinstance(v, dict):
        name = str(v.get('name', '')).strip()
        if not name:
          continue
        tag = str(v.get('tag', '') or _derive_tag(name)).strip().upper()
        players = _normalize_players(v.get('players'))
        logo = str(v.get('logo') or v.get('logoUrl') or v.get('img') or v.get('image') or '').strip()
        entry: Dict[str, Any] = {'name': name, 'tag': tag}
        if players:
          entry['players'] = players
        if logo:
          entry['logo'] = logo
        normalized[key] = entry
      elif isinstance(v, str) and v.strip():
        name = v.strip()
        normalized[key] = {'name': name, 'tag': _derive_tag(name)}
    return normalized
  except Exception:
    return {}


def save_team_names(mapping: Dict[str, Dict[str, Any]], config_path: str):
  os.makedirs(os.path.dirname(config_path), exist_ok=True)
  with open(config_path, 'w', encoding='utf-8') as f:
    json.dump(mapping, f, indent=2, ensure_ascii=False)


def resolve_team_players(
  team_map: Dict[str, Dict[str, Any]],
  color_name: str,
  stream_id: str = "default"
) -> List[str]:
  """Returns configured external player names (up to 4) for a slot color."""
  col_key = (color_name or "GRAY").strip().upper()
  if stream_id and stream_id != "default":
    scoped = f"{stream_id.upper()}:{col_key}"
    if scoped in team_map and team_map[scoped].get('players'):
      return list(team_map[scoped]['players'])
  if col_key in team_map and team_map[col_key].get('players'):
    return list(team_map[col_key]['players'])
  return []


def resolve_team_logo(
  team_map: Dict[str, Dict[str, Any]],
  color_name: str,
  stream_id: str = "default"
) -> Optional[str]:
  """Returns configured logo URL / path for a slot color if set."""
  col_key = (color_name or "GRAY").strip().upper()
  if stream_id and stream_id != "default":
    scoped = f"{stream_id.upper()}:{col_key}"
    if scoped in team_map and team_map[scoped].get('logo'):
      return str(team_map[scoped]['logo']).strip()
  if col_key in team_map and team_map[col_key].get('logo'):
    return str(team_map[col_key]['logo']).strip()
  return None


def resolve_team_identity(
  team_map: Dict[str, Dict[str, str]],
  color_name: str,
  stream_id: str = "default"
) -> Tuple[str, str]:
  """Returns (full_name, clan_tag) for a detected slot color."""
  col_key = (color_name or "GRAY").strip().upper()
  if stream_id and stream_id != "default":
    scoped = f"{stream_id.upper()}:{col_key}"
    if scoped in team_map:
      entry = team_map[scoped]
      return entry['name'], entry.get('tag') or _derive_tag(entry['name'])
  if col_key in team_map:
    entry = team_map[col_key]
    return entry['name'], entry.get('tag') or _derive_tag(entry['name'])
  return f"TEAM {col_key}", col_key[:5]


def push_team_names_to_server(mapping: Dict[str, Dict[str, str]], server_url: str, api_key: Optional[str] = None):
  try:
    url = server_url.rstrip('/').replace('localhost', '127.0.0.1') + '/api/roster/colors'
    data = json.dumps({'teamNames': mapping}).encode('utf-8')
    headers = {'Content-Type': 'application/json'}
    resolved_key = load_vision_api_key(cli_key=api_key)
    if resolved_key:
      headers['X-Vision-Key'] = resolved_key
    req = urllib.request.Request(url, data=data, headers=headers, method='POST')
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=1.0):
      pass
  except Exception:
    pass


def prompt_lobby_team_names(config_path: str, server_url: str = "http://localhost:3001") -> Dict[str, Dict[str, str]]:
  """
  Interactive lobby prompt before starting Vision Engines:
  Lets the operator enter all 12 team names mapped by their slot color.
  Format: 'TEAM NAME' or 'TEAM NAME | TAG'. Press ENTER to keep existing/default.
  """
  existing = load_team_names(config_path)
  print("\n" + "=" * 72)
  print(" LOBBY SETUP: ENTER 12 TEAM NAMES BY SLOT COLOR")
  print(" Tip: Type 'TEAM NAME | TAG' (or just 'TEAM NAME'). Press ENTER to keep.")
  print("=" * 72)

  updated: Dict[str, Dict[str, str]] = dict(existing)
  for idx, color in enumerate(SLOT_COLORS_12, start=1):
    cur = existing.get(color)
    cur_label = f"{cur['name']} [{cur['tag']}]" if cur else f"TEAM {color}"
    try:
      raw = input(f"  {idx:2d}. [{color:10s}] (current: {cur_label}): ").strip()
    except EOFError:
      raw = ""
    if not raw:
      name = cur['name'] if cur else f"TEAM {color}"
      tag = cur['tag'] if cur else color[:5]
    elif '|' in raw:
      name_part, tag_part = raw.split('|', 1)
      name = name_part.strip() or f"TEAM {color}"
      tag = tag_part.strip().upper()[:6] or _derive_tag(name)
    else:
      name = raw
      tag = _derive_tag(name)
    entry: Dict[str, Any] = {'name': name, 'tag': tag}
    cur_players = (cur or {}).get('players', [])
    try:
      p_raw = input(f"     Players for {name} (comma-separated 1..4, current: {','.join(cur_players) or 'none'}): ").strip()
    except EOFError:
      p_raw = ""
    players = _normalize_players(p_raw) if p_raw else list(cur_players)
    if players:
      entry['players'] = players
    updated[color] = entry

  save_team_names(updated, config_path)
  push_team_names_to_server(updated, server_url)
  print(f"\n[Lobby Setup] Saved 12 team & player mappings -> {config_path}\n", flush=True)
  return updated


if __name__ == '__main__':
  root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
  prompt_lobby_team_names(default_team_names_path(root))

