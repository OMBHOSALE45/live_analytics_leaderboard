import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_TOURNAMENT_FILE = path.join(__dirname, 'tournament_state.json');

const CANONICAL_SLOTS = [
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

const DEFAULT_MAPS = ['NEXTERRA', 'KALAHARI', 'PURGATORY', 'SOLARA', 'BERMUDA', 'ALPINE'];

export const DESIGN_PRESETS = [
  {
    id: 'ffws-default',
    name: 'Classic FFWS Broadcast',
    tagline: 'Royal Violet & Tournament Gold (Default)',
    palette: ['#150B28', '#7B4BE5', '#5BE2FF', '#F6C33B'],
    fonts: 'Barlow Condensed / Rajdhani'
  },
  {
    id: 'theme-2-royal-gold',
    name: 'Royal Gold',
    tagline: 'Velvet Crimson, Filigree Gold & Cinzel Serif',
    palette: ['#2C0914', '#8C1D3A', '#E5C158', '#FFF0B3'],
    fonts: 'Cinzel / Inter'
  },
  {
    id: 'theme-4-frost',
    name: 'Frost Ice Crystal',
    tagline: 'Translucent Ice Glass, Crystalline Cyan & Sharp Facets',
    palette: ['#EBF8FF', '#023E8A', '#0096C7', '#48CAE4'],
    fonts: 'Exo 2'
  },
  {
    id: 'theme-8-celestial-amethyst',
    name: 'Celestial Amethyst 3D',
    tagline: 'Sculpted Astral Monolith, Peach-Gold & Glowing Amethyst',
    palette: ['#180E2E', '#7E22CE', '#B366FF', '#F7B267'],
    fonts: 'Cinzel Decorative / Plus Jakarta Sans'
  },
  {
    id: 'theme-ff-old-winterlands',
    name: 'Winterlands Classic',
    tagline: 'Snow-Capped Navy, Festive Crimson Ribbons & Fairy Gold',
    palette: ['#0C1C30', '#D92638', '#6CE5FF', '#FFB703'],
    fonts: 'Oswald / Montserrat'
  },
  {
    id: 'vice-city',
    name: 'Vice City Sunset 3D',
    tagline: 'Leonida Sunset Neon, Flamingo Pink, Ocean Aqua & Miami Skyline',
    palette: ['#1F0A3E', '#FF2E97', '#FF9A44', '#00F5D4'],
    fonts: 'Teko / Bebas Neue / Pacifico'
  },
  {
    id: 'arctic-titanium',
    name: 'Arctic Titanium & Cryo Glass',
    tagline: 'Brushed Chrome Bevels, Cryo Cyan Energy & Frosted Navy Glass',
    palette: ['#0B1628', '#0284C7', '#38BDF8', '#E0F2FE'],
    fonts: 'Exo 2 / Rajdhani'
  },
  {
    id: 'hyper-street',
    name: 'Hyper Street Neo-Tokyo',
    tagline: 'High-Voltage Magenta, Arcade Yellow Cuts & Brutalist Halftone Ink',
    palette: ['#140C29', '#FF2E63', '#FFE600', '#00F5D4'],
    fonts: 'Bungee / Chakra Petch / Teko'
  },
  {
    id: 'obsidian-gold',
    name: 'Imperial Obsidian & Molten Gold',
    tagline: 'Carbon Weave Obsidian, Molten Gold Filigree & Championship Luxury',
    palette: ['#0C0A08', '#B45309', '#F59E0B', '#FEF08A'],
    fonts: 'Cinzel / Teko / Rajdhani'
  },
  {
    id: 'valkyrie-aero',
    name: 'Valkyrie Aero',
    tagline: 'Carbon Micro-Weave, Razor Crimson Aero Slash & Precision Telemetry',
    palette: ['#0A0C12', '#E11D48', '#FF2A4B', '#F8FAFC'],
    fonts: 'Barlow Condensed / Chakra Petch'
  }
];

const VALID_DESIGN_IDS = new Set(DESIGN_PRESETS.map((p) => p.id));

export function buildDefaultZonePhases(totalZones = 7) {
  const count = Math.max(1, Math.min(12, Number(totalZones) || 7));
  const phases = [];
  for (let z = 1; z <= count; z += 1) {
    if (z === 1) phases.push({ zone: z, delaySec: 180, shrinkSec: 60 });
    else if (z === 2) phases.push({ zone: z, delaySec: 150, shrinkSec: 45 });
    else if (z === 3) phases.push({ zone: z, delaySec: 120, shrinkSec: 40 });
    else phases.push({ zone: z, delaySec: 90, shrinkSec: 30 });
  }
  return phases;
}

function buildDefaultUnderMapAd(tournamentTitle = 'FFWS GF2026') {
  return {
    companyName: 'F COMMUNITY',
    companyLogo: '',
    tournamentName: tournamentTitle || 'FFWS GF2026',
    tournamentLogo: '',
    switchIntervalMs: 1500,
    widthPx: 400,
    heightPx: 112,
    bgColor: '#8b1811',
    accentColor: '#ffc680',
    textColor: '#ffffff',
    displayMode: 'rotate',
    customBannerUrl: ''
  };
}

function buildDefaultCumulativeMap(teamNameMap = {}) {
  const map = {};
  CANONICAL_SLOTS.forEach((slot, idx) => {
    const cfg = teamNameMap[slot.colorName] || {};
    map[slot.colorName] = {
      colorName: slot.colorName,
      slotIndex: idx,
      color: slot.color,
      name: cfg.name || slot.defaultName,
      clanTag: cfg.tag || slot.defaultTag,
      logo: cfg.logo || '',
      players: Array.isArray(cfg.players) ? cfg.players.slice(0, 4) : [],
      elimsPts: 0,
      placementPts: 0,
      totalPts: 0,
      booyahs: 0,
      matchesPlayed: 0
    };
  });
  return map;
}

function createFixtureSlot(matchNumber, prev = null) {
  const idx = matchNumber - 1;
  const hour = 13 + Math.floor((idx * 45) / 60);
  const minute = (idx * 45) % 60;
  const defaultTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} GMT +5:30`;
  return {
    id: prev?.id || `game-${matchNumber}`,
    matchNumber,
    label: prev?.label || `GAME ${matchNumber}`,
    mapName: prev?.mapName || DEFAULT_MAPS[idx % DEFAULT_MAPS.length],
    startTime: prev?.startTime || defaultTime,
    mapPhoto: prev?.mapPhoto || '',
    status: prev?.status || (matchNumber === 1 ? 'Next Up' : 'Upcoming'),
    winnerTeamKey: prev?.winnerTeamKey || '',
    winnerName: prev?.winnerName || '',
    winnerTag: prev?.winnerTag || '',
    winnerRegion: prev?.winnerRegion || '',
    winnerLogo: prev?.winnerLogo || ''
  };
}

function buildDefaultState(teamNameMap = {}) {
  const totalMatches = 6;
  const fixtures = [];
  for (let i = 1; i <= totalMatches; i += 1) {
    fixtures.push(createFixtureSlot(i));
  }
  return {
    leaderboard: {
      header: {
        brandTitle: 'FFWS GF2026',
        title: 'GAME STANDINGS',
        subtitle: 'WEEK 2 DAY 3',
        matchLabel: 'GAME 1',
        groupLabel: 'GROUP B&C'
      },
      gamesBanked: 0,
      activeView: 'final',
      lastMatch: null,
      gamesByNumber: {},
      cumulativeByColor: buildDefaultCumulativeMap(teamNameMap),
      matchHistory: [],
      extractedFinals: []
    },
    schedule: {
      header: {
        brand: 'FFWS GF2026',
        title: 'GAME SCHEDULE',
        subtitle: 'KO PHASE 1 | DAY 6 | SESSION 1'
      },
      highlightConfig: {
        mode: 'url', // 'url' | 'youtube' | 'local_file' | 'image' | 'transparent'
        url: '',
        youtubeUrl: '',
        localFileUrl: '',
        localFileName: '',
        imageUrl: '',
        muted: true,
        loop: true
      },
      totalMatches,
      fixtures,
      gameBadge: {
        mode: 'auto', // 'auto' | 'manual'
        gameLabel: 'GAME 1',
        mapName: 'BERMUDA'
      }
    },
    underMapAd: buildDefaultUnderMapAd('FFWS GF2026'),
    zoneConfig: {
      totalZones: 7,
      phases: buildDefaultZonePhases(7)
    },
    designTheme: {
      presetId: 'ffws-default',
      updatedAt: null
    }
  };
}

function sortStandingsRows(rows) {
  return [...rows]
    .sort((a, b) => {
      if ((b.totalPts ?? 0) !== (a.totalPts ?? 0)) return (b.totalPts ?? 0) - (a.totalPts ?? 0);
      if ((b.elimsPts ?? 0) !== (a.elimsPts ?? 0)) return (b.elimsPts ?? 0) - (a.elimsPts ?? 0);
      if ((b.placementPts ?? 0) !== (a.placementPts ?? 0)) return (b.placementPts ?? 0) - (a.placementPts ?? 0);
      if ((b.booyahs ?? 0) !== (a.booyahs ?? 0)) return (b.booyahs ?? 0) - (a.booyahs ?? 0);
      return (a.slotIndex ?? 99) - (b.slotIndex ?? 99);
    })
    .map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export function pickMatchWinnerRow(rows = []) {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) return null;
  return (
    list.find((r) => Number(r?.placementPts ?? r?.placementPoints ?? 0) === 12)
    || list.find((r) => Number(r?.placement) === 1 || Number(r?.booyahs || 0) > 0)
    || list[0]
    || null
  );
}

export class TournamentStore {
  constructor() {
    this.data = buildDefaultState();
    this.db = null;
    this._liveAutoMatchNum = null;
    this._liveAutoPrevState = null;
  }

  async init(db, teamNameMap = {}) {
    this.db = db || null;
    let loaded = null;

    if (this.db) {
      loaded = await this.db.getTournamentState('main');
    }
    if (!loaded && fs.existsSync(LOCAL_TOURNAMENT_FILE)) {
      try {
        loaded = JSON.parse(fs.readFileSync(LOCAL_TOURNAMENT_FILE, 'utf8'));
      } catch {
        loaded = null;
      }
    }

    const base = buildDefaultState(teamNameMap);
    if (loaded && typeof loaded === 'object') {
      if (loaded.leaderboard) {
        const rawGamesByNum = loaded.leaderboard.gamesByNumber && typeof loaded.leaderboard.gamesByNumber === 'object'
          ? loaded.leaderboard.gamesByNumber
          : {};
        // Backfill per-game records cleanly from legacy matchHistory if upgrading
        if (Object.keys(rawGamesByNum).length === 0 && Array.isArray(loaded.leaderboard.matchHistory)) {
          for (const rec of loaded.leaderboard.matchHistory) {
            const num = Number(rec?.matchNumber);
            if (num >= 1 && !rawGamesByNum[String(num)]) {
              rawGamesByNum[String(num)] = rec;
            }
          }
        }
        this.data.leaderboard = {
          ...base.leaderboard,
          ...loaded.leaderboard,
          header: { ...base.leaderboard.header, ...(loaded.leaderboard.header || {}) },
          gamesByNumber: rawGamesByNum,
          cumulativeByColor: {
            ...base.leaderboard.cumulativeByColor,
            ...(loaded.leaderboard.cumulativeByColor || {})
          },
          matchHistory: Array.isArray(loaded.leaderboard.matchHistory) ? loaded.leaderboard.matchHistory : [],
          extractedFinals: Array.isArray(loaded.leaderboard.extractedFinals) ? loaded.leaderboard.extractedFinals : []
        };
        if (Object.keys(rawGamesByNum).length > 0) {
          this._recomputeCumulativeFromGames(teamNameMap);
        }
      }
      if (loaded.schedule) {
        const count = Math.max(1, Math.min(12, Number(loaded.schedule.totalMatches) || 6));
        const rawFixtures = Array.isArray(loaded.schedule.fixtures) ? loaded.schedule.fixtures : [];
        const syncedFixtures = [];
        for (let i = 1; i <= count; i += 1) {
          syncedFixtures.push(createFixtureSlot(i, rawFixtures[i - 1] || null));
        }
        this.data.schedule = {
          ...base.schedule,
          ...loaded.schedule,
          header: { ...base.schedule.header, ...(loaded.schedule.header || {}) },
          highlightConfig: { ...base.schedule.highlightConfig, ...(loaded.schedule.highlightConfig || {}) },
          totalMatches: count,
          fixtures: syncedFixtures,
          gameBadge: {
            ...base.schedule.gameBadge,
            ...(loaded.schedule.gameBadge && typeof loaded.schedule.gameBadge === 'object'
              ? {
                  mode: loaded.schedule.gameBadge.mode === 'manual' ? 'manual' : 'auto',
                  gameLabel: String(loaded.schedule.gameBadge.gameLabel || base.schedule.gameBadge.gameLabel).trim() || 'GAME 1',
                  mapName: String(loaded.schedule.gameBadge.mapName || base.schedule.gameBadge.mapName).trim() || 'BERMUDA'
                }
              : {})
          }
        };
      }
      if (loaded.underMapAd && typeof loaded.underMapAd === 'object') {
        const wNum = Number(loaded.underMapAd.widthPx);
        const hNum = Number(loaded.underMapAd.heightPx);
        this.data.underMapAd = {
          ...base.underMapAd,
          ...loaded.underMapAd,
          switchIntervalMs: Math.max(500, Math.min(15000, Number(loaded.underMapAd.switchIntervalMs) || 1500)),
          widthPx: Number.isFinite(wNum) ? Math.max(180, Math.min(900, Math.round(wNum))) : base.underMapAd.widthPx,
          heightPx: Number.isFinite(hNum) ? Math.max(40, Math.min(300, Math.round(hNum))) : base.underMapAd.heightPx
        };
      }
      if (loaded.zoneConfig && typeof loaded.zoneConfig === 'object') {
        const zTotal = Math.max(1, Math.min(12, Number(loaded.zoneConfig.totalZones) || 7));
        const fallbackPhases = buildDefaultZonePhases(zTotal);
        const rawPhases = Array.isArray(loaded.zoneConfig.phases) ? loaded.zoneConfig.phases : fallbackPhases;
        const normalizedPhases = [];
        for (let z = 1; z <= zTotal; z += 1) {
          const src = rawPhases[z - 1] || fallbackPhases[z - 1];
          normalizedPhases.push({
            zone: z,
            delaySec: Math.max(5, Math.min(600, Number(src?.delaySec) || fallbackPhases[z - 1].delaySec)),
            shrinkSec: Math.max(5, Math.min(600, Number(src?.shrinkSec) || fallbackPhases[z - 1].shrinkSec))
          });
        }
        this.data.zoneConfig = {
          totalZones: zTotal,
          phases: normalizedPhases
        };
      }
      if (loaded.designTheme && typeof loaded.designTheme === 'object') {
        const pid = String(loaded.designTheme.presetId || '').trim();
        this.data.designTheme = {
          presetId: VALID_DESIGN_IDS.has(pid) ? pid : 'ffws-default',
          updatedAt: loaded.designTheme.updatedAt || null
        };
      }
    } else {
      this.data = base;
    }

    this._syncCumulativeMetadata(teamNameMap);
    await this._persist();
  }

  _syncCumulativeMetadata(teamNameMap = {}) {
    const cumMap = this.data.leaderboard.cumulativeByColor || {};
    CANONICAL_SLOTS.forEach((slot, idx) => {
      const cfg = teamNameMap[slot.colorName] || {};
      const existing = cumMap[slot.colorName] || {};
      cumMap[slot.colorName] = {
        colorName: slot.colorName,
        slotIndex: idx,
        color: slot.color,
        name: cfg.name || existing.name || slot.defaultName,
        clanTag: cfg.tag || existing.clanTag || slot.defaultTag,
        logo: cfg.logo !== undefined ? cfg.logo : (existing.logo || ''),
        players: Array.isArray(cfg.players) && cfg.players.length > 0
          ? cfg.players.slice(0, 4)
          : (Array.isArray(existing.players) ? existing.players : []),
        elimsPts: Number(existing.elimsPts || 0),
        placementPts: Number(existing.placementPts || 0),
        totalPts: Number(existing.totalPts || 0),
        booyahs: Number(existing.booyahs || 0),
        matchesPlayed: Number(existing.matchesPlayed || 0)
      };
    });
    this.data.leaderboard.cumulativeByColor = cumMap;
  }

  _recomputeCumulativeFromGames(teamNameMap = {}) {
    const cumMap = buildDefaultCumulativeMap(teamNameMap);
    const gamesByNum = this.data.leaderboard.gamesByNumber || {};
    const orderedGames = Object.values(gamesByNum).sort(
      (a, b) => (Number(a?.matchNumber) || 0) - (Number(b?.matchNumber) || 0)
    );

    for (const game of orderedGames) {
      const teams = Array.isArray(game?.teams) ? game.teams : [];
      for (const row of teams) {
        const key = String(row?.colorName || '').toUpperCase();
        const cum = cumMap[key];
        if (!cum) continue;
        cum.elimsPts = Math.round((cum.elimsPts + Number(row.elimsPts || 0)) * 100) / 100;
        cum.placementPts = Math.round((cum.placementPts + Number(row.placementPts || 0)) * 100) / 100;
        cum.totalPts = Math.round((cum.totalPts + Number(row.totalPts || 0)) * 100) / 100;
        cum.booyahs += Number(row.booyahs || 0);
        cum.matchesPlayed += 1;
      }
    }

    this.data.leaderboard.cumulativeByColor = cumMap;
    this.data.leaderboard.gamesBanked = orderedGames.length;
    this.data.leaderboard.matchHistory = [...orderedGames];
    if (orderedGames.length === 0) {
      this.data.leaderboard.lastMatch = null;
    } else {
      const latestByTime = [...orderedGames].sort((a, b) =>
        String(b?.recordedAt || '').localeCompare(String(a?.recordedAt || ''))
      );
      this.data.leaderboard.lastMatch = latestByTime[0] || orderedGames[orderedGames.length - 1];
    }
  }

  async _persist() {
    try {
      fs.writeFileSync(LOCAL_TOURNAMENT_FILE, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.warn('[TournamentStore] Failed local write:', err.message);
    }
    if (this.db) {
      await this.db.saveTournamentState('main', this.data);
    }
  }

  getState(teamNameMap = {}) {
    this._syncCumulativeMetadata(teamNameMap);
    const cumulativeStandings = sortStandingsRows(Object.values(this.data.leaderboard.cumulativeByColor));
    const gamesByNum = {};
    for (const [k, rec] of Object.entries(this.data.leaderboard.gamesByNumber || {})) {
      if (!rec) continue;
      gamesByNum[k] = {
        ...rec,
        teams: Array.isArray(rec.teams)
          ? rec.teams.map((row) => {
              const cfg = teamNameMap[row.colorName] || {};
              return {
                ...row,
                name: cfg.name || row.name,
                clanTag: cfg.tag || row.clanTag,
                logo: cfg.logo !== undefined ? cfg.logo : row.logo,
                players: Array.isArray(cfg.players) && cfg.players.length > 0 ? cfg.players.slice(0, 4) : row.players
              };
            })
          : []
      };
    }
    return {
      leaderboard: {
        header: { ...this.data.leaderboard.header },
        activeView: this.data.leaderboard.activeView || 'final',
        gamesBanked: Object.keys(gamesByNum).length,
        lastMatch: this.data.leaderboard.lastMatch,
        games: gamesByNum,
        cumulativeStandings,
        matchHistory: this.data.leaderboard.matchHistory,
        extractedFinals: this.data.leaderboard.extractedFinals
      },
      schedule: {
        header: { ...this.data.schedule.header },
        highlightConfig: { ...this.data.schedule.highlightConfig },
        totalMatches: this.data.schedule.totalMatches,
        fixtures: this.data.schedule.fixtures.map((f) => ({ ...f })),
        gameBadge: {
          mode: this.data.schedule?.gameBadge?.mode === 'manual' ? 'manual' : 'auto',
          gameLabel: this.data.schedule?.gameBadge?.gameLabel || 'GAME 1',
          mapName: this.data.schedule?.gameBadge?.mapName || 'BERMUDA'
        }
      },
      underMapAd: {
        ...(this.data.underMapAd || buildDefaultUnderMapAd(this.data.leaderboard?.header?.brandTitle))
      },
      zoneConfig: {
        totalZones: Number(this.data.zoneConfig?.totalZones || 7),
        phases: Array.isArray(this.data.zoneConfig?.phases)
          ? this.data.zoneConfig.phases.map((p) => ({ ...p }))
          : buildDefaultZonePhases(7)
      },
      designTheme: {
        presetId: VALID_DESIGN_IDS.has(this.data.designTheme?.presetId)
          ? this.data.designTheme.presetId
          : 'ffws-default',
        updatedAt: this.data.designTheme?.updatedAt || null
      }
    };
  }

  async commitMatch({
    liveTeams = [],
    teamNameMap = {},
    matchNumber = null,
    matchLabel = '',
    applyWinnerToSchedule = true
  }) {
    this._syncCumulativeMetadata(teamNameMap);
    const existingNums = Object.keys(this.data.leaderboard.gamesByNumber || {}).map((n) => Number(n) || 0);
    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    const nextGameNum = Math.max(1, Number(matchNumber) || (maxNum + 1));
    const resolvedLabel = String(matchLabel || `GAME ${nextGameNum}`).trim() || `GAME ${nextGameNum}`;

    const slotByColor = new Map();
    CANONICAL_SLOTS.forEach((slot, idx) => slotByColor.set(slot.colorName, { slot, idx }));

    const liveByColor = new Map();
    for (const t of liveTeams) {
      if (t?.colorName) {
        liveByColor.set(String(t.colorName).toUpperCase(), t);
      }
    }

    const matchRows = [];
    for (const [colorName, meta] of slotByColor.entries()) {
      const cum = this.data.leaderboard.cumulativeByColor[colorName];
      const live = liveByColor.get(colorName);

      const elims = Number(live?.elims ?? live?.kills ?? 0);
      const placementPts = Number(live?.placementPoints ?? live?.placementPts ?? 0);
      const killPts = Number(live?.killPoints ?? elims);
      const bonusPts = Number(live?.adminOverrides?.pointsDelta ?? live?.bonusPoints ?? 0);
      const matchTotal = Math.round(Number(live?.points ?? (killPts + placementPts + bonusPts)) * 100) / 100;

      matchRows.push({
        colorName,
        slotIndex: meta.idx,
        color: meta.slot.color,
        name: live?.name || cum.name,
        clanTag: live?.clanTag || cum.clanTag,
        logo: live?.logo || live?.logoFile || cum.logo,
        players: Array.isArray(live?.players) && live.players.length > 0 ? live.players : cum.players,
        elimsPts: elims,
        placementPts,
        totalPts: matchTotal,
        placement: live?.placement ?? null,
        booyahs: 0,
        alive: Number(live?.alive ?? 0)
      });
    }

    const sortedMatch = sortStandingsRows(matchRows);
    const explicitPlacementWinner =
      sortedMatch.find((r) => Number(r.placementPts) === 12)
      || sortedMatch.find((r) => Number(r.placement) === 1)
      || null;
    const winner = explicitPlacementWinner || sortedMatch[0] || null;
    for (const row of sortedMatch) {
      row.booyahs = winner && row.colorName === winner.colorName ? 1 : 0;
      delete row.placement;
    }
    const nowIso = new Date().toISOString();

    const matchRecord = {
      id: `game-${nextGameNum}-${Date.now()}`,
      matchNumber: nextGameNum,
      matchLabel: resolvedLabel,
      recordedAt: nowIso,
      winnerColorName: winner?.colorName || '',
      winnerName: winner?.name || '',
      winnerTag: winner?.clanTag || '',
      winnerLogo: winner?.logo || '',
      teams: sortedMatch
    };

    if (!this.data.leaderboard.gamesByNumber || typeof this.data.leaderboard.gamesByNumber !== 'object') {
      this.data.leaderboard.gamesByNumber = {};
    }
    // Store ONLY this single game's own standalone leaderboard; never add other games into it
    this.data.leaderboard.gamesByNumber[String(nextGameNum)] = matchRecord;
    this.data.leaderboard.header.matchLabel = resolvedLabel;
    // Recompute Final Standings purely by summing all saved per-game leaderboards
    this._recomputeCumulativeFromGames(teamNameMap);

    let updatedFixture = null;
    if (applyWinnerToSchedule && winner) {
      updatedFixture = this._applyWinnerInternal(nextGameNum, {
        winnerTeamKey: winner.colorName,
        winnerName: winner.name,
        winnerTag: winner.clanTag,
        winnerLogo: winner.logo
      });
    }
    this._liveAutoMatchNum = null;
    this._liveAutoPrevState = null;

    await this._persist();
    return {
      matchRecord,
      updatedFixture,
      state: this.getState(teamNameMap)
    };
  }

  async updateLeaderboardMeta({ header, activeView, clearGameNumber, cumulativeByColor }, teamNameMap = {}) {
    if (header && typeof header === 'object') {
      this.data.leaderboard.header = {
        ...this.data.leaderboard.header,
        ...(header.brandTitle !== undefined ? { brandTitle: String(header.brandTitle) } : {}),
        ...(header.title !== undefined ? { title: String(header.title) } : {}),
        ...(header.subtitle !== undefined ? { subtitle: String(header.subtitle) } : {}),
        ...(header.matchLabel !== undefined ? { matchLabel: String(header.matchLabel) } : {}),
        ...(header.groupLabel !== undefined ? { groupLabel: String(header.groupLabel) } : {})
      };
    }
    if (activeView !== undefined) {
      this.data.leaderboard.activeView = String(activeView || 'final');
    }
    if (clearGameNumber !== undefined && clearGameNumber !== null) {
      const k = String(Number(clearGameNumber));
      if (this.data.leaderboard.gamesByNumber && this.data.leaderboard.gamesByNumber[k]) {
        delete this.data.leaderboard.gamesByNumber[k];
      }
      this._recomputeCumulativeFromGames(teamNameMap);
    }
    if (cumulativeByColor && typeof cumulativeByColor === 'object') {
      for (const [colorKey, patch] of Object.entries(cumulativeByColor)) {
        const cur = this.data.leaderboard.cumulativeByColor[colorKey];
        if (!cur || !patch || typeof patch !== 'object') continue;
        if (patch.elimsPts !== undefined) cur.elimsPts = Math.max(0, Number(patch.elimsPts) || 0);
        if (patch.placementPts !== undefined) cur.placementPts = Math.max(0, Number(patch.placementPts) || 0);
        if (patch.totalPts !== undefined) cur.totalPts = Math.max(0, Number(patch.totalPts) || 0);
        if (patch.booyahs !== undefined) cur.booyahs = Math.max(0, Number(patch.booyahs) || 0);
      }
    }
    await this._persist();
    return this.getState(teamNameMap);
  }

  async extractFinalStandings({ confirm = false, resetAfter = true, titleOverride = '' }, teamNameMap = {}) {
    if (!confirm) {
      throw new Error('Confirmation required to extract final standings');
    }
    this._recomputeCumulativeFromGames(teamNameMap);

    const rowsToExtract = sortStandingsRows(Object.values(this.data.leaderboard.cumulativeByColor));
    const countPlayed = Object.keys(this.data.leaderboard.gamesByNumber || {}).length;

    const report = {
      id: `final-${Date.now()}`,
      extractedAt: new Date().toISOString(),
      title: String(titleOverride || 'FINAL STANDINGS').trim(),
      brandTitle: this.data.leaderboard.header.brandTitle,
      subtitle: this.data.leaderboard.header.subtitle,
      groupLabel: this.data.leaderboard.header.groupLabel,
      gamesBanked: countPlayed,
      winnerName: rowsToExtract[0]?.name || '',
      winnerLogo: rowsToExtract[0]?.logo || '',
      leaderboard: rowsToExtract
    };

    this.data.leaderboard.extractedFinals = [report, ...this.data.leaderboard.extractedFinals].slice(0, 25);

    if (resetAfter) {
      this.data.leaderboard.gamesByNumber = {};
      this.data.leaderboard.gamesBanked = 0;
      this.data.leaderboard.lastMatch = null;
      this.data.leaderboard.matchHistory = [];
      this.data.leaderboard.header.matchLabel = 'GAME 1';
      this.data.leaderboard.cumulativeByColor = buildDefaultCumulativeMap(teamNameMap);
    }

    await this._persist();
    return {
      extracted: report,
      state: this.getState(teamNameMap)
    };
  }

  _applyWinnerInternal(matchNumber, { winnerTeamKey = '', winnerName = '', winnerTag = '', winnerRegion = '', winnerLogo = '' }) {
    const idx = Number(matchNumber) - 1;
    if (idx < 0) return null;
    while (this.data.schedule.fixtures.length <= idx && this.data.schedule.fixtures.length < 12) {
      const nextNum = this.data.schedule.fixtures.length + 1;
      this.data.schedule.fixtures.push(createFixtureSlot(nextNum));
      this.data.schedule.totalMatches = this.data.schedule.fixtures.length;
    }
    const fixture = this.data.schedule.fixtures[idx];
    if (!fixture) return null;

    fixture.status = 'Completed (Winner)';
    fixture.winnerTeamKey = String(winnerTeamKey || '');
    fixture.winnerName = String(winnerName || '');
    fixture.winnerTag = String(winnerTag || '');
    if (winnerRegion !== undefined && winnerRegion !== '') {
      fixture.winnerRegion = String(winnerRegion);
    }
    fixture.winnerLogo = String(winnerLogo || '');

    // Auto-mark next Upcoming fixture as Next Up if none is currently Next Up or Live
    const hasActiveNext = this.data.schedule.fixtures.some(
      (f) => f.status === 'Next Up' || f.status === 'Live'
    );
    if (!hasActiveNext) {
      const nextUpcoming = this.data.schedule.fixtures.find(
        (f) => f.matchNumber > Number(matchNumber) && f.status === 'Upcoming'
      );
      if (nextUpcoming) {
        nextUpcoming.status = 'Next Up';
      }
    }
    return fixture;
  }

  async updateSchedule({ header, highlightConfig, totalMatches, fixtures, gameBadge }, teamNameMap = {}) {
    if (header && typeof header === 'object') {
      this.data.schedule.header = {
        ...this.data.schedule.header,
        ...(header.brand !== undefined ? { brand: String(header.brand) } : {}),
        ...(header.title !== undefined ? { title: String(header.title) } : {}),
        ...(header.subtitle !== undefined ? { subtitle: String(header.subtitle) } : {})
      };
    }

    if (highlightConfig && typeof highlightConfig === 'object') {
      this.data.schedule.highlightConfig = {
        ...this.data.schedule.highlightConfig,
        ...highlightConfig
      };
    }

    const nextCount = totalMatches !== undefined
      ? Math.max(1, Math.min(12, Number(totalMatches) || 1))
      : this.data.schedule.totalMatches;

    const incomingFixtures = Array.isArray(fixtures) ? fixtures : this.data.schedule.fixtures;
    const rebuilt = [];
    for (let i = 1; i <= nextCount; i += 1) {
      const src = incomingFixtures[i - 1] || this.data.schedule.fixtures[i - 1] || null;
      rebuilt.push(createFixtureSlot(i, src));
    }

    this.data.schedule.totalMatches = nextCount;
    this.data.schedule.fixtures = rebuilt;
    this._liveAutoMatchNum = null;
    this._liveAutoPrevState = null;
    if (gameBadge && typeof gameBadge === 'object') {
      const prevGb = this.data.schedule.gameBadge || { mode: 'auto', gameLabel: 'GAME 1', mapName: 'BERMUDA' };
      this.data.schedule.gameBadge = {
        mode: gameBadge.mode === 'manual' ? 'manual' : 'auto',
        gameLabel: gameBadge.gameLabel !== undefined ? String(gameBadge.gameLabel).trim() : prevGb.gameLabel,
        mapName: gameBadge.mapName !== undefined ? String(gameBadge.mapName).trim() : prevGb.mapName
      };
    }

    await this._persist();
    return this.getState(teamNameMap);
  }

  async updateUnderMapAd({
    companyName,
    companyLogo,
    tournamentName,
    tournamentLogo,
    switchIntervalMs,
    widthPx,
    heightPx,
    bgColor,
    accentColor,
    textColor,
    displayMode,
    customBannerUrl
  } = {}, teamNameMap = {}) {
    const prev = this.data.underMapAd || buildDefaultUnderMapAd(this.data.leaderboard?.header?.brandTitle);
    const intervalNum = Number(switchIntervalMs);
    const wNum = Number(widthPx);
    const hNum = Number(heightPx);
    const validModes = new Set(['rotate', 'company', 'tournament', 'banner']);
    this.data.underMapAd = {
      companyName: companyName !== undefined ? String(companyName).trim() : prev.companyName,
      companyLogo: companyLogo !== undefined ? String(companyLogo).trim() : prev.companyLogo,
      tournamentName: tournamentName !== undefined ? String(tournamentName).trim() : prev.tournamentName,
      tournamentLogo: tournamentLogo !== undefined ? String(tournamentLogo).trim() : prev.tournamentLogo,
      switchIntervalMs: Number.isFinite(intervalNum) && intervalNum >= 500
        ? Math.min(15000, Math.round(intervalNum))
        : (prev.switchIntervalMs || 1500),
      widthPx: Number.isFinite(wNum) ? Math.max(180, Math.min(900, Math.round(wNum))) : (prev.widthPx || 400),
      heightPx: Number.isFinite(hNum) ? Math.max(40, Math.min(300, Math.round(hNum))) : (prev.heightPx || 112),
      bgColor: bgColor !== undefined ? String(bgColor).trim() : (prev.bgColor || '#8b1811'),
      accentColor: accentColor !== undefined ? String(accentColor).trim() : (prev.accentColor || '#ffc680'),
      textColor: textColor !== undefined ? String(textColor).trim() : (prev.textColor || '#ffffff'),
      displayMode: validModes.has(displayMode) ? displayMode : (prev.displayMode || 'rotate'),
      customBannerUrl: customBannerUrl !== undefined ? String(customBannerUrl).trim() : (prev.customBannerUrl || '')
    };
    await this._persist();
    return this.getState(teamNameMap);
  }

  async updateZoneConfig({ totalZones, phases } = {}, teamNameMap = {}) {
    const prevTotal = Number(this.data.zoneConfig?.totalZones || 7);
    const nextTotal = totalZones !== undefined
      ? Math.max(1, Math.min(12, Number(totalZones) || 7))
      : prevTotal;
    const defaults = buildDefaultZonePhases(nextTotal);
    const incoming = Array.isArray(phases) ? phases : (this.data.zoneConfig?.phases || []);
    const rebuilt = [];
    for (let z = 1; z <= nextTotal; z += 1) {
      const src = incoming[z - 1] || defaults[z - 1];
      rebuilt.push({
        zone: z,
        delaySec: Math.max(5, Math.min(600, Number(src?.delaySec) || defaults[z - 1].delaySec)),
        shrinkSec: Math.max(5, Math.min(600, Number(src?.shrinkSec) || defaults[z - 1].shrinkSec))
      });
    }
    this.data.zoneConfig = {
      totalZones: nextTotal,
      phases: rebuilt
    };
    await this._persist();
    return this.getState(teamNameMap);
  }

  async updateDesignTheme({ presetId } = {}, teamNameMap = {}) {
    const cleanId = String(presetId || '').trim();
    if (!VALID_DESIGN_IDS.has(cleanId)) {
      throw new Error(`Unsupported design preset: ${cleanId || '(empty)'}`);
    }
    this.data.designTheme = {
      presetId: cleanId,
      updatedAt: new Date().toISOString()
    };
    await this._persist();
    return this.getState(teamNameMap);
  }

  clearLiveAutoWinner() {
    this._liveAutoMatchNum = null;
    this._liveAutoPrevState = null;
  }

  async syncLiveWinnerFromTeams(liveTeams = [], teamNameMap = {}) {
    const list = Array.isArray(liveTeams) ? liveTeams : [];
    const booyahTeam = list.find((t) => Number(t?.placementPoints ?? t?.placementPts ?? 0) === 12)
      || list.find((t) => Number(t?.placement) === 1)
      || null;
    const fixtures = this.data.schedule?.fixtures || [];

    if (!booyahTeam) {
      if (!this._liveAutoMatchNum || !this._liveAutoPrevState) {
        return { changed: false, updatedFixture: null, state: this.getState(teamNameMap) };
      }
      const prev = this._liveAutoPrevState;
      const fix = fixtures[this._liveAutoMatchNum - 1];
      if (fix && prev) {
        fix.status = prev.status;
        fix.winnerTeamKey = prev.winnerTeamKey;
        fix.winnerName = prev.winnerName;
        fix.winnerTag = prev.winnerTag;
        fix.winnerRegion = prev.winnerRegion;
        fix.winnerLogo = prev.winnerLogo;
        if (prev.promotedMatchNum) {
          const prom = fixtures[prev.promotedMatchNum - 1];
          if (prom && prom.status === 'Next Up') prom.status = 'Upcoming';
        }
      }
      this._liveAutoMatchNum = null;
      this._liveAutoPrevState = null;
      await this._persist();
      return { changed: true, updatedFixture: fix || null, state: this.getState(teamNameMap) };
    }

    let targetNum = this._liveAutoMatchNum;
    if (!targetNum) {
      const active = fixtures.find((f) => f.status === 'Live')
        || fixtures.find((f) => f.status === 'Next Up')
        || fixtures.find((f) => f.status !== 'Completed (Winner)');
      if (!active) {
        return { changed: false, updatedFixture: null, state: this.getState(teamNameMap) };
      }
      targetNum = active.matchNumber;
      const hadActiveNext = fixtures.some((f) => f.status === 'Next Up' || f.status === 'Live');
      const wouldPromote = !hadActiveNext
        ? null
        : fixtures.find((f) => f.matchNumber > targetNum && f.status === 'Upcoming');
      this._liveAutoMatchNum = targetNum;
      this._liveAutoPrevState = {
        status: active.status,
        winnerTeamKey: active.winnerTeamKey || '',
        winnerName: active.winnerName || '',
        winnerTag: active.winnerTag || '',
        winnerRegion: active.winnerRegion || '',
        winnerLogo: active.winnerLogo || '',
        promotedMatchNum: !fixtures.some((f) => f.matchNumber !== targetNum && (f.status === 'Next Up' || f.status === 'Live'))
          ? (wouldPromote?.matchNumber || null)
          : null
      };
    }

    const cfg = teamNameMap[booyahTeam.colorName] || {};
    const updatedFixture = this._applyWinnerInternal(targetNum, {
      winnerTeamKey: booyahTeam.colorName,
      winnerName: cfg.name || booyahTeam.name || booyahTeam.colorName,
      winnerTag: cfg.tag || booyahTeam.clanTag || '',
      winnerLogo: cfg.logo !== undefined ? cfg.logo : (booyahTeam.logo || booyahTeam.logoFile || '')
    });
    await this._persist();
    return { changed: true, updatedFixture, state: this.getState(teamNameMap) };
  }

  async applyWinnerToFixture({ matchNumber, winnerTeamKey = '', winnerName = '', winnerTag = '', winnerRegion = '', winnerLogo = '' }, teamNameMap = {}) {
    let resolvedName = winnerName;
    let resolvedTag = winnerTag;
    let resolvedLogo = winnerLogo;
    if (winnerTeamKey && teamNameMap[winnerTeamKey]) {
      const cfg = teamNameMap[winnerTeamKey];
      resolvedName = resolvedName || cfg.name || winnerTeamKey;
      resolvedTag = resolvedTag || cfg.tag || '';
      resolvedLogo = resolvedLogo || cfg.logo || '';
    }
    const updatedFixture = this._applyWinnerInternal(matchNumber, {
      winnerTeamKey,
      winnerName: resolvedName,
      winnerTag: resolvedTag,
      winnerRegion,
      winnerLogo: resolvedLogo
    });
    await this._persist();
    return {
      updatedFixture,
      state: this.getState(teamNameMap)
    };
  }
}

export const tournamentStore = new TournamentStore();
export default tournamentStore;

