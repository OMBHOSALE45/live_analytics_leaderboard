import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { ScoreboardStore } from './scoreboard_store.js';
import tournamentStore, { buildDefaultZonePhases, DESIGN_PRESETS } from './tournament_store.js';
import {
  findLatestPointsFormatFile,
  isPointsFormatFilename,
  parsePointsFormatText
} from './points_format.js';
import db from './db/index.js';
import {
  authenticateAdminRequest,
  checkLoginRateLimit,
  checkReadAccess,
  checkVisionKeyRequest,
  clearLoginRateLimit,
  getClientIp,
  getOverlayKey,
  signAdminToken
} from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .env inside server/ loads even if started from repo root
import dotenv from 'dotenv';
dotenv.config({ path: path.join(__dirname, '.env') });

const PORT = process.env.PORT || 3001;
const DIST_PATH = path.join(__dirname, '..', 'frontend', 'dist');
const HEALTHBAR_DIST_PATH = path.join(__dirname, '..', 'frontend_team_table', 'dist');
const TOP4_DIST_PATH = path.join(__dirname, '..', 'frontend_4player_roster', 'dist');
const OVERLAYS_DIR = path.join(__dirname, 'overlays');
const WEAPONS_LOGOS_DIR = path.join(__dirname, '..', 'vision-engine', 'roster_input', 'LOGOS', 'Wepones');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const LOBBY_BGM_PATH = path.join(__dirname, '..', 'vision-engine', 'Assets', '03. Free Fire Lobby - Winterlands I.mp3');

let _cachedTailscaleCliIp = '';
let _cachedTailscaleOnline = false;
let _cachedTailscaleCheckMs = 0;

function stripHostSpec(raw) {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

function isTailscaleCgnatIp(ip) {
  const m = /^100\.(\d+)\.\d+\.\d+$/.exec(String(ip || '').trim());
  if (!m) return false;
  const second = Number(m[1]);
  return second >= 64 && second <= 127;
}

function detectNetworkInfo() {
  const explicitHost = stripHostSpec(process.env.PUBLIC_HOST || process.env.TAILSCALE_IP || process.env.VITE_PUBLIC_HOST || '');
  let tailscaleIp = isTailscaleCgnatIp(explicitHost) ? explicitHost : '';
  let tailscaleOnline = Boolean(tailscaleIp);
  const lanIps = [];

  for (const [ifName, ifaces] of Object.entries(os.networkInterfaces())) {
    for (const iface of ifaces || []) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      const addr = String(iface.address || '').trim();
      if (!addr || addr.startsWith('169.254.')) continue; // Skip Windows APIPA link-local addresses
      if (isTailscaleCgnatIp(addr)) {
        if (!tailscaleIp) tailscaleIp = addr;
        tailscaleOnline = true;
      } else if (!ifName.toLowerCase().includes('tailscale')) {
        lanIps.push(addr);
      }
    }
  }

  // Check tailscale CLI only every 15s; distinguish running daemon vs stopped cached IP
  const now = Date.now();
  if (!tailscaleOnline && (now - _cachedTailscaleCheckMs > 15000)) {
    _cachedTailscaleCheckMs = now;
    _cachedTailscaleOnline = false;
    _cachedTailscaleCliIp = '';
    try {
      const statusOut = execFileSync('tailscale', ['status'], { timeout: 1500, encoding: 'utf8', windowsHide: true });
      const statusLower = String(statusOut || '').toLowerCase();
      _cachedTailscaleOnline = Boolean(statusOut) && !statusLower.includes('stopped') && !statusLower.includes('logged out');
    } catch {
      _cachedTailscaleOnline = false;
    }
    try {
      const ipOut = execFileSync('tailscale', ['ip', '-4'], { timeout: 1500, encoding: 'utf8', windowsHide: true });
      const candidate = String(ipOut || '').split(/\r?\n/).map((s) => s.trim()).find((s) => /^\d+\.\d+\.\d+\.\d+$/.test(s));
      _cachedTailscaleCliIp = candidate || '';
    } catch {
      _cachedTailscaleCliIp = '';
    }
  }
  if (!tailscaleIp && _cachedTailscaleCliIp) {
    tailscaleIp = _cachedTailscaleCliIp;
  }
  if (!tailscaleOnline && _cachedTailscaleOnline && tailscaleIp) {
    tailscaleOnline = true;
  }

  const resolvedPublicHost = explicitHost || (tailscaleOnline ? tailscaleIp : '') || lanIps[0] || '';
  const wanOrigin = resolvedPublicHost ? `http://${resolvedPublicHost}:${PORT}` : '';
  return {
    port: Number(PORT),
    publicHost: resolvedPublicHost,
    tailscaleIp,
    tailscaleOnline,
    lanIps,
    wanOrigin
  };
}

function isAllowedCorsOrigin(origin) {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const h = parsed.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
    if (/^100\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true; // Tailscale range 100.*.*.*
    if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true; // LAN RFC1918
    if (h.endsWith('.ts.net')) return true;
  } catch { }
  return false;
}

const weaponPngBufferCache = new Map();
const imageBufferCache = new Map();
const IMAGE_UPLOAD_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);

function sendCachedImage(req, res, filePath) {
  const stat = fs.statSync(filePath);
  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, {
      'ETag': etag,
      'Cache-Control': 'public, max-age=86400'
    });
    res.end();
    return;
  }
  const cached = imageBufferCache.get(filePath);
  let buf;
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    buf = cached.buf;
  } else {
    buf = fs.readFileSync(filePath);
    if (imageBufferCache.size > 200) imageBufferCache.clear();
    imageBufferCache.set(filePath, { buf, mtimeMs: stat.mtimeMs, size: stat.size });
  }
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': buf.length,
    'ETag': etag,
    'Cache-Control': 'public, max-age=86400'
  });
  res.end(buf);
}

function listWeaponPngStems() {
  const stems = new Map();
  const cleanKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  for (const dir of [WEAPONS_LOGOS_DIR, path.join(OVERLAYS_DIR, 'weapons')]) {
    try {
      if (!fs.existsSync(dir)) continue;
      for (const fname of fs.readdirSync(dir)) {
        if (!fname.toLowerCase().endsWith('.png')) continue;
        const stem = path.basename(fname, path.extname(fname)).trim();
        const k = cleanKey(stem);
        if (k && !stems.has(k)) stems.set(k, stem);
      }
    } catch { }
  }
  return Array.from(stems.values()).sort((a, b) => a.localeCompare(b));
}

function resolveWeaponPngAsset(reqFileName) {
  if (!reqFileName) return null;
  const stem = decodeURIComponent(path.basename(reqFileName, path.extname(reqFileName)));
  const cleanKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const targetKey = cleanKey(stem);
  if (!targetKey) return null;
  for (const dir of [WEAPONS_LOGOS_DIR, path.join(OVERLAYS_DIR, 'weapons')]) {
    try {
      if (!fs.existsSync(dir)) continue;
      for (const fname of fs.readdirSync(dir)) {
        if (!fname.toLowerCase().endsWith('.png')) continue;
        if (cleanKey(path.basename(fname, '.png')) === targetKey) {
          return path.join(dir, fname);
        }
      }
    } catch { }
  }
  return null;
}

function readWeaponPngBufferCached(filePath) {
  let buf = weaponPngBufferCache.get(filePath);
  if (buf) return buf;
  buf = fs.readFileSync(filePath);
  weaponPngBufferCache.set(filePath, buf);
  return buf;
}

function tryServeSpaDir(res, appDir, subPath) {
  if (!fs.existsSync(appDir)) return false;
  const normalizedSub = !subPath || subPath === '/' ? 'index.html' : subPath.replace(/^\/+/, '');
  let filePath = path.resolve(appDir, normalizedSub);
  const relCheck = path.relative(appDir, filePath);
  if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    filePath = path.join(appDir, 'index.html');
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(appDir, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  try {
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
    res.end(fs.readFileSync(filePath));
    return true;
  } catch {
    try {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(fs.readFileSync(path.join(appDir, 'index.html')));
      return true;
    } catch {
      return false;
    }
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4'
};

const ALLOWED_MEDIA_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif',
  '.mp4', '.m4v', '.webm', '.mov', '.ogv'
]);

const ALLOWED_LOGO_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);
const ROSTER_INPUT_DIR = path.join(__dirname, '..', 'vision-engine', 'roster_input');
const PROJECT_ROOT_DIR = path.join(__dirname, '..');
const IMPORT_ROSTER_SCRIPT = path.join(__dirname, '..', 'vision-engine', 'import_roster.py');
const ROSTER_WATCH_EXTS = new Set(['.txt', '.csv', '.tsv', '.json', '.md']);

function _findMatchingLogoInDir(candPath) {
  const dir = path.dirname(candPath);
  const rawExt = path.extname(candPath);
  const targetExt = rawExt.toLowerCase();
  const targetBase = path.basename(candPath, rawExt).replace(/[_\s-]+/g, '').toLowerCase();
  if (!dir || !targetBase || !fs.existsSync(dir)) return null;
  try {
    let stemMatch = null;
    for (const fname of fs.readdirSync(dir)) {
      const fRawExt = path.extname(fname);
      const fExt = fRawExt.toLowerCase();
      if (!ALLOWED_LOGO_EXTS.has(fExt)) continue;
      if (path.basename(fname, fRawExt).replace(/[_\s-]+/g, '').toLowerCase() !== targetBase) continue;
      const full = path.join(dir, fname);
      if (!fs.statSync(full).isFile()) continue;
      // Prefer exact extension match; fall back to same stem across allowed image formats
      if (fExt === targetExt) return full;
      if (!stemMatch) stemMatch = full;
    }
    return stemMatch;
  } catch { }
  return null;
}

function resolveRosterLogoPath(rawFile) {
  const cleaned = String(rawFile || '').trim();
  if (!cleaned) return null;
  const ext = path.extname(cleaned).toLowerCase();
  if (!ALLOWED_LOGO_EXTS.has(ext)) return null;

  const trimmedRel = cleaned.replace(/^[\\/]+/, '');
  const candidates = [];
  if (path.isAbsolute(cleaned) && !cleaned.startsWith('/') && !cleaned.startsWith('\\')) {
    candidates.push(path.normalize(cleaned));
  }
  if (path.isAbsolute(cleaned) && fs.existsSync(cleaned)) {
    candidates.push(path.normalize(cleaned));
  }
  candidates.push(
    path.resolve(ROSTER_INPUT_DIR, trimmedRel),
    path.resolve(ROSTER_INPUT_DIR, cleaned),
    path.resolve(PROJECT_ROOT_DIR, trimmedRel),
    path.resolve(PROJECT_ROOT_DIR, cleaned)
  );
  for (const cand of candidates) {
    try {
      if (ALLOWED_LOGO_EXTS.has(path.extname(cand).toLowerCase()) && fs.existsSync(cand) && fs.statSync(cand).isFile()) {
        return cand;
      }
      const fuzzy = _findMatchingLogoInDir(cand);
      if (fuzzy) return fuzzy;
    } catch { }
  }
  return null;
}

// Initialize In-Memory Scoreboard Store (Zero DB dependency)
const store = new ScoreboardStore();
const TEAM_NAMES_PATH = path.join(__dirname, '..', 'config', 'team_names.json');
let lastTeamNamesMtimeMs = null;

function saveTeamNamesConfig() {
  try {
    fs.mkdirSync(path.dirname(TEAM_NAMES_PATH), { recursive: true });
    fs.writeFileSync(TEAM_NAMES_PATH, JSON.stringify(store.teamNameMap, null, 2), 'utf8');
    lastTeamNamesMtimeMs = fs.statSync(TEAM_NAMES_PATH).mtimeMs;
  } catch (err) {
    console.warn('[Server] Failed to save config/team_names.json:', err.message);
  }
}

function reloadTeamNamesIfChanged(force = false) {
  try {
    if (!fs.existsSync(TEAM_NAMES_PATH)) return false;
    const mtimeMs = fs.statSync(TEAM_NAMES_PATH).mtimeMs;
    if (!force && lastTeamNamesMtimeMs !== null && mtimeMs === lastTeamNamesMtimeMs) {
      return false;
    }
    lastTeamNamesMtimeMs = mtimeMs;
    const rawNames = JSON.parse(fs.readFileSync(TEAM_NAMES_PATH, 'utf8'));
    const nextState = store.setTeamNameMap(rawNames);
    if (!force) {
      broadcastState(nextState);
      writeLiveStateFiles(nextState, true);
      console.log(`[Server] Hot-reloaded config/team_names.json (${Object.keys(rawNames || {}).length} teams).`);
    }
    return true;
  } catch (err) {
    console.warn('[Server] Failed to load config/team_names.json:', err.message);
    return false;
  }
}

reloadTeamNamesIfChanged(true);

let lastRosterInputSig = null;
let rosterImportInFlight = false;

function syncRosterInputFolderIfChanged(isStartup = false) {
  if (rosterImportInFlight || !fs.existsSync(ROSTER_INPUT_DIR) || !fs.existsSync(IMPORT_ROSTER_SCRIPT)) {
    return;
  }
  let latest = null;
  try {
    for (const fname of fs.readdirSync(ROSTER_INPUT_DIR)) {
      const lower = fname.toLowerCase();
      if (lower.startsWith('.') || lower.endsWith('.example') || isPointsFormatFilename(lower)) continue;
      if (!ROSTER_WATCH_EXTS.has(path.extname(lower))) continue;
      const full = path.join(ROSTER_INPUT_DIR, fname);
      const st = fs.statSync(full);
      if (!st.isFile()) continue;
      if (!latest || st.mtimeMs > latest.mtimeMs) {
        latest = { full, mtimeMs: st.mtimeMs, size: st.size };
      }
    }
  } catch {
    return;
  }
  if (!latest) return;
  const sig = `${latest.full}|${latest.mtimeMs}|${latest.size}`;
  if (sig === lastRosterInputSig) return;
  if (isStartup && lastTeamNamesMtimeMs !== null && lastTeamNamesMtimeMs >= latest.mtimeMs) {
    lastRosterInputSig = sig;
    return;
  }
  lastRosterInputSig = sig;
  rosterImportInFlight = true;
  const pyBin = process.env.PYTHON || 'python';
  execFile(
    pyBin,
    [IMPORT_ROSTER_SCRIPT, latest.full, '--out', TEAM_NAMES_PATH, '--server', ''],
    { windowsHide: true },
    (err) => {
      rosterImportInFlight = false;
      if (err) {
        console.warn('[Server] Roster auto-import error:', err.message);
        return;
      }
      reloadTeamNamesIfChanged(false);
    }
  );
}

syncRosterInputFolderIfChanged(true);

let lastPointsFormatSig = null;

function syncPointsFormatIfChanged(isStartup = false) {
  const latest = findLatestPointsFormatFile(ROSTER_INPUT_DIR);
  if (!latest) return false;
  const sig = `${latest.full}|${latest.mtimeMs}|${latest.size}`;
  if (sig === lastPointsFormatSig) return false;
  lastPointsFormatSig = sig;
  try {
    const raw = fs.readFileSync(latest.full, 'utf8');
    const cfg = parsePointsFormatText(raw, path.extname(latest.full));
    const nextState = store.setPointsConfig(cfg);
    if (!isStartup) {
      broadcastState(nextState);
      writeLiveStateFiles(nextState, true);
      console.log(`[Server] Hot-reloaded points format from ${path.basename(latest.full)} (kill=${cfg.killPoints}, mode=${cfg.livePlacement}).`);
    }
    return true;
  } catch (err) {
    console.warn('[Server] Failed to parse points format:', err.message);
    return false;
  }
}

syncPointsFormatIfChanged(true);

// Connected clients for live streaming
const wsClients = new Map(); // socket -> { channels: Set|null, pendingByType: Map<string, Buffer>, drainAttached: boolean, lastSeenMs: number }
const sseClients = new Set();
const streamBarriers = new Map(); // barrierKey -> Map<streamId, timestampMs>

let pendingLiveState = null;
let liveStateWriteTimer = null;
let liveStateWriting = false;

async function flushLiveStateFiles() {
  if (liveStateWriting || !pendingLiveState) return;
  liveStateWriting = true;
  const state = pendingLiveState;
  pendingLiveState = null;
  try {
    const stateJson = JSON.stringify(state, null, 2);
    const targets = [
      path.join(__dirname, '..', 'frontend', 'public', 'live_state.json'),
      path.join(__dirname, '..', 'frontend', 'dist', 'live_state.json'),
      path.join(__dirname, 'live_state.json')
    ];
    await Promise.all(
      targets.map(async (t) => {
        try {
          await fs.promises.mkdir(path.dirname(t), { recursive: true });
          await fs.promises.writeFile(t, stateJson, 'utf8');
        } catch { }
      })
    );
  } finally {
    liveStateWriting = false;
    if (pendingLiveState) {
      setImmediate(flushLiveStateFiles);
    }
  }
}

function writeLiveStateFiles(state, immediate = false) {
  pendingLiveState = state;
  if (immediate) {
    if (liveStateWriteTimer) {
      clearTimeout(liveStateWriteTimer);
      liveStateWriteTimer = null;
    }
    setImmediate(flushLiveStateFiles);
    return;
  }
  if (!liveStateWriteTimer) {
    liveStateWriteTimer = setTimeout(() => {
      liveStateWriteTimer = null;
      flushLiveStateFiles();
    }, 250);
  }
}

function broadcastWsMessage(type, data, { channel = null, replaceable = true } = {}) {
  if (wsClients.size === 0) return;
  const payload = JSON.stringify({
    type,
    timestamp: new Date().toISOString(),
    data
  });
  const frameBuf = encodeWsFrame(payload);
  for (const [client, meta] of Array.from(wsClients.entries())) {
    if (!client || client.destroyed || !client.writable) {
      wsClients.delete(client);
      continue;
    }
    if (channel && meta.channels && !meta.channels.has(channel)) continue;
    sendWsEncoded(client, frameBuf, { eventType: type, replaceable });
  }
}

function broadcastSseEvent(eventName, payload) {
  const data = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const frame = `event: ${eventName}\ndata: ${data}\n\n`;
  for (const res of Array.from(sseClients)) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

// Volatile in-memory stopwatch state for Top-Bar HUD sync (never persisted to disk/DB)
const timerSession = {
  active: false,
  startedAtMs: 0
};

function computeTimerState(nowMs = Date.now()) {
  const active = Boolean(timerSession.active && timerSession.startedAtMs > 0);
  return {
    active,
    startedAtMs: active ? timerSession.startedAtMs : 0,
    elapsedSec: active ? Math.max(0, (nowMs - timerSession.startedAtMs) / 1000) : 0,
    serverNowMs: nowMs
  };
}

function broadcastTimerState(extra = {}) {
  const snap = { ...computeTimerState(), ...extra };
  broadcastWsMessage('timer:update', snap, { channel: 'timer', replaceable: true });
  broadcastSseEvent('timer', snap);
  return snap;
}

function broadcastState(state) {
  const payload = JSON.stringify({
    type: 'leaderboard:update',
    timestamp: new Date().toISOString(),
    data: state
  });

  // Broadcast WebSocket (pre-encoded once, backpressure-guarded, channel-filtered)
  if (wsClients.size > 0) {
    const frameBuf = encodeWsFrame(payload);
    for (const [client, meta] of Array.from(wsClients.entries())) {
      if (!client || client.destroyed || !client.writable) {
        wsClients.delete(client);
        continue;
      }
      if (meta.channels && !meta.channels.has('leaderboard')) continue;
      sendWsEncoded(client, frameBuf, { eventType: 'leaderboard:update', replaceable: true });
    }
  }

  // Broadcast SSE (legacy fallback only)
  if (sseClients.size > 0) {
    for (const res of Array.from(sseClients)) {
      try {
        res.write(`data: ${payload}\n\n`);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  // Always keep live Kill Leader updated from start to end of match (never auto-notifies!)
  syncKillLeaderState(state?.leaderboard);
}

function broadcastTournament(tournamentState) {
  const payload = JSON.stringify({
    type: 'tournament:update',
    timestamp: new Date().toISOString(),
    data: {
      ...tournamentState,
      availableLogos: listAvailableLogos()
    }
  });

  if (wsClients.size > 0) {
    const frameBuf = encodeWsFrame(payload);
    for (const [client, meta] of Array.from(wsClients.entries())) {
      if (!client || client.destroyed || !client.writable) {
        wsClients.delete(client);
        continue;
      }
      if (meta.channels && !meta.channels.has('tournament')) continue;
      sendWsEncoded(client, frameBuf, { eventType: 'tournament:update', replaceable: true });
    }
  }

  if (sseClients.size > 0) {
    for (const res of Array.from(sseClients)) {
      try {
        res.write(`data: ${payload}\n\n`);
      } catch {
        sseClients.delete(res);
      }
    }
  }
}

const zoneSession = {
  active: false,
  startedAtMs: 0,
  offsetSec: 0
};

function getActiveZonePhases() {
  const cfg = tournamentStore.data?.zoneConfig;
  if (cfg && Array.isArray(cfg.phases) && cfg.phases.length > 0) {
    return cfg.phases;
  }
  return buildDefaultZonePhases(7);
}

function getFirstZoneAppearSec() {
  const n = Number(tournamentStore.data?.zoneConfig?.firstZoneAppearSec);
  return Number.isFinite(n) && n >= 0 ? Math.min(3600, Math.round(n)) : 0;
}

function computeZoneState(nowMs = Date.now()) {
  const phases = getActiveZonePhases();
  const firstZoneAppearSec = getFirstZoneAppearSec();
  const totalZones = phases.length;
  if (!zoneSession.active || !zoneSession.startedAtMs) {
    return {
      active: false,
      startedAtMs: 0,
      offsetSec: 0,
      phase: 'idle',
      currentZone: 0,
      remainingZones: totalZones,
      totalZones,
      firstZoneAppearSec,
      phaseRemainingSec: 0,
      phaseDurationSec: 0,
      progress: 0,
      phases,
      serverNowMs: nowMs
    };
  }
  let elapsed = Math.max(0, (nowMs - zoneSession.startedAtMs) / 1000 + (zoneSession.offsetSec || 0));
  if (firstZoneAppearSec > 0) {
    if (elapsed < firstZoneAppearSec) {
      return {
        active: true,
        startedAtMs: zoneSession.startedAtMs,
        offsetSec: zoneSession.offsetSec,
        phase: 'appear',
        currentZone: 0,
        remainingZones: totalZones,
        totalZones,
        firstZoneAppearSec,
        phaseRemainingSec: Math.max(0, firstZoneAppearSec - elapsed),
        phaseDurationSec: firstZoneAppearSec,
        progress: Math.max(0, Math.min(1, elapsed / firstZoneAppearSec)),
        phases,
        serverNowMs: nowMs
      };
    }
    elapsed -= firstZoneAppearSec;
  }
  for (let i = 0; i < phases.length; i += 1) {
    const p = phases[i];
    const zNum = Number(p.zone) || (i + 1);
    const delaySec = Math.max(1, Number(p.delaySec) || 90);
    const shrinkSec = Math.max(1, Number(p.shrinkSec) || 30);
    if (elapsed < delaySec) {
      return {
        active: true,
        startedAtMs: zoneSession.startedAtMs,
        offsetSec: zoneSession.offsetSec,
        phase: 'delay',
        currentZone: zNum,
        remainingZones: Math.max(0, totalZones - zNum),
        totalZones,
        firstZoneAppearSec,
        phaseRemainingSec: Math.max(0, delaySec - elapsed),
        phaseDurationSec: delaySec,
        progress: Math.max(0, Math.min(1, elapsed / delaySec)),
        phases,
        serverNowMs: nowMs
      };
    }
    elapsed -= delaySec;
    if (elapsed < shrinkSec) {
      return {
        active: true,
        startedAtMs: zoneSession.startedAtMs,
        offsetSec: zoneSession.offsetSec,
        phase: 'shrinking',
        currentZone: zNum,
        remainingZones: Math.max(0, totalZones - zNum),
        totalZones,
        firstZoneAppearSec,
        phaseRemainingSec: Math.max(0, shrinkSec - elapsed),
        phaseDurationSec: shrinkSec,
        progress: Math.max(0, Math.min(1, elapsed / shrinkSec)),
        phases,
        serverNowMs: nowMs
      };
    }
    elapsed -= shrinkSec;
  }
  return {
    active: true,
    startedAtMs: zoneSession.startedAtMs,
    offsetSec: zoneSession.offsetSec,
    phase: 'complete',
    currentZone: totalZones,
    remainingZones: 0,
    totalZones,
    firstZoneAppearSec,
    phaseRemainingSec: 0,
    phaseDurationSec: 0,
    progress: 1,
    phases,
    serverNowMs: nowMs
  };
}

function broadcastZoneState(extra = {}) {
  const snap = { ...computeZoneState(), ...extra };
  broadcastWsMessage('zone:update', snap, { channel: 'zone', replaceable: true });
  broadcastSseEvent('zone', snap);
  return snap;
}

function resetZoneSessionAndBroadcast() {
  zoneSession.active = false;
  zoneSession.startedAtMs = 0;
  zoneSession.offsetSec = 0;
  return broadcastZoneState({ action: 'reset' });
}

function resolveLogoForStandingsRow(teamName, teamTag, cfg = {}) {
  const candidates = [];
  if (teamTag) {
    candidates.push(`./logos/${teamTag}.png`, `./logos/${teamTag}.webp`, `./logos/${teamTag}.jpg`);
  }
  if (teamName) {
    candidates.push(`./logos/${teamName}.png`, `./logos/${teamName}.webp`, `./logos/${teamName}.jpg`);
  }
  for (const rel of candidates) {
    const abs = resolveRosterLogoPath(rel);
    if (abs) {
      return `./logos/${path.basename(abs)}`;
    }
  }
  return cfg?.logo || '';
}

const ELIM_DISPATCH_GAP_MS = 3500;
const ELIM_DISPLAY_MS = 3100;
const elimSession = {
  queue: [],
  manualQueue: [],
  firedColors: new Set(),
  manualModeOnly: false,
  lastDeadVisitKey: '',
  deadScrollActive: false,
  timer: null,
  uiBusyUntilMs: 0,
  lastDispatchedAtMs: 0,
  current: null
};

const KILL_LEADER_DISPLAY_MS = 4500;
const killLeaderSession = {
  current: null,
  activeAlert: null,
  lastSig: ''
};

function resolveTeamFromStore(teamKey) {
  const raw = String(teamKey || '').trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const byExact = store.teams.find((t) => (
    String(t.colorName || '').trim().toUpperCase() === upper ||
    String(t.id || '').trim().toUpperCase() === upper ||
    String(t.name || '').trim().toUpperCase() === upper
  ));
  if (byExact) return byExact;
  const resolved = typeof store._resolveOverrideKey === 'function' ? store._resolveOverrideKey(raw) : upper;
  return store.teams.find((t) => String(t.colorName || '').trim().toUpperCase() === String(resolved || '').trim().toUpperCase()) || null;
}

function normalizeTeamKey(teamKeyOrColor) {
  if (teamKeyOrColor === undefined || teamKeyOrColor === null) return '';
  const team = resolveTeamFromStore(teamKeyOrColor);
  if (team?.colorName) return String(team.colorName).trim().toUpperCase();
  const raw = String(teamKeyOrColor).trim();
  if (!raw) return '';
  if (typeof store._resolveOverrideKey === 'function') {
    try { return String(store._resolveOverrideKey(raw) || '').trim().toUpperCase(); } catch { }
  }
  return raw.toUpperCase();
}

function isTeamLockedDead(teamKeyOrColor) {
  const colKey = normalizeTeamKey(teamKeyOrColor);
  if (!colKey) return false;
  if (store.adminOverrides?.[colKey]?.forceDead === true) return true;
  if (store.manualEliminatedColors?.has?.(colKey)) return true;
  return false;
}

function getAssignedPlacementRank(colKey) {
  const key = String(colKey || '').trim().toUpperCase();
  const ov = store.adminOverrides?.[key];
  const r = Number(ov?.placementRank);
  return (Number.isInteger(r) && r >= 1 && r <= 12) ? r : null;
}

function getNextAvailablePlacementRank() {
  const taken = new Set();
  for (const ov of Object.values(store.adminOverrides || {})) {
    const r = Number(ov?.placementRank);
    if (Number.isInteger(r) && r >= 1 && r <= 12) taken.add(r);
  }
  for (let r = 12; r >= 1; r--) {
    if (!taken.has(r)) return r;
  }
  return null;
}

function getTeamLiveElimSnapshot(colKey, fallback = {}) {
  const key = String(colKey || '').trim().toUpperCase();
  const live = store.teams.find((t) => String(t.colorName || '').trim().toUpperCase() === key);
  const src = live || fallback || {};
  const name = src.name || fallback.name || key;
  const clanTag = src.clanTag || fallback.clanTag || name.slice(0, 4).toUpperCase();
  const logo = resolveLogoForStandingsRow(name, clanTag, live || fallback);
  const kills = Number(src.elims ?? src.kills ?? fallback.kills ?? 0);
  const lockedRank = getAssignedPlacementRank(key);
  const placementPoints = Number(src.placementPoints ?? (lockedRank ? (store.pointsConfig?.placement?.[lockedRank] ?? 0) : 0));
  return {
    colorName: key,
    color: src.color || fallback.color || '#A49696',
    name,
    clanTag,
    logo: logo || '',
    kills,
    elims: kills,
    alive: Number(src.alive ?? 0),
    placement: lockedRank ?? src.placement ?? src.rank ?? fallback.placement ?? null,
    placementRank: lockedRank,
    placementPoints
  };
}

function getActiveEliminationState(nowMs = Date.now()) {
  const cur = elimSession.current;
  const isLive = Boolean(cur && cur.resetEpoch === store.resetEpoch && nowMs < cur.expiresAtMs);
  if (!isLive && elimSession.current) {
    elimSession.current = null;
  }
  return {
    active: isLive ? cur : null,
    resetEpoch: store.resetEpoch,
    queuedCount: elimSession.queue.length + elimSession.manualQueue.length,
    manualQueuedCount: elimSession.manualQueue.length,
    manualModeOnly: elimSession.manualModeOnly,
    serverNowMs: nowMs
  };
}

function getManualElimQueuePayload(nowMs = Date.now()) {
  const activeState = getActiveEliminationState(nowMs);
  const queue = elimSession.manualQueue
    .filter((item) => item && item.resetEpoch === store.resetEpoch)
    .map((item, idx) => {
      const live = getTeamLiveElimSnapshot(item.colorName, item);
      return {
        ...live,
        detected: Boolean(item.detected),
        queuedAtMs: item.queuedAtMs,
        resetEpoch: item.resetEpoch,
        queuePos: idx + 1
      };
    });
  return {
    queue,
    manualModeOnly: elimSession.manualModeOnly,
    deadScrollActive: elimSession.deadScrollActive,
    active: activeState.active,
    queuedCount: queue.length,
    resetEpoch: store.resetEpoch,
    serverNowMs: nowMs
  };
}

function broadcastEliminationQueue() {
  const snap = getManualElimQueuePayload();
  broadcastWsMessage('elimination:queue', snap, { channel: 'elimination', replaceable: true });
  broadcastSseEvent('elimination_queue', snap);
  return snap;
}

function emitEliminationNotification(item, { forceReNotify = false } = {}) {
  const now = Date.now();
  const live = getTeamLiveElimSnapshot(item.colorName, item);
  elimSession.lastDispatchedAtMs = now;
  const payload = {
    ...item,
    ...live,
    id: `${store.resetEpoch}:${live.colorName}:${forceReNotify ? 'manual-force-' : 'manual-'}${now}`,
    resetEpoch: store.resetEpoch,
    eliminatedAtMs: item.eliminatedAtMs || now,
    displayMs: ELIM_DISPLAY_MS,
    gapMs: ELIM_DISPATCH_GAP_MS,
    dispatchedAtMs: now,
    expiresAtMs: now + ELIM_DISPLAY_MS,
    serverNowMs: now,
    forceReNotify: Boolean(forceReNotify)
  };
  elimSession.current = payload;
  if (store.notifiedEliminatedColors) {
    store.notifiedEliminatedColors.add(live.colorName);
  }
  broadcastWsMessage('elimination:notify', payload, { channel: 'elimination', replaceable: false });
  broadcastSseEvent('elimination', payload);
  return payload;
}

function onTeamDetected(teamKeyOrColor, source = 'opencv') {
  const colKey = normalizeTeamKey(teamKeyOrColor);
  if (!colKey) return { matchedQueue: false, fired: null, colorName: '' };

  elimSession.manualQueue = elimSession.manualQueue.filter((q) => q && q.resetEpoch === store.resetEpoch);
  const idx = elimSession.manualQueue.findIndex((q) => q.colorName === colKey);

  // Team IS currently in queue -> buffered FIFO gate (identical for 'opencv' and 'manual')
  if (idx !== -1 && !elimSession.firedColors.has(colKey)) {
    const entry = elimSession.manualQueue[idx];
    const wasDetected = Boolean(entry.detected);
    entry.detected = true;
    if (!wasDetected) {
      broadcastEliminationQueue();
    }
    const fired = tryFireNext(`${source}-detect`);
    return {
      matchedQueue: true,
      held: idx > 0 || !fired,
      detected: true,
      fired,
      colorName: colKey,
      state: store.getState(),
      queueState: getManualElimQueuePayload()
    };
  }

  // Team is NOT in queue
  if (source === 'manual') {
    const alreadyDead = isTeamLockedDead(colKey);
    if (alreadyDead) {
      return {
        matchedQueue: false,
        alreadyDead: true,
        fired: null,
        colorName: colKey,
        state: store.getState(),
        queueState: getManualElimQueuePayload()
      };
    }
    const result = store.setTeamStatusOverride(colKey, true);
    store.consumeNewlyEliminated();
    broadcastState(result.state);
    const fired = emitForceDeadElimination(colKey);
    writeLiveStateFiles(result.state, true);
    return {
      matchedQueue: false,
      fired,
      colorName: colKey,
      override: result.override,
      state: result.state,
      queueState: getManualElimQueuePayload()
    };
  }

  // source === 'opencv' and not in queue: keep existing Leaderboard UI update behavior untouched
  return { matchedQueue: false, fired: null, colorName: colKey };
}

function scheduleCooldownCheck(waitMs) {
  if (elimSession.timer) return;
  elimSession.timer = setTimeout(() => {
    elimSession.timer = null;
    tryFireNext('cooldown-clear');
  }, Math.max(20, waitMs));
  if (typeof elimSession.timer.unref === 'function') elimSession.timer.unref();
}

function fireEntry({ force = false, trigger = 'auto-scroll' } = {}) {
  while (
    elimSession.manualQueue.length > 0 &&
    (elimSession.manualQueue[0].resetEpoch !== store.resetEpoch ||
      (!force && elimSession.firedColors.has(elimSession.manualQueue[0].colorName)))
  ) {
    elimSession.manualQueue.shift();
  }
  if (elimSession.manualQueue.length === 0) {
    if (elimSession.timer && elimSession.queue.length === 0) {
      clearTimeout(elimSession.timer);
      elimSession.timer = null;
    }
    return null;
  }

  const head = elimSession.manualQueue[0];
  const now = Date.now();
  if (!force) {
    if (!head.detected) {
      return null;
    }
    const waitMs = Math.max(0, elimSession.uiBusyUntilMs - now);
    if (waitMs > 0) {
      scheduleCooldownCheck(waitMs);
      return null;
    }
  }

  if (elimSession.timer) {
    clearTimeout(elimSession.timer);
    elimSession.timer = null;
  }

  const popped = elimSession.manualQueue.shift();
  elimSession.firedColors.add(popped.colorName);
  elimSession.uiBusyUntilMs = now + ELIM_DISPATCH_GAP_MS;

  // Atomically mark dead in store (preserving locked placementRank/placementPoints), fire Elim UI & sync Leaderboard + Queue
  const statusRes = store.adminOverrides?.[popped.colorName]?.forceDead !== true
    ? store.setTeamStatusOverride(popped.colorName, true)
    : { state: store.getState() };
  store.consumeNewlyEliminated();
  const latestState = statusRes.state;
  const payload = emitEliminationNotification({ ...popped, trigger }, { forceReNotify: force });
  broadcastState(latestState);
  writeLiveStateFiles(latestState, true);
  broadcastEliminationQueue();

  if (elimSession.manualQueue.length > 0) {
    scheduleCooldownCheck(ELIM_DISPATCH_GAP_MS);
  }
  return payload;
}

function tryFireNext(trigger = 'tick') {
  return fireEntry({ force: false, trigger });
}

function dispatchNextManualElimination({ force = false, trigger = 'scroll' } = {}) {
  return fireEntry({ force, trigger });
}

function handleVisionEliminationTick(newlyEliminated = [], state = null, incomingPayload = null) {
  const spec = state?.spectatorTeam || store.spectatorTeam || null;
  const specColor = normalizeTeamKey(spec?.colorName || incomingPayload?.spectatorTeamColor || incomingPayload?.spectatorTeam?.colorName);
  const isSpecDead = Boolean(specColor && (spec?.eliminated || Number(spec?.alive ?? 1) <= 0));
  const hasNewDead = Array.isArray(newlyEliminated) && newlyEliminated.length > 0;

  // Prune stale-epoch manual queue entries
  if (elimSession.manualQueue.length > 0) {
    elimSession.manualQueue = elimSession.manualQueue.filter((q) => q && q.resetEpoch === store.resetEpoch);
  }

  // Mark any queued team freshly detected by OpenCV via shared onTeamDetected()
  let matchedQueued = false;
  if (elimSession.manualQueue.length > 0) {
    if (Array.isArray(incomingPayload?.teams)) {
      for (const rawTeam of incomingPayload.teams) {
        if (!rawTeam || rawTeam.isVisible !== true) continue;
        const key = rawTeam.colorName ?? rawTeam.id ?? rawTeam.name;
        if (onTeamDetected(key, 'opencv').matchedQueue) matchedQueued = true;
      }
    }
    const freshSpecColor = incomingPayload?.spectatorTeamColor || incomingPayload?.spectatorTeam?.colorName;
    if (freshSpecColor && onTeamDetected(freshSpecColor, 'opencv').matchedQueue) {
      matchedQueued = true;
    }
    if (hasNewDead) {
      for (const item of newlyEliminated) {
        const key = item?.colorName ?? item?.id ?? item?.name;
        if (onTeamDetected(key, 'opencv').matchedQueue) matchedQueued = true;
      }
    }
  }

  elimSession.deadScrollActive = isSpecDead || hasNewDead || matchedQueued;

  // Buffered FIFO gate: check head on every tick so held detected entries fire as soon as cooldown clears
  if (elimSession.manualQueue.length > 0) {
    elimSession.lastDeadVisitKey = isSpecDead ? specColor : '';
    tryFireNext('vision-tick');
    return;
  }

  elimSession.lastDeadVisitKey = isSpecDead ? specColor : '';
  if (elimSession.manualModeOnly) {
    return;
  }
  enqueueTeamEliminations(newlyEliminated);
}

function emitForceDeadElimination(teamKeyOrColor, fallback = {}) {
  const team = resolveTeamFromStore(teamKeyOrColor);
  const colKey = team
    ? String(team.colorName || '').trim().toUpperCase()
    : String(teamKeyOrColor || '').trim().toUpperCase();
  if (!colKey) return null;

  // Remove from manual waiting queue if present so dead scroll never double-fires it later
  const prevLen = elimSession.manualQueue.length;
  elimSession.manualQueue = elimSession.manualQueue.filter(
    (q) => !(q.colorName === colKey && q.resetEpoch === store.resetEpoch)
  );
  // Drain auto-queue entries for the same team so we don't duplicate
  elimSession.queue = elimSession.queue.filter(
    (q) => !(q.colorName === colKey && q.resetEpoch === store.resetEpoch)
  );

  elimSession.firedColors.add(colKey);
  elimSession.uiBusyUntilMs = Math.max(elimSession.uiBusyUntilMs, Date.now() + ELIM_DISPATCH_GAP_MS);
  const live = getTeamLiveElimSnapshot(colKey, team || fallback);
  const payload = emitEliminationNotification({ ...live, trigger: 'force-dead' }, { forceReNotify: true });
  if (elimSession.manualQueue.length !== prevLen) {
    broadcastEliminationQueue();
  }
  return payload;
}

function enqueueManualElimination(teamKey) {
  const colKey = normalizeTeamKey(teamKey);
  if (!colKey) throw new Error('Invalid team key');

  // Block re-queuing only if already dead or already waiting in the active queue
  if (isTeamLockedDead(colKey)) {
    const err = new Error(`${colKey} is dead and locked — click Restore Alive to resurrect`);
    err.statusCode = 409;
    throw err;
  }
  const alreadyQueued = elimSession.manualQueue.some(
    (q) => q.colorName === colKey && q.resetEpoch === store.resetEpoch
  );
  if (alreadyQueued) {
    const err = new Error(`${colKey} is already queued — waiting for OpenCV or Mark Dead`);
    err.statusCode = 409;
    throw err;
  }

  const existingRank = getAssignedPlacementRank(colKey);

  // Assign next available FFWS placement rank (#12 -> #1) strictly once per team;
  // never repeat a rank held by another team and never overwrite an already-assigned team.
  let assignedPlacementRank = existingRank;
  let placementAlreadyLocked = existingRank !== null;
  if (existingRank === null) {
    const nextRank = getNextAvailablePlacementRank();
    if (nextRank !== null) {
      store.setPlacementOverride(colKey, nextRank);
      assignedPlacementRank = nextRank;
    }
  }

  // Keep team ALIVE/ACTIVE on live Leaderboard UI until fireEntry() runs
  // (via OpenCV detection, Mark Dead, or manual Fire override).
  const updatedState = store.getState();
  const snap = getTeamLiveElimSnapshot(colKey, resolveTeamFromStore(colKey) || {});
  elimSession.firedColors.delete(colKey);
  elimSession.manualQueue.push({
    ...snap,
    colorName: colKey,
    detected: false,
    queuedAtMs: Date.now(),
    resetEpoch: store.resetEpoch
  });
  // Drop any stale auto-queue items so manual FIFO death order owns dispatch cleanly
  elimSession.queue = [];
  broadcastState(updatedState);
  writeLiveStateFiles(updatedState, true);
  const queueState = broadcastEliminationQueue();
  return {
    alreadyQueued: false,
    position: elimSession.manualQueue.length,
    colorName: colKey,
    assignedPlacementRank,
    placementAlreadyLocked,
    placementPoints: assignedPlacementRank !== null ? Number(store.pointsConfig?.placement?.[assignedPlacementRank] ?? 0) : null,
    state: updatedState,
    queueState
  };
}

function removeManualElimination(teamKey) {
  const team = resolveTeamFromStore(teamKey);
  const colKey = team
    ? String(team.colorName || '').trim().toUpperCase()
    : String(teamKey || '').trim().toUpperCase();
  if (isTeamLockedDead(colKey)) {
    const err = new Error(`${colKey} is dead and locked — click Restore Alive to resurrect`);
    err.statusCode = 409;
    throw err;
  }
  const prevLen = elimSession.manualQueue.length;
  elimSession.manualQueue = elimSession.manualQueue.filter(
    (q) => !(q.colorName === colKey && q.resetEpoch === store.resetEpoch)
  );
  const queueState = broadcastEliminationQueue();
  return { removed: elimSession.manualQueue.length !== prevLen, colorName: colKey, queueState };
}

function clearManualEliminationQueue() {
  elimSession.manualQueue = [];
  elimSession.lastDeadVisitKey = '';
  if (elimSession.timer && elimSession.queue.length === 0) {
    clearTimeout(elimSession.timer);
    elimSession.timer = null;
  }
  return broadcastEliminationQueue();
}

function setManualElimMode(onlyManual) {
  elimSession.manualModeOnly = Boolean(onlyManual);
  if (elimSession.manualModeOnly) {
    elimSession.queue = [];
  }
  return broadcastEliminationQueue();
}

function pumpEliminationQueue() {
  if (elimSession.timer) {
    clearTimeout(elimSession.timer);
    elimSession.timer = null;
  }
  while (elimSession.queue.length > 0 && elimSession.queue[0].resetEpoch !== store.resetEpoch) {
    elimSession.queue.shift();
  }
  if (elimSession.queue.length === 0) return;

  const now = Date.now();
  const nextAt = elimSession.lastDispatchedAtMs > 0
    ? elimSession.lastDispatchedAtMs + ELIM_DISPATCH_GAP_MS
    : now;
  const waitMs = Math.max(0, nextAt - now);
  if (waitMs > 0) {
    elimSession.timer = setTimeout(pumpEliminationQueue, waitMs);
    if (typeof elimSession.timer.unref === 'function') elimSession.timer.unref();
    return;
  }

  const item = elimSession.queue.shift();
  elimSession.lastDispatchedAtMs = now;
  const payload = {
    ...item,
    displayMs: ELIM_DISPLAY_MS,
    gapMs: ELIM_DISPATCH_GAP_MS,
    dispatchedAtMs: now,
    expiresAtMs: now + ELIM_DISPLAY_MS,
    serverNowMs: now
  };
  elimSession.current = payload;
  broadcastWsMessage('elimination:notify', payload, { channel: 'elimination', replaceable: false });
  broadcastSseEvent('elimination', payload);

  if (elimSession.queue.length > 0) {
    elimSession.timer = setTimeout(pumpEliminationQueue, ELIM_DISPATCH_GAP_MS);
    if (typeof elimSession.timer.unref === 'function') elimSession.timer.unref();
  }
}

function enqueueTeamEliminations(items = []) {
  if (!Array.isArray(items) || items.length === 0) return;
  if (elimSession.manualModeOnly || elimSession.manualQueue.length > 0) return;
  let added = false;
  for (const item of items) {
    if (!item || item.resetEpoch !== store.resetEpoch) continue;
    const colKey = String(item.colorName || '').trim().toUpperCase();
    if (!colKey) continue;
    const alreadyQueued = elimSession.queue.some((q) => q.colorName === colKey && q.resetEpoch === item.resetEpoch);
    const currentlyShown = elimSession.current?.colorName === colKey && elimSession.current?.resetEpoch === item.resetEpoch;
    if (alreadyQueued || currentlyShown) continue;
    const resolvedLogo = item.logo || resolveLogoForStandingsRow(item.name, item.clanTag, item);
    elimSession.queue.push({
      ...item,
      colorName: colKey,
      logo: resolvedLogo || ''
    });
    added = true;
  }
  if (added) pumpEliminationQueue();
}

function resetEliminationSession() {
  if (elimSession.timer) {
    clearTimeout(elimSession.timer);
    elimSession.timer = null;
  }
  elimSession.queue = [];
  elimSession.manualQueue = [];
  elimSession.firedColors.clear();
  elimSession.lastDeadVisitKey = '';
  elimSession.deadScrollActive = false;
  elimSession.uiBusyUntilMs = 0;
  elimSession.current = null;
  elimSession.lastDispatchedAtMs = 0;
  broadcastWsMessage('elimination:reset', { resetEpoch: store.resetEpoch }, { channel: 'elimination', replaceable: false });
  broadcastSseEvent('elimination_reset', { resetEpoch: store.resetEpoch });
  broadcastEliminationQueue();
  resetKillLeaderSession();
}

function computeLiveKillLeader(teamsList = store.teams) {
  const list = Array.isArray(teamsList) ? teamsList : [];
  if (list.length === 0) return null;
  let best = null;
  for (const t of list) {
    if (!t) continue;
    const kills = Number(t.elims ?? t.kills ?? 0);
    const seq = Number(t.killSeq ?? 0);
    const rank = Number(t.rank ?? t.defaultRank ?? 99);
    if (!best) {
      best = { t, kills, seq, rank };
      continue;
    }
    if (kills > best.kills || (kills === best.kills && seq > best.seq) || (kills === best.kills && seq === best.seq && rank < best.rank)) {
      best = { t, kills, seq, rank };
    }
  }
  if (!best) return null;
  const { t, kills, rank } = best;
  const colKey = String(t.colorName || '').trim().toUpperCase();
  const name = t.name || colKey || 'TEAM';
  const clanTag = t.clanTag || name.slice(0, 4).toUpperCase();
  const logo = resolveLogoForStandingsRow(name, clanTag, t);
  return {
    id: t.id || colKey,
    colorName: colKey,
    color: t.color || '#F6C33B',
    name,
    clanTag,
    logo: logo || '',
    kills,
    elims: kills,
    alive: Number(t.alive ?? 0),
    eliminated: Boolean(t.eliminated || Number(t.alive ?? 0) <= 0),
    rank,
    resetEpoch: store.resetEpoch,
    updatedAtMs: Date.now()
  };
}

function syncKillLeaderState(teamsList = store.teams, { forceBroadcast = false } = {}) {
  const leader = computeLiveKillLeader(teamsList);
  killLeaderSession.current = leader;
  const sig = leader
    ? `${leader.resetEpoch}:${leader.colorName}:${leader.kills}:${leader.alive}:${leader.rank}:${leader.name}:${leader.logo}`
    : `${store.resetEpoch}:none`;
  if (forceBroadcast || sig !== killLeaderSession.lastSig) {
    killLeaderSession.lastSig = sig;
    broadcastWsMessage('kill_leader:state', getKillLeaderPayload(), { channel: 'kill_leader', replaceable: true });
  }
  return leader;
}

function getKillLeaderPayload(nowMs = Date.now()) {
  const cur = killLeaderSession.activeAlert;
  const isLive = Boolean(cur && cur.resetEpoch === store.resetEpoch && nowMs < cur.expiresAtMs);
  if (!isLive && killLeaderSession.activeAlert) {
    killLeaderSession.activeAlert = null;
  }
  if (!killLeaderSession.current && Array.isArray(store.teams) && store.teams.length > 0) {
    killLeaderSession.current = computeLiveKillLeader(store.teams);
  }
  return {
    leader: killLeaderSession.current,
    active: isLive ? cur : null,
    resetEpoch: store.resetEpoch,
    serverNowMs: nowMs
  };
}

function triggerKillLeaderNotification(teamKey = null) {
  let target = null;
  if (teamKey) {
    const team = resolveTeamFromStore(teamKey);
    if (team) {
      target = computeLiveKillLeader([team]);
    }
  }
  if (!target) {
    target = computeLiveKillLeader(store.teams);
  }
  if (!target) throw new Error('No teams available to announce as Kill Leader');
  const now = Date.now();
  const payload = {
    ...target,
    id: `${store.resetEpoch}:${target.colorName}:${target.kills}:${now}`,
    displayMs: KILL_LEADER_DISPLAY_MS,
    dispatchedAtMs: now,
    expiresAtMs: now + KILL_LEADER_DISPLAY_MS,
    serverNowMs: now
  };
  killLeaderSession.current = target;
  killLeaderSession.activeAlert = payload;
  broadcastWsMessage('kill_leader:notify', payload, { channel: 'kill_leader', replaceable: false });
  broadcastWsMessage('kill_leader:state', getKillLeaderPayload(now), { channel: 'kill_leader', replaceable: true });
  broadcastSseEvent('kill_leader', payload);
  return payload;
}

function hideKillLeaderNotification() {
  killLeaderSession.activeAlert = null;
  broadcastWsMessage('kill_leader:hide', { resetEpoch: store.resetEpoch }, { channel: 'kill_leader', replaceable: false });
  broadcastWsMessage('kill_leader:state', getKillLeaderPayload(), { channel: 'kill_leader', replaceable: true });
}

function resetKillLeaderSession() {
  killLeaderSession.activeAlert = null;
  killLeaderSession.lastSig = '';
  killLeaderSession.current = computeLiveKillLeader(store.teams);
  broadcastWsMessage('kill_leader:reset', { resetEpoch: store.resetEpoch }, { channel: 'kill_leader', replaceable: false });
  broadcastWsMessage('kill_leader:state', getKillLeaderPayload(), { channel: 'kill_leader', replaceable: true });
}

function listAvailableLogos() {
  const results = [];
  const seen = new Set();
  const logoDirs = [
    path.join(ROSTER_INPUT_DIR, 'LOGOS'),
    path.join(PROJECT_ROOT_DIR, 'LOGOS'),
    path.join(PROJECT_ROOT_DIR, 'logos')
  ];
  for (const dir of logoDirs) {
    if (!fs.existsSync(dir)) continue;
    try {
      for (const fname of fs.readdirSync(dir)) {
        const ext = path.extname(fname).toLowerCase();
        if (!ALLOWED_LOGO_EXTS.has(ext)) continue;
        const norm = fname.toLowerCase();
        if (seen.has(norm)) continue;
        seen.add(norm);
        const relFolder = path.basename(dir);
        results.push({
          filename: fname,
          label: path.basename(fname, ext),
          url: `/api/roster/logo?file=${encodeURIComponent(`${relFolder}/${fname}`)}`
        });
      }
    } catch { }
  }
  return results;
}

function serveMediaWithRange(req, res, filePath) {
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const totalSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const match = range.match(/^bytes=(\d*)-(\d*)$/);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
      if (start <= end && start < totalSize) {
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': (end - start) + 1,
          'Content-Type': contentType,
          'Cache-Control': 'no-cache'
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    'Accept-Ranges': 'bytes',
    'Content-Length': totalSize,
    'Content-Type': contentType,
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
}

// RFC 6455 High-Performance WebSocket with Backpressure Coalescing, Channel Sub & Heartbeat
const WS_SOFT_BUFFER_LIMIT = 64 * 1024;   // 64 KB: coalesce replaceable snapshots to latest only
const WS_DISCRETE_BUFFER_LIMIT = 512 * 1024; // 512 KB: protect discrete events on brief jitter
const WS_HARD_BUFFER_LIMIT = 1024 * 1024; // 1 MB: reap stalled/dead sockets immediately
const WS_PING_INTERVAL_MS = 25000;
const WS_DEAD_IDLE_MS = 65000;
const WS_PING_FRAME = Buffer.from([0x89, 0x00]);
const WS_PONG_FRAME = Buffer.from([0x8A, 0x00]);

function encodeWsFrame(message) {
  const payload = Buffer.from(message, 'utf8');
  const length = payload.length;
  let header;
  if (length < 126) {
    header = Buffer.from([0x81, length]);
  } else if (length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }
  return Buffer.concat([header, payload]);
}

function dropWsClient(socket, destroy = false) {
  wsClients.delete(socket);
  if (destroy && socket && !socket.destroyed) {
    try { socket.destroy(); } catch { }
  }
}

function attachWsDrain(socket, meta) {
  if (meta.drainAttached) return;
  meta.drainAttached = true;
  socket.once('drain', () => {
    meta.drainAttached = false;
    if (!wsClients.has(socket) || socket.destroyed || !socket.writable) {
      dropWsClient(socket, false);
      return;
    }
    const entries = Array.from(meta.pendingByType.entries());
    meta.pendingByType.clear();
    for (const [evType, buf] of entries) {
      if (socket.writableLength > WS_HARD_BUFFER_LIMIT) {
        dropWsClient(socket, true);
        return;
      }
      if (socket.writableLength > WS_SOFT_BUFFER_LIMIT) {
        meta.pendingByType.set(evType, buf);
        attachWsDrain(socket, meta);
        return;
      }
      try {
        if (!socket.write(buf)) {
          attachWsDrain(socket, meta);
          break;
        }
      } catch {
        dropWsClient(socket, true);
        return;
      }
    }
  });
}

function sendWsEncoded(socket, frameBuf, { eventType = '', replaceable = true } = {}) {
  const meta = wsClients.get(socket);
  try {
    if (!meta || !socket || socket.destroyed || !socket.writable) {
      dropWsClient(socket, false);
      return;
    }
    const buffered = socket.writableLength || 0;
    if (buffered > WS_HARD_BUFFER_LIMIT) {
      dropWsClient(socket, true);
      return;
    }
    if (buffered > WS_SOFT_BUFFER_LIMIT) {
      if (replaceable && eventType) {
        // Keep ONLY the newest snapshot for this event type — zero stale backlog
        meta.pendingByType.set(eventType, frameBuf);
        attachWsDrain(socket, meta);
        return;
      }
      if (buffered > WS_DISCRETE_BUFFER_LIMIT) {
        return;
      }
    }
    if (!socket.write(frameBuf)) {
      attachWsDrain(socket, meta);
    }
  } catch {
    dropWsClient(socket, true);
  }
}

function sendWsFrame(socket, message, opts = {}) {
  if (!socket || socket.destroyed || !socket.writable) {
    dropWsClient(socket, false);
    return;
  }
  sendWsEncoded(socket, encodeWsFrame(message), opts);
}

// Reap dead/half-open remote WebSocket connections automatically
const wsHeartbeatTimer = setInterval(() => {
  if (wsClients.size === 0) return;
  const now = Date.now();
  for (const [socket, meta] of Array.from(wsClients.entries())) {
    if (!socket || socket.destroyed || !socket.writable || (now - meta.lastSeenMs) > WS_DEAD_IDLE_MS) {
      dropWsClient(socket, true);
      continue;
    }
    if ((socket.writableLength || 0) <= WS_SOFT_BUFFER_LIMIT) {
      try { socket.write(WS_PING_FRAME); } catch { dropWsClient(socket, true); }
    }
  }
}, WS_PING_INTERVAL_MS);
if (typeof wsHeartbeatTimer.unref === 'function') wsHeartbeatTimer.unref();

// RFC 6455 Client Frame Unmasker & Action Handler
function handleClientFrame(socket, buf) {
  if (buf.length < 2) return;
  const meta = wsClients.get(socket);
  if (meta) meta.lastSeenMs = Date.now();
  const firstByte = buf[0];
  const secondByte = buf[1];
  const opcode = firstByte & 0x0f;

  // Opcode 0x8: Connection Close Frame
  if (opcode === 0x8) {
    socket.end();
    dropWsClient(socket, false);
    return;
  }
  // Opcode 0x9: Ping Frame -> Respond with Pong (0x8A)
  if (opcode === 0x9) {
    try { socket.write(WS_PONG_FRAME); } catch { dropWsClient(socket, true); }
    return;
  }
  // Opcode 0xA: Pong Frame -> Activity already recorded above
  if (opcode === 0xA) {
    return;
  }
  // Opcode 0x1: Text Frame
  if (opcode === 0x1) {
    const isMasked = Boolean(secondByte & 0x80);
    let payloadLen = secondByte & 0x7f;
    let offset = 2;
    if (payloadLen === 126) {
      if (buf.length < 4) return;
      payloadLen = buf.readUInt16BE(2);
      offset = 4;
    } else if (payloadLen === 127) {
      if (buf.length < 10) return;
      payloadLen = Number(buf.readBigUInt64BE(2));
      offset = 10;
    }
    if (!isMasked || buf.length < offset + 4 + payloadLen) return;
    const mask = buf.subarray(offset, offset + 4);
    offset += 4;
    const maskedData = buf.subarray(offset, offset + payloadLen);
    const unmasked = Buffer.alloc(maskedData.length);
    for (let i = 0; i < maskedData.length; i++) {
      unmasked[i] = maskedData[i] ^ mask[i % 4];
    }
    try {
      const msg = JSON.parse(unmasked.toString('utf8'));
      if (msg.action === 'reset' || msg.action === 'match:reset') {
        const newState = store.reset();
        streamBarriers.clear();
        broadcastState(newState);
        writeLiveStateFiles(newState, true);
      } else if (msg.action === 'team:eliminate') {
        const newState = store.eliminateTeam(msg.payload);
        broadcastState(newState);
        writeLiveStateFiles(newState, true);
      }
    } catch { }
  }
}

function handleWsUpgrade(req, socket, head) {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }

  const acceptKey = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  const responseHeaders = [
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${acceptKey}`,
    '',
    ''
  ].join('\r\n');

  socket.setNoDelay(true);
  if (typeof socket.setKeepAlive === 'function') socket.setKeepAlive(true, 15000);
  socket.write(responseHeaders);

  // Parse optional ?subscribe=leaderboard,tournament,zone,timer,design,elimination
  let channels = null;
  try {
    const parsedUrl = new URL(req.url || '/ws', 'http://localhost');
    const rawSub = (parsedUrl.searchParams.get('subscribe') || '').trim();
    if (rawSub) {
      const list = rawSub.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (list.length > 0 && !list.includes('all')) {
        channels = new Set(list);
      }
    }
  } catch { }

  const meta = {
    channels,
    pendingByType: new Map(),
    drainAttached: false,
    lastSeenMs: Date.now()
  };
  wsClients.set(socket, meta);
  const wants = (ch) => !channels || channels.has(ch);

  // Send initial state immediately ONLY for subscribed channels
  const nowIso = new Date().toISOString();
  if (wants('leaderboard')) {
    sendWsFrame(socket, JSON.stringify({
      type: 'init',
      timestamp: nowIso,
      data: store.getState()
    }), { eventType: 'leaderboard:update', replaceable: true });
  }
  if (wants('tournament')) {
    sendWsFrame(socket, JSON.stringify({
      type: 'tournament:update',
      timestamp: nowIso,
      data: {
        ...tournamentStore.getState(store.teamNameMap),
        availableLogos: listAvailableLogos()
      }
    }), { eventType: 'tournament:update', replaceable: true });
  }
  if (wants('timer')) {
    sendWsFrame(socket, JSON.stringify({
      type: 'timer:update',
      timestamp: nowIso,
      data: computeTimerState()
    }), { eventType: 'timer:update', replaceable: true });
  }
  if (wants('zone')) {
    sendWsFrame(socket, JSON.stringify({
      type: 'zone:update',
      timestamp: nowIso,
      data: computeZoneState()
    }), { eventType: 'zone:update', replaceable: true });
  }
  if (wants('design')) {
    sendWsFrame(socket, JSON.stringify({
      type: 'design:update',
      timestamp: nowIso,
      data: tournamentStore.getState(store.teamNameMap).designTheme
    }), { eventType: 'design:update', replaceable: true });
  }
  if (wants('elimination')) {
    const activeElim = getActiveEliminationState();
    if (activeElim.active) {
      sendWsFrame(socket, JSON.stringify({
        type: 'elimination:notify',
        timestamp: nowIso,
        data: activeElim.active
      }), { eventType: 'elimination:notify', replaceable: false });
    }
    sendWsFrame(socket, JSON.stringify({
      type: 'elimination:queue',
      timestamp: nowIso,
      data: getManualElimQueuePayload()
    }), { eventType: 'elimination:queue', replaceable: true });
  }
  if (wants('kill_leader')) {
    const klPayload = getKillLeaderPayload();
    sendWsFrame(socket, JSON.stringify({
      type: 'kill_leader:state',
      timestamp: nowIso,
      data: klPayload
    }), { eventType: 'kill_leader:state', replaceable: true });
    if (klPayload.active) {
      sendWsFrame(socket, JSON.stringify({
        type: 'kill_leader:notify',
        timestamp: nowIso,
        data: klPayload.active
      }), { eventType: 'kill_leader:notify', replaceable: false });
    }
  }

  socket.on('data', (buf) => {
    try {
      handleClientFrame(socket, buf);
    } catch { }
  });

  socket.on('end', () => dropWsClient(socket, false));
  socket.on('close', () => dropWsClient(socket, false));
  socket.on('error', () => dropWsClient(socket, false));
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json', ...extraHeaders });
  return res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

// Prevent transient socket/pool drops from crashing live broadcast process
process.on('unhandledRejection', (err) => {
  console.warn('[Server UnhandledRejection]', err?.message || err);
});

// HTTP Server
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost:' + PORT}`);
    const fwdPrefix = String(req.headers['x-forwarded-prefix'] || '').replace(/\/+$/, '');
    if (fwdPrefix && url.pathname.startsWith(fwdPrefix + '/')) {
      url.pathname = url.pathname.slice(fwdPrefix.length) || '/';
    } else if (fwdPrefix && url.pathname === fwdPrefix) {
      url.pathname = '/';
    }

    // CORS headers (supports localhost, 127.0.0.1, Tailscale 100.*.*.*, LAN, and OBS Chromium Browser Source)
    const reqOrigin = String(req.headers.origin || '').trim();
    const allowOrigin = reqOrigin && isAllowedCorsOrigin(reqOrigin) ? reqOrigin : '*';
    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
    if (allowOrigin !== '*') {
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Vision-Key, X-Overlay-Key, X-File-Name');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    // -------------------- AUTH ROUTES --------------------
    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const clientIp = getClientIp(req);
      const rate = checkLoginRateLimit(clientIp);
      if (!rate.allowed) {
        return sendJson(
          res,
          429,
          { error: `Too many login attempts. Retry in ${rate.retryAfterSec}s.` },
          { 'Retry-After': String(rate.retryAfterSec) }
        );
      }
      try {
        const { username, password } = await readJsonBody(req);
        const user = await db.getUserByUsername(username);
        if (!user) {
          return sendJson(res, 401, { error: 'Invalid username or password' });
        }
        if (user.is_active !== true) {
          return sendJson(res, 401, { error: 'Account disabled. Contact SUPER_ADMIN.' });
        }
        const validPass = await bcrypt.compare(String(password || ''), user.password_hash);
        if (!validPass) {
          return sendJson(res, 401, { error: 'Invalid username or password' });
        }
        clearLoginRateLimit(clientIp);
        const safeUser = { id: user.id, username: user.username, role: user.role, is_active: user.is_active };
        const token = signAdminToken(safeUser);
        await db.logAdminAudit({
          userId: safeUser.id,
          username: safeUser.username,
          action: 'LOGIN',
          targetTeam: null,
          payload: { ip: clientIp }
        });
        return sendJson(res, 200, { token, user: safeUser, dbMode: db.mode });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/auth/me' && req.method === 'GET') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      return sendJson(res, 200, { user: auth.user, dbMode: db.mode });
    }

    // -------------------- PUBLIC / OVERLAY READ ROUTES --------------------
    // SSE Stream endpoint (supports ?key=<OVERLAY_KEY> or Admin Bearer JWT)
    if (url.pathname === '/api/stream' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      req.socket?.setNoDelay?.(true);
      res.socket?.setNoDelay?.(true);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'Content-Encoding': 'identity',
        'X-Accel-Buffering': 'no'
      });
      res.flushHeaders?.();
      // 2KB comment pad flushes reverse-proxy response buffers (Tailscale/Nginx) immediately
      res.write(`:${' '.repeat(2048)}\n\n`);
      res.write(`data: ${JSON.stringify({ type: 'init', data: store.getState() })}\n\n`);
      res.write(`event: timer\ndata: ${JSON.stringify(computeTimerState())}\n\n`);
      res.write(`event: zone\ndata: ${JSON.stringify(computeZoneState())}\n\n`);
      res.write(`event: design\ndata: ${JSON.stringify(tournamentStore.getState(store.teamNameMap).designTheme)}\n\n`);
      const activeElim = getActiveEliminationState();
      if (activeElim.active) {
        res.write(`event: elimination\ndata: ${JSON.stringify(activeElim.active)}\n\n`);
      }
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    if ((url.pathname === '/api/state' || url.pathname === '/api/match') && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, store.getState());
    }

    if (url.pathname === '/api/elimination/state' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, getActiveEliminationState());
    }

    if (url.pathname === '/api/elimination/queue' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, getManualElimQueuePayload());
    }

    if (url.pathname === '/api/kill-leader/state' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, getKillLeaderPayload());
    }

    if (url.pathname === '/api/leaderboard' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, { leaderboard: store.teams });
    }

    // -------------------- VISION INGEST ROUTES (X-Vision-Key Required) --------------------
    if ((url.pathname === '/api/scoreboard/sync' || url.pathname === '/api/spectator/active') && req.method === 'POST') {
      if (!checkVisionKeyRequest(req)) {
        return sendJson(res, 403, { error: 'Forbidden: Invalid or missing X-Vision-Key header' });
      }
      try {
        const payload = await readJsonBody(req);
        if (url.pathname === '/api/spectator/active' && payload && !payload.hpOnly) {
          payload.hpOnly = true;
        }
        if (payload.resetEpoch !== undefined && payload.resetEpoch !== null && Number(payload.resetEpoch) !== store.resetEpoch) {
          return sendJson(res, 200, {
            status: 'RESET_REQUIRED',
            resetEpoch: store.resetEpoch,
            teamsCount: store.teams.length
          });
        }
        const newState = store.syncScoreboard(payload);
        broadcastState(newState);
        handleVisionEliminationTick(store.consumeNewlyEliminated(), newState, payload);

        sendJson(res, 200, {
          status: 'SYNCED',
          resetEpoch: store.resetEpoch,
          teamsCount: newState.leaderboard.length,
          spectatedTeamName: newState.spectatorTeam?.name || null,
          spectatedColor: newState.spectatorTeam?.colorName || null,
          manualEliminatedColors: Array.from(store.manualEliminatedColors || [])
        });

        writeLiveStateFiles(newState, false);
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    // API: Multi-stream ready barrier so parallel vision engines start frame-0 together
    if (url.pathname === '/api/streams/barrier' && req.method === 'POST') {
      if (!checkVisionKeyRequest(req)) {
        return sendJson(res, 403, { error: 'Forbidden: Invalid or missing X-Vision-Key header' });
      }
      try {
        const payload = await readJsonBody(req);
        const key = String(payload.key || 'default');
        if (payload.reset) {
          streamBarriers.delete(key);
          return sendJson(res, 200, { reset: true, ready: false, arrived: 0 });
        }

        const expected = Math.max(1, Number(payload.expected) || 1);
        const streamId = String(payload.streamId || 'default');
        const now = Date.now();
        let entry = streamBarriers.get(key);
        if (!entry) {
          entry = new Map();
          streamBarriers.set(key, entry);
        }
        for (const [id, ts] of entry.entries()) {
          if (now - ts > 30000) entry.delete(id);
        }
        entry.set(streamId, now);

        return sendJson(res, 200, {
          ready: entry.size >= expected,
          arrived: entry.size,
          expected
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // -------------------- ADMIN LEADERBOARD ACTIONS --------------------
    if (url.pathname === '/api/admin/kill' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const { teamKey, delta } = await readJsonBody(req);
        const result = store.applyKillDelta(teamKey, delta);
        broadcastState(result.state);
        writeLiveStateFiles(result.state, true);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'KILL_DELTA',
          targetTeam: result.teamKey,
          payload: { delta: Number(delta), override: result.override }
        });
        return sendJson(res, 200, { ok: true, teamKey: result.teamKey, override: result.override, state: result.state });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if ((url.pathname === '/api/admin/points' || url.pathname === '/api/admin/placement') && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const isPlacementReq = url.pathname === '/api/admin/placement' || body.placementRank !== undefined;
        if (isPlacementReq) {
          const result = store.setPlacementOverride(body.teamKey, body.placementRank);
          broadcastState(result.state);
          writeLiveStateFiles(result.state, true);
          const scheduleSync = await tournamentStore.syncLiveWinnerFromTeams(result.state.leaderboard, store.teamNameMap);
          if (scheduleSync?.changed) {
            broadcastTournament(scheduleSync.state);
          }
          await db.logAdminAudit({
            userId: auth.user.id,
            username: auth.user.username,
            action: 'PLACEMENT_OVERRIDE',
            targetTeam: result.teamKey,
            payload: { placementRank: body.placementRank ?? null, override: result.override }
          });
          return sendJson(res, 200, {
            ok: true,
            teamKey: result.teamKey,
            override: result.override,
            state: result.state,
            ...(scheduleSync?.changed ? { tournament: scheduleSync.state, updatedFixture: scheduleSync.updatedFixture } : {})
          });
        }
        const { teamKey, delta } = body;
        const result = store.applyPointsDelta(teamKey, delta);
        broadcastState(result.state);
        writeLiveStateFiles(result.state, true);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'POINTS_DELTA',
          targetTeam: result.teamKey,
          payload: { delta: Number(delta), override: result.override }
        });
        return sendJson(res, 200, { ok: true, teamKey: result.teamKey, override: result.override, state: result.state });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/status' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const { teamKey, forceDead } = await readJsonBody(req);
        if (Boolean(forceDead)) {
          // Manual Mark Dead shares the exact same detection/FIFO gate as OpenCV
          const det = onTeamDetected(teamKey, 'manual');
          await db.logAdminAudit({
            userId: auth.user.id,
            username: auth.user.username,
            action: det.matchedQueue ? 'MARK_DEAD_DETECT' : 'FORCE_DEAD',
            targetTeam: det.colorName,
            payload: { forceDead: true, matchedQueue: Boolean(det.matchedQueue), held: Boolean(det.held), override: det.override || null }
          });
          return sendJson(res, 200, {
            ok: true,
            teamKey: det.colorName,
            matchedQueue: Boolean(det.matchedQueue),
            held: Boolean(det.held),
            fired: det.fired || null,
            override: det.override || store.adminOverrides?.[det.colorName] || null,
            state: det.state,
            queueState: det.queueState
          });
        }

        // Resurrect: remove from waiting dead queue & fired guard so it can be re-queued/notified if eliminated again
        const result = store.setTeamStatusOverride(teamKey, false);
        broadcastState(result.state);
        store.consumeNewlyEliminated();
        elimSession.firedColors.delete(result.teamKey);
        elimSession.manualQueue = elimSession.manualQueue.filter(
          (q) => !(q.colorName === result.teamKey && q.resetEpoch === store.resetEpoch)
        );
        const queueState = broadcastEliminationQueue();
        writeLiveStateFiles(result.state, true);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'RESTORE_TEAM',
          targetTeam: result.teamKey,
          payload: { forceDead: false, override: result.override }
        });
        return sendJson(res, 200, { ok: true, teamKey: result.teamKey, override: result.override, state: result.state, queueState });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/clear-overrides' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      const newState = store.clearAdminOverrides();
      broadcastState(newState);
      writeLiveStateFiles(newState, true);
      const scheduleSync = await tournamentStore.syncLiveWinnerFromTeams(newState.leaderboard, store.teamNameMap);
      if (scheduleSync?.changed) {
        broadcastTournament(scheduleSync.state);
      }
      await db.logAdminAudit({
        userId: auth.user.id,
        username: auth.user.username,
        action: 'CLEAR_OVERRIDES',
        targetTeam: null,
        payload: {}
      });
      return sendJson(res, 200, {
        ok: true,
        state: newState,
        ...(scheduleSync?.changed ? { tournament: scheduleSync.state } : {})
      });
    }

    if (url.pathname === '/api/admin/reset-match' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      const newState = store.reset();
      tournamentStore.clearLiveAutoWinner();
      streamBarriers.clear();
      applyTimerAction('reset');
      broadcastTimerState({ action: 'reset' });
      resetZoneSessionAndBroadcast();
      resetEliminationSession();
      broadcastState(newState);
      writeLiveStateFiles(newState, true);
      await db.logAdminAudit({
        userId: auth.user.id,
        username: auth.user.username,
        action: 'RESET_MATCH',
        targetTeam: null,
        payload: { resetEpoch: store.resetEpoch }
      });
      return sendJson(res, 200, { ok: true, resetEpoch: store.resetEpoch, state: newState });
    }

    // API: Manual Dead-Team Elimination Queue (Admin JWT required)
    if (url.pathname === '/api/admin/elimination/queue' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const action = String(body.action || 'toggle').trim().toLowerCase();
        let result = {};
        if (action === 'clear') {
          result = { queueState: clearManualEliminationQueue() };
        } else if (action === 'mode') {
          result = { queueState: setManualElimMode(Boolean(body.manualModeOnly)) };
        } else if (action === 'fire-next' || action === 'dispatch-next') {
          const fired = dispatchNextManualElimination({ force: true, trigger: 'admin-manual' });
          result = { fired, queueState: getManualElimQueuePayload() };
        } else if (action === 'enqueue') {
          result = enqueueManualElimination(body.teamKey || body.colorName);
        } else if (action === 'remove') {
          result = removeManualElimination(body.teamKey || body.colorName);
        } else {
          // toggle
          const team = resolveTeamFromStore(body.teamKey || body.colorName);
          const colKey = team
            ? String(team.colorName || '').trim().toUpperCase()
            : String(body.teamKey || body.colorName || '').trim().toUpperCase();
          const exists = elimSession.manualQueue.some((q) => q.colorName === colKey && q.resetEpoch === store.resetEpoch);
          result = exists ? removeManualElimination(colKey) : enqueueManualElimination(colKey);
        }
        let scheduleSync = null;
        if (result?.state && Array.isArray(result.state.leaderboard)) {
          scheduleSync = await tournamentStore.syncLiveWinnerFromTeams(result.state.leaderboard, store.teamNameMap);
          if (scheduleSync?.changed) {
            broadcastTournament(scheduleSync.state);
          }
        }
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: `ELIM_QUEUE_${action.toUpperCase()}`,
          targetTeam: body.teamKey || body.colorName || null,
          payload: {
            queuedCount: result.queueState?.queuedCount ?? elimSession.manualQueue.length,
            manualModeOnly: elimSession.manualModeOnly,
            assignedPlacementRank: result.assignedPlacementRank ?? null,
            placementAlreadyLocked: Boolean(result.placementAlreadyLocked)
          }
        });
        return sendJson(res, 200, {
          ok: true,
          action,
          ...result,
          ...(scheduleSync?.changed ? { tournament: scheduleSync.state, updatedFixture: scheduleSync.updatedFixture } : {})
        });
      } catch (err) {
        return sendJson(res, err?.statusCode || 400, { error: err.message });
      }
    }

    // API: Manual Kill Leader Notification Trigger (Admin JWT required; live leader stays auto-updated)
    if (url.pathname === '/api/admin/kill-leader/notify' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req).catch(() => ({}));
        const active = triggerKillLeaderNotification(body?.teamKey || null);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'NOTIFY_KILL_LEADER',
          targetTeam: active.colorName,
          payload: { kills: active.kills, name: active.name }
        });
        return sendJson(res, 200, { ok: true, active, killLeader: getKillLeaderPayload() });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/kill-leader/hide' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      hideKillLeaderNotification();
      return sendJson(res, 200, { ok: true, killLeader: getKillLeaderPayload() });
    }

    if (url.pathname === '/api/admin/overlay-key' && req.method === 'GET') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      if (auth.user.role !== 'SUPER_ADMIN') return sendJson(res, 403, { error: 'SUPER_ADMIN role required' });
      return sendJson(res, 200, { overlayKey: getOverlayKey() });
    }

    if (url.pathname === '/api/admin/overlay-key' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      if (auth.user.role !== 'SUPER_ADMIN') return sendJson(res, 403, { error: 'SUPER_ADMIN role required' });
      try {
        const body = await readJsonBody(req);
        const nextKey = String(body.overlayKey ?? '').trim();
        if (nextKey.length > 128) {
          return sendJson(res, 400, { error: 'Overlay key must be 128 characters or fewer' });
        }
        process.env.OVERLAY_KEY = nextKey;
        await db.saveTournamentState('overlay_settings', {
          overlayKey: nextKey,
          updatedBy: auth.user.username,
          updatedAt: new Date().toISOString()
        });

        const envPath = path.join(__dirname, '.env');
        if (!process.env.SKIP_ENV_FILE_WRITE && fs.existsSync(envPath)) {
          try {
            const rawEnv = fs.readFileSync(envPath, 'utf8');
            const escapedLine = `OVERLAY_KEY=${nextKey}`;
            const hasLine = /^OVERLAY_KEY=.*$/m.test(rawEnv);
            const nextEnv = hasLine
              ? rawEnv.replace(/^OVERLAY_KEY=.*$/m, escapedLine)
              : `${rawEnv.replace(/\s*$/, '')}\n${escapedLine}\n`;
            fs.writeFileSync(envPath, nextEnv, 'utf8');
          } catch (err) {
            console.warn('[Server] Could not update OVERLAY_KEY in .env:', err.message);
          }
        }

        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPDATE_OVERLAY_KEY',
          targetTeam: null,
          payload: { enabled: Boolean(nextKey), keyLength: nextKey.length }
        });
        return sendJson(res, 200, { ok: true, overlayKey: nextKey });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // -------------------- SUPER_ADMIN USER & AUDIT ROUTES --------------------
    if (url.pathname === '/api/admin/users' && req.method === 'GET') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      if (auth.user.role !== 'SUPER_ADMIN') return sendJson(res, 403, { error: 'SUPER_ADMIN role required' });
      try {
        const users = await db.listUsers();
        return sendJson(res, 200, { users, dbMode: db.mode });
      } catch (err) {
        return sendJson(res, 500, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/users' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      if (auth.user.role !== 'SUPER_ADMIN') return sendJson(res, 403, { error: 'SUPER_ADMIN role required' });
      try {
        const { username, password, role } = await readJsonBody(req);
        if (!username || !password || String(password).length < 6) {
          return sendJson(res, 400, { error: 'Username and password (min 6 chars) are required' });
        }
        const passwordHash = await bcrypt.hash(String(password), 10);
        const created = await db.createAdminUser({
          username,
          passwordHash,
          role: role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN'
        });
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'CREATE_USER',
          targetTeam: null,
          payload: { createdUserId: created.id, createdUsername: created.username, role: created.role }
        });
        return sendJson(res, 201, { user: created });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname.startsWith('/api/admin/users/') && req.method === 'PATCH') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      if (auth.user.role !== 'SUPER_ADMIN') return sendJson(res, 403, { error: 'SUPER_ADMIN role required' });
      const targetId = Number(url.pathname.slice('/api/admin/users/'.length));
      if (!Number.isFinite(targetId)) return sendJson(res, 400, { error: 'Invalid user ID' });
      if (targetId === auth.user.id) {
        const previewBody = await readJsonBody(req);
        if (previewBody.is_active === false) {
          return sendJson(res, 400, { error: 'Cannot disable your own active SUPER_ADMIN account' });
        }
        try {
          const passwordHash = previewBody.password ? await bcrypt.hash(String(previewBody.password), 10) : undefined;
          const updated = await db.updateAdminUser(targetId, { passwordHash });
          return sendJson(res, 200, { user: updated });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }
      try {
        const body = await readJsonBody(req);
        const passwordHash = body.password && String(body.password).length >= 6
          ? await bcrypt.hash(String(body.password), 10)
          : undefined;
        const updated = await db.updateAdminUser(targetId, {
          ...(typeof body.is_active === 'boolean' ? { is_active: body.is_active } : {}),
          ...(passwordHash ? { passwordHash } : {})
        });
        if (!updated) return sendJson(res, 404, { error: 'User not found' });
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: typeof body.is_active === 'boolean'
            ? (body.is_active ? 'ENABLE_USER' : 'DISABLE_USER')
            : 'RESET_USER_PASSWORD',
          targetTeam: null,
          payload: { targetUserId: updated.id, targetUsername: updated.username, is_active: updated.is_active }
        });
        return sendJson(res, 200, { user: updated });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/audit' && req.method === 'GET') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const limit = Number(url.searchParams.get('limit') || 50);
        const logs = await db.getRecentAuditLogs(limit);
        return sendJson(res, 200, { logs });
      } catch (err) {
        return sendJson(res, 500, { error: err.message });
      }
    }

    // API: Serve team logo image files referenced by vision-engine/roster_input/ files
    if (url.pathname === '/api/roster/logo' && req.method === 'GET') {
      const target = resolveRosterLogoPath(url.searchParams.get('file'));
      if (!target) {
        return sendJson(res, 404, { error: 'Logo file not found' });
      }
      try {
        return sendCachedImage(req, res, target);
      } catch {
        return sendJson(res, 500, { error: 'Failed to read logo file' });
      }
    }

    // API: Lobby 12-team & player roster mapping (backed by config/team_names.json)
    if ((url.pathname === '/api/roster/colors' || url.pathname === '/api/roster/players' || url.pathname === '/api/color-teams') && req.method === 'GET') {
      return sendJson(res, 200, { teamNames: store.teamNameMap, configPath: 'config/team_names.json' });
    }

    if ((url.pathname === '/api/roster/colors' || url.pathname === '/api/roster/players' || url.pathname === '/api/color-teams') && req.method === 'POST') {
      const hasVision = checkVisionKeyRequest(req) && Boolean(req.headers['x-vision-key']);
      let adminUser = null;
      if (!hasVision) {
        const auth = await authenticateAdminRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
        adminUser = auth.user;
      }
      try {
        const payload = await readJsonBody(req);
        const newState = store.setRosterPlayers(payload);
        saveTeamNamesConfig();
        broadcastState(newState);
        await tournamentStore.markRosterUpdated(store.teamNameMap);
        broadcastTournament(tournamentStore.getState(store.teamNameMap));
        writeLiveStateFiles(newState, true);
        if (adminUser) {
          await db.logAdminAudit({
            userId: adminUser.id,
            username: adminUser.username,
            action: 'UPDATE_TEAM_ROSTERS',
            targetTeam: null,
            payload: { count: Object.keys(store.teamNameMap).length }
          });
        }
        return sendJson(res, 200, { status: 'SAVED', count: Object.keys(store.teamNameMap).length, teamNames: store.teamNameMap });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/roster/import' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const rawName = String(body.filename || 'roster.txt').trim();
        const ext = path.extname(rawName).toLowerCase();
        if (!ROSTER_WATCH_EXTS.has(ext)) {
          return sendJson(res, 400, { error: 'Supported roster file types: .txt, .csv, .tsv, .json, .md' });
        }
        const content = String(body.content || '');
        if (!content.trim()) {
          return sendJson(res, 400, { error: 'Roster file is empty' });
        }
        if (!fs.existsSync(IMPORT_ROSTER_SCRIPT)) {
          return sendJson(res, 500, { error: 'Roster importer script not found' });
        }
        fs.mkdirSync(ROSTER_INPUT_DIR, { recursive: true });
        const baseSafe = path.basename(rawName, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'roster';
        const savedRosterPath = path.join(ROSTER_INPUT_DIR, `${Date.now()}_${baseSafe}${ext}`);
        fs.writeFileSync(savedRosterPath, content, 'utf8');

        const pyBin = process.env.PYTHON || 'python';
        await new Promise((resolve, reject) => {
          execFile(
            pyBin,
            [IMPORT_ROSTER_SCRIPT, savedRosterPath, '--out', TEAM_NAMES_PATH, '--server', ''],
            { windowsHide: true },
            (err, _stdout, stderr) => {
              if (err) {
                reject(new Error(stderr?.trim() || err.message || 'Roster parser failed'));
                return;
              }
              resolve();
            }
          );
        });

        const rawNames = JSON.parse(fs.readFileSync(TEAM_NAMES_PATH, 'utf8'));
        lastTeamNamesMtimeMs = fs.statSync(TEAM_NAMES_PATH).mtimeMs;
        try {
          const st = fs.statSync(savedRosterPath);
          lastRosterInputSig = `${savedRosterPath}|${st.mtimeMs}|${st.size}`;
        } catch { }
        const newState = store.setTeamNameMap(rawNames);
        broadcastState(newState);
        await tournamentStore.markRosterUpdated(store.teamNameMap);
        broadcastTournament(tournamentStore.getState(store.teamNameMap));
        writeLiveStateFiles(newState, true);

        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'IMPORT_ROSTER_FILE',
          targetTeam: null,
          payload: { filename: path.basename(savedRosterPath), count: Object.keys(store.teamNameMap).length }
        });

        return sendJson(res, 200, {
          status: 'IMPORTED',
          filename: path.basename(savedRosterPath),
          count: Object.keys(store.teamNameMap).length,
          teamNames: store.teamNameMap
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // API: Points Format configuration
    if (url.pathname === '/api/points/format' && req.method === 'GET') {
      return sendJson(res, 200, { pointsConfig: store.pointsConfig });
    }

    // API: Manually eliminate (mark dead) a team — requires Admin JWT or Vision key
    if ((url.pathname === '/api/team/eliminate' || url.pathname === '/api/team/dead') && req.method === 'POST') {
      const hasVision = checkVisionKeyRequest(req) && Boolean(req.headers['x-vision-key']);
      let adminUser = null;
      if (!hasVision) {
        const auth = await authenticateAdminRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
        adminUser = auth.user;
      }
      try {
        const payload = await readJsonBody(req);
        const key = payload.colorName || payload.color || payload.team || payload.teamId;
        const colKey = normalizeTeamKey(key);
        const isQueued = Boolean(
          colKey && elimSession.manualQueue.some((q) => q.colorName === colKey && q.resetEpoch === store.resetEpoch)
        );
        if (isQueued) {
          const det = onTeamDetected(colKey, hasVision ? 'opencv' : 'manual');
          if (adminUser) {
            await db.logAdminAudit({
              userId: adminUser.id,
              username: adminUser.username,
              action: 'MARK_DEAD_DETECT',
              targetTeam: colKey,
              payload: { ...payload, matchedQueue: true, held: Boolean(det.held) }
            });
          }
          return sendJson(res, 200, { status: det.held ? 'QUEUED_DETECTED' : 'ELIMINATED', state: det.state, queueState: det.queueState });
        }
        const newState = store.eliminateTeam(payload);
        broadcastState(newState);
        store.consumeNewlyEliminated();
        emitForceDeadElimination(key, payload);
        writeLiveStateFiles(newState, true);
        if (adminUser) {
          await db.logAdminAudit({
            userId: adminUser.id,
            username: adminUser.username,
            action: 'FORCE_DEAD',
            targetTeam: String(payload.colorName || payload.teamId || ''),
            payload
          });
        }
        return sendJson(res, 200, { status: 'ELIMINATED', state: newState });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // API: Reset Match — requires Admin JWT or Vision Key (prevents public Funnel resets)
    if (url.pathname === '/api/match/reset' && req.method === 'POST') {
      const hasVision = checkVisionKeyRequest(req) && Boolean(req.headers['x-vision-key']);
      let adminUser = null;
      if (!hasVision) {
        const auth = await authenticateAdminRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
        adminUser = auth.user;
      }
      const newState = store.reset();
      tournamentStore.clearLiveAutoWinner();
      streamBarriers.clear();
      applyTimerAction('reset');
      broadcastTimerState({ action: 'reset' });
      resetZoneSessionAndBroadcast();
      resetEliminationSession();
      broadcastState(newState);
      writeLiveStateFiles(newState, true);
      if (adminUser) {
        await db.logAdminAudit({
          userId: adminUser.id,
          username: adminUser.username,
          action: 'RESET_MATCH',
          targetTeam: null,
          payload: { resetEpoch: store.resetEpoch }
        });
      }
      return sendJson(res, 200, { success: true, message: 'Match reset', resetEpoch: store.resetEpoch, state: newState });
    }

    function applyTimerAction(action, nowMs = Date.now()) {
      if (action === 'start') {
        if (!timerSession.active || !timerSession.startedAtMs) {
          timerSession.active = true;
          timerSession.startedAtMs = nowMs;
        }
        return 'start';
      }
      if (action === 'reset' || timerSession.active) {
        timerSession.active = false;
        timerSession.startedAtMs = 0;
        return 'reset';
      }
      timerSession.active = true;
      timerSession.startedAtMs = nowMs;
      return 'start';
    }

    function applyZoneAction(action, nowMs = Date.now()) {
      const curSnap = computeZoneState(nowMs);
      if (action === 'start') {
        if (!zoneSession.active || curSnap.phase === 'complete') {
          zoneSession.active = true;
          zoneSession.startedAtMs = nowMs;
          zoneSession.offsetSec = 0;
        }
        return 'start';
      }
      if (action === 'restart') {
        zoneSession.active = true;
        zoneSession.startedAtMs = nowMs;
        zoneSession.offsetSec = 0;
        return 'restart';
      }
      if (action === 'next') {
        if (!zoneSession.active) {
          zoneSession.active = true;
          zoneSession.startedAtMs = nowMs;
          zoneSession.offsetSec = 0;
        } else if (curSnap.phase !== 'complete') {
          zoneSession.offsetSec = (zoneSession.offsetSec || 0) + curSnap.phaseRemainingSec + 0.05;
        }
        return 'next';
      }
      zoneSession.active = false;
      zoneSession.startedAtMs = 0;
      zoneSession.offsetSec = 0;
      return 'reset';
    }

    // API: Display-only Top-Bar Timer control & volatile state catch-up
    if (url.pathname === '/api/timer/state' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, computeTimerState());
    }

    if ((url.pathname === '/api/timer/start' || url.pathname === '/api/timer/reset' || url.pathname === '/api/timer/toggle') && req.method === 'POST') {
      const hasVision = checkVisionKeyRequest(req) && Boolean(req.headers['x-vision-key']);
      let adminUser = null;
      if (!hasVision) {
        const auth = await authenticateAdminRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
        adminUser = auth.user;
      }
      const action = applyTimerAction(url.pathname.split('/').pop());
      const snap = broadcastTimerState({ action });
      if (adminUser) {
        await db.logAdminAudit({
          userId: adminUser.id,
          username: adminUser.username,
          action: `TIMER_${action.toUpperCase()}`,
          targetTeam: null,
          payload: { active: snap.active, startedAtMs: snap.startedAtMs }
        });
      }
      return sendJson(res, 200, { ok: true, action, timer: snap, clients: sseClients.size + wsClients.size });
    }

    // API: Unified Top-Bar Match Timer + Safe Zone HUD synchronized start/stop/toggle
    if ((url.pathname === '/api/hud/start' || url.pathname === '/api/hud/reset' || url.pathname === '/api/hud/stop' || url.pathname === '/api/hud/toggle') && req.method === 'POST') {
      const hasVision = checkVisionKeyRequest(req) && Boolean(req.headers['x-vision-key']);
      let adminUser = null;
      if (!hasVision) {
        const auth = await authenticateAdminRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
        adminUser = auth.user;
      }
      const now = Date.now();
      const rawAction = url.pathname.split('/').pop();
      const curZone = computeZoneState(now);
      const eitherRunning = Boolean(timerSession.active || (zoneSession.active && curZone.phase !== 'complete'));
      const targetAction = (rawAction === 'reset' || rawAction === 'stop')
        ? 'reset'
        : (rawAction === 'start' ? 'start' : (eitherRunning ? 'reset' : 'start'));

      applyTimerAction(targetAction, now);
      applyZoneAction(targetAction, now);
      const timerSnap = broadcastTimerState({ action: targetAction });
      const zoneSnap = broadcastZoneState({ action: targetAction });
      if (adminUser) {
        await db.logAdminAudit({
          userId: adminUser.id,
          username: adminUser.username,
          action: `HUD_${targetAction.toUpperCase()}`,
          targetTeam: null,
          payload: { timerActive: timerSnap.active, zoneActive: zoneSnap.active, phase: zoneSnap.phase }
        });
      }
      return sendJson(res, 200, {
        ok: true,
        action: targetAction,
        timer: timerSnap,
        zone: zoneSnap,
        clients: sseClients.size + wsClients.size
      });
    }

    // API: Safe Zone Phase & Shrinking Alert (GET state + POST start/restart/next/reset)
    if (url.pathname === '/api/zone/state' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, computeZoneState());
    }

    if ((url.pathname === '/api/zone/start' || url.pathname === '/api/zone/restart' || url.pathname === '/api/zone/next' || url.pathname === '/api/zone/reset') && req.method === 'POST') {
      const hasVision = checkVisionKeyRequest(req) && Boolean(req.headers['x-vision-key']);
      let adminUser = null;
      if (!hasVision) {
        const auth = await authenticateAdminRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
        adminUser = auth.user;
      }
      const action = applyZoneAction(url.pathname.split('/').pop());
      const snap = broadcastZoneState({ action });
      if (adminUser) {
        await db.logAdminAudit({
          userId: adminUser.id,
          username: adminUser.username,
          action: `ZONE_${action.toUpperCase()}`,
          targetTeam: null,
          payload: { phase: snap.phase, currentZone: snap.currentZone, totalZones: snap.totalZones }
        });
      }
      return sendJson(res, 200, { ok: true, action, zone: snap, clients: sseClients.size + wsClients.size });
    }

    if (url.pathname === '/api/admin/tournament/details' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateTournamentDetails(body, store.teamNameMap);
        broadcastTournament(nextTournament);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPDATE_TOURNAMENT_DETAILS',
          targetTeam: null,
          payload: {
            name: nextTournament.tournamentDetails?.name,
            totalDays: nextTournament.tournamentDetails?.totalDays,
            currentDay: nextTournament.tournamentDetails?.currentDay,
            groupLabel: nextTournament.tournamentDetails?.groupLabel
          }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/zone/config' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateZoneConfig(body, store.teamNameMap);
        broadcastTournament(nextTournament);
        const zoneSnap = broadcastZoneState({ action: 'config' });
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPDATE_ZONE_CONFIG',
          targetTeam: null,
          payload: { totalZones: nextTournament.zoneConfig?.totalZones }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          zone: zoneSnap,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/overlays/under-map-ad' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateUnderMapAd(body, store.teamNameMap);
        broadcastTournament(nextTournament);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPDATE_UNDER_MAP_AD',
          targetTeam: null,
          payload: {
            companyName: nextTournament.underMapAd?.companyName,
            tournamentName: nextTournament.underMapAd?.tournamentName,
            switchIntervalMs: nextTournament.underMapAd?.switchIntervalMs
          }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/overlays/stream-starts' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateStreamStarts(body, store.teamNameMap);
        broadcastTournament(nextTournament);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPDATE_STREAM_STARTS',
          targetTeam: null,
          payload: {
            action: body?.action || 'save',
            durationSec: nextTournament.streamStarts?.durationSec,
            isRunning: nextTournament.streamStarts?.isRunning,
            videoSource: nextTournament.streamStarts?.videoSource
          }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // -------------------- DESIGN THEME SWITCHER (LIVE ACROSS ALL OVERLAYS) --------------------
    if (url.pathname === '/api/design/themes.css' && req.method === 'GET') {
      const cssPath = path.join(OVERLAYS_DIR, 'design_themes.css');
      if (fs.existsSync(cssPath)) {
        res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(cssPath));
      }
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end('/* design_themes.css not initialized */');
    }

    if (url.pathname === '/api/design/sync.js' && req.method === 'GET') {
      const jsPath = path.join(OVERLAYS_DIR, 'design_sync.js');
      if (fs.existsSync(jsPath)) {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(jsPath));
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end('');
    }

    if (url.pathname === '/api/design' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      const tState = tournamentStore.getState(store.teamNameMap);
      return sendJson(res, 200, {
        designTheme: tState.designTheme,
        presets: DESIGN_PRESETS
      });
    }

    if (url.pathname === '/api/admin/design' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateDesignTheme({ presetId: body.presetId }, store.teamNameMap);
        broadcastTournament(nextTournament);
        broadcastSseEvent('design', nextTournament.designTheme);
        broadcastWsMessage('design:update', nextTournament.designTheme, { channel: 'design', replaceable: true });
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'CHANGE_DESIGN_THEME',
          targetTeam: null,
          payload: { presetId: nextTournament.designTheme?.presetId }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          presets: DESIGN_PRESETS,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // -------------------- TOURNAMENT CUMULATIVE LEADERBOARD, SCHEDULE & MEDIA --------------------
    if (url.pathname === '/api/tournament/state' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, {
        ...tournamentStore.getState(store.teamNameMap),
        availableLogos: listAvailableLogos()
      });
    }

    if (url.pathname === '/api/admin/leaderboard/commit-match' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const liveTeams = Array.isArray(body.teams) && body.teams.length > 0 ? body.teams : store.teams;
        const result = await tournamentStore.commitMatch({
          liveTeams,
          teamNameMap: store.teamNameMap,
          matchNumber: body.matchNumber,
          matchLabel: body.matchLabel,
          applyWinnerToSchedule: body.applyWinnerToSchedule !== false
        });

        if (body.resetLiveMatch) {
          const nextLiveState = store.reset();
          streamBarriers.clear();
          broadcastState(nextLiveState);
          broadcastSseEvent('match_reset', {
            resetEpoch: store.resetEpoch,
            state: nextLiveState
          });
          writeLiveStateFiles(nextLiveState, true);
        }

        broadcastTournament(result.state);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'COMMIT_MATCH',
          targetTeam: result.matchRecord?.winnerColorName || null,
          payload: {
            matchNumber: result.matchRecord?.matchNumber,
            matchLabel: result.matchRecord?.matchLabel,
            winnerName: result.matchRecord?.winnerName,
            resetLiveMatch: Boolean(body.resetLiveMatch)
          }
        });
        return sendJson(res, 200, {
          success: true,
          matchRecord: result.matchRecord,
          updatedFixture: result.updatedFixture,
          ...result.state,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/leaderboard/import-game' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const result = await tournamentStore.importGameStandingsCsv({
          matchNumber: body.matchNumber,
          csvText: body.content,
          filename: body.filename,
          teamNameMap: store.teamNameMap,
          resolveLogoFn: resolveLogoForStandingsRow,
          applyWinnerToSchedule: body.applyWinnerToSchedule !== false
        });

        broadcastTournament(result.state);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'IMPORT_GAME_STANDINGS',
          targetTeam: result.matchRecord?.winnerColorName || null,
          payload: {
            matchNumber: result.matchRecord?.matchNumber,
            filename: body.filename || '',
            importedRows: result.importedRows,
            winnerName: result.matchRecord?.winnerName
          }
        });
        return sendJson(res, 200, {
          success: true,
          importedRows: result.importedRows,
          matchRecord: result.matchRecord,
          updatedFixture: result.updatedFixture,
          ...result.state,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/leaderboard/update' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateLeaderboardMeta(body, store.teamNameMap);
        broadcastTournament(nextTournament);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPDATE_STANDINGS',
          targetTeam: null,
          payload: { hasHeader: Boolean(body.header), hasManualEdits: Boolean(body.cumulativeByColor) }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // -------------------- DESIGN THEME SWITCHER (LIVE ACROSS ALL OVERLAYS) --------------------
    if (url.pathname === '/api/design/themes.css' && req.method === 'GET') {
      const cssPath = path.join(OVERLAYS_DIR, 'design_themes.css');
      if (fs.existsSync(cssPath)) {
        res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(cssPath));
      }
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end('/* design_themes.css not initialized */');
    }

    if (url.pathname === '/api/design/sync.js' && req.method === 'GET') {
      const jsPath = path.join(OVERLAYS_DIR, 'design_sync.js');
      if (fs.existsSync(jsPath)) {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(jsPath));
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end('');
    }

    if (url.pathname === '/api/design' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      const tState = tournamentStore.getState(store.teamNameMap);
      return sendJson(res, 200, {
        designTheme: tState.designTheme,
        presets: DESIGN_PRESETS
      });
    }

    if (url.pathname === '/api/admin/design' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateDesignTheme({ presetId: body.presetId }, store.teamNameMap);
        broadcastTournament(nextTournament);
        broadcastSseEvent('design', nextTournament.designTheme);
        broadcastWsMessage('design:update', nextTournament.designTheme, { channel: 'design', replaceable: true });
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'CHANGE_DESIGN_THEME',
          targetTeam: null,
          payload: { presetId: nextTournament.designTheme?.presetId }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          presets: DESIGN_PRESETS,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/leaderboard/extract-final' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const result = await tournamentStore.extractFinalStandings(
          {
            confirm: body.confirm === true,
            resetAfter: body.resetAfter !== false,
            titleOverride: body.title
          },
          store.teamNameMap
        );
        broadcastTournament(result.state);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'EXTRACT_FINAL_STANDINGS',
          targetTeam: result.extracted?.winnerName || null,
          payload: {
            extractedId: result.extracted?.id,
            gamesBanked: result.extracted?.gamesBanked,
            resetAfter: body.resetAfter !== false
          }
        });
        return sendJson(res, 200, {
          success: true,
          extracted: result.extracted,
          ...result.state,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/schedule' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateSchedule(body, store.teamNameMap);
        broadcastTournament(nextTournament);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPDATE_SCHEDULE',
          targetTeam: null,
          payload: {
            totalMatches: nextTournament.schedule?.totalMatches,
            clipMode: nextTournament.schedule?.highlightConfig?.mode
          }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // -------------------- DESIGN THEME SWITCHER (LIVE ACROSS ALL OVERLAYS) --------------------
    if (url.pathname === '/api/design/themes.css' && req.method === 'GET') {
      const cssPath = path.join(OVERLAYS_DIR, 'design_themes.css');
      if (fs.existsSync(cssPath)) {
        res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(cssPath));
      }
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end('/* design_themes.css not initialized */');
    }

    if (url.pathname === '/api/design/sync.js' && req.method === 'GET') {
      const jsPath = path.join(OVERLAYS_DIR, 'design_sync.js');
      if (fs.existsSync(jsPath)) {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(jsPath));
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end('');
    }

    if (url.pathname === '/api/design' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      const tState = tournamentStore.getState(store.teamNameMap);
      return sendJson(res, 200, {
        designTheme: tState.designTheme,
        presets: DESIGN_PRESETS
      });
    }

    if (url.pathname === '/api/admin/design' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const nextTournament = await tournamentStore.updateDesignTheme({ presetId: body.presetId }, store.teamNameMap);
        broadcastTournament(nextTournament);
        broadcastSseEvent('design', nextTournament.designTheme);
        broadcastWsMessage('design:update', nextTournament.designTheme, { channel: 'design', replaceable: true });
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'CHANGE_DESIGN_THEME',
          targetTeam: null,
          payload: { presetId: nextTournament.designTheme?.presetId }
        });
        return sendJson(res, 200, {
          success: true,
          ...nextTournament,
          presets: DESIGN_PRESETS,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/admin/schedule/apply-winner' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      try {
        const body = await readJsonBody(req);
        const result = await tournamentStore.applyWinnerToFixture(body, store.teamNameMap);
        broadcastTournament(result.state);
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'APPLY_MATCH_WINNER',
          targetTeam: result.updatedFixture?.winnerName || null,
          payload: { matchNumber: body.matchNumber, winnerTeamKey: body.winnerTeamKey }
        });
        return sendJson(res, 200, {
          success: true,
          updatedFixture: result.updatedFixture,
          ...result.state,
          availableLogos: listAvailableLogos()
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/media/upload' && req.method === 'POST') {
      const auth = await authenticateAdminRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { error: auth.error });
      const rawName = decodeURIComponent(String(req.headers['x-file-name'] || url.searchParams.get('filename') || 'clip.mp4'));
      const ext = path.extname(rawName).toLowerCase() || '.mp4';
      if (!ALLOWED_MEDIA_EXTS.has(ext)) {
        return sendJson(res, 400, { error: `Unsupported media file extension: ${ext}` });
      }
      const maxBytes = 150 * 1024 * 1024;
      const baseName = path.basename(rawName, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'media';
      const isImageUpload = IMAGE_UPLOAD_EXTS.has(ext);
      // Overwrite images by clean name to prevent duplicate pileup; keep videos timestamped for active Range streams
      const savedName = isImageUpload ? `${baseName}${ext}` : `${Date.now()}_${baseName}${ext}`;
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const destPath = path.join(UPLOADS_DIR, savedName);

      try {
        await new Promise((resolve, reject) => {
          let total = 0;
          let failed = false;
          const ws = fs.createWriteStream(destPath);
          req.on('data', (chunk) => {
            total += chunk.length;
            if (total > maxBytes) {
              failed = true;
              ws.destroy();
              req.destroy();
              try { fs.unlinkSync(destPath); } catch { }
              reject(new Error('File exceeds 150 MB limit'));
              return;
            }
            ws.write(chunk);
          });
          req.on('end', () => {
            if (!failed) {
              ws.end(() => resolve());
            }
          });
          req.on('error', (err) => {
            ws.destroy();
            try { fs.unlinkSync(destPath); } catch { }
            reject(err);
          });
        });

        const stats = fs.statSync(destPath);
        if (isImageUpload) imageBufferCache.delete(destPath);
        const fileUrl = isImageUpload
          ? `/uploads/${encodeURIComponent(savedName)}?v=${Math.floor(stats.mtimeMs)}`
          : `/uploads/${encodeURIComponent(savedName)}`;
        await db.logAdminAudit({
          userId: auth.user.id,
          username: auth.user.username,
          action: 'UPLOAD_MEDIA',
          targetTeam: null,
          payload: { filename: savedName, size: stats.size }
        });
        return sendJson(res, 201, {
          success: true,
          url: fileUrl,
          filename: savedName,
          size: stats.size,
          mimeType: MIME_TYPES[ext] || 'application/octet-stream'
        });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname.startsWith('/uploads/') && req.method === 'GET') {
      const rel = decodeURIComponent(url.pathname.slice('/uploads/'.length));
      const resolved = path.resolve(UPLOADS_DIR, rel);
      const relCheck = path.relative(UPLOADS_DIR, resolved);
      if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
        return sendJson(res, 403, { error: 'Forbidden' });
      }
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        const ext = path.extname(resolved).toLowerCase();
        if (IMAGE_UPLOAD_EXTS.has(ext)) {
          return sendCachedImage(req, res, resolved);
        }
        return serveMediaWithRange(req, res, resolved);
      }
      return sendJson(res, 404, { error: 'Uploaded media not found' });
    }

    // Weapon PNG stem list for instant overlay preloading
    if (url.pathname === '/api/weapons/list' && req.method === 'GET') {
      return sendJson(res, 200, { weapons: listWeaponPngStems() });
    }

    // Background lobby theme music stream (supports HTTP byte-range seeking/looping)
    if (url.pathname === '/api/audio/lobby-theme.mp3' && req.method === 'GET') {
      if (fs.existsSync(LOBBY_BGM_PATH) && fs.statSync(LOBBY_BGM_PATH).isFile()) {
        return serveMediaWithRange(req, res, LOBBY_BGM_PATH);
      }
      return sendJson(res, 404, { error: 'Lobby audio asset not found' });
    }

    // Health & Network Discovery endpoints
    if (url.pathname === '/health') {
      const netInfo = detectNetworkInfo();
      return sendJson(res, 200, { status: 'ONLINE', port: PORT, dbMode: db.mode, ...netInfo });
    }

    if (url.pathname === '/api/network-info' && req.method === 'GET') {
      if (!(await checkReadAccess(req, url))) {
        return sendJson(res, 401, { error: 'Valid overlay key or admin auth required' });
      }
      return sendJson(res, 200, detectNetworkInfo());
    }

    // Serve static HTML overlays (e.g. /overlays/topbar.html for OBS Browser Source)
    if (url.pathname.startsWith('/overlays/') && req.method === 'GET') {
      const rel = url.pathname.slice('/overlays/'.length).replace(/\/+$/, '');
      const resolved = path.resolve(OVERLAYS_DIR, rel);
      const relCheck = path.relative(OVERLAYS_DIR, resolved);
      if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Forbidden' }));
      }
      if (rel.startsWith('weapons/')) {
        const weaponFile = (fs.existsSync(resolved) && fs.statSync(resolved).isFile())
          ? resolved
          : resolveWeaponPngAsset(rel.slice('weapons/'.length));
        if (weaponFile && fs.existsSync(weaponFile)) {
          res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
          return res.end(readWeaponPngBufferCached(weaponFile));
        }
      }
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache'
        });
        return res.end(fs.readFileSync(resolved));
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Overlay not found' }));
    }

    // Serve built Health Bar & Top-4 UIs alongside Leaderboard & Top-Bar on single port 3001
    if (url.pathname === '/healthbar' || url.pathname === '/top4') {
      const targetPrefix = fwdPrefix ? `${fwdPrefix}${url.pathname}/` : `${url.pathname}/`;
      res.writeHead(302, { Location: `${targetPrefix}${url.search || ''}` });
      return res.end();
    }
    if (url.pathname.startsWith('/healthbar/') && req.method === 'GET') {
      if (tryServeSpaDir(res, HEALTHBAR_DIST_PATH, url.pathname.slice('/healthbar/'.length))) return;
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Health Bar UI dist missing; run npm --prefix frontend_team_table run build' }));
    }
    if (url.pathname.startsWith('/top4/') && req.method === 'GET') {
      if (tryServeSpaDir(res, TOP4_DIST_PATH, url.pathname.slice('/top4/'.length))) return;
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Top-4 UI dist missing; run npm --prefix frontend_4player_roster run build' }));
    }

    // Serve Frontend UI (SPA from frontend/dist)
    if (tryServeSpaDir(res, DIST_PATH, url.pathname === '/' ? 'index.html' : url.pathname)) {
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Endpoint not found' }));
  } catch (err) {
    console.error('[HTTP Request Error]', err?.message || err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal server error' });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

// Handle WebSocket Upgrades (enforce OVERLAY_KEY or Admin JWT if OVERLAY_KEY is configured)
server.on('upgrade', async (req, socket, head) => {
  try {
    const wsUrl = new URL(req.url, `http://${req.headers.host || 'localhost:' + PORT}`);
    if (!(await checkReadAccess(req, wsUrl))) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
  } catch { }
  handleWsUpgrade(req, socket, head);
});

const teamNamesWatchTimer = setInterval(() => {
  syncRosterInputFolderIfChanged(false);
  reloadTeamNamesIfChanged(false);
  syncPointsFormatIfChanged(false);
}, 1500);
if (typeof teamNamesWatchTimer.unref === 'function') teamNamesWatchTimer.unref();

// Keep WS/SSE connections alive across Tailscale proxies & NAT idle timeouts
const streamHeartbeatTimer = setInterval(() => {
  for (const res of Array.from(sseClients)) {
    try {
      res.write(': ping\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
  broadcastWsMessage('ping', { serverNowMs: Date.now() });
}, 15000);
if (typeof streamHeartbeatTimer.unref === 'function') streamHeartbeatTimer.unref();

function getNewestMtimeMs(targetPath) {
  let maxMs = 0;
  try {
    if (!fs.existsSync(targetPath)) return 0;
    const st = fs.statSync(targetPath);
    if (!st.isDirectory()) return st.mtimeMs || 0;
    for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      const full = path.join(targetPath, entry.name);
      if (entry.isDirectory()) {
        const subMax = getNewestMtimeMs(full);
        if (subMax > maxMs) maxMs = subMax;
      } else {
        const fst = fs.statSync(full);
        if ((fst.mtimeMs || 0) > maxMs) maxMs = fst.mtimeMs || 0;
      }
    }
  } catch { }
  return maxMs;
}

function ensureFrontendBuilds() {
  if (process.env.SKIP_AUTO_BUILD === '1') return;
  const apps = [
    { name: 'frontend', dir: path.join(PROJECT_ROOT_DIR, 'frontend') },
    { name: 'frontend_team_table', dir: path.join(PROJECT_ROOT_DIR, 'frontend_team_table') },
    { name: 'frontend_4player_roster', dir: path.join(PROJECT_ROOT_DIR, 'frontend_4player_roster') }
  ];
  for (const app of apps) {
    const pkgJson = path.join(app.dir, 'package.json');
    const nodeModules = path.join(app.dir, 'node_modules');
    if (!fs.existsSync(pkgJson) || !fs.existsSync(nodeModules)) continue;
    const distIndex = path.join(app.dir, 'dist', 'index.html');
    const distMtime = fs.existsSync(distIndex) ? (fs.statSync(distIndex).mtimeMs || 0) : 0;
    const srcMtime = Math.max(
      getNewestMtimeMs(path.join(app.dir, 'src')),
      getNewestMtimeMs(path.join(app.dir, 'index.html'))
    );
    if (distMtime > 0 && srcMtime <= distMtime) continue;
    console.log(`[AutoBuild] ${app.name}/src is newer than ${app.name}/dist — rebuilding...`);
    const res = process.platform === 'win32'
      ? spawnSync('npm run build', { cwd: app.dir, stdio: 'inherit', shell: true })
      : spawnSync('npm', ['run', 'build'], { cwd: app.dir, stdio: 'inherit' });
    if (res.status !== 0) {
      console.warn(`[AutoBuild] Failed to rebuild ${app.name} (exit ${res.status}). Serving existing dist if present.`);
    }
  }
}

async function startServer() {
  ensureFrontendBuilds();
  try {
    await db.init();
    if (!process.env.SKIP_DB_OVERLAY_KEY_LOAD) {
      const savedOverlaySettings = await db.getTournamentState('overlay_settings');
      if (savedOverlaySettings && typeof savedOverlaySettings.overlayKey === 'string') {
        process.env.OVERLAY_KEY = savedOverlaySettings.overlayKey.trim();
      }
    }
    await tournamentStore.init(db, store.teamNameMap);
  } catch (err) {
    console.error('[DB Fatal Startup Error]', err.message);
    process.exit(1);
  }

  server.listen(PORT, '0.0.0.0', () => {
    writeLiveStateFiles(store.getState(), true);
    const keySuffix = process.env.OVERLAY_KEY ? `&key=${encodeURIComponent(process.env.OVERLAY_KEY)}` : '';
    const keyQuery = process.env.OVERLAY_KEY ? `?key=${encodeURIComponent(process.env.OVERLAY_KEY)}` : '';
    console.log(`====================================================`);
    console.log(` Free Fire Live Leaderboard Server (${db.mode})`);
    console.log(` Port:            ${PORT}`);
    console.log(` Dashboard:       http://localhost:${PORT}/${keyQuery}`);
    console.log(` Kill Leaderboard: http://localhost:${PORT}/?obs=1${keySuffix}`);
    console.log(` Final Standing:  http://localhost:${PORT}/?view=final${keySuffix}`);
    console.log(` Game Standing:   http://localhost:${PORT}/?view=game${keySuffix}`);
    console.log(` OBS Schedule:    http://localhost:${PORT}/?view=schedule${keySuffix}`);
    console.log(` Stream Starts:   http://localhost:${PORT}/?view=starting${keySuffix}`);
    console.log(` Casters Desk:    http://localhost:${PORT}/?view=casters${keySuffix}`);
    console.log(` All Teams:       http://localhost:${PORT}/?view=teams${keySuffix}`);
    console.log(` Map & Game Feed: http://localhost:${PORT}/?view=split${keySuffix}`);
    console.log(` Admin Console:   http://localhost:${PORT}/admin`);
    console.log(` Health Bar HUD:  http://localhost:${PORT}/healthbar/${keyQuery}`);
    console.log(` Top-4 HUD:       http://localhost:${PORT}/top4/${keyQuery}`);
    console.log(` Top-Bar HUD:     http://localhost:${PORT}/overlays/topbar.html${keyQuery}`);
    console.log(` Active Player:   http://localhost:${PORT}/overlays/active_player.html${keyQuery}`);
    console.log(` Under-Map Ad:    http://localhost:${PORT}/overlays/under_map_ad.html${keyQuery}`);
    console.log(` Safe Zone HUD:   http://localhost:${PORT}/overlays/zone_status.html${keyQuery}`);
    console.log(` Game Badge:      http://localhost:${PORT}/overlays/game_badge.html${keyQuery}`);
    console.log(` Team Eliminated: http://localhost:${PORT}/overlays/team_eliminated.html${keyQuery}`);
    console.log(` Scoreboard Sync: POST http://localhost:${PORT}/api/scoreboard/sync (X-Vision-Key)`);
    console.log(` WebSocket:       ws://localhost:${PORT}${keyQuery}`);
    const netInfo = detectNetworkInfo();
    if (netInfo.tailscaleIp) {
      const wanBase = `http://${netInfo.tailscaleIp}:${PORT}`;
      console.log(` [TAILSCALE] Share Base:  ${wanBase}${netInfo.tailscaleOnline ? ' (ONLINE)' : ' (STOPPED - open Tailscale app to connect)'}`);
      console.log(`   Admin WAN:     ${wanBase}/admin`);
      console.log(`   Leaderboard:   ${wanBase}/?obs=1${keySuffix}`);
      console.log(`   Final/Game:    ${wanBase}/?view=final${keySuffix}  |  ${wanBase}/?view=game${keySuffix}`);
      console.log(`   OBS Schedule:  ${wanBase}/?view=schedule${keySuffix}`);
      console.log(`   Stream Starts: ${wanBase}/?view=starting${keySuffix}`);
      console.log(`   Casters Desk:  ${wanBase}/?view=casters${keySuffix}`);
      console.log(`   All Teams:     ${wanBase}/?view=teams${keySuffix}`);
      console.log(`   Map & Feed:    ${wanBase}/?view=split${keySuffix}`);
      console.log(`   Health / Top4: ${wanBase}/healthbar/${keyQuery}  |  ${wanBase}/top4/${keyQuery}`);
      console.log(`   Top-Bar/Zone:  ${wanBase}/overlays/topbar.html${keyQuery}  |  ${wanBase}/overlays/zone_status.html${keyQuery}`);
      console.log(`   Player/Ad/G7:  ${wanBase}/overlays/active_player.html${keyQuery}  |  ${wanBase}/overlays/under_map_ad.html${keyQuery}  |  ${wanBase}/overlays/game_badge.html${keyQuery}`);
      console.log(`   Eliminated:    ${wanBase}/overlays/team_eliminated.html${keyQuery}`);
    } else if (netInfo.publicHost) {
      console.log(` [PUBLIC] Share Base:     http://${netInfo.publicHost}:${PORT}`);
    }
    for (const lanIp of netInfo.lanIps) {
      console.log(` [LAN] Share Base:        http://${lanIp}:${PORT}`);
    }
    console.log(`====================================================`);
  });
}

startServer();
