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


def _extract_rgb_tuple(token: str) -> Optional[Tuple[int, int, int]]:
  """Extracts an (R, G, B) tuple from a '#RRGGBB' hex code or 'rgb(R, G, B)' string."""
  if not token:
    return None
  s = str(token).strip()
  hx = re.search(r'#([0-9a-fA-F]{6})\b', s)
  if hx:
    h = hx.group(1)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
  rm = re.search(r'(?:rgb\s*)?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)', s, re.IGNORECASE)
  if rm:
    return (min(255, int(rm.group(1))), min(255, int(rm.group(2))), min(255, int(rm.group(3))))
  return None


def _closest_palette_color(rgb: Tuple[int, int, int], allowed: Optional[List[str]] = None) -> Tuple[str, int]:
  """Returns (closest_color_name, squared_rgb_distance) within allowed canonical palette colors."""
  pool = allowed if allowed else SLOT_COLORS_12
  best_col = pool[0]
  best_dist = 10 ** 12
  for col in pool:
    ref = _PALETTE_RGB[col]
    dist = (rgb[0] - ref[0]) ** 2 + (rgb[1] - ref[1]) ** 2 + (rgb[2] - ref[2]) ** 2
    if dist < best_dist:
      best_dist = dist
      best_col = col
  return best_col, best_dist


def _match_rgb_or_hex_color(token: str) -> Optional[str]:
  """Maps a '#RRGGBB' hex code or 'rgb(R, G, B)' tuple to its closest canonical 12-slot color."""
  rgb = _extract_rgb_tuple(token)
  if rgb is None:
    return None
  return _closest_palette_color(rgb)[0]


def _parse_color_hint(token: str) -> Tuple[Optional[str], Optional[Tuple[int, int, int]], Optional[str]]:
  """
  Distinguishes explicit color names ('RED', '(GRAY)') and hex/RGB codes from numeric
  slot fallbacks ('Team 5', '5'). Returns (explicit_color_name, explicit_rgb, fallback_slot_color).
  """
  if not token:
    return None, None, None
  raw = str(token).strip()
  paren = re.search(r'\(([^)]+)\)', raw)
  check_tokens = [paren.group(1), raw] if paren else [raw]

  for cand in check_tokens:
    rgb = _extract_rgb_tuple(cand)
    if rgb is not None:
      return None, rgb, None
    cleaned = re.sub(r'[\[\]():=]+', ' ', cand).strip().upper()
    cleaned = re.sub(r'\s+', ' ', cleaned)
    if cleaned in _COLOR_ALIASES:
      return _COLOR_ALIASES[cleaned], None, None
    compact = cleaned.replace(' ', '')
    if compact in _COLOR_ALIASES:
      return _COLOR_ALIASES[compact], None, None

  cleaned_full = re.sub(r'[\[\]():=]+', ' ', raw).strip().upper()
  cleaned_full = re.sub(r'\s+', ' ', cleaned_full)
  m = re.match(r'^(?:TEAM|SLOT)\s*(\d{1,2})$', cleaned_full) or re.match(r'^(\d{1,2})$', cleaned_full)
  if m:
    idx = int(m.group(1)) - 1
    if 0 <= idx < len(SLOT_COLORS_12):
      return None, None, SLOT_COLORS_12[idx]
  return None, None, None


def match_slot_color(token: str) -> Optional[str]:
  """Resolves a color name, alias, hex/RGB code, or slot number (1..12 / 'team 1..12') to canonical color."""
  exp_col, exp_rgb, fb_col = _parse_color_hint(token)
  if exp_col:
    return exp_col
  if exp_rgb is not None:
    return _closest_palette_color(exp_rgb)[0]
  return fb_col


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


def _resolve_roster_blocks(blocks: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
  """
  Resolves parsed team blocks onto unique canonical 12-slot colors without losing or
  overwriting teams when multiple blocks have similar custom hex/RGB codes or non-canonical order.
  """
  if not blocks:
    return {}

  assigned: Dict[int, str] = {}
  used_colors = set()

  def _claim(idx: int, col: str) -> bool:
    if idx in assigned or not col or col in used_colors:
      return False
    assigned[idx] = col
    used_colors.add(col)
    return True

  # Pass 1: Explicit color names ('GRAY', 'RED', 'COBALT BLUE', ...)
  for idx, blk in enumerate(blocks):
    exp_col = blk.get('explicit_color')
    if exp_col:
      _claim(idx, exp_col)

  # Pass 2: Near-exact hex / RGB palette matches (e.g. official Free Fire palette hex codes)
  for idx, blk in enumerate(blocks):
    if idx in assigned or blk.get('explicit_rgb') is None:
      continue
    best_col, dist = _closest_palette_color(blk['explicit_rgb'])
    if dist <= 600:
      _claim(idx, best_col)

  # Pass 3: Remaining explicit RGB teams (claim global closest if still free, else optimal remaining slot)
  rgb_candidates: List[Tuple[int, int, str]] = []
  for idx, blk in enumerate(blocks):
    if idx in assigned or blk.get('explicit_rgb') is None:
      continue
    best_col, dist = _closest_palette_color(blk['explicit_rgb'])
    rgb_candidates.append((dist, idx, best_col))
  rgb_candidates.sort(key=lambda item: (item[0], item[1]))
  for _, idx, best_col in rgb_candidates:
    if best_col not in used_colors:
      _claim(idx, best_col)

  remaining_rgb_idxs = [idx for idx, blk in enumerate(blocks) if idx not in assigned and blk.get('explicit_rgb') is not None]
  if remaining_rgb_idxs:
    free_cols = [c for c in SLOT_COLORS_12 if c not in used_colors]
    pairs: List[Tuple[int, int, str]] = []
    for idx in remaining_rgb_idxs:
      rgb = blocks[idx]['explicit_rgb']
      for col in free_cols:
        ref = _PALETTE_RGB[col]
        dist = (rgb[0] - ref[0]) ** 2 + (rgb[1] - ref[1]) ** 2 + (rgb[2] - ref[2]) ** 2
        pairs.append((dist, idx, col))
    pairs.sort(key=lambda item: (item[0], item[1]))
    for _, idx, col in pairs:
      if idx not in assigned and col not in used_colors:
        _claim(idx, col)

  # Pass 4: Fallback slot order ('Team N:' index or file appearance order)
  for idx, blk in enumerate(blocks):
    if idx in assigned:
      continue
    fb_col = blk.get('fallback_color')
    if fb_col and _claim(idx, fb_col):
      continue
    for col in SLOT_COLORS_12:
      if _claim(idx, col):
        break

  out: Dict[str, Dict[str, Any]] = {}
  for idx, blk in enumerate(blocks):
    col = assigned.get(idx)
    if not col:
      continue
    name = str(blk.get('name') or f"TEAM {col}").strip()
    tag = str(blk.get('tag') or _derive_tag(name)).strip().upper()
    entry: Dict[str, Any] = {'name': name, 'tag': tag}
    if blk.get('logo'):
      entry['logo'] = blk['logo']
    players = _normalize_players(blk.get('players'))
    if players:
      entry['players'] = players
    out[col] = entry
  return out


def _try_parse_grouped_player_table(lines: List[str]) -> Optional[List[Dict[str, Any]]]:
  """
  Handles 2-column ('Team Name, Player Name') or 5-column ('Team Name, P1..P4') CSV/TSV files
  that omit explicit slot-color columns.
  """
  raw_rows: List[List[str]] = []
  for ln in lines:
    if not ln or ln.startswith('//') or ln.startswith('#'):
      continue
    if '\t' in ln and ',' not in ln:
      cols = [c.strip() for c in ln.split('\t') if c.strip()]
    elif ',' in ln or ';' in ln:
      norm_ln = ln.replace(';', ',')
      cols = [c.strip() for c in next(csv.reader(io.StringIO(norm_ln))) if c.strip()]
    else:
      return None
    if len(cols) < 2:
      return None
    raw_rows.append(cols)

  if len(raw_rows) < 2:
    return None

  header_l0 = raw_rows[0][0].lower()
  header_l1 = raw_rows[0][1].lower()
  has_team_player_header = (
    header_l0 in ('team', 'team name', 'squad', 'squad name', 'clan')
    and any(tok in header_l1 for tok in ('player', 'ign', 'member', 'name'))
  )
  start_idx = 1 if has_team_player_header else 0
  data_rows = raw_rows[start_idx:]
  if not data_rows:
    return None

  # Ensure this is not already a color-keyed roster table
  for row in data_rows[:6]:
    if any(_parse_color_hint(cell)[0] or _parse_color_hint(cell)[1] is not None for cell in row[:2]):
      return None

  grouped: Dict[str, Dict[str, Any]] = {}
  order: List[str] = []
  for row in data_rows:
    t_raw, logo = _extract_logo_and_clean(row[0])
    t_key = t_raw.strip()
    if not t_key:
      continue
    k_norm = t_key.lower()
    if k_norm not in grouped:
      order.append(k_norm)
      grouped[k_norm] = {
        'explicit_color': None,
        'explicit_rgb': None,
        'fallback_color': SLOT_COLORS_12[len(order) - 1] if len(order) <= len(SLOT_COLORS_12) else None,
        'name': t_key,
        'tag': _derive_tag(t_key),
        'logo': logo,
        'players': []
      }
    elif logo and not grouped[k_norm].get('logo'):
      grouped[k_norm]['logo'] = logo

    for p_cell in row[1:]:
      cleaned_p = _clean_player_token(p_cell)
      if cleaned_p and len(grouped[k_norm]['players']) < 4:
        grouped[k_norm]['players'].append(cleaned_p)

  if not order or len(order) > 12:
    return None
  # Require either explicit Team/Player header OR repeating team rows (long table) OR >=2 players per row
  avg_players = sum(len(grouped[k]['players']) for k in order) / float(len(order))
  if not (has_team_player_header or avg_players >= 2.0):
    return None
  return [grouped[k] for k in order]


def parse_roster_text(raw_text: str, ext: str = '.txt') -> Dict[str, Dict[str, Any]]:
  """
  Parses .json, .csv, .tsv, .md, or .txt roster files into unique 12-color team_names entries.
  Handles Markdown headings (including .md.txt), <img> / ![]() team logos, Hex/RGB Color Codes,
  2-column (Team Name, Player Name) CSVs, pipe/comma/colon delimited rows, and multi-line blocks.
  """
  if ext.lower() == '.json':
    return _parse_json_roster(raw_text)

  lines = [ln.strip() for ln in raw_text.splitlines()]
  has_md_doc = ext.lower() == '.md' or any(
    ln.startswith('##') or '<img ' in ln.lower() or '**color' in ln.lower() for ln in lines[:40]
  )

  if ext.lower() in ('.csv', '.tsv') or (not has_md_doc and any(',' in ln or '\t' in ln for ln in lines[:6])):
    grouped_blocks = _try_parse_grouped_player_table(lines)
    if grouped_blocks:
      return _resolve_roster_blocks(grouped_blocks)

  blocks: List[Dict[str, Any]] = []
  cur_blk: Optional[Dict[str, Any]] = None

  def _flush_block():
    nonlocal cur_blk
    if cur_blk is not None:
      blocks.append(cur_blk)
      cur_blk = None

  for raw_ln in lines:
    if not raw_ln or raw_ln.startswith('//'):
      continue

    # Markdown/rule separator lines (|---|---|, ---, ***, ___)
    if re.fullmatch(r'[\|\s:\-*_]+', raw_ln) and any(ch in raw_ln for ch in ('-', '*', '_', '|')):
      continue

    # Comments (`# comment` in txt/csv) vs Markdown headings (`# Title`, `## Team ...`)
    parse_ln = raw_ln
    is_md_heading = raw_ln.startswith('##') or (has_md_doc and raw_ln.startswith('#'))
    if raw_ln.startswith('#') and not is_md_heading:
      continue
    if is_md_heading:
      parse_ln = raw_ln.lstrip('#').strip()
      if not parse_ln:
        continue

    if parse_ln.startswith('|') and parse_ln.endswith('|'):
      parse_ln = parse_ln.strip('|').strip()

    parse_ln, line_logo = _extract_logo_and_clean(parse_ln)
    if not parse_ln:
      if line_logo and cur_blk is not None:
        cur_blk['logo'] = line_logo
      continue

    # Inside an active team block: capture Color Code / RGB / Logo metadata and list-item IGNs
    if cur_blk is not None and not is_md_heading:
      meta_ln = re.sub(r'^\s*[-*•]\s+', '', parse_ln).replace('**', '').replace('`', '').strip()
      if ':' in meta_ln:
        m_key, m_val = meta_ln.split(':', 1)
        m_key_clean = m_key.strip().lower()
        if m_key_clean in ('color', 'color code', 'hex', 'hex color', 'rgb', 'rgb color', 'slot color', 'team color'):
          exp_col, exp_rgb, fb_col = _parse_color_hint(m_val)
          if exp_col:
            cur_blk['explicit_color'] = exp_col
          elif exp_rgb is not None and cur_blk.get('explicit_rgb') is None:
            # Prefer first explicit hex/RGB line (typically exact Color Code over derived RGB)
            cur_blk['explicit_rgb'] = exp_rgb
          elif fb_col and not cur_blk.get('fallback_color'):
            cur_blk['fallback_color'] = fb_col
          continue
        if m_key_clean in ('logo', 'logo url', 'img', 'image', 'icon', 'badge'):
          meta_logo = line_logo or _normalize_logo_ref(m_val)
          if meta_logo:
            cur_blk['logo'] = meta_logo
          continue

      is_list_item = bool(re.match(r'^(?:\d+[.)]\s+|[-*•]\s+)', parse_ln))
      has_backticks = ('`' in parse_ln)
      if (is_list_item or has_backticks) and len(cur_blk['players']) < 4:
        cleaned_player = _clean_player_token(parse_ln)
        if cleaned_player:
          cur_blk['players'].append(cleaned_player)
        continue

    parts: List[str] = []
    pipe_first = parse_ln.split('|', 1)[0] if '|' in parse_ln else ''
    if '|' in parse_ln and (parse_ln.count('|') >= 2 or match_slot_color(pipe_first) or (',' not in parse_ln and ';' not in parse_ln)):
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
    elif ':' in parse_ln and match_slot_color(parse_ln.split(':', 1)[0]):
      left, right = parse_ln.split(':', 1)
      parts = [left.strip()] + [p.strip() for p in right.replace('|', ',').split(',') if p.strip()]
    elif '\t' in parse_ln:
      parts = [p.strip() for p in parse_ln.split('\t') if p.strip()]
    elif ',' in parse_ln or ';' in parse_ln:
      norm_ln = parse_ln.replace(';', ',')
      parts = [p.strip() for p in next(csv.reader(io.StringIO(norm_ln))) if p.strip()]
    elif ' - ' in parse_ln or ' — ' in parse_ln or ' – ' in parse_ln:
      parts = [p.strip() for p in re.split(r'\s+[-—–]\s+', parse_ln, maxsplit=1) if p.strip()]

    if len(parts) >= 2 and parts[0].lower() in ('color', 'slot', 'slot color', 'team', 'team name') and parts[1].lower() in ('color', 'slot', 'slot color', 'team', 'team name', 'player', 'player name'):
      continue

    if len(parts) >= 2:
      h0 = _parse_color_hint(parts[0])
      h1 = _parse_color_hint(parts[1])
      c0 = h0[0] or (h0[1] is not None) or h0[2]
      c1 = h1[0] or (h1[1] is not None) or h1[2]

      exp_col, exp_rgb, fb_col = None, None, None
      if c0 and c1 and parts[0].strip().isdigit() and len(parts) >= 3:
        _flush_block()
        exp_col, exp_rgb, fb_col = h1
        team_name = parts[2]
        players = _normalize_players([_clean_player_token(p) for p in parts[3:]])
      elif c0:
        _flush_block()
        exp_col, exp_rgb, fb_col = h0
        team_name = parts[1]
        players = _normalize_players([_clean_player_token(p) for p in parts[2:]])
      elif c1:
        _flush_block()
        exp_col, exp_rgb, fb_col = h1
        team_name = parts[0]
        players = _normalize_players([_clean_player_token(p) for p in parts[2:]])
      else:
        if cur_blk is not None and not is_md_heading:
          for p_tok in parts:
            if len(cur_blk['players']) < 4:
              cleaned_p = _clean_player_token(p_tok)
              if cleaned_p:
                cur_blk['players'].append(cleaned_p)
        continue

      tag = _derive_tag(team_name)
      if '|' in team_name:
        t_main, t_tag = team_name.split('|', 1)
        team_name = t_main.strip()
        tag = t_tag.strip().upper()[:6] or _derive_tag(team_name)
      new_blk: Dict[str, Any] = {
        'explicit_color': exp_col,
        'explicit_rgb': exp_rgb,
        'fallback_color': fb_col or (SLOT_COLORS_12[len(blocks)] if len(blocks) < len(SLOT_COLORS_12) else None),
        'name': team_name or "TEAM",
        'tag': tag,
        'logo': line_logo,
        'players': list(players),
      }
      if players:
        blocks.append(new_blk)
        cur_blk = None
      else:
        cur_blk = new_blk
      continue

    if is_md_heading:
      h_col, h_rgb, h_fb = _parse_color_hint(parse_ln)
      if h_col or h_rgb is not None or h_fb:
        _flush_block()
        cur_blk = {
          'explicit_color': h_col,
          'explicit_rgb': h_rgb,
          'fallback_color': h_fb or (SLOT_COLORS_12[len(blocks)] if len(blocks) < len(SLOT_COLORS_12) else None),
          'name': f"TEAM {h_col or h_fb or len(blocks) + 1}",
          'tag': _derive_tag(h_col or h_fb or f"T{len(blocks) + 1}"),
          'logo': line_logo,
          'players': [],
        }
      continue

    # Single token line: either block header like "[RED]" or player IGN under active block
    s_col, s_rgb, s_fb = _parse_color_hint(parse_ln)
    if (s_col or s_rgb is not None or s_fb) and (parse_ln.startswith('[') or cur_blk is None or len(cur_blk['players']) >= 4):
      _flush_block()
      cur_blk = {
        'explicit_color': s_col,
        'explicit_rgb': s_rgb,
        'fallback_color': s_fb or (SLOT_COLORS_12[len(blocks)] if len(blocks) < len(SLOT_COLORS_12) else None),
        'name': f"TEAM {s_col or s_fb or len(blocks) + 1}",
        'tag': _derive_tag(s_col or s_fb or f"T{len(blocks) + 1}"),
        'logo': line_logo,
        'players': [],
      }
    elif cur_blk is not None and len(cur_blk['players']) < 4:
      cleaned_player = _clean_player_token(parse_ln)
      if cleaned_player:
        cur_blk['players'].append(cleaned_player)

  _flush_block()
  return _resolve_roster_blocks(blocks)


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

  # When importing a full 12-team roster, replace canonical slots cleanly instead of leaking stale teams
  existing = load_team_names(output_json_path)
  merged: Dict[str, Dict[str, Any]] = {}
  if len(parsed) < len(SLOT_COLORS_12):
    merged = dict(existing)

  for col, entry in parsed.items():
    prev = existing.get(col, {})
    same_team = (
      prev.get('name', '').strip().lower() == str(entry.get('name', '')).strip().lower()
      or prev.get('tag', '').strip().upper() == str(entry.get('tag', '')).strip().upper()
    )
    next_entry = {
      'name': entry.get('name') or prev.get('name') or f"TEAM {col}",
      'tag': entry.get('tag') or prev.get('tag') or _derive_tag(entry.get('name') or col),
    }
    players = entry.get('players') or (prev.get('players') if same_team else None)
    logo = entry.get('logo') or (prev.get('logo') if same_team else None)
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
