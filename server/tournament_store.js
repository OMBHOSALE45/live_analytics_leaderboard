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
    id: 'jolly-roger',
    name: 'Jolly Roger',
    division: 'premium',
    tagline: 'Weathered Ship Planks, Riveted Steel, Crimson Flags & Pirate Crests',
    palette: ['#181412', '#9E1B1B', '#7C756D', '#F5F2EC'],
    fonts: 'Cinzel / Barlow Condensed'
  },
  {
    id: 'samurai',
    name: 'Samurai Shogunate',
    division: 'basic',
    tagline: 'Torii Crimson, Washi Parchment, Sumi-e Ink & Antique Brass',
    palette: ['#F5EBD5', '#9E1B1B', '#1B1412', '#D4AB4E'],
    fonts: 'Permanent Marker / Barlow Condensed'
  },
  {
    id: 'theme-4-frost',
    name: 'Frost Ice Crystal',
    division: 'premium',
    tagline: 'Translucent Ice Glass, Crystalline Cyan & Sharp Facets',
    palette: ['#EBF8FF', '#023E8A', '#0096C7', '#48CAE4'],
    fonts: 'Exo 2'
  },
  {
    id: 'theme-8-celestial-amethyst',
    name: 'Celestial Amethyst 3D',
    division: 'premium',
    tagline: 'Sculpted Astral Monolith, Peach-Gold & Glowing Amethyst',
    palette: ['#180E2E', '#7E22CE', '#B366FF', '#F7B267'],
    fonts: 'Cinzel Decorative / Plus Jakarta Sans'
  },
  {
    id: 'theme-ff-old-winterlands',
    name: 'Winterlands Classic',
    division: 'basic',
    tagline: 'Snow-Capped Navy, Festive Crimson Ribbons & Fairy Gold',
    palette: ['#0C1C30', '#D92638', '#6CE5FF', '#FFB703'],
    fonts: 'Oswald / Montserrat'
  },
  {
    id: 'vice-city',
    name: 'Vice City Sunset 3D',
    division: 'basic',
    tagline: 'Leonida Sunset Neon, Flamingo Pink, Ocean Aqua & Miami Skyline',
    palette: ['#1F0A3E', '#FF2E97', '#FF9A44', '#00F5D4'],
    fonts: 'Teko / Bebas Neue / Pacifico'
  },
  {
    id: 'arctic-titanium',
    name: 'Arctic Titanium & Cryo Glass',
    division: 'basic',
    tagline: 'Brushed Chrome Bevels, Cryo Cyan Energy & Frosted Navy Glass',
    palette: ['#0B1628', '#0284C7', '#38BDF8', '#E0F2FE'],
    fonts: 'Exo 2 / Rajdhani'
  },
  {
    id: 'hyper-street',
    name: 'Hyper Street Neo-Tokyo',
    division: 'basic',
    tagline: 'High-Voltage Magenta, Arcade Yellow Cuts & Brutalist Halftone Ink',
    palette: ['#140C29', '#FF2E63', '#FFE600', '#00F5D4'],
    fonts: 'Bungee / Chakra Petch / Teko'
  },
  {
    id: 'electric-volt',
    name: 'Electric Volt',
    division: 'premium',
    tagline: 'Matte Charcoal (#141418), Electric Yellow (#FFE500) & Royal Cobalt (#1D52FF)',
    palette: ['#141418', '#FFE500', '#1D52FF', '#FFFFFF'],
    fonts: 'Barlow Condensed / Inter'
  },
  {
    id: 'valkyrie-aero',
    name: 'Valkyrie Aero',
    division: 'premium',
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

function normalizeZoneSec(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 1 ? Math.min(3600, Math.round(n)) : fallback;
}

function normalizeFirstZoneAppearSec(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.min(3600, Math.round(n)) : fallback;
}

function normalizeZoneConfig(totalZonesRaw, phasesRaw, firstZoneAppearSecRaw = 0) {
  const totalZones = Math.max(1, Math.min(12, Number(totalZonesRaw) || 7));
  const defaults = buildDefaultZonePhases(totalZones);
  const incoming = Array.isArray(phasesRaw) ? phasesRaw : [];
  const phases = [];
  for (let z = 1; z <= totalZones; z += 1) {
    const src = incoming[z - 1] || defaults[z - 1];
    phases.push({
      zone: z,
      delaySec: normalizeZoneSec(src?.delaySec, defaults[z - 1].delaySec),
      shrinkSec: normalizeZoneSec(src?.shrinkSec, defaults[z - 1].shrinkSec)
    });
  }
  return {
    totalZones,
    firstZoneAppearSec: normalizeFirstZoneAppearSec(firstZoneAppearSecRaw, 0),
    phases
  };
}

function buildDefaultUnderMapAd(tournamentTitle = '') {
  return {
    companyName: 'F COMMUNITY',
    companyLogo: '',
    tournamentName: tournamentTitle || '',
    tournamentLogo: '',
    switchIntervalMs: 1500,
    widthPx: 405,
    heightPx: 112,
    bgColor: '#8b1811',
    accentColor: '#ffc680',
    textColor: '#ffffff',
    displayMode: 'rotate',
    customBannerUrl: ''
  };
}

function buildDefaultStreamStarts() {
  return {
    headline: 'STREAM STARTS IN',
    tagline: 'DROP IN SOON!',
    bgmLabel: 'WINTERLANDS LOBBY I',
    statusText: 'STANDBY',
    squadsLabel: '12 SQUADS • LOBBY LIVE',
    socialsText: 'YT • IG • DISCORD',
    durationSec: 300,
    remainingSec: 300,
    isRunning: false,
    startedAtMs: null,
    videoSource: 'schedule', // 'schedule' | 'local_file' | 'transparent'
    localVideoUrl: '',
    localVideoName: ''
  };
}

function normalizeStreamStarts(raw, prev = null) {
  const base = prev ? { ...buildDefaultStreamStarts(), ...prev } : buildDefaultStreamStarts();
  const src = raw && typeof raw === 'object' ? raw : {};
  const durationSec = Math.max(10, Math.min(7200, Math.round(Number(src.durationSec ?? base.durationSec) || 300)));
  const remainingRaw = src.remainingSec !== undefined ? Number(src.remainingSec) : Number(base.remainingSec);
  const remainingSec = Number.isFinite(remainingRaw)
    ? Math.max(0, Math.min(7200, Math.round(remainingRaw)))
    : durationSec;
  const validSources = new Set(['schedule', 'local_file', 'transparent']);
  const videoSource = validSources.has(src.videoSource)
    ? src.videoSource
    : (validSources.has(base.videoSource) ? base.videoSource : 'schedule');
  const isRunning = src.isRunning !== undefined ? Boolean(src.isRunning) : Boolean(base.isRunning);
  const startedAtRaw = src.startedAtMs !== undefined ? src.startedAtMs : base.startedAtMs;
  const startedAtMs = isRunning && Number.isFinite(Number(startedAtRaw)) && Number(startedAtRaw) > 0
    ? Number(startedAtRaw)
    : null;
  return {
    headline: String(src.headline !== undefined ? src.headline : base.headline).trim() || 'STREAM STARTS IN',
    tagline: String(src.tagline !== undefined ? src.tagline : base.tagline).trim() || 'DROP IN SOON!',
    bgmLabel: String(src.bgmLabel !== undefined ? src.bgmLabel : base.bgmLabel).trim() || 'WINTERLANDS LOBBY I',
    statusText: String(src.statusText !== undefined ? src.statusText : base.statusText).trim() || 'STANDBY',
    squadsLabel: String(src.squadsLabel !== undefined ? src.squadsLabel : base.squadsLabel).trim() || '12 SQUADS • LOBBY LIVE',
    socialsText: String(src.socialsText !== undefined ? src.socialsText : base.socialsText).trim(),
    durationSec,
    remainingSec,
    isRunning: Boolean(isRunning && startedAtMs),
    startedAtMs,
    videoSource,
    localVideoUrl: String(src.localVideoUrl !== undefined ? src.localVideoUrl : base.localVideoUrl).trim(),
    localVideoName: String(src.localVideoName !== undefined ? src.localVideoName : base.localVideoName).trim()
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

export function buildDayWeekTitle(totalDaysRaw = 1, currentDayRaw = 1) {
  const totalDays = Math.max(1, Math.min(30, Math.round(Number(totalDaysRaw) || 1)));
  const currentDay = Math.max(1, Math.min(totalDays, Math.round(Number(currentDayRaw) || 1)));
  if (totalDays > 7) {
    const week = Math.ceil(currentDay / 7);
    const dayInWeek = ((currentDay - 1) % 7) + 1;
    return `WEEK ${week} DAY ${dayInWeek}`;
  }
  return `DAY ${currentDay}`;
}

function buildDefaultTournamentDetails() {
  return {
    name: '',
    logo: '',
    totalDays: 1,
    currentDay: 1,
    stageTitle: '',
    groupLabel: '',
    caster1Name: '',
    caster1Handle: '',
    caster2Name: '',
    caster2Handle: ''
  };
}

function normalizeTournamentDetails(raw, prev = null) {
  const base = prev ? { ...buildDefaultTournamentDetails(), ...prev } : buildDefaultTournamentDetails();
  const src = raw && typeof raw === 'object' ? raw : {};
  const totalDays = Math.max(1, Math.min(30, Math.round(Number(src.totalDays ?? base.totalDays) || 1)));
  const currentDay = Math.max(1, Math.min(totalDays, Math.round(Number(src.currentDay ?? base.currentDay) || 1)));
  return {
    name: String(src.name !== undefined ? src.name : base.name).trim(),
    logo: String(src.logo !== undefined ? src.logo : base.logo).trim(),
    totalDays,
    currentDay,
    stageTitle: String(src.stageTitle !== undefined ? src.stageTitle : base.stageTitle).trim(),
    groupLabel: String(src.groupLabel !== undefined ? src.groupLabel : base.groupLabel).trim(),
    caster1Name: String(src.caster1Name !== undefined ? src.caster1Name : base.caster1Name).trim(),
    caster1Handle: String(src.caster1Handle !== undefined ? src.caster1Handle : base.caster1Handle).trim(),
    caster2Name: String(src.caster2Name !== undefined ? src.caster2Name : base.caster2Name).trim(),
    caster2Handle: String(src.caster2Handle !== undefined ? src.caster2Handle : base.caster2Handle).trim()
  };
}

function buildDefaultState(teamNameMap = {}) {
  const totalMatches = 6;
  const fixtures = [];
  for (let i = 1; i <= totalMatches; i += 1) {
    fixtures.push(createFixtureSlot(i));
  }
  const tournamentDetails = buildDefaultTournamentDetails();
  const dayTitle = buildDayWeekTitle(tournamentDetails.totalDays, tournamentDetails.currentDay);
  return {
    tournamentDetails,
    leaderboard: {
      header: {
        brandTitle: '',
        title: 'GAME STANDINGS',
        subtitle: dayTitle,
        matchLabel: 'GAME 1',
        groupLabel: ''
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
        brand: '',
        title: 'GAME SCHEDULE',
        subtitle: dayTitle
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
    underMapAd: buildDefaultUnderMapAd(''),
    streamStarts: buildDefaultStreamStarts(),
    zoneConfig: {
      totalZones: 7,
      firstZoneAppearSec: 0,
      phases: buildDefaultZonePhases(7)
    },
    designTheme: {
      presetId: 'jolly-roger',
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

function _resolveSnapshotRecencyScore(snap) {
  if (!snap || typeof snap !== 'object') return -1;
  const explicitTs = Number(snap.updatedAtMs || 0);
  if (explicitTs > 0) return explicitTs;
  let latestRecTs = 0;
  const gMap = snap.leaderboard?.gamesByNumber || {};
  for (const rec of Object.values(gMap)) {
    const t = Date.parse(rec?.recordedAt || '');
    if (Number.isFinite(t) && t > latestRecTs) latestRecTs = t;
  }
  const gameCount = Object.keys(gMap).length;
  const finCount = Array.isArray(snap.leaderboard?.extractedFinals) ? snap.leaderboard.extractedFinals.length : 0;
  return latestRecTs > 0 ? latestRecTs : (gameCount * 100 + finCount);
}

const STANDINGS_COLOR_ALIASES = {
  ...Object.fromEntries(CANONICAL_SLOTS.map((s) => [s.colorName, s.colorName])),
  ...Object.fromEntries(CANONICAL_SLOTS.map((s) => [s.colorName.replace(/\s+/g, ''), s.colorName])),
  GREY: 'GRAY',
  COBALT: 'COBALT BLUE',
  DARKBLUE: 'COBALT BLUE',
  MINT: 'MINT GREEN',
  TEAL: 'CYAN',
  VIOLET: 'PURPLE',
  MAGENTA: 'PINK'
};

function _parseDelimitedCsvRow(line, delimiter = ',') {
  const cells = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function _parseStandingsCsvText(rawText) {
  const cleaned = String(rawText || '').replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    throw new Error('Standings CSV must include a header row and at least one team row');
  }
  const delimiter = lines[0].includes('\t') && !lines[0].includes(',') ? '\t' : ',';
  const rawHeader = _parseDelimitedCsvRow(lines[0], delimiter);
  const normHeader = rawHeader.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (aliases) => normHeader.findIndex((h) => aliases.includes(h));
  const idxRank = findCol(['rank', 'pos', 'position', 'place']);
  const idxColor = findCol(['colorslot', 'color', 'slotcolor', 'slot']);
  const idxTag = findCol(['teamtag', 'tag', 'clantag', 'clan']);
  const idxName = findCol(['teamname', 'team', 'name', 'squad', 'squadname']);
  const idxBooyahs = findCol(['booyahs', 'booyah', 'wins', 'win']);
  const idxElims = findCol(['elimspts', 'elims', 'kills', 'killpts', 'killpoints']);
  const idxPlacePts = findCol(['placementpts', 'placement', 'placepts', 'placementpoints', 'rankpts']);
  const idxTotal = findCol(['totalpts', 'total', 'points', 'pts']);

  if (idxName < 0 && idxColor < 0 && idxTag < 0) {
    throw new Error('CSV header must include TeamName, ColorSlot, or TeamTag columns');
  }
  if (idxElims < 0 && idxPlacePts < 0 && idxTotal < 0) {
    throw new Error('CSV header must include ElimsPts, PlacementPts, or TotalPts columns');
  }

  const parsedRows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = _parseDelimitedCsvRow(lines[i], delimiter);
    if (cols.every((c) => !c)) continue;
    const rawColor = idxColor >= 0 ? (cols[idxColor] || '') : '';
    const rawName = idxName >= 0 ? (cols[idxName] || '') : '';
    const rawTag = idxTag >= 0 ? (cols[idxTag] || '') : '';
    if (!rawColor && !rawName && !rawTag) continue;

    const toNum = (idx) => {
      if (idx < 0) return NaN;
      const num = Number(String(cols[idx] || '').replace(/[^\d.-]/g, ''));
      return Number.isFinite(num) ? num : NaN;
    };

    const elimsPts = Math.max(0, Number.isFinite(toNum(idxElims)) ? toNum(idxElims) : 0);
    const placementPts = Math.max(0, Number.isFinite(toNum(idxPlacePts)) ? toNum(idxPlacePts) : 0);
    const rawTotal = toNum(idxTotal);
    const totalPts = Math.max(0, Number.isFinite(rawTotal) ? rawTotal : Math.round((elimsPts + placementPts) * 100) / 100);
    const booyahs = Math.max(0, Math.round(Number.isFinite(toNum(idxBooyahs)) ? toNum(idxBooyahs) : 0));
    const rankNum = Number.isFinite(toNum(idxRank)) ? Math.max(1, Math.round(toNum(idxRank))) : parsedRows.length + 1;

    parsedRows.push({
      rank: rankNum,
      rawColor: rawColor.trim(),
      clanTag: rawTag.trim().toUpperCase(),
      name: rawName.trim(),
      booyahs,
      elimsPts: Math.round(elimsPts * 100) / 100,
      placementPts: Math.round(placementPts * 100) / 100,
      totalPts: Math.round(totalPts * 100) / 100
    });
  }

  if (parsedRows.length === 0) {
    throw new Error('No valid team rows found in uploaded CSV');
  }
  return parsedRows;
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
    let dbLoaded = null;
    let fileLoaded = null;

    if (this.db) {
      dbLoaded = await this.db.getTournamentState('main');
    }
    if (fs.existsSync(LOCAL_TOURNAMENT_FILE)) {
      try {
        fileLoaded = JSON.parse(fs.readFileSync(LOCAL_TOURNAMENT_FILE, 'utf8'));
      } catch {
        fileLoaded = null;
      }
    }

    let loaded = dbLoaded || fileLoaded;
    let fileWasNewer = false;
    if (dbLoaded && fileLoaded) {
      const dbScore = _resolveSnapshotRecencyScore(dbLoaded);
      const fileScore = _resolveSnapshotRecencyScore(fileLoaded);
      if (fileScore > dbScore) {
        loaded = fileLoaded;
        fileWasNewer = true;
      }
    }

    const base = buildDefaultState(teamNameMap);
    if (loaded && typeof loaded === 'object') {
      if (loaded.updatedAtMs) {
        this.data.updatedAtMs = Number(loaded.updatedAtMs) || 0;
      }
      if (loaded.teamNameMapUpdatedAtMs) {
        this.data.teamNameMapUpdatedAtMs = Number(loaded.teamNameMapUpdatedAtMs) || 0;
      }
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
        this.data.zoneConfig = normalizeZoneConfig(
          loaded.zoneConfig.totalZones,
          loaded.zoneConfig.phases,
          loaded.zoneConfig.firstZoneAppearSec
        );
      }
      if (loaded.streamStarts && typeof loaded.streamStarts === 'object') {
        this.data.streamStarts = normalizeStreamStarts(loaded.streamStarts);
      }
      if (loaded.designTheme && typeof loaded.designTheme === 'object') {
        const rawPid = String(loaded.designTheme.presetId || '').trim();
        const pid = (rawPid === 'obsidian-gold' || rawPid === 'cyber-volt') ? 'electric-volt' : rawPid;
        this.data.designTheme = {
          presetId: VALID_DESIGN_IDS.has(pid) ? pid : 'jolly-roger',
          updatedAt: loaded.designTheme.updatedAt || null
        };
      }
      if (loaded.tournamentDetails && typeof loaded.tournamentDetails === 'object') {
        this.data.tournamentDetails = normalizeTournamentDetails(loaded.tournamentDetails);
      } else {
        // Strip legacy FFWS/sample seed defaults once when upgrading older state files
        const stripLegacy = (v, legacyVals) => (legacyVals.includes(String(v || '').trim()) ? '' : v);
        this.data.leaderboard.header.brandTitle = stripLegacy(this.data.leaderboard.header.brandTitle, ['FFWS GF2026', 'FFWS']);
        this.data.leaderboard.header.subtitle = stripLegacy(this.data.leaderboard.header.subtitle, ['WEEK 2 DAY 3']) || 'DAY 1';
        this.data.leaderboard.header.groupLabel = stripLegacy(this.data.leaderboard.header.groupLabel, ['GROUP B&C']);
        this.data.schedule.header.brand = stripLegacy(this.data.schedule.header.brand, ['FFWS GF2026', 'FFWS']);
        this.data.schedule.header.subtitle = stripLegacy(this.data.schedule.header.subtitle, ['KO PHASE 1 | DAY 6 | SESSION 1']) || 'DAY 1';
        this.data.underMapAd.tournamentName = stripLegacy(this.data.underMapAd.tournamentName, ['FFWS GF2026', 'FFWS']);
        this.data.tournamentDetails = buildDefaultTournamentDetails();
      }
    } else {
      this.data = base;
    }

    if (fileWasNewer && this.db) {
      this.db.saveTournamentState('main', this.data).catch(() => {});
    }

    this._syncCumulativeMetadata(teamNameMap);
    await this._persist();
  }

  async markRosterUpdated(teamNameMap = {}) {
    this.data.teamNameMapUpdatedAtMs = Date.now();
    this._syncCumulativeMetadata(teamNameMap);
    await this._persist();
  }

  _syncCumulativeMetadata(teamNameMap = {}) {
    const cumMap = this.data.leaderboard.cumulativeByColor || {};
    const rosterEditTs = Number(this.data.teamNameMapUpdatedAtMs || 0);
    CANONICAL_SLOTS.forEach((slot, idx) => {
      const cfg = teamNameMap[slot.colorName] || {};
      const existing = cumMap[slot.colorName] || {};
      const csvIdentityWins = Boolean(existing.preserveIdentity) && Number(existing.importedAtMs || 0) >= rosterEditTs;
      const chosenName = csvIdentityWins
        ? (existing.name || cfg.name || slot.defaultName)
        : (cfg.name || existing.name || slot.defaultName);
      const chosenTag = csvIdentityWins
        ? (existing.clanTag || cfg.tag || slot.defaultTag)
        : (cfg.tag || existing.clanTag || slot.defaultTag);
      const chosenLogo = csvIdentityWins
        ? (existing.logo || cfg.logo || '')
        : (cfg.logo !== undefined ? cfg.logo : (existing.logo || ''));
      cumMap[slot.colorName] = {
        colorName: slot.colorName,
        slotIndex: idx,
        color: slot.color,
        name: chosenName,
        clanTag: chosenTag,
        logo: chosenLogo,
        players: Array.isArray(cfg.players) && cfg.players.length > 0 && (!csvIdentityWins || !Array.isArray(existing.players) || existing.players.length === 0)
          ? cfg.players.slice(0, 4)
          : (Array.isArray(existing.players) ? existing.players : []),
        elimsPts: Number(existing.elimsPts || 0),
        placementPts: Number(existing.placementPts || 0),
        totalPts: Number(existing.totalPts || 0),
        booyahs: Number(existing.booyahs || 0),
        matchesPlayed: Number(existing.matchesPlayed || 0),
        ...(csvIdentityWins ? { preserveIdentity: true, importedAtMs: existing.importedAtMs } : {})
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
    const rosterEditTs = Number(this.data.teamNameMapUpdatedAtMs || 0);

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
        if (row.preserveIdentity && Number(row.importedAtMs || 0) >= rosterEditTs) {
          if (row.name) cum.name = row.name;
          if (row.clanTag) cum.clanTag = row.clanTag;
          if (row.logo) cum.logo = row.logo;
          cum.preserveIdentity = true;
          cum.importedAtMs = Number(row.importedAtMs || Date.now());
        }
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
    this.data.updatedAtMs = Date.now();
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
    const rosterEditTs = Number(this.data.teamNameMapUpdatedAtMs || 0);
    const gamesByNum = {};
    for (const [k, rec] of Object.entries(this.data.leaderboard.gamesByNumber || {})) {
      if (!rec) continue;
      gamesByNum[k] = {
        ...rec,
        teams: Array.isArray(rec.teams)
          ? rec.teams.map((row) => {
              const cfg = teamNameMap[row.colorName] || {};
              const keepCsvIdentity = Boolean(row.preserveIdentity) && Number(row.importedAtMs || 0) >= rosterEditTs;
              return {
                ...row,
                name: keepCsvIdentity ? (row.name || cfg.name) : (cfg.name || row.name),
                clanTag: keepCsvIdentity ? (row.clanTag || cfg.tag) : (cfg.tag || row.clanTag),
                logo: keepCsvIdentity ? (row.logo || cfg.logo || '') : (cfg.logo !== undefined ? cfg.logo : row.logo),
                players: Array.isArray(cfg.players) && cfg.players.length > 0 && !keepCsvIdentity
                  ? cfg.players.slice(0, 4)
                  : row.players
              };
            })
          : []
      };
    }
    return {
      tournamentDetails: normalizeTournamentDetails(this.data.tournamentDetails),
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
      streamStarts: {
        ...normalizeStreamStarts(this.data.streamStarts)
      },
      zoneConfig: {
        totalZones: Number(this.data.zoneConfig?.totalZones || 7),
        firstZoneAppearSec: normalizeFirstZoneAppearSec(this.data.zoneConfig?.firstZoneAppearSec, 0),
        phases: Array.isArray(this.data.zoneConfig?.phases)
          ? this.data.zoneConfig.phases.map((p) => ({ ...p }))
          : buildDefaultZonePhases(7)
      },
      designTheme: {
        presetId: VALID_DESIGN_IDS.has(this.data.designTheme?.presetId)
          ? this.data.designTheme.presetId
          : 'jolly-roger',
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

  async importGameStandingsCsv({
    matchNumber = 1,
    csvText = '',
    filename = '',
    teamNameMap = {},
    resolveLogoFn = null,
    applyWinnerToSchedule = true
  }) {
    const parsedRows = _parseStandingsCsvText(csvText);
    const targetGameNum = Math.max(1, Math.min(12, Math.round(Number(matchNumber) || 1)));
    const resolvedLabel = `GAME ${targetGameNum}`;
    const importedAtMs = Date.now();

    const slotByColor = new Map();
    CANONICAL_SLOTS.forEach((slot, idx) => slotByColor.set(slot.colorName, { slot, idx }));

    const usedColors = new Set();
    const rowByColor = new Map();

    const claimCanonicalColor = (parsedRow) => {
      const normCol = parsedRow.rawColor.toUpperCase().replace(/[^A-Z0-9\s]/g, '').trim();
      const aliasCol = STANDINGS_COLOR_ALIASES[normCol] || STANDINGS_COLOR_ALIASES[normCol.replace(/\s+/g, '')];
      if (aliasCol && !usedColors.has(aliasCol)) return aliasCol;
      const slotNumMatch = normCol.match(/^(?:TEAM|SLOT)?\s*(\d{1,2})$/);
      if (slotNumMatch) {
        const sIdx = Number(slotNumMatch[1]) - 1;
        if (sIdx >= 0 && sIdx < CANONICAL_SLOTS.length && !usedColors.has(CANONICAL_SLOTS[sIdx].colorName)) {
          return CANONICAL_SLOTS[sIdx].colorName;
        }
      }
      const nLow = parsedRow.name.toLowerCase();
      const tLow = parsedRow.clanTag.toLowerCase();
      for (const slot of CANONICAL_SLOTS) {
        if (usedColors.has(slot.colorName)) continue;
        const cfg = teamNameMap[slot.colorName] || {};
        if (
          (nLow && String(cfg.name || '').trim().toLowerCase() === nLow)
          || (tLow && String(cfg.tag || '').trim().toLowerCase() === tLow)
        ) {
          return slot.colorName;
        }
      }
      const nextFree = CANONICAL_SLOTS.find((s) => !usedColors.has(s.colorName));
      return nextFree ? nextFree.colorName : null;
    };

    for (const r of parsedRows) {
      const colName = claimCanonicalColor(r);
      if (!colName) continue;
      usedColors.add(colName);
      rowByColor.set(colName, r);
    }

    this._syncCumulativeMetadata(teamNameMap);
    const matchRows = [];
    for (const [colorName, meta] of slotByColor.entries()) {
      const cfg = teamNameMap[colorName] || {};
      const cum = this.data.leaderboard.cumulativeByColor[colorName] || {};
      const csvRow = rowByColor.get(colorName);

      const finalName = csvRow?.name || cfg.name || cum.name || meta.slot.defaultName;
      const finalTag = csvRow?.clanTag || cfg.tag || cum.clanTag || meta.slot.defaultTag;
      const sameAsCfg =
        String(cfg.name || '').trim().toLowerCase() === String(finalName).trim().toLowerCase()
        || String(cfg.tag || '').trim().toUpperCase() === String(finalTag).trim().toUpperCase();

      let finalLogo = (sameAsCfg && cfg.logo) ? cfg.logo : '';
      if (!finalLogo && typeof resolveLogoFn === 'function') {
        finalLogo = resolveLogoFn(finalName, finalTag, cfg) || '';
      }
      if (!finalLogo && sameAsCfg) {
        finalLogo = cum.logo || '';
      }

      matchRows.push({
        colorName,
        slotIndex: meta.idx,
        color: meta.slot.color,
        name: finalName,
        clanTag: finalTag,
        logo: finalLogo,
        players: sameAsCfg && Array.isArray(cfg.players) && cfg.players.length > 0 ? cfg.players.slice(0, 4) : (Array.isArray(cum.players) ? cum.players : []),
        elimsPts: csvRow ? csvRow.elimsPts : 0,
        placementPts: csvRow ? csvRow.placementPts : 0,
        totalPts: csvRow ? csvRow.totalPts : 0,
        booyahs: csvRow ? csvRow.booyahs : 0,
        alive: 0,
        preserveIdentity: Boolean(csvRow && (csvRow.name || csvRow.clanTag)),
        importedAtMs
      });
    }

    const sortedMatch = sortStandingsRows(matchRows);
    const explicitBooyahWinner =
      sortedMatch.find((r) => Number(r.booyahs) > 0)
      || sortedMatch.find((r) => Number(r.placementPts) === 12)
      || sortedMatch[0]
      || null;
    if (explicitBooyahWinner && !sortedMatch.some((r) => Number(r.booyahs) > 0) && Number(explicitBooyahWinner.totalPts) > 0) {
      explicitBooyahWinner.booyahs = 1;
    }

    const nowIso = new Date(importedAtMs).toISOString();
    const matchRecord = {
      id: `game-${targetGameNum}-${importedAtMs}`,
      matchNumber: targetGameNum,
      matchLabel: resolvedLabel,
      recordedAt: nowIso,
      source: 'csv-import',
      importedFile: String(filename || '').slice(0, 120),
      winnerColorName: explicitBooyahWinner?.colorName || '',
      winnerName: explicitBooyahWinner?.name || '',
      winnerTag: explicitBooyahWinner?.clanTag || '',
      winnerLogo: explicitBooyahWinner?.logo || '',
      teams: sortedMatch
    };

    if (!this.data.leaderboard.gamesByNumber || typeof this.data.leaderboard.gamesByNumber !== 'object') {
      this.data.leaderboard.gamesByNumber = {};
    }
    this.data.leaderboard.gamesByNumber[String(targetGameNum)] = matchRecord;
    this.data.leaderboard.header.matchLabel = resolvedLabel;
    this._recomputeCumulativeFromGames(teamNameMap);

    let updatedFixture = null;
    if (applyWinnerToSchedule && explicitBooyahWinner && Number(explicitBooyahWinner.totalPts) > 0) {
      updatedFixture = this._applyWinnerInternal(targetGameNum, {
        winnerTeamKey: explicitBooyahWinner.colorName,
        winnerName: explicitBooyahWinner.name,
        winnerTag: explicitBooyahWinner.clanTag,
        winnerLogo: explicitBooyahWinner.logo
      });
    }

    await this._persist();
    return {
      matchRecord,
      updatedFixture,
      importedRows: rowByColor.size,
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
      widthPx: Number.isFinite(wNum) ? Math.max(180, Math.min(900, Math.round(wNum))) : (prev.widthPx || 405),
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

  async updateZoneConfig({ totalZones, phases, firstZoneAppearSec } = {}, teamNameMap = {}) {
    const prevTotal = Number(this.data.zoneConfig?.totalZones || 7);
    const incoming = Array.isArray(phases) ? phases : (this.data.zoneConfig?.phases || []);
    const appearSec = firstZoneAppearSec !== undefined
      ? firstZoneAppearSec
      : this.data.zoneConfig?.firstZoneAppearSec;
    this.data.zoneConfig = normalizeZoneConfig(totalZones !== undefined ? totalZones : prevTotal, incoming, appearSec);
    await this._persist();
    return this.getState(teamNameMap);
  }

  async updateStreamStarts(payload = {}, teamNameMap = {}) {
    const prev = normalizeStreamStarts(this.data.streamStarts);
    const action = String(payload?.action || '').trim().toLowerCase();
    const nowMs = Date.now();
    const mergedFields = {
      ...(payload.headline !== undefined ? { headline: payload.headline } : {}),
      ...(payload.tagline !== undefined ? { tagline: payload.tagline } : {}),
      ...(payload.bgmLabel !== undefined ? { bgmLabel: payload.bgmLabel } : {}),
      ...(payload.statusText !== undefined ? { statusText: payload.statusText } : {}),
      ...(payload.squadsLabel !== undefined ? { squadsLabel: payload.squadsLabel } : {}),
      ...(payload.socialsText !== undefined ? { socialsText: payload.socialsText } : {}),
      ...(payload.videoSource !== undefined ? { videoSource: payload.videoSource } : {}),
      ...(payload.localVideoUrl !== undefined ? { localVideoUrl: payload.localVideoUrl } : {}),
      ...(payload.localVideoName !== undefined ? { localVideoName: payload.localVideoName } : {}),
      ...(payload.durationSec !== undefined ? { durationSec: payload.durationSec } : {})
    };
    const nextBase = normalizeStreamStarts(mergedFields, prev);

    if (action === 'start') {
      const liveRem = prev.isRunning && prev.startedAtMs
        ? Math.max(0, Math.round(prev.remainingSec - (nowMs - prev.startedAtMs) / 1000))
        : (prev.remainingSec > 0 ? prev.remainingSec : nextBase.durationSec);
      const startFrom = payload.durationSec !== undefined && !prev.isRunning
        ? nextBase.durationSec
        : (liveRem > 0 ? liveRem : nextBase.durationSec);
      nextBase.remainingSec = startFrom;
      nextBase.isRunning = true;
      nextBase.startedAtMs = nowMs;
    } else if (action === 'pause') {
      const liveRem = prev.isRunning && prev.startedAtMs
        ? Math.max(0, Math.round(prev.remainingSec - (nowMs - prev.startedAtMs) / 1000))
        : prev.remainingSec;
      nextBase.remainingSec = liveRem;
      nextBase.isRunning = false;
      nextBase.startedAtMs = null;
    } else if (action === 'reset') {
      nextBase.remainingSec = nextBase.durationSec;
      nextBase.isRunning = false;
      nextBase.startedAtMs = null;
    } else if (payload.durationSec !== undefined && !prev.isRunning) {
      nextBase.remainingSec = nextBase.durationSec;
    }

    this.data.streamStarts = normalizeStreamStarts(nextBase);
    await this._persist();
    return this.getState(teamNameMap);
  }

  async updateTournamentDetails(payload = {}, teamNameMap = {}) {
    const nextDetails = normalizeTournamentDetails(payload, this.data.tournamentDetails);
    this.data.tournamentDetails = nextDetails;

    const dayTitle = buildDayWeekTitle(nextDetails.totalDays, nextDetails.currentDay);
    const fullSubtitle = nextDetails.stageTitle
      ? `${nextDetails.stageTitle} • ${dayTitle}`
      : dayTitle;

    this.data.leaderboard.header = {
      ...this.data.leaderboard.header,
      brandTitle: nextDetails.name,
      subtitle: fullSubtitle,
      groupLabel: nextDetails.groupLabel
    };
    this.data.schedule.header = {
      ...this.data.schedule.header,
      brand: nextDetails.name,
      subtitle: fullSubtitle
    };
    this.data.underMapAd = {
      ...(this.data.underMapAd || buildDefaultUnderMapAd('')),
      tournamentName: nextDetails.name,
      tournamentLogo: nextDetails.logo
    };

    await this._persist();
    return this.getState(teamNameMap);
  }

  async updateDesignTheme({ presetId } = {}, teamNameMap = {}) {
    const rawCleanId = String(presetId || '').trim();
    const cleanId = (rawCleanId === 'obsidian-gold' || rawCleanId === 'cyber-volt') ? 'electric-volt' : rawCleanId;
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

