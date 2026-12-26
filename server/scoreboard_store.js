import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_POINTS_CONFIG
} from './points_format.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ADMIN_OVERRIDES_PATH = path.join(__dirname, 'admin_overrides.json');

/**
 * In-Memory Live Scoreboard Store
 * Manages dynamically discovered teams across one or more vision streams,
 * merges them into unified rankings by total match points, and broadcasts state.
 */
const CANONICAL_12_SLOTS = [
  { colorName: 'GRAY', color: '#A49696', defaultName: 'TEAM 1', defaultTag: '1' },
  { colorName: 'COBALT BLUE', color: '#214997', defaultName: 'TEAM 2', defaultTag: '2' },
  { colorName: 'RED', color: '#B90101', defaultName: 'TEAM 3', defaultTag: '3' },
  { colorName: 'PINK', color: '#FD01AD', defaultName: 'TEAM 4', defaultTag: '4' },
  { colorName: 'PURPLE', color: '#7A2AC3', defaultName: 'TEAM 5', defaultTag: '5' },
  { colorName: 'BLUE', color: '#0056FE', defaultName: 'TEAM 6', defaultTag: '6' },
  { colorName: 'CYAN', color: '#109BB6', defaultName: 'TEAM 7', defaultTag: '7' },
  { colorName: 'MINT GREEN', color: '#01D9A0', defaultName: 'TEAM 8', defaultTag: '8' },
  { colorName: 'GREEN', color: '#009D00', defaultName: 'TEAM 9', defaultTag: '9' },
  { colorName: 'YELLOW', color: '#D6D602', defaultName: 'TEAM 10', defaultTag: '10' },
  { colorName: 'ORANGE', color: '#FD6000', defaultName: 'TEAM 11', defaultTag: '11' },
  { colorName: 'BROWN', color: '#946401', defaultName: 'TEAM 12', defaultTag: '12' }
];

const SLOT_INDEX_BY_COLOR = new Map(CANONICAL_12_SLOTS.map((s, idx) => [s.colorName, idx]));

export class ScoreboardStore {
  constructor() {
    this.matchId = 'ffws-live-match';
    this.map = 'BERMUDA';
    this.status = 'WAITING_FOR_FEED';
    this.streams = new Map(); // streamId -> { teams, lastSync, lastSyncMs, spectatorHp }
    this.history = []; // History of sync updates
    this.lastSyncTime = null;
    this.spectatorHp = null;
    this.spectatorTeam = null;
    this.activePlayer = null;
    this.teamNameMap = {};
    this.pointsConfig = {
      ...DEFAULT_POINTS_CONFIG,
      placement: { ...DEFAULT_POINTS_CONFIG.placement }
    };
    this.eliminationPlacementByColor = new Map();
    this.manualEliminatedColors = new Set();
    this.manualEliminatedIds = new Set();
    this.notifiedEliminatedColors = new Set();
    this.pendingEliminations = [];
    this.adminOverrides = this._loadAdminOverrides(); // colorName -> { killDelta, pointsDelta, forceDead }
    for (const [colKey, ov] of Object.entries(this.adminOverrides)) {
      if (ov && ov.forceDead === true) {
        this.manualEliminatedColors.add(colKey);
        this.notifiedEliminatedColors.add(colKey);
      }
    }
    this.resetEpoch = 0;
    this.teams = this._buildDefaultTeams();
    this._recomputeStandings(this.teams);
  }

  _loadAdminOverrides() {
    try {
      if (!fs.existsSync(ADMIN_OVERRIDES_PATH)) return {};
      const parsed = JSON.parse(fs.readFileSync(ADMIN_OVERRIDES_PATH, 'utf8'));
      if (!parsed || typeof parsed !== 'object') return {};
      const clean = {};
      for (const [k, v] of Object.entries(parsed)) {
        const key = String(k || '').trim().toUpperCase();
        if (!key || !v || typeof v !== 'object') continue;
        clean[key] = {
          killDelta: Number(v.killDelta || 0) || 0,
          pointsDelta: Number(v.pointsDelta || 0) || 0,
          ...(Number.isInteger(Number(v.placementRank)) && Number(v.placementRank) >= 1 && Number(v.placementRank) <= 12
            ? { placementRank: Number(v.placementRank) }
            : {}),
          ...(typeof v.forceDead === 'boolean' ? { forceDead: v.forceDead } : {})
        };
      }
      return clean;
    } catch {
      return {};
    }
  }

  _saveAdminOverrides() {
    try {
      fs.writeFileSync(ADMIN_OVERRIDES_PATH, JSON.stringify(this.adminOverrides, null, 2), 'utf8');
    } catch {}
  }

  _buildDefaultTeams() {
    return CANONICAL_12_SLOTS.map((slot, idx) => {
      const resolved = this._resolveTeamIdentity(
        slot.colorName,
        'default',
        slot.defaultName,
        slot.defaultTag
      );
      return {
        id: `team-${slot.colorName.toLowerCase().replace(/\s+/g, '-')}`,
        streamId: 'default',
        name: resolved.name,
        clanTag: resolved.clanTag,
        ...(resolved.logo ? { logo: resolved.logo } : {}),
        rank: idx + 1,
        default_rank: idx + 1,
        color: slot.color,
        colorName: slot.colorName,
        visionKills: 0,
        killDelta: 0,
        kills: 0,
        elims: 0,
        bonusPoints: 0,
        visionAlive: 4,
        alive: 4,
        eliminated: false,
        forceDead: false,
        locked: false,
        isVisible: false,
        totalPlayers: 4,
        hp: 100,
        isSpectated: false,
        players: [1, 2, 3, 4].map((slotNum, pIdx) => ({
          slot: slotNum,
          name: resolved.players[pIdx] || `Player_${slotNum}`,
          kills: 0,
          alive: true,
          hp: 100,
          hpState: 'ALIVE',
          color: 'GREEN',
          hex: '#00E676'
        }))
      };
    });
  }

  reset() {
    this.resetEpoch += 1;
    this.streams.clear();
    this.eliminationPlacementByColor.clear();
    this.manualEliminatedColors.clear();
    this.manualEliminatedIds.clear();
    this.notifiedEliminatedColors.clear();
    this.pendingEliminations = [];
    this.adminOverrides = {};
    this._saveAdminOverrides();
    this.history = [];
    this.status = 'WAITING_FOR_FEED';
    this.lastSyncTime = null;
    this.spectatorHp = null;
    this.spectatorTeam = null;
    this.activePlayer = null;
    this.teams = this._buildDefaultTeams();
    return this._recomputeStandings(this.teams);
  }

  _resolveOverrideKey(teamKey) {
    const colKey = this._resolveColorSlotKey(teamKey) || String(teamKey || '').trim().toUpperCase();
    if (!colKey) throw new Error('Invalid teamKey');
    return colKey;
  }

  applyKillDelta(teamKey, delta) {
    const colKey = this._resolveOverrideKey(teamKey);
    const numDelta = Number(delta);
    if (!Number.isFinite(numDelta) || numDelta === 0) throw new Error('Kill delta must be a non-zero number');
    const cur = this.adminOverrides[colKey] || { killDelta: 0, pointsDelta: 0 };
    const next = { ...cur, killDelta: (Number(cur.killDelta) || 0) + numDelta };
    this.adminOverrides[colKey] = next;
    this._saveAdminOverrides();
    return { teamKey: colKey, override: next, state: this._recomputeStandings(this.teams) };
  }

  applyPointsDelta(teamKey, delta) {
    const colKey = this._resolveOverrideKey(teamKey);
    const numDelta = Number(delta);
    if (!Number.isFinite(numDelta) || numDelta === 0) throw new Error('Points delta must be a non-zero number');
    const cur = this.adminOverrides[colKey] || { killDelta: 0, pointsDelta: 0 };
    const next = { ...cur, pointsDelta: Math.round(((Number(cur.pointsDelta) || 0) + numDelta) * 100) / 100 };
    this.adminOverrides[colKey] = next;
    this._saveAdminOverrides();
    return { teamKey: colKey, override: next, state: this._recomputeStandings(this.teams) };
  }

  setPlacementOverride(teamKey, placementRank) {
    const colKey = this._resolveOverrideKey(teamKey);
    const cur = { ...(this.adminOverrides[colKey] || { killDelta: 0, pointsDelta: 0 }) };
    if (placementRank === null || placementRank === undefined || placementRank === '') {
      delete cur.placementRank;
    } else {
      const rankNum = parseInt(String(placementRank), 10);
      if (!Number.isInteger(rankNum) || rankNum < 1 || rankNum > 12) {
        throw new Error('Placement position must be between 1 and 12');
      }
      for (const [otherKey, otherOv] of Object.entries(this.adminOverrides)) {
        if (otherKey !== colKey && Number(otherOv?.placementRank) === rankNum) {
          throw new Error(`Position #${rankNum} is already assigned to ${otherKey}`);
        }
      }
      cur.placementRank = rankNum;
    }
    this.adminOverrides[colKey] = cur;
    this._saveAdminOverrides();
    return { teamKey: colKey, override: cur, state: this._recomputeStandings(this.teams) };
  }

  setTeamStatusOverride(teamKey, forceDead) {
    const colKey = this._resolveOverrideKey(teamKey);
    const cur = this.adminOverrides[colKey] || { killDelta: 0, pointsDelta: 0 };
    const next = { ...cur, forceDead: Boolean(forceDead) };
    if (forceDead) {
      this.manualEliminatedColors.add(colKey);
    } else {
      this.manualEliminatedColors.delete(colKey);
      this.eliminationPlacementByColor.delete(colKey);
    }
    this.adminOverrides[colKey] = next;
    this._saveAdminOverrides();
    return { teamKey: colKey, override: next, state: this._recomputeStandings(this.teams, { detectEliminations: Boolean(forceDead) }) };
  }

  consumeNewlyEliminated() {
    return this.pendingEliminations.splice(0);
  }

  clearAdminOverrides() {
    this.adminOverrides = {};
    this.manualEliminatedColors.clear();
    this.manualEliminatedIds.clear();
    this.eliminationPlacementByColor.clear();
    this._saveAdminOverrides();
    return this._recomputeStandings(this.teams);
  }

  setPointsConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return this.getState();
    const kp = Number(cfg.killPoints);
    const mode = String(cfg.livePlacement || 'floor').toLowerCase();
    this.pointsConfig = {
      killPoints: Number.isFinite(kp) && kp >= 0 ? kp : DEFAULT_POINTS_CONFIG.killPoints,
      livePlacement: (mode === 'floor' || mode === 'none' || mode === 'rank') ? mode : 'floor',
      placement: {
        ...DEFAULT_POINTS_CONFIG.placement,
        ...(cfg.placement && typeof cfg.placement === 'object' ? cfg.placement : {})
      }
    };
    return this._recomputeStandings(this.teams);
  }

  _normalizePlayerList(rawPlayers) {
    if (!rawPlayers) return [];
    let items = rawPlayers;
    if (typeof items === 'string') {
      items = items.split(/[\n,;|]+/);
    }
    if (!Array.isArray(items)) return [];
    return items
      .map((item) => (item && typeof item === 'object' ? item.name : item))
      .map((name) => String(name || '').trim())
      .filter(Boolean)
      .slice(0, 4);
  }

  _resolveColorSlotKey(ref) {
    if (ref === undefined || ref === null) return null;
    const raw = String(ref).trim();
    if (!raw) return null;
    const upper = raw.toUpperCase();
    if (SLOT_INDEX_BY_COLOR.has(upper)) return upper;

    // Match 1..12 slot number or "TEAM 1".."TEAM 12" or configured team name/tag
    const numMatch = upper.match(/^(?:TEAM\s*)?(\d{1,2})$/);
    if (numMatch) {
      const idx = Number(numMatch[1]) - 1;
      if (idx >= 0 && idx < CANONICAL_12_SLOTS.length) {
        return CANONICAL_12_SLOTS[idx].colorName;
      }
    }
    for (const [k, entry] of Object.entries(this.teamNameMap)) {
      if (entry.name?.toUpperCase() === upper || entry.tag?.toUpperCase() === upper) {
        return k;
      }
    }
    return null;
  }

  _applyRosterNamesToCurrentTeams() {
    for (const team of this.teams) {
      const resolved = this._resolveTeamIdentity(team.colorName, team.streamId, team.name, team.clanTag);
      team.name = resolved.name;
      team.clanTag = resolved.clanTag;
      if (resolved.logo) team.logo = resolved.logo;
      else delete team.logo;
      if (Array.isArray(team.players) && resolved.players.length > 0) {
        team.players.forEach((pl, idx) => {
          const slotIdx = (Number(pl.slot) || idx + 1) - 1;
          if (resolved.players[slotIdx]) pl.name = resolved.players[slotIdx];
        });
      }
    }
    if (this.spectatorTeam) {
      const resolvedSpec = this._resolveTeamIdentity(
        this.spectatorTeam.colorName,
        this.spectatorTeam.streamId || 'default',
        this.spectatorTeam.name,
        this.spectatorTeam.clanTag
      );
      this.spectatorTeam.name = resolvedSpec.name;
      this.spectatorTeam.clanTag = resolvedSpec.clanTag;
      if (resolvedSpec.logo) this.spectatorTeam.logo = resolvedSpec.logo;
      else delete this.spectatorTeam.logo;
      if (Array.isArray(this.spectatorTeam.players) && resolvedSpec.players.length > 0) {
        this.spectatorTeam.players.forEach((pl, idx) => {
          const slotIdx = (Number(pl.slot) || idx + 1) - 1;
          if (resolvedSpec.players[slotIdx]) pl.name = resolvedSpec.players[slotIdx];
        });
      }
    }
  }

  setTeamNameMap(teamNames) {
    if (!teamNames || typeof teamNames !== 'object') return this.getState();
    const next = {};
    for (const [k, v] of Object.entries(teamNames)) {
      const key = String(k).trim().toUpperCase();
      if (v && typeof v === 'object') {
        const players = this._normalizePlayerList(v.players);
        const existing = this.teamNameMap[key];
        const name = v.name ? String(v.name).trim() : (existing?.name || key);
        const tag = v.tag ? String(v.tag).trim().toUpperCase() : existing?.tag;
        const logoRaw = v.logo ?? v.logoUrl ?? v.img ?? v.image;
        const logo = logoRaw !== undefined ? String(logoRaw || '').trim() : existing?.logo;
        next[key] = {
          name,
          ...(tag ? { tag } : {}),
          ...(logo ? { logo } : {}),
          ...(players.length > 0 ? { players } : (existing?.players ? { players: existing.players } : {}))
        };
      } else if (typeof v === 'string' && v.trim()) {
        next[key] = { name: v.trim() };
      }
    }
    this.teamNameMap = next;
    this._applyRosterNamesToCurrentTeams();
    return this.getState();
  }

  setRosterPlayers(payload) {
    if (!payload || typeof payload !== 'object') return this.getState();
    const next = { ...this.teamNameMap };

    const applyEntry = (targetKey, entryObj) => {
      const colKey = this._resolveColorSlotKey(targetKey) || String(targetKey || '').trim().toUpperCase();
      if (!colKey) return;
      const cur = next[colKey] || {};
      const slotMeta = CANONICAL_12_SLOTS.find(s => s.colorName === colKey);
      if (Array.isArray(entryObj) || typeof entryObj === 'string') {
        const players = this._normalizePlayerList(entryObj);
        next[colKey] = {
          name: cur.name || slotMeta?.defaultName || `TEAM ${colKey}`,
          ...(cur.tag || slotMeta?.defaultTag ? { tag: cur.tag || slotMeta?.defaultTag } : {}),
          players
        };
        return;
      }
      if (entryObj && typeof entryObj === 'object') {
        const players = entryObj.players !== undefined ? this._normalizePlayerList(entryObj.players) : (cur.players || []);
        const name = entryObj.name ? String(entryObj.name).trim() : (cur.name || slotMeta?.defaultName || `TEAM ${colKey}`);
        const tag = entryObj.tag ? String(entryObj.tag).trim().toUpperCase() : (cur.tag || slotMeta?.defaultTag);
        const logoRaw = entryObj.logo ?? entryObj.logoUrl ?? entryObj.img ?? entryObj.image;
        const logo = logoRaw !== undefined ? String(logoRaw || '').trim() : cur.logo;
        next[colKey] = {
          name,
          ...(tag ? { tag } : {}),
          ...(logo ? { logo } : {}),
          ...(players.length > 0 ? { players } : {})
        };
      }
    };

    if (payload.team !== undefined || payload.color !== undefined || payload.colorName !== undefined) {
      applyEntry(payload.colorName ?? payload.color ?? payload.team, payload);
    } else if (Array.isArray(payload.rosters || payload.teams)) {
      for (const item of (payload.rosters || payload.teams)) {
        if (item && typeof item === 'object') {
          applyEntry(item.colorName ?? item.color ?? item.team ?? item.slot, item);
        }
      }
    } else {
      const mapObj = payload.teamNames || payload.rosters || payload;
      for (const [k, v] of Object.entries(mapObj)) {
        applyEntry(k, v);
      }
    }

    this.teamNameMap = next;
    this._applyRosterNamesToCurrentTeams();
    return this.getState();
  }

  _resolveTeamIdentity(colorName, streamId, fallbackName, fallbackTag) {
    const colKey = String(colorName || '').trim().toUpperCase();
    const scoped = streamId && streamId !== 'default' ? `${String(streamId).toUpperCase()}:${colKey}` : null;
    const entry = (scoped && this.teamNameMap[scoped]) || this.teamNameMap[colKey];
    if (entry) {
      return {
        name: entry.name,
        clanTag: entry.tag || fallbackTag,
        logo: entry.logo || null,
        players: Array.isArray(entry.players) ? entry.players : []
      };
    }
    return {
      name: fallbackName,
      clanTag: fallbackTag,
      logo: null,
      players: []
    };
  }

  _mapTeam(rawTeam, idx, streamId) {
    const players = Array.isArray(rawTeam.players) ? rawTeam.players : [];
    const computedKills = rawTeam.kills !== undefined
      ? rawTeam.kills
      : players.reduce((sum, p) => sum + (p.kills || 0), 0);
    const rawAlive = rawTeam.alive !== undefined
      ? rawTeam.alive
      : players.filter(p => p.alive !== false).length;
    const isEliminated = Boolean(rawTeam.eliminated) || rawAlive <= 0;
    const computedAlive = isEliminated ? 0 : rawAlive;

    const colorName = String(rawTeam.colorName || 'CYAN').trim().toUpperCase();
    const resolved = this._resolveTeamIdentity(
      colorName,
      streamId,
      rawTeam.name || `TEAM ${colorName || idx + 1}`,
      rawTeam.clanTag || colorName.slice(0, 5).toUpperCase()
    );

    const mappedPlayers = players.map((p, pIdx) => {
      const slotNum = Number(p.slot) || pIdx + 1;
      const isAlive = !isEliminated && p.alive !== false;
      const playerHp = typeof p.hp === 'number' && isAlive ? Math.round(p.hp * 10) / 10 : (isAlive ? 100 : 0);
      const rosterName = resolved.players[slotNum - 1];
      return {
        slot: slotNum,
        name: rosterName || p.name || `Player_${slotNum}`,
        kills: p.kills || 0,
        alive: isAlive,
        hp: playerHp,
        hpState: isAlive ? (p.hp_state || p.state || 'ALIVE') : 'DEAD',
        color: isAlive ? p.color : 'DEAD',
        hex: isAlive ? p.hex : '#555555'
      };
    });

    const teamAvgHp = isEliminated
      ? 0
      : (rawTeam.hp !== undefined
          ? rawTeam.hp
          : (mappedPlayers.length > 0
              ? Math.round(mappedPlayers.reduce((s, p) => s + p.hp, 0) / mappedPlayers.length)
              : 100));

    const rawId = rawTeam.id || `team-${colorName.toLowerCase().replace(/\s+/g, '-') || `team_${idx}`}`;
    const needsStreamPrefix = streamId !== 'default'
      && (!rawTeam.id || rawId.startsWith('team-'))
      && !rawId.startsWith(`${streamId}-`);
    const teamId = needsStreamPrefix ? `${streamId}-${rawId}` : rawId;
    const isManualDead = this.manualEliminatedColors.has(colorName)
      || this.manualEliminatedIds.has(teamId)
      || (rawTeam.id && this.manualEliminatedIds.has(rawTeam.id));
    const finalIsEliminated = isManualDead || isEliminated;
    const finalAlive = isManualDead ? 0 : computedAlive;
    const finalPlayers = isManualDead
      ? mappedPlayers.map((p) => ({ ...p, alive: false, hp: 0, hpState: 'DEAD', color: 'DEAD', hex: '#555555' }))
      : mappedPlayers;

    return {
      id: teamId,
      streamId,
      name: resolved.name,
      clanTag: resolved.clanTag,
      ...(resolved.logo || rawTeam.logo ? { logo: resolved.logo || rawTeam.logo } : {}),
      color: rawTeam.color || '#00E5FF',
      colorName,
      visionKills: computedKills,
      killDelta: 0,
      kills: computedKills,
      elims: computedKills, // For compatibility with existing UI
      bonusPoints: 0,
      visionAlive: finalAlive,
      alive: finalAlive,
      eliminated: finalIsEliminated,
      forceDead: isManualDead,
      locked: Boolean(rawTeam.locked || rawTeam.isVisible !== false || isManualDead),
      ...(isManualDead ? { manualEliminated: true } : {}),
      isVisible: rawTeam.isVisible !== false,
      totalPlayers: finalPlayers.length || 4,
      hp: isManualDead ? 0 : teamAvgHp,
      isSpectated: Boolean(rawTeam.isSpectated),
      players: finalPlayers
    };
  }

  _normalizeName(str) {
    return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  _nameSimilarity(a, b) {
    const rawA = String(a || '').trim().toLowerCase();
    const rawB = String(b || '').trim().toLowerCase();
    if (!rawA || !rawB) return 0;
    if (rawA === rawB) return 1.0;

    const na = this._normalizeName(rawA);
    const nb = this._normalizeName(rawB);
    if (na && nb) {
      if (na === nb) return 0.98;
      if (na.length >= 3 && nb.length >= 3 && (na.includes(nb) || nb.includes(na))) {
        return Math.min(na.length, nb.length) / Math.max(na.length, nb.length) * 0.92;
      }
      // Bigram Dice coefficient for OCR noise tolerance
      if (na.length >= 2 && nb.length >= 2) {
        const bigramsA = new Map();
        for (let i = 0; i < na.length - 1; i++) {
          const bg = na.slice(i, i + 2);
          bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
        }
        let overlap = 0;
        for (let i = 0; i < nb.length - 1; i++) {
          const bg = nb.slice(i, i + 2);
          const cnt = bigramsA.get(bg) || 0;
          if (cnt > 0) {
            overlap++;
            bigramsA.set(bg, cnt - 1);
          }
        }
        return (2 * overlap) / ((na.length - 1) + (nb.length - 1));
      }
    }

    // Fallback for non-ASCII / symbolic names (e.g. Devanagari/Bengali)
    const setA = new Set(rawA.replace(/\s+/g, ''));
    const setB = new Set(rawB.replace(/\s+/g, ''));
    let common = 0;
    for (const ch of setA) if (setB.has(ch)) common++;
    return (2 * common) / Math.max(1, setA.size + setB.size);
  }

  _matchTeamByPlayerNames(spectatedNames) {
    if (!Array.isArray(spectatedNames) || this.teams.length === 0) return null;
    const validQueries = spectatedNames
      .map((n, idx) => ({ idx, text: String(n || '').trim() }))
      .filter(q => q.text.length >= 2);
    if (validQueries.length === 0) return null;

    let bestTeam = null;
    let bestScore = 0;

    for (const team of this.teams) {
      const roster = Array.isArray(team.players) ? team.players : [];
      if (roster.length === 0) continue;

      let totalScore = 0;
      let strongHits = 0;
      for (const q of validQueries) {
        let bestPlayerScore = 0;
        for (let j = 0; j < roster.length; j++) {
          let sim = this._nameSimilarity(q.text, roster[j].name);
          if (j === q.idx && sim > 0.35) sim = Math.min(1.0, sim + 0.08);
          if (sim > bestPlayerScore) bestPlayerScore = sim;
        }
        if (bestPlayerScore >= 0.55) strongHits++;
        totalScore += bestPlayerScore;
      }

      const avgScore = totalScore / validQueries.length;
      if ((strongHits >= 1 && avgScore >= 0.45) || avgScore >= 0.58) {
        if (avgScore > bestScore) {
          bestScore = avgScore;
          bestTeam = team;
        }
      }
    }

    if (!bestTeam) return null;

    // Mark matched team in leaderboard and return a clean spectatorTeam snapshot
    for (const t of this.teams) {
      t.isSpectated = (t.id === bestTeam.id);
    }
    return {
      ...bestTeam,
      isSpectated: true,
      matchConfidence: Math.round(bestScore * 100) / 100
    };
  }

  _shouldAcceptSpectatorHp(incoming) {
    if (!incoming || typeof incoming !== 'object') return false;
    const cur = this.spectatorHp;
    if (!cur || typeof cur !== 'object') return true;
    const sameStream = String(incoming.streamId || '') === String(cur.streamId || '');
    const sameBoot = incoming.bootId !== undefined && cur.bootId !== undefined && incoming.bootId === cur.bootId;
    if (sameStream && sameBoot && Number.isFinite(Number(incoming.seq)) && Number.isFinite(Number(cur.seq))) {
      return Number(incoming.seq) >= Number(cur.seq);
    }
    return true;
  }

  _resolveActivePlayer(rawActive) {
    if (!rawActive || typeof rawActive !== 'object') return null;
    const rawColor = rawActive.teamColor || rawActive.colorName || this.spectatorTeam?.colorName;
    const teamColor = this._resolveColorSlotKey(rawColor)
      || (rawColor ? String(rawColor).trim().toUpperCase() : null);
    const slot = Number(rawActive.slot);
    if (!teamColor || !Number.isInteger(slot) || slot < 1 || slot > 4) return null;

    const matchedTeam = this.teams.find(t => t.colorName === teamColor)
      || (this.spectatorTeam?.colorName === teamColor ? this.spectatorTeam : null);
    const resolvedIdentity = this._resolveTeamIdentity(teamColor, 'default', matchedTeam?.name, matchedTeam?.clanTag);
    const playersList = Array.isArray(matchedTeam?.players) ? matchedTeam.players : [];
    const matchedPl = playersList.find(p => Number(p.slot) === slot) || playersList[slot - 1] || null;

    const hpList = Array.isArray(this.spectatorHp?.players) ? this.spectatorHp.players : [];
    const hpEntry = hpList.find(h => Number(h.slot) === slot) || hpList[slot - 1] || null;
    const rawHpPct = hpEntry && Number.isFinite(Number(hpEntry.hp)) ? Number(hpEntry.hp) : null;
    const hpPct = rawHpPct !== null
      ? Math.max(0, Math.min(100, rawHpPct))
      : (Number.isFinite(Number(rawActive.hpPct))
          ? Math.max(0, Math.min(100, Number(rawActive.hpPct)))
          : (typeof rawActive.hp === 'number'
              ? Math.max(0, Math.min(100, rawActive.hp / 2))
              : (matchedPl?.alive === false ? 0 : 100)));
    const hpVal = Math.max(0, Math.min(200, Math.round(hpPct * 2)));
    const rawState = String(hpEntry?.state || rawActive.state || (hpVal <= 0 ? 'DEAD' : 'ALIVE')).toUpperCase();
    const isRed = rawState !== 'DEAD' && Boolean(hpEntry?.isRed ?? rawActive.isRed ?? (rawState === 'KNOCKED'));
    const state = rawState === 'DEAD' ? 'DEAD' : (isRed ? 'KNOCKED' : rawState);

    const samePrev = this.activePlayer && this.activePlayer.teamColor === teamColor && Number(this.activePlayer.slot) === slot;
    const defaultArmor = state === 'DEAD' ? 0 : 1;
    const clampArmor = (v, prev) => (
      v !== undefined && v !== null
        ? Math.max(0, Math.min(5, Math.round(Number(v) || 0)))
        : (samePrev && typeof prev === 'number' ? prev : defaultArmor)
    );
    const resolvedHelmet = clampArmor(rawActive.helmetLevel ?? rawActive.helmet, this.activePlayer?.helmetLevel);
    const resolvedVest = clampArmor(rawActive.vestLevel ?? rawActive.vest, this.activePlayer?.vestLevel);
    const gunsVal = Array.isArray(rawActive.guns)
      ? rawActive.guns
      : ((rawActive.primaryGun || rawActive.secondaryGun) ? [rawActive.primaryGun || null, rawActive.secondaryGun || null] : null);
    const rawPrimaryWeapon = rawActive.weapons && typeof rawActive.weapons === 'object'
      ? (rawActive.weapons.primary ? String(rawActive.weapons.primary).trim() : null)
      : null;
    const weaponsVal = rawActive.weapons && typeof rawActive.weapons === 'object'
      ? (rawPrimaryWeapon
          ? { primary: rawPrimaryWeapon, secondary: null, activeSlot: 'primary' }
          : (rawActive.weapons.clear ? { primary: null, secondary: null, activeSlot: null } : null))
      : null;
    const charVal = rawActive.character ?? rawActive.characterUrl ?? null;

    return {
      teamColor,
      slot,
      name: matchedPl?.name || resolvedIdentity.players[slot - 1] || rawActive.name || `Player_${slot}`,
      kills: Number(matchedPl?.kills ?? rawActive.kills ?? 0),
      hp: state === 'DEAD' ? 0 : hpVal,
      hpPct: state === 'DEAD' ? 0 : Math.round(hpPct * 10) / 10,
      state,
      isRed,
      helmetLevel: resolvedHelmet,
      vestLevel: resolvedVest,
      ...(weaponsVal ? { weapons: weaponsVal } : (samePrev && this.activePlayer.weapons ? { weapons: this.activePlayer.weapons } : {})),
      ...(gunsVal ? { guns: gunsVal } : (samePrev && this.activePlayer.guns ? { guns: this.activePlayer.guns } : {})),
      ...(charVal ? { character: charVal } : (samePrev && this.activePlayer.character ? { character: this.activePlayer.character } : {}))
    };
  }

  syncScoreboard(payload) {
    if (!payload) {
      return this.getState();
    }

    const streamId = (payload.streamId && String(payload.streamId).trim()) || 'default';
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Fast-path for sub-millisecond Main Stream HP / Knocked / Bottom-Left Badge Color lookup
    if (payload.hpOnly && (payload.spectatorHp || payload.spectatorTeam || payload.spectatorTeamColor || Array.isArray(payload.spectatedPlayerNames))) {
      this.matchId = payload.matchId || this.matchId;
      this.status = 'LIVE';
      this.lastSyncTime = nowIso;
      if (payload.spectatorHp && this._shouldAcceptSpectatorHp(payload.spectatorHp)) {
        this.spectatorHp = payload.spectatorHp;
      }
      if (Array.isArray(payload.spectatedPlayerNames) && payload.spectatedPlayerNames.length > 0) {
        const matched = this._matchTeamByPlayerNames(payload.spectatedPlayerNames);
        if (matched) {
          this.spectatorTeam = matched;
        }
      }
      const rawSpecColor = payload.spectatorTeamColor || payload.spectatorTeam?.colorName;
      if (payload.spectatorTeam || rawSpecColor) {
        const specInput = payload.spectatorTeam || { colorName: rawSpecColor };
        const mappedSpecTeam = this._mapTeam(specInput, 0, streamId);
        // Reconcile against background Leaderboard Worker's 12-team data by canonical colorName
        const matched = this.teams.find(t => t.colorName === mappedSpecTeam.colorName);
        if (matched) {
          for (const t of this.teams) {
            t.isSpectated = (t.id === matched.id);
          }
          const resolvedSpec = this._resolveTeamIdentity(matched.colorName, streamId, matched.name, matched.clanTag);
          const hpPlayers = Array.isArray(payload.spectatorHp?.players) ? payload.spectatorHp.players : [];
          const matchedManualDead = Boolean(matched.manualEliminated || this.manualEliminatedColors.has(matched.colorName));
          const finalPlayers = matched.players.map((mp, idx) => {
            const slotNum = Number(mp.slot) || idx + 1;
            const incomingPl = mappedSpecTeam.players?.find(ip => Number(ip.slot) === slotNum) || mappedSpecTeam.players?.[idx];
            const hpEntry = hpPlayers.find(hpP => Number(hpP.slot) === slotNum) || hpPlayers[slotNum - 1] || hpPlayers[idx];
            const resolvedName = resolvedSpec.players[slotNum - 1] || mp.name || incomingPl?.name || `Player_${slotNum}`;
            // Preserve background Leaderboard Worker's kills; overlay live Main Stream HP bars
            const keepKills = Math.max(mp.kills || 0, incomingPl?.kills || 0);
            if (matchedManualDead) {
              return { ...mp, kills: keepKills, name: resolvedName, alive: false, hp: 0, hpState: 'DEAD', color: 'DEAD', hex: '#555555' };
            }
            const nextAlive = hpEntry ? (hpEntry.state !== 'DEAD' && Number(hpEntry.hp ?? 100) > 0) : mp.alive;
            const nextHp = typeof hpEntry?.hp === 'number' ? hpEntry.hp : mp.hp;
            const nextHpState = hpEntry?.state || mp.hpState || (nextAlive ? 'ALIVE' : 'DEAD');
            return {
              ...mp,
              name: resolvedName,
              kills: keepKills,
              alive: nextAlive,
              hp: nextHp,
              hpState: nextHpState
            };
          });
          this.spectatorTeam = {
            ...matched,
            ...(resolvedSpec.logo || matched.logo || mappedSpecTeam.logo
              ? { logo: resolvedSpec.logo || matched.logo || mappedSpecTeam.logo }
              : {}),
            ...(matchedManualDead ? { alive: 0, eliminated: true, hp: 0, manualEliminated: true } : {}),
            isSpectated: true,
            players: finalPlayers.length > 0 ? finalPlayers : matched.players
          };
        } else {
          this.spectatorTeam = mappedSpecTeam;
        }
      }
      if (payload.activePlayer !== undefined) {
        this.activePlayer = payload.activePlayer ? this._resolveActivePlayer(payload.activePlayer) : null;
      } else if (this.activePlayer && payload.spectatorTeamColor) {
        const nextColor = this._resolveColorSlotKey(payload.spectatorTeamColor) || String(payload.spectatorTeamColor).trim().toUpperCase();
        if (nextColor && nextColor !== this.activePlayer.teamColor) {
          this.activePlayer = null;
        }
      }
      const existingBucket = this.streams.get(streamId);
      if (existingBucket) {
        existingBucket.lastSync = nowIso;
        existingBucket.lastSyncMs = nowMs;
        if (payload.spectatorHp) existingBucket.spectatorHp = payload.spectatorHp;
      }
      return this.getState();
    }

    if (!Array.isArray(payload.teams)) {
      return this.getState();
    }

    this.matchId = payload.matchId || this.matchId;
    this.status = 'LIVE';
    this.lastSyncTime = nowIso;
    if (payload.spectatorHp && this._shouldAcceptSpectatorHp(payload.spectatorHp)) {
      this.spectatorHp = payload.spectatorHp;
    }

    const streamTeams = payload.teams.map((rawTeam, idx) => this._mapTeam(rawTeam, idx, streamId));
    this.streams.set(streamId, {
      teams: streamTeams,
      lastSync: nowIso,
      lastSyncMs: nowMs,
      spectatorHp: payload.spectatorHp || null
    });

    // Seed all 12 canonical slots, preserve previously scanned scrolled squads, then apply newest stream buckets
    const orderedBuckets = Array.from(this.streams.values()).sort((a, b) => a.lastSyncMs - b.lastSyncMs);
    const mergedByKey = new Map();
    for (const defTeam of this._buildDefaultTeams()) {
      mergedByKey.set(defTeam.colorName, defTeam);
    }
    for (const prevTeam of this.teams) {
      const key = prevTeam.colorName || prevTeam.id;
      if (key) mergedByKey.set(key, prevTeam);
    }
    for (const bucket of orderedBuckets) {
      const seenInBucket = new Set();
      for (const team of bucket.teams) {
        const dedupKey = team.colorName || team.id;
        // Never let a sparse duplicate in the same bucket overwrite an already-populated entry
        if (seenInBucket.has(dedupKey)) continue;
        seenInBucket.add(dedupKey);
        const existing = mergedByKey.get(dedupKey);
        const existingLocked = Boolean(existing && existing.locked);
        if (existing && existing.manualEliminated) {
          const lockedVisionKills = team.isVisible
            ? Math.max(existing.visionKills ?? existing.kills ?? 0, team.visionKills ?? team.kills ?? 0)
            : (existing.visionKills ?? existing.kills ?? 0);
          mergedByKey.set(dedupKey, {
            ...existing,
            visionKills: lockedVisionKills,
            visionAlive: 0,
            alive: 0,
            eliminated: true,
            hp: 0,
            manualEliminated: true,
            isVisible: Boolean(team.isVisible),
            ...(team.isVisible ? { _lastVisibleMs: bucket.lastSyncMs } : {})
          });
          continue;
        }
        if (!team.isVisible) {
          // Team is NOT currently detected by OpenCV: lock latest updated data untouched until it reappears
          if (existingLocked) {
            mergedByKey.set(dedupKey, {
              ...existing,
              isVisible: false
            });
          } else if (!existing) {
            mergedByKey.set(dedupKey, team);
          }
          continue;
        }
        if (existingLocked && (existing._lastVisibleMs || 0) > bucket.lastSyncMs) {
          continue;
        }
        if (existing && existing.eliminated && team.eliminated && team.visionKills === 0 && (existing.visionKills ?? 0) > 0) {
          const lockedVisionKills = Math.max(existing.visionKills ?? 0, team.visionKills ?? 0);
          mergedByKey.set(dedupKey, {
            ...existing,
            visionKills: lockedVisionKills,
            visionAlive: 0,
            alive: 0,
            eliminated: true,
            hp: 0,
            isVisible: true,
            _lastVisibleMs: bucket.lastSyncMs
          });
        } else {
          mergedByKey.set(dedupKey, {
            ...team,
            _lastVisibleMs: bucket.lastSyncMs
          });
        }
      }
    }
    return this._recomputeStandings(Array.from(mergedByKey.values()), { detectEliminations: true });
  }

  _recomputeStandings(teamsList, { detectEliminations = false } = {}) {
    const spectatedColor = this.spectatorTeam?.colorName || null;
    const updatedTeams = teamsList.map((t) => {
      const colKey = String(t.colorName || '').trim().toUpperCase();
      const ov = this.adminOverrides[colKey] || {};
      const killDelta = Number(ov.killDelta || 0);
      const bonusPoints = Number(ov.pointsDelta || 0);
      const forceDead = ov.forceDead === true || this.manualEliminatedColors.has(colKey) || Boolean(t.manualEliminated);
      const rawVisionKills = typeof t.visionKills === 'number' ? t.visionKills : Math.max(0, Number(t.kills || 0) - killDelta);
      const finalKills = Math.max(0, rawVisionKills + killDelta);

      const rawVisionAlive = typeof t.visionAlive === 'number' ? t.visionAlive : Number(t.alive ?? 4);
      let nextAlive;
      let nextEliminated;
      let nextPlayers = Array.isArray(t.players) ? t.players.map((p) => ({ ...p })) : [];

      if (forceDead) {
        nextAlive = 0;
        nextEliminated = true;
        nextPlayers = nextPlayers.map((p) => ({
          ...p,
          alive: false,
          hp: 0,
          hpState: 'DEAD',
          color: 'DEAD',
          hex: '#555555'
        }));
      } else if (ov.forceDead === false) {
        // Explicit admin Restore removes dead latch; revive to raw vision alive or at least 1 alive player
        const baseAlive = rawVisionAlive > 0 ? rawVisionAlive : 4;
        nextAlive = baseAlive;
        nextEliminated = false;
        nextPlayers = nextPlayers.map((p, idx) => (
          idx < baseAlive
            ? { ...p, alive: true, hp: p.hp > 0 ? p.hp : 100, hpState: p.hpState === 'DEAD' ? 'ALIVE' : p.hpState }
            : { ...p, alive: false, hp: 0, hpState: 'DEAD' }
        ));
      } else {
        nextEliminated = rawVisionAlive <= 0 || Boolean(t.eliminated);
        nextAlive = nextEliminated ? 0 : rawVisionAlive;
      }

      return {
        ...t,
        visionKills: rawVisionKills,
        killDelta,
        kills: finalKills,
        elims: finalKills,
        bonusPoints,
        visionAlive: rawVisionAlive,
        alive: nextAlive,
        eliminated: nextEliminated,
        forceDead,
        adminOverrides: {
          killDelta,
          pointsDelta: bonusPoints,
          ...(ov.placementRank ? { placementRank: Number(ov.placementRank) } : {}),
          ...(typeof ov.forceDead === 'boolean' ? { forceDead: ov.forceDead } : {})
        },
        hp: nextEliminated ? 0 : t.hp,
        players: nextPlayers
      };
    });

    // Track exact elimination order so dead teams lock their placement points
    for (const t of updatedTeams) {
      if (t.alive > 0 && !t.eliminated) {
        this.eliminationPlacementByColor.delete(t.colorName);
      }
    }
    const aliveList = updatedTeams.filter(t => t.alive > 0 && !t.eliminated);
    const deadList = updatedTeams.filter(t => t.alive <= 0 || t.eliminated);
    const newlyDead = deadList.filter(t => !this.eliminationPlacementByColor.has(t.colorName));
    if (newlyDead.length > 0) {
      newlyDead.sort((a, b) => (a.kills || 0) - (b.kills || 0));
      const usedPlacements = new Set(this.eliminationPlacementByColor.values());
      const openRanks = [];
      for (let r = updatedTeams.length; r > aliveList.length; r--) {
        if (!usedPlacements.has(r)) openRanks.push(r);
      }
      let nextOpenIdx = 0;
      for (const dt of newlyDead) {
        const assigned = openRanks[nextOpenIdx] ?? (aliveList.length + newlyDead.length - nextOpenIdx);
        this.eliminationPlacementByColor.set(dt.colorName, assigned);
        nextOpenIdx += 1;
      }
    }

    const kp = Number(this.pointsConfig?.killPoints ?? 1);
    const plTable = this.pointsConfig?.placement || DEFAULT_PLACEMENT_POINTS;

    updatedTeams.forEach((t) => {
      const colKey = String(t.colorName || '').trim().toUpperCase();
      const forcedPlacementRank = Number(this.adminOverrides[colKey]?.placementRank || 0);
      let placement = null;
      let placementPts = 0;

      // Placement points are strictly manual via Admin dropdown (no automatic rank/floor points)
      if (forcedPlacementRank >= 1 && forcedPlacementRank <= 12) {
        placement = forcedPlacementRank;
        placementPts = Number(plTable[forcedPlacementRank] ?? 0);
      }

      const killPts = Math.round(((t.kills || 0) * kp) * 100) / 100;
      const bonusPts = Number(t.bonusPoints || 0);
      const totalPts = Math.round((killPts + placementPts + bonusPts) * 100) / 100;
      t.placement = placement;
      t.placementPoints = placementPts;
      t.booyahs = (placementPts === 12 || placement === 1) ? 1 : 0;
      t.killPoints = killPts;
      t.points = totalPts;
    });

    // Rank collectively by total points DESC, then final kills DESC, then alive DESC, then canonical slot sequence
    updatedTeams.sort((a, b) => {
      if ((b.points ?? 0) !== (a.points ?? 0)) return (b.points ?? 0) - (a.points ?? 0);
      if ((b.kills ?? 0) !== (a.kills ?? 0)) return (b.kills ?? 0) - (a.kills ?? 0);
      if ((b.alive ?? 0) !== (a.alive ?? 0)) return (b.alive ?? 0) - (a.alive ?? 0);
      const slotA = SLOT_INDEX_BY_COLOR.has(a.colorName) ? SLOT_INDEX_BY_COLOR.get(a.colorName) : 99;
      const slotB = SLOT_INDEX_BY_COLOR.has(b.colorName) ? SLOT_INDEX_BY_COLOR.get(b.colorName) : 99;
      if (slotA !== slotB) return slotA - slotB;
      const colorCmp = a.colorName.localeCompare(b.colorName);
      return colorCmp !== 0 ? colorCmp : a.id.localeCompare(b.id);
    });
    const ranked12 = updatedTeams.slice(0, 12);

    // Assign unified ranking numbers & preserve active spectator highlight
    ranked12.forEach((t, i) => {
      t.rank = i + 1;
      t.default_rank = i + 1;
      if (spectatedColor) {
        t.isSpectated = (t.colorName === spectatedColor);
      }
    });

    if (this.spectatorTeam) {
      const syncedSpec = ranked12.find(t => t.colorName === this.spectatorTeam.colorName);
      if (syncedSpec) {
        const hpPlayers = Array.isArray(this.spectatorHp?.players) ? this.spectatorHp.players : [];
        const syncedPlayers = (Array.isArray(syncedSpec.players) ? syncedSpec.players : []).map((sp, idx) => {
          const prevSpecPl = Array.isArray(this.spectatorTeam.players) ? this.spectatorTeam.players[idx] : null;
          const hpEntry = hpPlayers.find(h => Number(h.slot) === (sp.slot || idx + 1)) || hpPlayers[idx];
          return {
            ...sp,
            hp: typeof hpEntry?.hp === 'number' ? hpEntry.hp : (prevSpecPl?.hp ?? sp.hp),
            hpState: hpEntry?.state || prevSpecPl?.hpState || sp.hpState,
            alive: hpEntry ? (hpEntry.state !== 'DEAD' && Number(hpEntry.hp ?? 100) > 0) : (prevSpecPl?.alive ?? sp.alive)
          };
        });
        this.spectatorTeam = {
          ...this.spectatorTeam,
          name: syncedSpec.name,
          clanTag: syncedSpec.clanTag,
          ...(syncedSpec.logo ? { logo: syncedSpec.logo } : {}),
          kills: syncedSpec.kills,
          elims: syncedSpec.elims,
          alive: syncedSpec.alive,
          eliminated: syncedSpec.eliminated,
          placement: syncedSpec.placement,
          placementPoints: syncedSpec.placementPoints,
          killPoints: syncedSpec.killPoints,
          points: syncedSpec.points,
          players: syncedPlayers.length > 0 ? syncedPlayers : this.spectatorTeam.players
        };
      }
    }

    this.teams = ranked12;
    this.totalKills = this.teams.reduce((sum, t) => sum + t.kills, 0);
    this.squadsAlive = this.teams.filter(t => t.alive > 0 && !t.eliminated).length;
    this.totalPlayersAlive = this.teams.reduce((sum, t) => sum + t.alive, 0);

    if (detectEliminations) {
      const newlyNotifiable = this.teams.filter((t) => {
        const colKey = String(t.colorName || '').trim().toUpperCase();
        return colKey && (t.eliminated || t.alive <= 0) && !this.notifiedEliminatedColors.has(colKey);
      });
      if (newlyNotifiable.length > 0) {
        newlyNotifiable.sort((a, b) => (a.kills || 0) - (b.kills || 0));
        const nowTs = Date.now();
        for (const t of newlyNotifiable) {
          const colKey = String(t.colorName || '').trim().toUpperCase();
          this.notifiedEliminatedColors.add(colKey);
          this.pendingEliminations.push({
            id: `${this.resetEpoch}:${colKey}:${nowTs}`,
            resetEpoch: this.resetEpoch,
            colorName: colKey,
            color: t.color,
            name: t.name,
            clanTag: t.clanTag,
            logo: t.logo || '',
            kills: t.kills || 0,
            alive: 0,
            eliminatedAtMs: nowTs
          });
        }
      }
    }

    if (this.activePlayer) {
      this.activePlayer = this._resolveActivePlayer(this.activePlayer);
    }

    return this.getState();
  }

  eliminateTeam(payload) {
    if (!payload || typeof payload !== 'object') return this.getState();
    const targetId = payload.teamId ?? payload.id;
    const rawColor = payload.colorName ?? payload.color ?? payload.team;
    const targetColor = this._resolveColorSlotKey(rawColor) || (rawColor ? String(rawColor).trim().toUpperCase() : null);

    if (targetColor) {
      this.manualEliminatedColors.add(targetColor);
      const cur = this.adminOverrides[targetColor] || { killDelta: 0, pointsDelta: 0 };
      this.adminOverrides[targetColor] = { ...cur, forceDead: true };
      this._saveAdminOverrides();
    }
    if (targetId) this.manualEliminatedIds.add(targetId);

    const isMatch = (t) => (targetId && t.id === targetId) || (targetColor && t.colorName === targetColor);
    const markDead = (t) => ({
      ...t,
      visionAlive: 0,
      alive: 0,
      eliminated: true,
      forceDead: true,
      hp: 0,
      locked: true,
      manualEliminated: true,
      players: (Array.isArray(t.players) ? t.players : []).map((p) => ({
        ...p,
        alive: false,
        hp: 0,
        hpState: 'DEAD',
        color: 'DEAD',
        hex: '#555555'
      }))
    });

    const updated = this.teams.map((t) => {
      if (isMatch(t)) {
        if (t.colorName) this.manualEliminatedColors.add(t.colorName);
        if (t.id) this.manualEliminatedIds.add(t.id);
        return markDead(t);
      }
      return t;
    });

    for (const bucket of this.streams.values()) {
      if (Array.isArray(bucket.teams)) {
        bucket.teams = bucket.teams.map((t) => (isMatch(t) ? markDead(t) : t));
      }
    }

    if (this.spectatorTeam && isMatch(this.spectatorTeam)) {
      this.spectatorTeam = markDead(this.spectatorTeam);
    }

    return this._recomputeStandings(updated, { detectEliminations: true });
  }

  getState() {
    const nowMs = Date.now();
    const isVisionActive = Boolean(this.lastSyncTime && (nowMs - new Date(this.lastSyncTime).getTime() < 4000));
    const streamStatus = {};
    for (const [id, bucket] of this.streams.entries()) {
      streamStatus[id] = {
        lastSync: bucket.lastSync,
        active: nowMs - bucket.lastSyncMs < 4000,
        teamsCount: bucket.teams.length
      };
    }

    return {
      match: {
        id: this.matchId,
        map: this.map,
        status: this.status,
        resetEpoch: this.resetEpoch,
        lastSync: this.lastSyncTime,
        visionEngineActive: isVisionActive,
        pointsConfig: this.pointsConfig,
        streams: streamStatus,
        spectatorHp: this.spectatorHp,
        spectatorTeam: this.spectatorTeam,
        stats: {
          totalKills: this.totalKills,
          squadsAlive: this.squadsAlive,
          totalSquads: this.teams.length,
          totalPlayersAlive: this.totalPlayersAlive
        }
      },
      leaderboard: this.teams,
      adminOverrides: this.adminOverrides,
      spectatorHp: this.spectatorHp,
      spectatorTeam: this.spectatorTeam,
      activePlayer: this.activePlayer,
      killFeed: [],
      pendingReviews: []
    };
  }
}

