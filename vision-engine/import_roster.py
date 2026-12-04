"""
External Roster Importer & Converter for Free Fire Vision Pipeline.
Watches or reads any .txt / .csv / .tsv / .json roster file in `vision-engine/roster_input/`
(or a specific file passed via CLI), converts team names + colors + player names into
`config/team_names.json`, and pushes updates live to the running server.
"""

import argparse
import csv
import io
import json
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

try:
  from team_names import (
    SLOT_COLORS_12,
    _derive_tag,
    _normalize_players,
    default_team_names_path,
    load_team_names,
    push_team_names_to_server,
    save_team_names,
  )
except ImportError:
  from .team_names import (
    SLOT_COLORS_12,
    _derive_tag,
    _normalize_players,
    default_team_names_path,
    load_team_names,
    push_team_names_to_server,
    save_team_names,
  )

SUPPORTED_EXTS = ('.txt', '.csv', '.tsv', '.json', '.md')

_COLOR_ALIASES: Dict[str, str] = {
  **{c: c for c in SLOT_COLORS_12},
  **{c.replace(' ', ''): c for c in SLOT_COLORS_12},
  'GREY': 'GRAY',
  'COBALT': 'COBALT BLUE',
  'DARK BLUE': 'COBALT BLUE',
  'MINT': 'MINT GREEN',
  'TEAL': 'CYAN',
  'VIOLET': 'PURPLE',
  'MAGENTA': 'PINK',
}


def default_roster_input_dir(project_root: str) -> str:
  return os.path.join(project_root, 'vision-engine', 'roster_input')


_PALETTE_RGB: Dict[str, Tuple[int, int, int]] = {
  "GRAY":        (164, 150, 150),
  "COBALT BLUE": (33, 73, 151),
  "RED":         (185, 1, 1),
  "PINK":        (253, 1, 173),
  "PURPLE":      (122, 42, 195),
  "BLUE":        (0, 86, 254),
  "CYAN":        (16, 155, 182),
  "MINT GREEN":  (1, 217, 160),
  "GREEN":       (0, 157, 0),
  "YELLOW":      (214, 214, 2),
  "ORANGE":      (253, 96, 0),
  "BROWN":       (148, 100, 1),
}


def _match_rgb_or_hex_color(token: str) -> Optional[str]:
  """Maps a '#RRGGBB' hex code or 'rgb(R, G, B)' tuple to its closest canonical 12-slot color."""
  if not token:
    return None
  s = str(token).strip()
  rgb: Optional[Tuple[int, int, int]] = None
  hx = re.search(r'#([0-9a-fA-F]{6})\b', s)
  if hx:
    h = hx.group(1)
    rgb = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
  else:
    rm = re.search(r'(?:rgb\s*)?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)', s, re.IGNORECASE)
    if rm:
      rgb = (min(255, int(rm.group(1))), min(255, int(rm.group(2))), min(255, int(rm.group(3))))
  if rgb is None:
    return None
  best_col = min(
    _PALETTE_RGB.items(),
    key=lambda kv: (rgb[0] - kv[1][0]) ** 2 + (rgb[1] - kv[1][1]) ** 2 + (rgb[2] - kv[1][2]) ** 2,
  )[0]
  return best_col


def match_slot_color(token: str) -> Optional[str]:
  """Resolves a color name, alias, hex/RGB code, or slot number (1..12 / 'team 1..12') to canonical color."""
  if not token:
    return None
  rgb_match = _match_rgb_or_hex_color(token)
  if rgb_match:
    return rgb_match
  cleaned = re.sub(r'[\[\]():=]+', ' ', str(token)).strip().upper()
  cleaned = re.sub(r'\s+', ' ', cleaned)
  if cleaned in _COLOR_ALIASES:
    return _COLOR_ALIASES[cleaned]
  compact = cleaned.replace(' ', '')
  if compact in _COLOR_ALIASES:
    return _COLOR_ALIASES[compact]
  m = re.match(r'^(?:TEAM|SLOT)?\s*(\d{1,2})$', cleaned)
  if m:
    idx = int(m.group(1)) - 1
    if 0 <= idx < len(SLOT_COLORS_12):
      return SLOT_COLORS_12[idx]
  return None


def _clean_player_token(token: str) -> str:
  """Strips markdown list prefixes ('1. ', '- ', '* ') and outer backticks while keeping Unicode IGNs intact."""
  s = re.sub(r'^\s*(?:\d+[.)]\s+|[-*•]\s+)', '', str(token or '')).strip()
  if len(s) >= 2 and s[0] == '`' and s[-1] == '`':
    s = s[1:-1].strip()
  return s


_IMG_TAG_RE = re.compile(
  r"""<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*?/?>""",
  re.IGNORECASE,
)
_MD_IMG_RE = re.compile(r"""!\s*\[[^\]]*\]\(\s*([^)\s]+(?:\s+[^)]*)?)\s*\)""")


def _normalize_logo_ref(raw_src: str) -> Optional[str]:
  s = str(raw_src or '').strip().strip('"\'<>`')
  if not s:
    return None
  # Handle optional markdown image title: `path/logo.png "title"`
  if not s.lower().startswith('data:') and (' "' in s or " '" in s):
    s = re.split(r"""\s+["']""", s, maxsplit=1)[0].strip()
  return s or None


def _extract_logo_and_clean(text: str) -> Tuple[str, Optional[str]]:
  """Extracts <img src="..."> or Markdown ![alt](src) from a line and returns (cleaned_text, logo_src)."""
  logo: Optional[str] = None
  s = str(text or '')
  m_html = _IMG_TAG_RE.search(s)
  if m_html:
    logo = _normalize_logo_ref(m_html.group(1) or m_html.group(2) or m_html.group(3) or '')
    s = _IMG_TAG_RE.sub(' ', s)
  if not logo:
    m_md = _MD_IMG_RE.search(s)
    if m_md:
      logo = _normalize_logo_ref(m_md.group(1))
      s = _MD_IMG_RE.sub(' ', s)
  s = re.sub(r'\s+', ' ', s).strip()
  return s, logo


def _match_header_color(token: str) -> Optional[str]:
  """Resolves canonical slot color from a header chunk like 'Team 1 (GRAY)' or 'Slot 3' or 'RED'."""
  if not token:
    return None
  paren = re.search(r'\(([^)]+)\)', token)
  if paren:
    c = match_slot_color(paren.group(1))
    if c:
      return c
  return match_slot_color(token)


def find_latest_roster_file(roster_dir: str) -> Optional[str]:
  if not roster_dir or not os.path.isdir(roster_dir):
    return None
  candidates = []
  for fname in os.listdir(roster_dir):
    lower = fname.lower()
    if lower.endswith('.example') or lower.startswith('.') or 'point' in lower or 'scoring' in lower:
      continue
    if lower.endswith(SUPPORTED_EXTS):
      full = os.path.join(roster_dir, fname)
      if os.path.isfile(full):
        candidates.append((os.path.getmtime(full), full))
  if not candidates:
    return None
  candidates.sort(key=lambda item: item[0], reverse=True)
  return candidates[0][1]


def _parse_json_roster(raw_text: str) -> Dict[str, Dict[str, Any]]:
  data = json.loads(raw_text)
  out: Dict[str, Dict[str, Any]] = {}
  if isinstance(data, dict):
    src = data.get('teamNames') or data.get('rosters') or data
    if isinstance(src, list):
      items = src
    elif isinstance(src, dict):
      for k, v in src.items():
        col = match_slot_color(k)
        if not col:
          continue
        if isinstance(v, dict):
          name = str(v.get('name') or v.get('team') or f"TEAM {col}").strip()
          tag = str(v.get('tag') or _derive_tag(name)).strip().upper()
          players = _normalize_players(v.get('players'))
          logo = _normalize_logo_ref(v.get('logo') or v.get('logoUrl') or v.get('img') or v.get('image') or '')
          entry: Dict[str, Any] = {'name': name, 'tag': tag}
          if players:
            entry['players'] = players
          if logo:
            entry['logo'] = logo
          out[col] = entry
        elif isinstance(v, list):
          out[col] = {'name': f"TEAM {col}", 'tag': _derive_tag(col), 'players': _normalize_players(v)}
      return out
    else:
      return out
  elif isinstance(data, list):
    items = data
  else:
    return out

  for item in items:
    if not isinstance(item, dict):
      continue
    col = match_slot_color(item.get('color') or item.get('colorName') or item.get('slot') or '')
    if not col:
      continue
    name = str(item.get('name') or item.get('team') or f"TEAM {col}").strip()
    tag = str(item.get('tag') or _derive_tag(name)).strip().upper()
    players = _normalize_players(item.get('players'))
    logo = _normalize_logo_ref(item.get('logo') or item.get('logoUrl') or item.get('img') or item.get('image') or '')
    entry = {'name': name, 'tag': tag}
    if players:
      entry['players'] = players
    if logo:
      entry['logo'] = logo
    out[col] = entry
  return out


def parse_roster_text(raw_text: str, ext: str = '.txt') -> Dict[str, Dict[str, Any]]:
  """
  Parses .json, .csv, .tsv, or plain .txt files into canonical team_names.json entries.
  Supports single-line delimited rows:
    RED, TEAM APEX, P1, P2, P3, P4
    TEAM APEX, RED, P1, P2, P3, P4
    RED | TEAM APEX | P1, P2, P3, P4
  and multi-line team blocks:
    RED - TEAM APEX
    P1
    P2
    P3
    P4
  """
  if ext.lower() == '.json':
    return _parse_json_roster(raw_text)

  out: Dict[str, Dict[str, Any]] = {}
  lines = [ln.strip() for ln in raw_text.splitlines()]
  cur_block_color: Optional[str] = None
  cur_block_players: List[str] = []

  def _flush_block():
    nonlocal cur_block_color, cur_block_players
    if cur_block_color and cur_block_color in out and cur_block_players:
      out[cur_block_color]['players'] = _normalize_players(cur_block_players)
    cur_block_color = None
    cur_block_players = []

  for raw_ln in lines:
    if not raw_ln or raw_ln.startswith('//'):
      continue

    # Markdown/rule separator lines (|---|---|, ---, ***, ___)
    if re.fullmatch(r'[\|\s:\-*_]+', raw_ln) and any(ch in raw_ln for ch in ('-', '*', '_', '|')):
      continue

    # Comments (`# ...` in .txt/.csv) vs Markdown headings (`## ...` or any `#` in .md)
    parse_ln = raw_ln
    is_md_heading = raw_ln.startswith('##') or (ext.lower() == '.md' and raw_ln.startswith('#'))
    if raw_ln.startswith('#') and not is_md_heading:
      continue
    if is_md_heading:
      parse_ln = raw_ln.lstrip('#').strip()
      if not parse_ln:
        continue

    # Strip outer Markdown table pipes (`| col1 | col2 | ... |`)
    if parse_ln.startswith('|') and parse_ln.endswith('|'):
      parse_ln = parse_ln.strip('|').strip()

    # Extract any inline <img src="..."> or ![alt](path) before parsing delimiters (URLs/paths may contain :, -, ,)
    parse_ln, line_logo = _extract_logo_and_clean(parse_ln)
    if not parse_ln:
      if line_logo and cur_block_color and cur_block_color in out:
        out[cur_block_color]['logo'] = line_logo
      continue

    # Inside an active team block: capture color/logo metadata lines (`- **Color Code:** #...`, `- **Logo:** ...`)
    if cur_block_color is not None and not is_md_heading:
      meta_ln = re.sub(r'^\s*[-*•]\s+', '', parse_ln).replace('**', '').replace('`', '').strip()
      if ':' in meta_ln:
        m_key, m_val = meta_ln.split(':', 1)
        m_key_clean = m_key.strip().lower()
        if m_key_clean in ('color', 'color code', 'hex', 'hex color', 'rgb', 'rgb color', 'slot color', 'team color'):
          resolved_col = _match_header_color(m_val)
          if resolved_col and resolved_col != cur_block_color and cur_block_color in out:
            out[resolved_col] = out.pop(cur_block_color)
            cur_block_color = resolved_col
          continue
        if m_key_clean in ('logo', 'logo url', 'img', 'image', 'icon', 'badge'):
          meta_logo = line_logo or _normalize_logo_ref(m_val)
          if meta_logo and cur_block_color in out:
            out[cur_block_color]['logo'] = meta_logo
          continue

      # Protect numbered/bulleted/backticked player items (`1. \`Player, Jr\``) from comma/colon/dash splitting
      is_list_item = bool(re.match(r'^(?:\d+[.)]\s+|[-*•]\s+)', parse_ln))
      has_backticks = ('`' in parse_ln)
      if (is_list_item or has_backticks) and len(cur_block_players) < 4:
        cleaned_player = _clean_player_token(parse_ln)
        if cleaned_player:
          cur_block_players.append(cleaned_player)
        continue

    # Check if line uses explicit pipe / colon / tab / comma / semicolon / dash delimiters
    parts: List[str] = []
    pipe_first = parse_ln.split('|', 1)[0] if '|' in parse_ln else ''
    if '|' in parse_ln and (parse_ln.count('|') >= 2 or _match_header_color(pipe_first) or (',' not in parse_ln and ';' not in parse_ln)):
      for chunk in parse_ln.split('|'):
        c_str = chunk.strip()
        if ':' in c_str and len(parts) == 1:
          t_part, p_part = c_str.split(':', 1)
          if t_part.strip():
            parts.append(t_part.strip())
          parts.extend([p.strip() for p in p_part.split(',') if p.strip()])
        elif ',' in c_str and len(parts) >= 2:
          parts.extend([p.strip() for p in c_str.split(',') if p.strip()])
        elif c_str:
          parts.append(c_str)
    elif ':' in parse_ln and _match_header_color(parse_ln.split(':', 1)[0]):
      left, right = parse_ln.split(':', 1)
      parts = [left.strip()] + [p.strip() for p in right.replace('|', ',').split(',') if p.strip()]
    elif '\t' in parse_ln:
      parts = [p.strip() for p in parse_ln.split('\t') if p.strip()]
    elif ',' in parse_ln or ';' in parse_ln:
      norm_ln = parse_ln.replace(';', ',')
      parts = [p.strip() for p in next(csv.reader(io.StringIO(norm_ln))) if p.strip()]
    elif ' - ' in parse_ln or ' — ' in parse_ln or ' – ' in parse_ln:
      parts = [p.strip() for p in re.split(r'\s+[-—–]\s+', parse_ln, maxsplit=1) if p.strip()]

    if len(parts) >= 2 and parts[0].lower() in ('color', 'slot', 'slot color', 'team', 'team name') and parts[1].lower() in ('color', 'slot', 'slot color', 'team', 'team name'):
      continue

    if len(parts) >= 2:
      c0 = _match_header_color(parts[0])
      c1 = _match_header_color(parts[1])
      # If row includes both slot index and explicit color name (`1, GRAY, TEAM, ...`), prefer parts[1] as color and parts[2] as team name
      if c0 and c1 and parts[0].strip().isdigit() and len(parts) >= 3:
        _flush_block()
        color = c1
        team_name = parts[2]
        players = _normalize_players([_clean_player_token(p) for p in parts[3:]])
      elif c0:
        _flush_block()
        color = c0
        team_name = parts[1]
        players = _normalize_players([_clean_player_token(p) for p in parts[2:]])
      elif c1:
        _flush_block()
        color = c1
        team_name = parts[0]
        players = _normalize_players([_clean_player_token(p) for p in parts[2:]])
      else:
        if cur_block_color and not is_md_heading:
          cur_block_players.extend(_clean_player_token(p) for p in parts)
        continue

      tag = _derive_tag(team_name)
      if '|' in team_name:
        t_main, t_tag = team_name.split('|', 1)
        team_name = t_main.strip()
        tag = t_tag.strip().upper()[:6] or _derive_tag(team_name)
      entry: Dict[str, Any] = {'name': team_name or f"TEAM {color}", 'tag': tag}
      if line_logo:
        entry['logo'] = line_logo
      if players:
        entry['players'] = players
      out[color] = entry
      if not players:
        cur_block_color = color
        cur_block_players = []
      continue

    # Non-header `# ...` lines in Markdown doc titles should never become player names
    if is_md_heading:
      hdr_col = _match_header_color(parse_ln)
      if hdr_col:
        _flush_block()
        cur_block_color = hdr_col
        out.setdefault(hdr_col, {'name': f"TEAM {hdr_col}", 'tag': _derive_tag(hdr_col)})
        if line_logo:
          out[hdr_col]['logo'] = line_logo
      continue

    # Single token line: either block header like "[RED]" or numbered/backticked player name under active block
    hdr_col = _match_header_color(parse_ln)
    if hdr_col and (parse_ln.startswith('[') or cur_block_color is None or len(cur_block_players) >= 4):
      _flush_block()
      cur_block_color = hdr_col
      out.setdefault(hdr_col, {'name': f"TEAM {hdr_col}", 'tag': _derive_tag(hdr_col)})
      if line_logo:
        out[hdr_col]['logo'] = line_logo
    elif cur_block_color is not None and len(cur_block_players) < 4:
      cleaned_player = _clean_player_token(parse_ln)
      if cleaned_player:
        cur_block_players.append(cleaned_player)

  _flush_block()
  return out


def import_roster_file(
  input_path: str,
  output_json_path: str,
  server_url: Optional[str] = "http://localhost:3001"
) -> Dict[str, Dict[str, Any]]:
  """Converts `input_path` and merges entries into `output_json_path` + pushes to server."""
  with open(input_path, 'r', encoding='utf-8-sig') as f:
    raw = f.read()
  ext = os.path.splitext(input_path)[1].lower()
  parsed = parse_roster_text(raw, ext=ext)
  if not parsed:
    raise ValueError(f"No valid color/team/player entries found in '{input_path}'")

  merged = load_team_names(output_json_path)
  for col, entry in parsed.items():
    prev = merged.get(col, {})
    next_entry = {
      'name': entry.get('name') or prev.get('name') or f"TEAM {col}",
      'tag': entry.get('tag') or prev.get('tag') or _derive_tag(entry.get('name') or col),
    }
    players = entry.get('players') or prev.get('players')
    logo = entry.get('logo') or prev.get('logo')
    if players:
      next_entry['players'] = players[:4]
    if logo:
      next_entry['logo'] = logo
    merged[col] = next_entry

  save_team_names(merged, output_json_path)
  if server_url:
    push_team_names_to_server(merged, server_url)
  return merged


def sync_roster_folder_if_changed(
  project_root: str,
  output_json_path: str,
  server_url: Optional[str],
  last_sig: Optional[Tuple[str, float, int]] = None
) -> Tuple[Optional[Tuple[str, float, int]], bool]:
  """
  Non-blocking check called at startup and periodically during a live match.
  Returns (new_sig, did_import).
  """
  latest = find_latest_roster_file(default_roster_input_dir(project_root))
  if not latest:
    return last_sig, False
  try:
    st = os.stat(latest)
    sig = (latest, st.st_mtime, st.st_size)
  except OSError:
    return last_sig, False
  if sig == last_sig:
    return last_sig, False
  # Don't clobber a newer manual/lobby team_names.json on startup when an older file sits in roster_input/
  if last_sig is None and os.path.exists(output_json_path):
    try:
      if os.stat(output_json_path).st_mtime >= st.st_mtime:
        return sig, False
    except OSError:
      pass

  import_roster_file(latest, output_json_path, server_url=server_url)
  return sig, True


def main():
  project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
  default_in_dir = default_roster_input_dir(project_root)
  default_out = default_team_names_path(project_root)
  os.makedirs(default_in_dir, exist_ok=True)

  parser = argparse.ArgumentParser(description="Import player/team roster file into config/team_names.json")
  parser.add_argument("file", nargs="?", default=None, help="Path to .txt / .csv / .json roster file (default: latest in vision-engine/roster_input/)")
  parser.add_argument("--out", type=str, default=default_out, help="Target JSON path (default: config/team_names.json)")
  parser.add_argument("--server", type=str, default="http://localhost:3001", help="Live server URL to notify immediately")
  parser.add_argument("--watch", action="store_true", help="Keep watching vision-engine/roster_input/ and auto-import on changes")
  args = parser.parse_args()

  if args.watch:
    print(f"[RosterWatcher] Watching {default_in_dir} -> {args.out} (Ctrl+C to stop)", flush=True)
    sig = None
    try:
      while True:
        try:
          sig, did = sync_roster_folder_if_changed(project_root, args.out, args.server, sig)
          if did and sig:
            print(f"[RosterWatcher] Imported '{os.path.basename(sig[0])}' -> {args.out}", flush=True)
        except Exception as exc:
          print(f"[RosterWatcher Error] {exc}", flush=True)
        time.sleep(1.5)
    except KeyboardInterrupt:
      print("\n[RosterWatcher] Stopped.", flush=True)
    return

  target = args.file or find_latest_roster_file(default_in_dir)
  if not target:
    print(f"[Error] No .txt / .csv / .json roster file found in '{default_in_dir}' and no file argument supplied.")
    raise SystemExit(1)

  merged = import_roster_file(target, args.out, server_url=args.server)
  print(f"[Success] Imported '{os.path.basename(target)}' ({len(merged)} teams) -> {args.out}")


if __name__ == '__main__':
  main()
