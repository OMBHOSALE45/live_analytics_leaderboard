import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { ScoreboardStore } from './scoreboard_store.js';
import {
  findLatestPointsFormatFile,
  isPointsFormatFilename,
  parsePointsFormatText
} from './points_format.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3001;
const DIST_PATH = path.join(__dirname, '..', 'frontend', 'dist');
const HEALTHBAR_DIST_PATH = path.join(__dirname, '..', 'frontend_team_table', 'dist');
const TOP4_DIST_PATH = path.join(__dirname, '..', 'frontend_4player_roster', 'dist');
const OVERLAYS_DIR = path.join(__dirname, 'overlays');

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
  '.ico': 'image/x-icon'
};

const ALLOWED_LOGO_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);
const ROSTER_INPUT_DIR = path.join(__dirname, '..', 'vision-engine', 'roster_input');
const PROJECT_ROOT_DIR = path.join(__dirname, '..');
const IMPORT_ROSTER_SCRIPT = path.join(__dirname, '..', 'vision-engine', 'import_roster.py');
const ROSTER_WATCH_EXTS = new Set(['.txt', '.csv', '.tsv', '.json', '.md']);

function _findMatchingLogoInDir(candPath) {
  const dir = path.dirname(candPath);
  const targetNorm = path.basename(candPath).replace(/[_\s-]+/g, '').toLowerCase();
  if (!dir || !targetNorm || !fs.existsSync(dir)) return null;
  try {
    for (const fname of fs.readdirSync(dir)) {
      const fExt = path.extname(fname).toLowerCase();
      if (!ALLOWED_LOGO_EXTS.has(fExt)) continue;
      if (fname.replace(/[_\s-]+/g, '').toLowerCase() === targetNorm) {
        const full = path.join(dir, fname);
        if (fs.statSync(full).isFile()) return full;
      }
    }
  } catch {}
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
    } catch {}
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
const wsClients = new Set();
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
        } catch {}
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

function broadcastState(state) {
  const payload = JSON.stringify({
    type: 'leaderboard:update',
    timestamp: new Date().toISOString(),
    data: state
  });

  // Broadcast WebSocket
  for (const client of Array.from(wsClients)) {
    if (!client.destroyed && client.writable) {
      sendWsFrame(client, payload);
    } else {
      wsClients.delete(client);
    }
  }

  // Broadcast SSE
  for (const res of Array.from(sseClients)) {
    try {
      res.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}

// RFC 6455 Minimal WebSocket Implementation
function sendWsFrame(socket, message) {
  try {
    if (!socket || socket.destroyed || !socket.writable) {
      wsClients.delete(socket);
      return;
    }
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

    socket.write(Buffer.concat([header, payload]));
  } catch {
    wsClients.delete(socket);
  }
}

// RFC 6455 Client Frame Unmasker & Action Handler
function handleClientFrame(socket, buf) {
  if (buf.length < 2) return;
  const firstByte = buf[0];
  const secondByte = buf[1];
  const opcode = firstByte & 0x0f;

  // Opcode 0x8: Connection Close Frame
  if (opcode === 0x8) {
    socket.end();
    wsClients.delete(socket);
    return;
  }
  // Opcode 0x9: Ping Frame -> Respond with Pong (0x8A)
  if (opcode === 0x9) {
    socket.write(Buffer.from([0x8A, 0x00]));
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
    } catch {}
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
  socket.write(responseHeaders);
  wsClients.add(socket);

  // Send initial state immediately
  const initState = JSON.stringify({
    type: 'init',
    timestamp: new Date().toISOString(),
    data: store.getState()
  });
  sendWsFrame(socket, initState);

  socket.on('data', (buf) => {
    try {
      handleClientFrame(socket, buf);
    } catch {}
  });

  socket.on('end', () => wsClients.delete(socket));
  socket.on('close', () => wsClients.delete(socket));
  socket.on('error', () => wsClients.delete(socket));
}

// HTTP Server
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost:' + PORT}`);

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // SSE Stream endpoint
  if (url.pathname === '/api/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    res.write(`data: ${JSON.stringify({ type: 'init', data: store.getState() })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  // API: Sync Scoreboard from Python Vision Detector
  if (url.pathname === '/api/scoreboard/sync' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        if (payload.resetEpoch !== undefined && payload.resetEpoch !== null && Number(payload.resetEpoch) !== store.resetEpoch) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({
            status: 'RESET_REQUIRED',
            resetEpoch: store.resetEpoch,
            teamsCount: store.teams.length
          }));
        }
        const newState = store.syncScoreboard(payload);
        broadcastState(newState);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'SYNCED',
          resetEpoch: store.resetEpoch,
          teamsCount: newState.leaderboard.length,
          spectatedTeamName: newState.spectatorTeam?.name || null,
          spectatedColor: newState.spectatorTeam?.colorName || null,
          manualEliminatedColors: Array.from(store.manualEliminatedColors || [])
        }));

        // Async debounced fallback write AFTER WebSocket broadcast & HTTP reply
        writeLiveStateFiles(newState, false);
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // API: Multi-stream ready barrier so parallel vision engines start frame-0 together
  if (url.pathname === '/api/streams/barrier' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const key = String(payload.key || 'default');
        if (payload.reset) {
          streamBarriers.delete(key);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ reset: true, ready: false, arrived: 0 }));
        }

        const expected = Math.max(1, Number(payload.expected) || 1);
        const streamId = String(payload.streamId || 'default');
        const now = Date.now();
        let entry = streamBarriers.get(key);
        if (!entry) {
          entry = new Map();
          streamBarriers.set(key, entry);
        }
        // Drop stale registrations older than 30s so restarted runs never use old check-ins
        for (const [id, ts] of entry.entries()) {
          if (now - ts > 30000) entry.delete(id);
        }
        entry.set(streamId, now);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          ready: entry.size >= expected,
          arrived: entry.size,
          expected
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // API: Serve team logo image files referenced by vision-engine/roster_input/ files
  if (url.pathname === '/api/roster/logo' && req.method === 'GET') {
    const target = resolveRosterLogoPath(url.searchParams.get('file'));
    if (!target) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Logo file not found' }));
    }
    try {
      const data = fs.readFileSync(target);
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      return res.end(data);
    } catch {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Failed to read logo file' }));
    }
  }

  // API: Lobby 12-team & player roster mapping (backed by config/team_names.json)
  if ((url.pathname === '/api/roster/colors' || url.pathname === '/api/roster/players') && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ teamNames: store.teamNameMap, configPath: 'config/team_names.json' }));
  }

  if ((url.pathname === '/api/roster/colors' || url.pathname === '/api/roster/players') && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const newState = store.setRosterPlayers(payload);
        saveTeamNamesConfig();
        broadcastState(newState);
        writeLiveStateFiles(newState, true);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'SAVED', count: Object.keys(store.teamNameMap).length, teamNames: store.teamNameMap }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // API: Get Current Leaderboard
  if (url.pathname === '/api/leaderboard' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ leaderboard: store.teams }));
  }

  // API: Get Match Info & Standings
  if (url.pathname === '/api/match' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(store.getState()));
  }

  // API: Points Format configuration
  if (url.pathname === '/api/points/format' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ pointsConfig: store.pointsConfig }));
  }

  // API: Manually eliminate (mark dead) a team on the leaderboard
  if ((url.pathname === '/api/team/eliminate' || url.pathname === '/api/team/dead') && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const newState = store.eliminateTeam(payload);
        broadcastState(newState);
        writeLiveStateFiles(newState, true);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ELIMINATED', state: newState }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // API: Reset Match
  if (url.pathname === '/api/match/reset' && req.method === 'POST') {
    const newState = store.reset();
    streamBarriers.clear();
    broadcastState(newState);
    writeLiveStateFiles(newState, true);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ success: true, message: 'Match reset', resetEpoch: store.resetEpoch, state: newState }));
  }

  // API: Display-only Top-Bar Timer control (start/reset/toggle via one-shot SSE event, never stored)
  if ((url.pathname === '/api/timer/start' || url.pathname === '/api/timer/reset' || url.pathname === '/api/timer/toggle') && req.method === 'POST') {
    const action = url.pathname.split('/').pop();
    broadcastSseEvent('timer', { action });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, action, clients: sseClients.size }));
  }

  // Health endpoint
  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ONLINE', port: PORT }));
  }

  // Serve static HTML overlays (e.g. /overlays/topbar.html for OBS Browser Source)
  if (url.pathname.startsWith('/overlays/') && req.method === 'GET') {
    const rel = url.pathname.slice('/overlays/'.length);
    const resolved = path.resolve(OVERLAYS_DIR, rel);
    const relCheck = path.relative(OVERLAYS_DIR, resolved);
    if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Forbidden' }));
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
    res.writeHead(302, { Location: `${url.pathname}/${url.search || ''}` });
    return res.end();
  }
  if (url.pathname.startsWith('/healthbar/') && req.method === 'GET') {
    if (tryServeSpaDir(res, HEALTHBAR_DIST_PATH, url.pathname.slice('/healthbar/'.length))) return;
  }
  if (url.pathname.startsWith('/top4/') && req.method === 'GET') {
    if (tryServeSpaDir(res, TOP4_DIST_PATH, url.pathname.slice('/top4/'.length))) return;
  }

  // Serve Frontend UI (SPA from frontend/dist)
  if (tryServeSpaDir(res, DIST_PATH, url.pathname === '/' ? 'index.html' : url.pathname)) {
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
});

// Handle WebSocket Upgrades
server.on('upgrade', (req, socket, head) => {
  handleWsUpgrade(req, socket, head);
});

const teamNamesWatchTimer = setInterval(() => {
  syncRosterInputFolderIfChanged(false);
  reloadTeamNamesIfChanged(false);
  syncPointsFormatIfChanged(false);
}, 1500);
if (typeof teamNamesWatchTimer.unref === 'function') teamNamesWatchTimer.unref();

server.listen(PORT, '0.0.0.0', () => {
  writeLiveStateFiles(store.getState(), true);
  console.log(`====================================================`);
  console.log(` Free Fire Live Leaderboard Server (In-Memory Engine)`);
  console.log(` Port:           ${PORT}`);
  console.log(` Leaderboard:    http://localhost:${PORT}/`);
  console.log(` OBS Overlay:    http://localhost:${PORT}/#/overlay`);
  console.log(` Health Bar HUD: http://localhost:${PORT}/healthbar/`);
  console.log(` Top-4 HUD:      http://localhost:${PORT}/top4/`);
  console.log(` Top-Bar HUD:    http://localhost:${PORT}/overlays/topbar.html`);
  console.log(` Referee Console:http://localhost:${PORT}/#/referee`);
  console.log(` Scoreboard Sync:POST http://localhost:${PORT}/api/scoreboard/sync`);
  console.log(` WebSocket:      ws://localhost:${PORT}`);
  for (const [ifName, ifaces] of Object.entries(os.networkInterfaces())) {
    for (const iface of ifaces || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        const tag = ifName.toLowerCase().includes('tailscale') || iface.address.startsWith('100.')
          ? 'TAILSCALE'
          : 'LAN';
        console.log(` [${tag}] Share Base:  http://${iface.address}:${PORT} (all 4 UIs)`);
      }
    }
  }
  console.log(`====================================================`);
});
