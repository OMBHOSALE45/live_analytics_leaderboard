import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_PLACEMENT_POINTS = {
  1: 12,
  2: 9,
  3: 8,
  4: 7,
  5: 6,
  6: 5,
  7: 4,
  8: 3,
  9: 2,
  10: 1,
  11: 0,
  12: 0
};

export const DEFAULT_POINTS_CONFIG = {
  killPoints: 1,
  livePlacement: 'floor',
  placement: { ...DEFAULT_PLACEMENT_POINTS }
};

export function isPointsFormatFilename(filename) {
  const lower = String(filename || '').toLowerCase();
  if (!lower || lower.startsWith('.') || lower.endsWith('.example')) return false;
  return /(?:point|scoring)/.test(lower) && /\.(txt|json|csv|tsv|md)$/.test(lower);
}

export function findLatestPointsFormatFile(rosterDir) {
  if (!rosterDir || !fs.existsSync(rosterDir)) return null;
  let latest = null;
  try {
    for (const fname of fs.readdirSync(rosterDir)) {
      if (!isPointsFormatFilename(fname)) continue;
      const full = path.join(rosterDir, fname);
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      if (!latest || st.mtimeMs > latest.mtimeMs) {
        latest = { full, mtimeMs: st.mtimeMs, size: st.size };
      }
    }
  } catch {
    return null;
  }
  return latest;
}

export function parsePointsFormatText(rawText, ext = '.txt') {
  const cfg = {
    killPoints: DEFAULT_POINTS_CONFIG.killPoints,
    livePlacement: DEFAULT_POINTS_CONFIG.livePlacement,
    placement: { ...DEFAULT_PLACEMENT_POINTS }
  };
  if (!rawText || typeof rawText !== 'string') return cfg;

  if (String(ext).toLowerCase() === '.json') {
    try {
      const data = JSON.parse(rawText);
      if (data && typeof data === 'object') {
        const kp = Number(data.killPoints ?? data.kill_points ?? data.perKill ?? data.per_kill ?? data.kill);
        if (Number.isFinite(kp) && kp >= 0) cfg.killPoints = kp;
        const lp = String(data.livePlacement ?? data.live_placement ?? '').trim().toLowerCase();
        if (lp === 'floor' || lp === 'none' || lp === 'rank') cfg.livePlacement = lp;
        const plObj = data.placement ?? data.placementPoints ?? data.placement_points ?? data.ranks;
        if (plObj && typeof plObj === 'object') {
          for (const [k, v] of Object.entries(plObj)) {
            const rankNum = Number(String(k).replace(/[^0-9]/g, ''));
            const ptsNum = Number(v);
            if (rankNum >= 1 && rankNum <= 24 && Number.isFinite(ptsNum)) {
              cfg.placement[rankNum] = ptsNum;
            }
          }
        }
        return cfg;
      }
    } catch {
      return cfg;
    }
  }

  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.replace(/`|\*\*/g, '').replace(/^\s*[-*•]\s+/, '').trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    if (/^\|[\s|:-]+\|$/.test(line)) continue;

    const cleanPipe = line.startsWith('|') && line.endsWith('|') ? line.slice(1, -1).trim() : line;
    const match = cleanPipe.match(/^([^:=,|;\t]+?)\s*[:=,|;\t]\s*([^:=,|;\t#]+)$/);
    if (!match) continue;
    const rawKey = match[1].trim().toLowerCase();
    const rawVal = match[2].trim();

    if (/^(kill|kills|kill_points|killpoints|per_kill|perkill|elim|elims|elim_points|kill\s*points)$/.test(rawKey)) {
      const n = Number(rawVal);
      if (Number.isFinite(n) && n >= 0) cfg.killPoints = n;
      continue;
    }
    if (/^(live_placement|liveplacement|live_mode|mode)$/.test(rawKey)) {
      const lv = rawVal.toLowerCase();
      if (lv === 'floor' || lv === 'none' || lv === 'rank') cfg.livePlacement = lv;
      continue;
    }
    const rankMatch = rawKey.match(/^(?:rank\s*|#)?(\d{1,2})(?:st|nd|rd|th)?(?:\s*place)?$/i);
    if (rankMatch) {
      const rankNum = Number(rankMatch[1]);
      const ptsNum = Number(rawVal);
      if (rankNum >= 1 && rankNum <= 24 && Number.isFinite(ptsNum)) {
        cfg.placement[rankNum] = ptsNum;
      }
    }
  }
  return cfg;
}
