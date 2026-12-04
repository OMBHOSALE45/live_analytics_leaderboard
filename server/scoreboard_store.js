/**
 * In-Memory Live Scoreboard Store
 * Manages dynamically discovered teams across one or more vision streams,
 * merges them into unified rankings by total kills, and broadcasts state.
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
    this.teamNameMap = {};
    this.resetEpoch = 0;
    this.teams = this._buildDefaultTeams();
    this.totalKills = 0;
    this.squadsAlive = this.teams.length;
    this.totalPlayersAlive = this.teams.length * 4;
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
        kills: 0,
        elims: 0,
        alive: 4,
        eliminated: false,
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
    this.history = [];
    this.status = 'WAITING_FOR_FEED';
    this.lastSyncTime = null;
    this.spectatorHp = null;
    this.spectatorTeam = null;
    this.teams = this._buildDefaultTeams();
    this.totalKills = 0;
    this.squadsAlive = this.teams.length;
    this.totalPlayersAlive = this.teams.length * 4;
    return this.getState();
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
          if (resolved.players[idx]) pl.name = resolved.players[idx];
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
          if (resolvedSpec.players[idx]) pl.name = resolvedSpec.players[idx];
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
      const isAlive = !isEliminated && p.alive !== false;
      const playerHp = typeof p.hp === 'number' && isAlive ? Math.round(p.hp * 10) / 10 : (isAlive ? 100 : 0);
      const rosterName = resolved.players[pIdx];
      return {
        slot: p.slot || pIdx + 1,
        name: rosterName || p.name || `Player_${pIdx + 1}`,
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

    return {
      id: teamId,
      streamId,
      name: resolved.name,
      clanTag: resolved.clanTag,
      ...(resolved.logo || rawTeam.logo ? { logo: resolved.logo || rawTeam.logo } : {}),
      color: rawTeam.color || '#00E5FF',
      colorName,
      kills: computedKills,
      elims: computedKills, // For compatibility with existing UI
      alive: computedAlive,
      eliminated: isEliminated,
      locked: Boolean(rawTeam.locked),
      isVisible: rawTeam.isVisible !== false,
      totalPlayers: mappedPlayers.length || 4,
      hp: teamAvgHp,
      isSpectated: Boolean(rawTeam.isSpectated),
      players: mappedPlayers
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

  syncScoreboard(payload) {
    if (!payload) {
      return this.getState();
    }

    const streamId = (payload.streamId && String(payload.streamId).trim()) || 'default';
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Fast-path for sub-millisecond spectator HP / knocked / yellow-eye / player-names lookup
    if (payload.hpOnly && (payload.spectatorHp || payload.spectatorTeam || Array.isArray(payload.spectatedPlayerNames))) {
      this.matchId = payload.matchId || this.matchId;
      this.status = 'LIVE';
      this.lastSyncTime = nowIso;
      if (payload.spectatorHp) {
        this.spectatorHp = payload.spectatorHp;
      }
      if (Array.isArray(payload.spectatedPlayerNames) && payload.spectatedPlayerNames.length > 0) {
        const matched = this._matchTeamByPlayerNames(payload.spectatedPlayerNames);
        if (matched) {
          this.spectatorTeam = matched;
        }
      }
      if (payload.spectatorTeam) {
        const mappedEyeTeam = this._mapTeam(payload.spectatorTeam, 0, streamId);
        // Reconcile against locked 12-team leaderboard entry by canonical colorName
        const matched = this.teams.find(t => t.colorName === mappedEyeTeam.colorName);
        if (matched) {
          for (const t of this.teams) {
            t.isSpectated = (t.id === matched.id);
          }
          const resolvedSpec = this._resolveTeamIdentity(matched.colorName, streamId, matched.name, matched.clanTag);
          // External configured JSON roster names take priority; otherwise keep non-placeholder OCR names
          if (Array.isArray(mappedEyeTeam.players) && Array.isArray(matched.players)) {
            matched.players.forEach((mp, idx) => {
              const cfgName = resolvedSpec.players[idx];
              const ocrName = mappedEyeTeam.players[idx]?.name;
              if (cfgName) {
                mp.name = cfgName;
              } else if (ocrName && !ocrName.startsWith('Player_')) {
                mp.name = ocrName;
              }
            });
          }
          const finalPlayers = matched.players.map((mp, idx) => ({
            ...(mappedEyeTeam.players[idx] || mp),
            name: resolvedSpec.players[idx] || mp.name || `Player_${idx + 1}`
          }));
          this.spectatorTeam = {
            ...matched,
            ...(resolvedSpec.logo || matched.logo || mappedEyeTeam.logo
              ? { logo: resolvedSpec.logo || matched.logo || mappedEyeTeam.logo }
              : {}),
            isSpectated: true,
            players: finalPlayers.length > 0 ? finalPlayers : matched.players
          };
        } else {
          this.spectatorTeam = mappedEyeTeam;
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
    if (payload.spectatorHp) {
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
        if (existing && existing.eliminated && (!team.isVisible || (team.eliminated && team.kills === 0 && existing.kills > 0))) {
          // Lock dead/scrolled-off team stats when scrolled away or momentarily blank
          const lockedKills = Math.max(existing.kills || 0, team.kills || 0);
          mergedByKey.set(dedupKey, {
            ...existing,
            kills: lockedKills,
            elims: lockedKills,
            alive: 0,
            eliminated: true,
            hp: 0
          });
        } else {
          mergedByKey.set(dedupKey, team);
        }
      }
    }
    const spectatedColor = this.spectatorTeam?.colorName || null;
    const updatedTeams = Array.from(mergedByKey.values());

    // Rank collectively: 1st by kills DESC, 2nd by alive DESC, 3rd by canonical 12-team sequence
    updatedTeams.sort((a, b) => {
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (b.alive !== a.alive) return b.alive - a.alive;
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

    this.teams = ranked12;
    this.totalKills = this.teams.reduce((sum, t) => sum + t.kills, 0);
    this.squadsAlive = this.teams.filter(t => t.alive > 0 && !t.eliminated).length;
    this.totalPlayersAlive = this.teams.reduce((sum, t) => sum + t.alive, 0);

    return this.getState();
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
      spectatorHp: this.spectatorHp,
      spectatorTeam: this.spectatorTeam,
      killFeed: [],
      pendingReviews: []
    };
  }
}

