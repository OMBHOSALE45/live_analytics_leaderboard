import React, { useEffect, useMemo, useRef, useState } from 'react';
import StreamStartsActionPanel from './StreamStartsActionPanel';
import ElectricVoltScheduleAndStartPoster from './ElectricVoltScheduleAndStartPoster';
import ValkyrieAeroScheduleAndStartPoster from './ValkyrieAeroScheduleAndStartPoster';
import FrostIceStartingScreen from './FrostIceStartingScreen';
import JollyRogerStartingScreen from './JollyRogerStartingScreen';
import { resolveBroadcastSlateTheme } from '../utils/broadcastThemes';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';
import {
  BoundaryCometBox,
  BroadcastBackdropCanvas,
  CornerReticles
} from './BroadcastStageAtmosphere';

function resolveYoutubeEmbed(rawUrl) {
  if (!rawUrl) return '';
  try {
    const u = new URL(String(rawUrl).trim());
    let videoId = '';
    if (u.hostname.includes('youtu.be')) {
      videoId = u.pathname.replace(/^\/+/, '').split('/')[0];
    } else if (u.pathname.startsWith('/shorts/')) {
      videoId = u.pathname.split('/')[2] || '';
    } else if (u.pathname.startsWith('/embed/')) {
      videoId = u.pathname.split('/')[2] || '';
    } else {
      videoId = u.searchParams.get('v') || '';
    }
    if (!videoId) return '';
    return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&mute=1&loop=1&playlist=${encodeURIComponent(videoId)}&controls=0&rel=0`;
  } catch {
    return '';
  }
}

function isImagePath(url) {
  return /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(String(url || '').trim());
}

function resolveMediaUrl(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';
  if (/^(?:https?:|data:|blob:)/i.test(s) || s.startsWith('/uploads/') || s.startsWith('/api/')) return s;
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

function formatCountdownParts(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return {
      isHours: true,
      a: String(h).padStart(2, '0'),
      b: String(m).padStart(2, '0'),
      c: String(sec).padStart(2, '0'),
      labelA: 'HRS',
      labelB: 'MIN',
      labelC: 'SEC'
    };
  }
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return {
    isHours: false,
    a: String(m).padStart(2, '0'),
    b: String(sec).padStart(2, '0'),
    labelA: 'MIN',
    labelB: 'SEC'
  };
}

/**
 * Full-colour painterly & sketchy-border visual tokens for all 10 tournament presets.
 * Exact preset IDs match server/tournament_store.js DESIGN_PRESETS.
 */
const THEME_CONFIGS = {
  'jolly-roger': {
    id: 'jolly-roger',
    label: 'JOLLY ROGER',
    bgBase: '#18110f',
    bgGrad: 'linear-gradient(135deg, #2b1411 0%, #191311 45%, #4a1010 100%)',
    bgPhoto: '/jolly-roger/deck_bg.jpg',
    bgPhotoOpacity: 0.42,
    p1: '#C82222', // crimson acrylic
    p2: '#D4AF37', // weathered pirate gold
    p3: '#9E9386', // steel rope bone
    ink: '#080504',
    paper: '#F5F0E6',
    panelDark: '#1C1513',
    tape: 'rgba(212, 175, 55, 0.72)',
    halftone: 'rgba(245, 240, 230, 0.14)',
    fontDisplay: "'Cinzel', 'Barlow Condensed', serif",
    fontBody: "'Barlow Condensed', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#140806',
    headlineStroke: '#090504',
    emblemImg: '/jolly-roger/header_skull.png',
    motto: 'NO QUARTER'
  },
  samurai: {
    id: 'samurai',
    label: 'SHOGUNATE',
    bgBase: '#2a0f0e',
    bgGrad: 'linear-gradient(135deg, #7a1414 0%, #3b1312 42%, #d8c29a 100%)',
    bgPhoto: '/samurai/schedule_bg.jpg',
    bgPhotoOpacity: 0.34,
    p1: '#C41F1F', // torii vermilion
    p2: '#E5B94C', // antique brass
    p3: '#F5EBD5', // washi cream
    ink: '#120A08',
    paper: '#FAF2DF',
    panelDark: '#1E1412',
    tape: 'rgba(245, 235, 213, 0.78)',
    halftone: 'rgba(18, 10, 8, 0.22)',
    fontDisplay: "'Permanent Marker', 'Barlow Condensed', sans-serif",
    fontBody: "'Barlow Condensed', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#160B09',
    headlineStroke: '#120907',
    motto: 'HONOR & STEEL'
  },
  'theme-4-frost': {
    id: 'theme-4-frost',
    label: 'FROST CRYSTAL',
    bgBase: '#05224A',
    bgGrad: 'linear-gradient(135deg, #023E8A 0%, #0077B6 48%, #00B4D8 100%)',
    p1: '#48CAE4', // glacial cyan
    p2: '#FFFFFF', // snow white
    p3: '#0096C7', // deep cryo blue
    ink: '#04172D',
    paper: '#F0FAFF',
    panelDark: '#06264F',
    tape: 'rgba(224, 247, 255, 0.72)',
    halftone: 'rgba(255, 255, 255, 0.16)',
    fontDisplay: "'Exo 2', 'Syne', sans-serif",
    fontBody: "'Exo 2', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#041F3E',
    headlineStroke: '#04172D',
    motto: 'ABSOLUTE ZERO'
  },
  'theme-8-celestial-amethyst': {
    id: 'theme-8-celestial-amethyst',
    label: 'CELESTIAL',
    bgBase: '#160A2E',
    bgGrad: 'linear-gradient(135deg, #3B0F70 0%, #190B36 50%, #7E22CE 100%)',
    p1: '#B366FF', // glowing amethyst
    p2: '#F7B267', // peach-gold
    p3: '#F472B6', // nebula pink
    ink: '#0A0416',
    paper: '#FBF4FF',
    panelDark: '#1A0E35',
    tape: 'rgba(247, 178, 103, 0.7)',
    halftone: 'rgba(247, 178, 103, 0.16)',
    fontDisplay: "'Cinzel Decorative', 'Cinzel', serif",
    fontBody: "'Plus Jakarta Sans', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#1A0B33',
    headlineStroke: '#0A0416',
    motto: 'ASTRAL REIGN'
  },
  'theme-ff-old-winterlands': {
    id: 'theme-ff-old-winterlands',
    label: 'WINTERLANDS',
    bgBase: '#0B1D33',
    bgGrad: 'linear-gradient(135deg, #0E2B4D 0%, #12375E 48%, #8E1426 100%)',
    p1: '#D92638', // festive crimson
    p2: '#FFB703', // fairy gold
    p3: '#6CE5FF', // frosty cyan
    ink: '#05101E',
    paper: '#F6FBFF',
    panelDark: '#0D223A',
    tape: 'rgba(108, 229, 255, 0.65)',
    halftone: 'rgba(255, 255, 255, 0.14)',
    fontDisplay: "'Oswald', 'Anton', sans-serif",
    fontBody: "'Montserrat', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#160B02',
    headlineStroke: '#061221',
    motto: 'FROST & FIRE'
  },
  'vice-city': {
    id: 'vice-city',
    label: 'VICE CITY',
    bgBase: '#1F083E',
    bgGrad: 'linear-gradient(135deg, #FF2E97 0%, #5B1076 48%, #1C0A3B 100%)',
    p1: '#FF2E97', // flamingo neon pink
    p2: '#FF9A44', // Miami sunset orange
    p3: '#00F5D4', // ocean aqua
    ink: '#10031E',
    paper: '#FFF7FC',
    panelDark: '#21093E',
    tape: 'rgba(0, 245, 212, 0.72)',
    halftone: 'rgba(255, 230, 0, 0.16)',
    fontDisplay: "'Bebas Neue', 'Teko', sans-serif",
    fontBody: "'Teko', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#1B0426',
    headlineStroke: '#0E021C',
    motto: 'SUNSET DRIVE'
  },
  'arctic-titanium': {
    id: 'arctic-titanium',
    label: 'ARCTIC TITANIUM',
    bgBase: '#0A172A',
    bgGrad: 'linear-gradient(135deg, #0D2947 0%, #0A172A 46%, #0284C7 100%)',
    p1: '#38BDF8', // cryo cyan
    p2: '#E0F2FE', // titanium chrome
    p3: '#0EA5E9', // alloy blue
    ink: '#040B16',
    paper: '#F0F9FF',
    panelDark: '#0D1E34',
    tape: 'rgba(56, 189, 248, 0.72)',
    halftone: 'rgba(224, 242, 254, 0.14)',
    fontDisplay: "'Exo 2', 'Rajdhani', sans-serif",
    fontBody: "'Rajdhani', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#04172B',
    headlineStroke: '#040B16',
    motto: 'CRYO PROTOCOL'
  },
  'hyper-street': {
    id: 'hyper-street',
    label: 'HYPER STREET',
    bgBase: '#180B30',
    bgGrad: 'linear-gradient(135deg, #34115C 0%, #190B32 44%, #9E0E3B 100%)',
    p1: '#FF2E63', // high-voltage magenta
    p2: '#FFE600', // arcade yellow
    p3: '#00F5D4', // electric cyan
    ink: '#07040F',
    paper: '#FFFDF0',
    panelDark: '#170B2D',
    tape: 'rgba(255, 230, 0, 0.85)',
    halftone: 'rgba(255, 230, 0, 0.19)',
    fontDisplay: "'Bungee', 'Anton', sans-serif",
    fontBody: "'Chakra Petch', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#08040F',
    headlineStroke: '#07040F',
    motto: 'NEO-TOKYO LIVE'
  },
  'electric-volt': {
    id: 'electric-volt',
    label: 'ELECTRIC VOLT',
    bgBase: '#141418',
    bgGrad: 'linear-gradient(135deg, #1E1E24 0%, #141418 55%, #0e0e12 100%)',
    p1: '#FFE500',
    p2: '#1D52FF',
    p3: '#FFFFFF',
    ink: '#0e0e12',
    paper: '#FFFFFF',
    panelDark: '#141418',
    tape: 'rgba(255, 229, 0, 0.85)',
    halftone: 'rgba(255, 229, 0, 0.14)',
    fontDisplay: "'Barlow Condensed', 'Teko', sans-serif",
    fontBody: "'Inter', 'Barlow Condensed', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#141418',
    headlineStroke: '#0e0e12',
    motto: 'HIGH VOLTAGE'
  },
  'valkyrie-aero': {
    id: 'valkyrie-aero',
    label: 'VALKYRIE AERO',
    bgBase: '#0A0C12',
    bgGrad: 'linear-gradient(135deg, #1E2230 0%, #0D1019 44%, #880E2B 100%)',
    p1: '#FF2A4B', // razor crimson
    p2: '#F8FAFC', // aero white
    p3: '#E11D48', // velocity ruby
    ink: '#040508',
    paper: '#F8FAFC',
    panelDark: '#111520',
    tape: 'rgba(255, 42, 75, 0.8)',
    halftone: 'rgba(248, 250, 252, 0.14)',
    fontDisplay: "'Barlow Condensed', 'Anton', sans-serif",
    fontBody: "'Chakra Petch', 'Space Grotesk', sans-serif",
    fontMono: "'Space Mono', monospace",
    timerText: '#0B0E16',
    headlineStroke: '#040508',
    motto: 'MACH VELOCITY'
  }
};

function ThemeSketchEmblem({ theme }) {
  if (theme.emblemImg) {
    return (
      <img
        src={theme.emblemImg}
        alt=""
        draggable={false}
        className="w-24 h-24 object-contain drop-shadow-[4px_4px_0px_rgba(0,0,0,0.85)] select-none"
      />
    );
  }
  const { p1, p2, p3, ink } = theme;
  switch (theme.id) {
    case 'samurai':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_rgba(0,0,0,0.75)]" aria-hidden="true">
          <circle cx="55" cy="55" r="36" fill={p1} stroke={ink} strokeWidth="4" />
          <path d="M18 90 L92 20 M92 90 L18 20" stroke={p3} strokeWidth="6.5" strokeLinecap="round" />
          <path d="M18 90 L92 20 M92 90 L18 20" stroke={ink} strokeWidth="2" strokeLinecap="round" />
          <polygon points="55,14 66,34 44,34" fill={p2} stroke={ink} strokeWidth="3" />
          <rect x="28" y="38" width="54" height="9" rx="1" fill={p2} stroke={ink} strokeWidth="3" />
          <rect x="36" y="47" width="7" height="40" fill={p2} stroke={ink} strokeWidth="2.5" />
          <rect x="67" y="47" width="7" height="40" fill={p2} stroke={ink} strokeWidth="2.5" />
        </svg>
      );
    case 'theme-4-frost':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_rgba(4,23,45,0.85)]" aria-hidden="true">
          <polygon points="55,6 88,30 88,80 55,104 22,80 22,30" fill={p1} stroke={ink} strokeWidth="4" />
          <polygon points="55,18 76,34 76,76 55,92 34,76 34,34" fill={p2} stroke={ink} strokeWidth="3" />
          <path d="M55 20 V90 M24 55 H86 M34 34 L76 76 M76 34 L34 76" stroke={p3} strokeWidth="4" strokeLinecap="round" />
          <circle cx="55" cy="55" r="10" fill={p1} stroke={ink} strokeWidth="3" />
        </svg>
      );
    case 'theme-8-celestial-amethyst':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_rgba(10,4,22,0.85)]" aria-hidden="true">
          <polygon points="55,8 66,42 102,55 66,68 55,102 44,68 8,55 44,42" fill={p2} stroke={ink} strokeWidth="4" />
          <circle cx="55" cy="55" r="19" fill={p1} stroke={ink} strokeWidth="4" />
          <path d="M50 40 A14 14 0 1 0 68 62 A11 11 0 1 1 50 40 Z" fill={p2} />
          <circle cx="84" cy="24" r="5" fill={p3} stroke={ink} strokeWidth="2.5" />
          <circle cx="24" cy="84" r="4" fill={p2} stroke={ink} strokeWidth="2" />
        </svg>
      );
    case 'theme-ff-old-winterlands':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_rgba(5,16,30,0.85)]" aria-hidden="true">
          <circle cx="55" cy="55" r="40" fill={p1} stroke={ink} strokeWidth="4" />
          <path d="M55 18 V92 M18 55 H92 M29 29 L81 81 M81 29 L29 81" stroke={p3} strokeWidth="5.5" strokeLinecap="round" />
          <polygon points="55,34 62,48 76,55 62,62 55,76 48,62 34,55 48,48" fill={p2} stroke={ink} strokeWidth="3" />
        </svg>
      );
    case 'vice-city':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_rgba(16,3,30,0.9)]" aria-hidden="true">
          <circle cx="55" cy="52" r="38" fill={p2} stroke={ink} strokeWidth="4" />
          <rect x="14" y="56" width="82" height="7" fill={p1} />
          <rect x="14" y="68" width="82" height="6" fill="#2B0B4F" />
          <rect x="14" y="79" width="82" height="6" fill={p3} />
          <path d="M54 92 Q50 62 57 38" stroke={ink} strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M57 38 Q35 28 24 44 M57 38 Q42 18 68 20 M57 38 Q78 24 88 42" stroke={ink} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'arctic-titanium':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_rgba(4,11,22,0.9)]" aria-hidden="true">
          <polygon points="55,8 96,32 96,78 55,102 14,78 14,32" fill="#0D2947" stroke={p2} strokeWidth="4" />
          <circle cx="55" cy="55" r="24" fill="none" stroke={p1} strokeWidth="5" strokeDasharray="12 6" />
          <path d="M55 20 V40 M55 70 V90 M20 55 H40 M70 55 H90" stroke={p2} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="55" cy="55" r="8" fill={p1} stroke={ink} strokeWidth="3" />
        </svg>
      );
    case 'electric-volt':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24" aria-hidden="true">
          <polygon points="55,10 95,55 55,100 15,55" fill="#141418" stroke={p1} strokeWidth="4.5" />
          <polygon points="58,24 38,60 54,60 50,86 72,48 56,48" fill={p1} stroke={p2} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 'valkyrie-aero':
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_rgba(4,5,8,0.92)]" aria-hidden="true">
          <path d="M8 28 L55 58 L102 28 L92 52 L55 78 L18 52 Z" fill={p1} stroke={ink} strokeWidth="4" strokeLinejoin="round" />
          <path d="M18 56 L55 82 L92 56 L84 74 L55 96 L26 74 Z" fill={p2} stroke={ink} strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="55,14 67,38 55,50 43,38" fill={p2} stroke={ink} strokeWidth="3" />
        </svg>
      );
    case 'hyper-street':
    default:
      return (
        <svg viewBox="0 0 110 110" className="w-24 h-24 drop-shadow-[4px_4px_0px_#07040F]" aria-hidden="true">
          <polygon
            points="55,4 68,26 94,16 84,42 106,55 84,68 94,94 68,84 55,106 42,84 16,94 26,68 4,55 26,42 16,16 42,26"
            fill={p2}
            stroke={ink}
            strokeWidth="4"
          />
          <polygon points="62,20 34,60 54,60 44,92 78,48 56,48" fill={p1} stroke={ink} strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx="84" cy="24" r="6" fill={p3} stroke={ink} strokeWidth="2.5" />
        </svg>
      );
  }
}

function StreamStartsSketchyPanel({
  streamStarts = {},
  schedule = {},
  leaderboardHeader = {},
  tournamentDetails = null,
  obsMode = false,
  designPresetId = ''
}) {
  const docDesign = typeof document !== 'undefined' ? (document.documentElement?.getAttribute('data-design') || '') : '';
  const presetKey = String(designPresetId || docDesign || 'hyper-street').trim();
  const theme = THEME_CONFIGS[presetKey] || THEME_CONFIGS['hyper-street'];

  const [nowMs, setNowMs] = useState(() => Date.now());
  const previewWrapRef = useRef(null);
  const videoRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.65);
  const [videoError, setVideoError] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (obsMode || !previewWrapRef.current) return undefined;
    const el = previewWrapRef.current;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setPreviewScale(Math.min(1, w / 1085));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [obsMode]);

  const durationSec = Math.max(10, Number(streamStarts.durationSec) || 300);
  const baseRemSec = Number.isFinite(Number(streamStarts.remainingSec))
    ? Math.max(0, Number(streamStarts.remainingSec))
    : durationSec;
  const isRunning = Boolean(streamStarts.isRunning && streamStarts.startedAtMs);
  const liveRemainingSec = isRunning
    ? Math.max(0, baseRemSec - (nowMs - Number(streamStarts.startedAtMs)) / 1000)
    : baseRemSec;
  const isZero = liveRemainingSec <= 0.1;
  const progressPct = Math.max(0, Math.min(100, ((durationSec - liveRemainingSec) / durationSec) * 100));
  const timerParts = formatCountdownParts(Math.ceil(liveRemainingSec));

  // Resolve all scheduled games for the day according to schedule.totalMatches
  const fixtures = Array.isArray(schedule?.fixtures) ? schedule.fixtures : [];
  const totalMatches = Math.max(1, Math.min(12, Number(schedule?.totalMatches) || fixtures.length || 6));
  const dailyGames = useMemo(() => {
    return Array.from({ length: totalMatches }, (_, idx) => {
      const f = fixtures[idx];
      const matchNumber = Number(f?.matchNumber) || idx + 1;
      return {
        key: f?.id || `game-${matchNumber}`,
        matchNumber,
        label: f?.label || `GAME ${matchNumber}`,
        mapName: String(f?.mapName || 'TBD').toUpperCase(),
        status: f?.status || 'Upcoming'
      };
    });
  }, [fixtures, totalMatches]);

  // Resolve highlights media slot
  const highlightConfig = schedule?.highlightConfig || {};
  const isLocalUpload = streamStarts.videoSource === 'local_file';
  const isTransparent = streamStarts.videoSource === 'transparent'
    || (!isLocalUpload && highlightConfig.mode === 'transparent');
  const mode = isLocalUpload ? 'local_file' : (highlightConfig.mode || 'url');
  const youtubeEmbed = !isTransparent && !isLocalUpload && mode === 'youtube'
    ? resolveYoutubeEmbed(highlightConfig.youtubeUrl || highlightConfig.url)
    : '';
  const activeMediaSrc = isTransparent
    ? ''
    : isLocalUpload
      ? resolveMediaUrl(streamStarts.localVideoUrl)
      : (mode === 'local_file'
          ? resolveMediaUrl(highlightConfig.localFileUrl)
          : mode === 'image'
            ? resolveMediaUrl(highlightConfig.imageUrl || highlightConfig.url)
            : resolveMediaUrl(highlightConfig.url));

  useEffect(() => {
    setVideoError('');
    if (!activeMediaSrc || isTransparent || (mode === 'youtube' && youtubeEmbed)) return;
    const vid = videoRef.current;
    if (vid && typeof vid.play === 'function') {
      vid.play().catch(() => {});
    }
  }, [activeMediaSrc, isTransparent, mode, youtubeEmbed]);

  const headline = String(streamStarts.headline || 'STREAM STARTS IN').toUpperCase();
  const tagline = String(streamStarts.tagline || 'DROP IN SOON!').toUpperCase();
  const bgmLabel = String(streamStarts.bgmLabel || 'WINTERLANDS LOBBY I').toUpperCase();
  const statusText = isZero ? 'LIVE NOW' : String(streamStarts.statusText || 'STANDBY').toUpperCase();
  const squadsLabel = String(streamStarts.squadsLabel || '12 SQUADS • LOBBY LIVE').toUpperCase();
  const socialsText = String(streamStarts.socialsText || 'YT • IG • DISCORD').toUpperCase();
  const brandTitle = String(
    tournamentDetails?.name || schedule?.header?.brand || leaderboardHeader?.brandTitle || ''
  ).toUpperCase();

  // Compact centered 16:9 Highlights Video viewport (28.9% of canvas area -> >71% pure painted design!)
  const VID_W = 560;
  const VID_H = 315;
  const VID_X = Math.round((1085 - VID_W) / 2); // 262
  const VID_Y = 186;

  const cutoutClipPath = isTransparent && obsMode
    ? `polygon(evenodd, 0 0, 1085px 0, 1085px 610px, 0 610px, 0 0, ${VID_X}px ${VID_Y}px, ${VID_X}px ${VID_Y + VID_H}px, ${VID_X + VID_W}px ${VID_Y + VID_H}px, ${VID_X + VID_W}px ${VID_Y}px, ${VID_X}px ${VID_Y}px)`
    : undefined;

  const eqHeights = [45, 92, 62, 100, 38, 84, 58, 95, 48, 76];
  const casterTheme = resolveBroadcastSlateTheme(designPresetId);
  const cd = casterTheme.casterDesk || {};
  const cometEnd = cd.cometStops?.[2] || '#fecdd3';

  const stage = (
    <div
      data-design={theme.id}
      className="ss-stage relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: isTransparent && obsMode ? 'transparent' : theme.bgBase,
        fontFamily: theme.fontBody
      }}
    >
      <style>{`
        @keyframes ssEqBounce {
          0%, 100% { transform: scaleY(0.32); }
          50% { transform: scaleY(1); }
        }
        @keyframes ssDotPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.82); }
        }
        @keyframes ssLiveShake {
          0%, 100% { transform: rotate(-1.5deg) scale(1); }
          50% { transform: rotate(-1.5deg) scale(1.03); }
        }
      `}</style>

      {/* Inline SVG Filters for authentic hand-inked sketchy jitter */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="ss-rough-ink" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="ss-paint-edge" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.025 0.08" numOctaves="3" seed="14" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="5.5" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* FULL-COLOURED PAINTERLY & SKETCHY BACKDROP LAYER (cutout applied in transparent OBS mode) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: theme.bgGrad,
          clipPath: cutoutClipPath
        }}
      >
        {/* Optional theme photo texture wash */}
        {theme.bgPhoto && (
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url('${theme.bgPhoto}')`,
              opacity: theme.bgPhotoOpacity,
              mixBlendMode: 'luminosity'
            }}
          />
        )}

        {/* Vibrant acrylic paint slashes, drips & speed lines */}
        <svg viewBox="0 0 1085 610" className="absolute inset-0 w-full h-full" aria-hidden="true">
          {/* Bold sweeping acrylic brush washes */}
          <path d="M-20 42 L340 -10 L390 120 L-30 190 Z" fill={theme.p1} opacity="0.52" filter="url(#ss-paint-edge)" />
          <path d="M740 -15 L1110 20 L1100 185 L680 115 Z" fill={theme.p3} opacity="0.38" filter="url(#ss-paint-edge)" />
          <path d="M-25 460 L290 385 L340 620 L-30 625 Z" fill={theme.p2} opacity="0.45" filter="url(#ss-paint-edge)" />
          <path d="M750 400 L1115 350 L1110 625 L710 620 Z" fill={theme.p1} opacity="0.5" filter="url(#ss-paint-edge)" />
          {/* Secondary dry-brush highlight streaks */}
          <path d="M-10 250 L295 215 L280 268 L-15 300 Z" fill={theme.p3} opacity="0.28" filter="url(#ss-paint-edge)" />
          <path d="M810 260 L1100 220 L1105 278 L798 318 Z" fill={theme.p2} opacity="0.36" filter="url(#ss-paint-edge)" />
          {/* Radial comic speed lines bursting from center behind the design wings */}
          <g stroke={theme.paper} strokeOpacity="0.14" strokeWidth="2.5" strokeLinecap="round">
            <line x1="20" y1="30" x2="210" y2="145" />
            <line x1="90" y1="15" x2="245" y2="132" />
            <line x1="15" y1="155" x2="215" y2="210" />
            <line x1="1065" y1="30" x2="875" y2="145" />
            <line x1="990" y1="15" x2="840" y2="130" />
            <line x1="1070" y1="155" x2="870" y2="210" />
            <line x1="20" y1="575" x2="225" y2="475" />
            <line x1="1065" y1="575" x2="860" y2="475" />
          </g>
          {/* Cross-hatched ink corners */}
          <g stroke={theme.ink} strokeOpacity="0.55" strokeWidth="2">
            <path d="M8 28 L28 8 M8 44 L44 8 M8 60 L60 8 M8 76 L76 8" />
            <path d="M1077 28 L1057 8 M1077 44 L1041 8 M1077 60 L1025 8 M1077 76 L1009 8" />
            <path d="M8 582 L28 602 M8 566 L44 602 M8 550 L60 602" />
            <path d="M1077 582 L1057 602 M1077 566 L1041 602 M1077 550 L1025 602" />
          </g>
          {/* Acrylic paint splatters */}
          <circle cx="54" cy="186" r="8" fill={theme.p2} stroke={theme.ink} strokeWidth="2.5" />
          <circle cx="76" cy="202" r="4" fill={theme.p1} stroke={theme.ink} strokeWidth="2" />
          <circle cx="1030" cy="192" r="9" fill={theme.p1} stroke={theme.ink} strokeWidth="2.5" />
          <circle cx="1010" cy="212" r="4.5" fill={theme.p3} stroke={theme.ink} strokeWidth="2" />
          <circle cx="48" cy="488" r="6" fill={theme.p3} stroke={theme.ink} strokeWidth="2" />
          <circle cx="1038" cy="482" r="7" fill={theme.p2} stroke={theme.ink} strokeWidth="2" />
          {/* Paint splatter bursts near top masthead corners */}
          <circle cx="238" cy="44" r="5" fill={theme.p1} />
          <circle cx="248" cy="54" r="3" fill={theme.p2} />
          <circle cx="842" cy="42" r="5" fill={theme.p3} />
          <circle cx="830" cy="54" r="3.5" fill={theme.p1} />
        </svg>

        {/* Halftone dot textures along outer edges */}
        <div
          className="absolute inset-x-0 bottom-0 h-32 opacity-70"
          style={{
            backgroundImage: `radial-gradient(${theme.halftone} 2px, transparent 2.2px)`,
            backgroundSize: '10px 10px'
          }}
        />
        <div
          className="absolute top-0 left-0 w-72 h-40 opacity-50"
          style={{
            backgroundImage: `radial-gradient(${theme.halftone} 1.8px, transparent 2px)`,
            backgroundSize: '9px 9px',
            maskImage: 'radial-gradient(ellipse at top left, black 25%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(ellipse at top left, black 25%, transparent 72%)'
          }}
        />
        <div
          className="absolute top-0 right-0 w-72 h-40 opacity-50"
          style={{
            backgroundImage: `radial-gradient(${theme.halftone} 1.8px, transparent 2px)`,
            backgroundSize: '9px 9px',
            maskImage: 'radial-gradient(ellipse at top right, black 25%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(ellipse at top right, black 25%, transparent 72%)'
          }}
        />
      </div>

      {/* Caster-Window Animated Grid, Sweeping Beams & 60fps Canvas Particles */}
      <BroadcastBackdropCanvas
        theme={casterTheme}
        clipPath={cutoutClipPath}
        showBands={false}
        particleCount={44}
      />

      {/* OUTER SKETCHY DOUBLE INK BORDER + CORNER MASKING TAPE */}
      <svg viewBox="0 0 1085 610" className="absolute inset-0 w-full h-full pointer-events-none z-20" aria-hidden="true">
        <rect x="8" y="8" width="1069" height="594" fill="none" stroke={theme.ink} strokeWidth="7" filter="url(#ss-rough-ink)" />
        <rect x="14" y="14" width="1057" height="582" fill="none" stroke={theme.p2} strokeWidth="2.5" strokeDasharray="34 10 14 8" filter="url(#ss-rough-ink)" />
        {/* Torn masking tape strips holding the 4 frame corners */}
        <polygon points="-8,34 52,-12 72,8 10,56" fill={theme.tape} stroke={theme.ink} strokeWidth="2.5" />
        <polygon points="1032,-12 1094,34 1076,56 1014,8" fill={theme.tape} stroke={theme.ink} strokeWidth="2.5" />
        <polygon points="10,554 72,602 52,622 -8,576" fill={theme.tape} stroke={theme.ink} strokeWidth="2.5" />
        <polygon points="1014,602 1076,554 1094,576 1032,622" fill={theme.tape} stroke={theme.ink} strokeWidth="2.5" />
      </svg>

      {/* =================================================================
          TOP PAINTED MASTHEAD (Headline + Giant Slanted Countdown Plaque)
          ================================================================= */}
      <header className="absolute top-[22px] left-[28px] right-[28px] h-[146px] z-30 flex flex-col items-center justify-between">
        {/* Top micro-badges row */}
        <div className="w-full flex items-center justify-between px-1">
          {/* Left: Brand & Standby Stamp */}
          <div
            className="flex items-center gap-2 px-3 py-1 -rotate-1"
            style={{
              backgroundColor: theme.panelDark,
              border: `3px solid ${theme.ink}`,
              boxShadow: `4px 4px 0px ${theme.p1}`
            }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{
                backgroundColor: isZero ? '#22c55e' : '#ff2e54',
                animation: 'ssDotPulse 1s ease-in-out infinite'
              }}
            />
            <span className="text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: theme.paper, fontFamily: theme.fontMono }}>
              {brandTitle || 'LIVE BROADCAST'}
            </span>
            <span className="px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider" style={{ backgroundColor: theme.p1, color: '#fff', fontFamily: theme.fontMono }}>
              {statusText}
            </span>
          </div>

          {/* Right: Event Schedule Ticket */}
          <div
            className="px-3.5 py-1 rotate-1 flex items-center gap-2"
            style={{
              backgroundColor: theme.p2,
              color: theme.timerText,
              border: `3px solid ${theme.ink}`,
              boxShadow: `4px 4px 0px ${theme.ink}`,
              fontFamily: theme.fontMono
            }}
          >
            <span className="text-[11px] font-bold tracking-[0.1em] uppercase">
              {String(theme.label)} • {totalMatches} MATCHES
            </span>
          </div>
        </div>

        {/* Center Hero Pair: Huge Outlined Headline + Giant Tilted Countdown Plaque */}
        <div className="w-full flex items-center justify-center gap-6 px-2 pb-1">
          <div className="relative flex flex-col items-end">
            <h1
              className="uppercase font-black leading-[0.9] tracking-[0.02em] -skew-x-6 whitespace-nowrap"
              style={{
                fontFamily: theme.fontDisplay,
                fontSize: headline.length > 18 ? '44px' : '54px',
                color: theme.paper,
                WebkitTextStroke: `2.5px ${theme.headlineStroke}`,
                paintOrder: 'stroke fill',
                textShadow: `6px 6px 0px ${theme.p1}, 9px 9px 0px ${theme.ink}`
              }}
            >
              {headline}
            </h1>
            {/* Rough hand-painted underline brush stroke */}
            <svg viewBox="0 0 360 16" className="w-full h-3.5 -mt-0.5" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M4 10 Q90 3 185 8 T356 6"
                fill="none"
                stroke={theme.p2}
                strokeWidth="7"
                strokeLinecap="round"
                filter="url(#ss-rough-ink)"
              />
              <path
                d="M18 13 Q140 9 348 11"
                fill="none"
                stroke={theme.ink}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Slanted Acrylic Countdown Clock Box */}
          <div
            className="relative px-5 py-1.5 flex items-center justify-center gap-1"
            style={{
              backgroundColor: isZero ? '#22c55e' : theme.p2,
              border: `4px solid ${theme.ink}`,
              boxShadow: `6px 6px 0px ${theme.p1}, 10px 10px 0px ${theme.ink}`,
              transform: 'rotate(-2deg) skewX(-6deg)',
              animation: isZero ? 'ssLiveShake 0.8s ease-in-out infinite' : undefined
            }}
          >
            {isZero ? (
              <span
                className="text-[46px] font-black leading-none tracking-[0.06em] px-4 py-1"
                style={{ fontFamily: theme.fontDisplay, color: theme.ink }}
              >
                LIVE NOW!
              </span>
            ) : timerParts.isHours ? (
              <>
                <div className="flex flex-col items-center">
                  <span className="text-[48px] font-black leading-[0.88] tabular-nums" style={{ fontFamily: "'Anton', 'Barlow Condensed', sans-serif", color: theme.timerText }}>{timerParts.a}</span>
                  <span className="text-[9px] font-bold tracking-[0.2em]" style={{ fontFamily: theme.fontMono, color: theme.timerText }}>{timerParts.labelA}</span>
                </div>
                <span className="text-[40px] font-black leading-none -mt-3 mx-0.5" style={{ fontFamily: "'Anton', sans-serif", color: theme.timerText }}>:</span>
                <div className="flex flex-col items-center">
                  <span className="text-[48px] font-black leading-[0.88] tabular-nums" style={{ fontFamily: "'Anton', 'Barlow Condensed', sans-serif", color: theme.timerText }}>{timerParts.b}</span>
                  <span className="text-[9px] font-bold tracking-[0.2em]" style={{ fontFamily: theme.fontMono, color: theme.timerText }}>{timerParts.labelB}</span>
                </div>
                <span className="text-[40px] font-black leading-none -mt-3 mx-0.5" style={{ fontFamily: "'Anton', sans-serif", color: theme.timerText }}>:</span>
                <div className="flex flex-col items-center">
                  <span className="text-[48px] font-black leading-[0.88] tabular-nums" style={{ fontFamily: "'Anton', 'Barlow Condensed', sans-serif", color: theme.timerText }}>{timerParts.c}</span>
                  <span className="text-[9px] font-bold tracking-[0.2em]" style={{ fontFamily: theme.fontMono, color: theme.timerText }}>{timerParts.labelC}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col items-center min-w-[66px]">
                  <span className="text-[58px] font-black leading-[0.86] tabular-nums" style={{ fontFamily: "'Anton', 'Barlow Condensed', sans-serif", color: theme.timerText }}>{timerParts.a}</span>
                  <span className="text-[10px] font-bold tracking-[0.22em] mt-0.5" style={{ fontFamily: theme.fontMono, color: theme.timerText }}>{timerParts.labelA}</span>
                </div>
                <span className="text-[46px] font-black leading-none -mt-4 mx-0.5" style={{ fontFamily: "'Anton', sans-serif", color: theme.p1, WebkitTextStroke: `2px ${theme.ink}` }}>:</span>
                <div className="flex flex-col items-center min-w-[66px]">
                  <span className="text-[58px] font-black leading-[0.86] tabular-nums" style={{ fontFamily: "'Anton', 'Barlow Condensed', sans-serif", color: theme.timerText }}>{timerParts.b}</span>
                  <span className="text-[10px] font-bold tracking-[0.22em] mt-0.5" style={{ fontFamily: theme.fontMono, color: theme.timerText }}>{timerParts.labelB}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* =================================================================
          LEFT PAINTED & SKETCHY DESIGN WING (~220px wide)
          ================================================================= */}
      <aside className="absolute left-[22px] top-[184px] w-[224px] h-[319px] z-30 flex flex-col items-center justify-between py-1 px-1.5">
        {/* Painted Emblem Poster Card */}
        <div
          className="w-full flex-1 flex flex-col items-center justify-center gap-2 p-3 -rotate-2 relative"
          style={{
            backgroundColor: theme.panelDark,
            border: `4px solid ${theme.ink}`,
            boxShadow: `6px 6px 0px ${theme.p1}, 9px 9px 0px ${theme.ink}`,
            backgroundImage: `radial-gradient(${theme.halftone} 1.6px, transparent 1.8px)`,
            backgroundSize: '8px 8px'
          }}
        >
          {/* Corner Tape */}
          <div
            className="absolute -top-3 left-1/2 -translate-x-1/2 w-16 h-4 rotate-2"
            style={{ backgroundColor: theme.tape, border: `2px solid ${theme.ink}` }}
          />
          <ThemeSketchEmblem theme={theme} />
          <div
            className="px-2.5 py-0.5 text-center text-[11px] font-bold tracking-[0.16em] uppercase"
            style={{
              backgroundColor: theme.p2,
              color: theme.timerText,
              border: `2.5px solid ${theme.ink}`,
              fontFamily: theme.fontMono
            }}
          >
            {theme.motto}
          </div>
        </div>

        {/* Comic Speech Bubble Callout */}
        <div
          className="mt-3 w-full px-3 py-2 text-center rotate-1 relative"
          style={{
            backgroundColor: theme.paper,
            color: theme.ink,
            border: `3.5px solid ${theme.ink}`,
            boxShadow: `5px 5px 0px ${theme.p3}`
          }}
        >
          <span
            className="block text-[15px] font-black uppercase leading-tight tracking-wide"
            style={{ fontFamily: theme.fontDisplay }}
          >
            {tagline}
          </span>
        </div>
      </aside>

      {/* =================================================================
          CENTER 16:9 HIGHLIGHTS VIDEO STAGE (Compact 560x315 = 28.9% area!)
          ================================================================= */}
      <div
        className="absolute z-20"
        style={{ left: `${VID_X}px`, top: `${VID_Y}px`, width: `${VID_W}px`, height: `${VID_H}px` }}
      >
        {/* Pulsing Backlight Aura Halo + Boundary Comet Around Video Stage */}
        <div
          className="absolute -inset-6 rounded-xl pointer-events-none"
          style={{
            background: `radial-gradient(ellipse at 50% 50%, ${cd.auraA || theme.p1} 0%, ${cd.auraB || 'transparent'} 55%, transparent 78%)`,
            filter: 'blur(22px)',
            animation: 'cdAuraPulse 4.8s ease-in-out infinite alternate',
            zIndex: 0
          }}
        />
        <BoundaryCometBox width={VID_W} height={VID_H} theme={casterTheme} pad={12} dashLen={220} durationSec={5.2} />

        {/* Outer Thick Painty Glow/Splash Frame behind edges */}
        <svg
          viewBox={`-20 -20 ${VID_W + 40} ${VID_H + 40}`}
          className="absolute -inset-5 w-[600px] h-[355px] pointer-events-none z-20"
          aria-hidden="true"
        >
          {/* Painted brush strokes wrapping all 4 edges */}
          <path d={`M-6 -6 L${VID_W + 8} -4 L${VID_W + 4} 6 L-10 4 Z`} fill={theme.p1} stroke={theme.ink} strokeWidth="2.5" filter="url(#ss-paint-edge)" />
          <path d={`M-8 ${VID_H - 4} L${VID_W + 8} ${VID_H - 6} L${VID_W + 6} ${VID_H + 8} L-6 ${VID_H + 6} Z`} fill={theme.p2} stroke={theme.ink} strokeWidth="2.5" filter="url(#ss-paint-edge)" />
          <path d={`M-8 -4 L4 -6 L2 ${VID_H + 6} L-8 ${VID_H + 4} Z`} fill={theme.p3} stroke={theme.ink} strokeWidth="2.5" filter="url(#ss-paint-edge)" />
          <path d={`M${VID_W - 2} -6 L${VID_W + 8} -4 L${VID_W + 10} ${VID_H + 4} L${VID_W - 2} ${VID_H + 6} Z`} fill={theme.p1} stroke={theme.ink} strokeWidth="2.5" filter="url(#ss-paint-edge)" />
          {/* Paint drips off top & bottom edges */}
          <path d="M84 4 V22 Q84 28 89 28 Q94 28 94 22 V4 Z" fill={theme.p1} stroke={theme.ink} strokeWidth="2" />
          <path d="M108 4 V14 Q108 18 111 18 Q114 18 114 14 V4 Z" fill={theme.p1} stroke={theme.ink} strokeWidth="1.5" />
          <path d="M460 4 V19 Q460 25 465 25 Q470 25 470 19 V4 Z" fill={theme.p1} stroke={theme.ink} strokeWidth="2" />
          <path d={`M140 ${VID_H + 4} V${VID_H + 17} Q140 ${VID_H + 21} 144 ${VID_H + 21} Q148 ${VID_H + 21} 148 ${VID_H + 17} V${VID_H + 4} Z`} fill={theme.p2} stroke={theme.ink} strokeWidth="2" />
          {/* Sketchy double ink perimeter outline */}
          <rect x="0" y="0" width={VID_W} height={VID_H} fill="none" stroke={theme.ink} strokeWidth="6" filter="url(#ss-rough-ink)" />
          <rect x="-4" y="-4" width={VID_W + 8} height={VID_H + 8} fill="none" stroke={theme.paper} strokeWidth="2" strokeOpacity="0.82" filter="url(#ss-rough-ink)" />
          {/* Corner Tape Holding Video Frame */}
          <rect x="-14" y="-12" width="44" height="13" transform="rotate(-32 8 -6)" fill={theme.tape} stroke={theme.ink} strokeWidth="2" />
          <rect x={VID_W - 30} y="-12" width="44" height="13" transform={`rotate(32 ${VID_W - 8} -6)`} fill={theme.tape} stroke={theme.ink} strokeWidth="2" />
        </svg>

        {/* Video Viewport Content */}
        <div
          className="relative w-full h-full overflow-hidden z-10 flex items-center justify-center"
          style={{
            backgroundColor: isTransparent
              ? (obsMode ? 'transparent' : 'rgba(5, 6, 8, 0.72)')
              : '#050608',
            backgroundImage: isTransparent && !obsMode
              ? 'linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%)'
              : undefined,
            backgroundSize: '20px 20px',
            backgroundPosition: '0 0, 10px 10px'
          }}
        >
          {!isTransparent && (
            <div
              className="absolute inset-y-0 left-0 w-[45%] pointer-events-none z-20"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent)',
                animation: 'cdFrameSheen 7.5s ease-in-out infinite'
              }}
            />
          )}
          <CornerReticles color={cometEnd} size={20} inset={10} />
          {isTransparent ? (
            obsMode ? null : (
              <div className="text-center px-6 space-y-1">
                <div className="text-lg font-black uppercase tracking-[0.14em]" style={{ fontFamily: theme.fontDisplay, color: theme.p2 }}>
                  TRANSPARENT OBS CUTOUT
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ fontFamily: theme.fontMono, color: theme.paper }}>
                  Place your highlights video source behind this browser source
                </div>
              </div>
            )
          ) : mode === 'youtube' && youtubeEmbed ? (
            <iframe
              src={youtubeEmbed}
              title="Stream Starting Highlights"
              className="w-full h-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : activeMediaSrc ? (
            mode === 'image' || isImagePath(activeMediaSrc) ? (
              <img src={activeMediaSrc} alt="Highlights Feed" className="w-full h-full object-cover" />
            ) : videoError ? (
              <div className="text-center px-6 space-y-1">
                <div className="text-base font-black uppercase tracking-[0.12em]" style={{ fontFamily: theme.fontDisplay, color: theme.p1 }}>
                  VIDEO UNPLAYABLE
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider" style={{ fontFamily: theme.fontMono, color: theme.paper }}>
                  {videoError}
                </div>
              </div>
            ) : (
              <video
                ref={videoRef}
                key={activeMediaSrc}
                src={activeMediaSrc}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                onCanPlay={(e) => {
                  const v = e.currentTarget;
                  if (v && v.paused && typeof v.play === 'function') v.play().catch(() => {});
                }}
                onError={() => setVideoError('Could not play uploaded clip (check H.264 MP4/WebM codec or file path)')}
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <div className="text-center px-6 space-y-1.5">
              <div className="text-xl font-black uppercase tracking-[0.12em]" style={{ fontFamily: theme.fontDisplay, color: theme.p2 }}>
                HIGHLIGHTS STAGE
              </div>
              <div className="text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ fontFamily: theme.fontMono, color: 'rgba(245,242,236,0.65)' }}>
                {isLocalUpload
                  ? 'Upload a local video in Overlays & Zones'
                  : 'Configure clip in Match Schedule & Highlights'}
              </div>
            </div>
          )}
        </div>

        {/* Whisper micro-tag tucked on outer bottom-right edge */}
        <div
          className="absolute -bottom-[11px] right-3 z-30 px-2 py-[1px] text-[9px] font-bold uppercase tracking-[0.18em]"
          style={{
            backgroundColor: theme.ink,
            color: theme.p2,
            border: `1.5px solid ${theme.p2}`,
            fontFamily: theme.fontMono
          }}
        >
          HIGHLIGHTS FEED
        </div>
      </div>

      {/* =================================================================
          RIGHT PAINTED & SKETCHY DESIGN WING (All Daily Games + Progress)
          ================================================================= */}
      <aside className="absolute right-[22px] top-[184px] w-[224px] h-[319px] z-30 flex flex-col items-stretch justify-between py-1 px-1.5 gap-2">
        {/* Painted Full Day Schedule Card */}
        <div
          className="flex-1 min-h-0 px-2.5 py-2 flex flex-col justify-between rotate-[1deg] relative overflow-hidden"
          style={{
            backgroundColor: theme.panelDark,
            border: `4px solid ${theme.ink}`,
            boxShadow: `-5px 5px 0px ${theme.p3}, -8px 8px 0px ${theme.ink}`
          }}
        >
          <div className="flex items-center justify-between flex-shrink-0 pb-1.5 mb-1 border-b-2 border-dashed" style={{ borderColor: `${theme.p2}88` }}>
            <span
              className="px-1.5 py-[2px] text-[9.5px] font-bold uppercase tracking-[0.14em]"
              style={{
                backgroundColor: theme.p1,
                color: '#ffffff',
                border: `2px solid ${theme.ink}`,
                fontFamily: theme.fontMono
              }}
            >
              MATCHES
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.p2, fontFamily: theme.fontMono }}>
              {totalMatches} {totalMatches === 1 ? 'GAME' : 'GAMES'}
            </span>
          </div>

          <div
            className="flex-1 min-h-0 flex flex-col justify-between"
            style={{ gap: totalMatches >= 10 ? '2px' : totalMatches >= 7 ? '3px' : '4px' }}
          >
            {dailyGames.map((g) => {
              const isLive = g.status === 'Live';
              const isNext = g.status === 'Next Up';
              const isDone = g.status === 'Completed (Winner)';
              const compact = totalMatches >= 7;
              const ultraCompact = totalMatches >= 10;
              const gameText = compact ? `G${g.matchNumber}` : g.label;
              return (
                <div
                  key={g.key}
                  className="flex items-center justify-between gap-1.5 min-w-0 flex-1 px-1.5"
                  style={{
                    backgroundColor: isLive
                      ? `${theme.p1}55`
                      : isNext
                        ? `${theme.p2}2e`
                        : 'rgba(255,255,255,0.05)',
                    borderLeft: `3px solid ${isLive ? '#ff2e54' : isNext ? theme.p2 : isDone ? '#22c55e' : theme.p3}`,
                    borderTop: `1px solid ${theme.ink}`,
                    borderRight: `1px solid ${theme.ink}`,
                    borderBottom: `1px solid ${theme.ink}`,
                    maxHeight: totalMatches <= 4 ? '44px' : undefined
                  }}
                >
                  <span
                    className="flex items-center gap-1 flex-shrink-0 font-bold uppercase leading-none"
                    style={{
                      color: isNext || isLive ? theme.p2 : theme.paper,
                      fontFamily: theme.fontMono,
                      fontSize: ultraCompact ? '8px' : compact ? '9px' : totalMatches <= 4 ? '11px' : '9.5px'
                    }}
                  >
                    {isLive && (
                      <span
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: '#ff2e54', animation: 'ssDotPulse 0.9s ease-in-out infinite' }}
                      />
                    )}
                    {isDone && (
                      <span className="flex-shrink-0" style={{ color: '#4ade80' }}>✓</span>
                    )}
                    {gameText}
                  </span>
                  <span
                    className="font-black uppercase leading-none truncate text-right"
                    style={{
                      color: isLive ? '#ffffff' : isNext ? theme.p2 : theme.paper,
                      fontFamily: theme.fontDisplay,
                      fontSize: ultraCompact ? '10px' : compact ? '11.5px' : totalMatches <= 4 ? '15px' : '13px',
                      letterSpacing: '0.03em'
                    }}
                    title={g.mapName}
                  >
                    {g.mapName}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Jagged Brush Progress Bar Card */}
        <div
          className="px-2.5 py-2 -rotate-1 space-y-1 flex-shrink-0"
          style={{
            backgroundColor: theme.p1,
            border: `3.5px solid ${theme.ink}`,
            boxShadow: `4px 4px 0px ${theme.ink}`
          }}
        >
          <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.14em]" style={{ color: '#fff', fontFamily: theme.fontMono }}>
            <span>{isRunning ? 'COUNTING DOWN' : isZero ? 'GOING LIVE' : 'READY TO DROP'}</span>
            <span>{Math.round(progressPct)}%</span>
          </div>
          <div className="w-full h-3 relative overflow-hidden" style={{ backgroundColor: theme.ink, border: `2px solid ${theme.paper}` }}>
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${isZero ? 100 : progressPct}%`,
                backgroundImage: `linear-gradient(90deg, ${theme.p2}, ${theme.p3})`
              }}
            />
          </div>
        </div>
      </aside>

      {/* =================================================================
          BOTTOM PAINTED UTILITY BAR
          ================================================================= */}
      <footer
        className="absolute bottom-[20px] left-[28px] right-[28px] h-[64px] z-30 flex items-center justify-between gap-4 px-5"
        style={{
          backgroundColor: theme.panelDark,
          border: `4px solid ${theme.ink}`,
          borderTop: `4px solid ${theme.p2}`,
          boxShadow: `0px 5px 0px ${theme.ink}, inset 0 0 0 1.5px ${theme.paper}22`
        }}
      >
        {/* Left: Lobby Squads Tag */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-3 h-3 rotate-45 flex-shrink-0"
            style={{ backgroundColor: theme.p1, border: `2px solid ${theme.paper}` }}
          />
          <span
            className="text-[13px] font-bold uppercase tracking-[0.12em] truncate"
            style={{ color: theme.paper, fontFamily: theme.fontMono }}
          >
            {squadsLabel}
          </span>
        </div>

        {/* Center: Animated Sketchy Audio Equalizer + BGM */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="flex items-end gap-[3px] h-7">
            {eqHeights.map((h, i) => (
              <span
                key={i}
                className="w-[4px] origin-bottom"
                style={{
                  height: `${h}%`,
                  backgroundColor: i % 3 === 0 ? theme.p1 : i % 3 === 1 ? theme.p2 : theme.p3,
                  border: `1px solid ${theme.ink}`,
                  animation: `ssEqBounce ${0.55 + (i % 4) * 0.14}s ease-in-out ${i * 0.08}s infinite`
                }}
              />
            ))}
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: theme.p2, fontFamily: theme.fontMono }}>
              NOW PLAYING
            </span>
            <span className="text-[12.5px] font-bold uppercase tracking-[0.08em] whitespace-nowrap" style={{ color: theme.paper, fontFamily: theme.fontMono }}>
              {bgmLabel}
            </span>
          </div>
        </div>

        {/* Right: Sketched Socials Icons + Handle */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <div className="flex items-center gap-1.5">
            {/* YouTube */}
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill={theme.p1} stroke={theme.paper} strokeWidth="1.5" aria-hidden="true">
              <rect x="2" y="5" width="20" height="14" rx="3" />
              <polygon points="10,9 16,12 10,15" fill={theme.paper} stroke="none" />
            </svg>
            {/* Instagram */}
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke={theme.p2} strokeWidth="2.2" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill={theme.p2} stroke="none" />
            </svg>
            {/* Discord */}
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke={theme.p3} strokeWidth="2.1" aria-hidden="true">
              <path d="M5 17 C6 19 9 19.5 12 19.5 C15 19.5 18 19 19 17 L18 7 C16 5.5 14 5 12 5 C10 5 8 5.5 6 7 Z" />
              <circle cx="9.2" cy="12.5" r="1.3" fill={theme.p3} stroke="none" />
              <circle cx="14.8" cy="12.5" r="1.3" fill={theme.p3} stroke="none" />
            </svg>
          </div>
          {socialsText && (
            <span className="text-[11.5px] font-bold uppercase tracking-[0.1em] whitespace-nowrap" style={{ color: theme.paper, fontFamily: theme.fontMono }}>
              {socialsText}
            </span>
          )}
        </div>
      </footer>
    </div>
  );

  if (obsMode) return stage;

  // Responsive pixel-exact 1085x610 preview wrapper inside Admin panel
  return (
    <div
      ref={previewWrapRef}
      className="relative w-full overflow-hidden rounded-md border border-purple-700/60 bg-black/50 shadow-2xl"
      style={{ aspectRatio: '1085 / 610' }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: '1085px', height: '610px', transform: `scale(${previewScale})` }}
      >
        {stage}
      </div>
    </div>
  );
}

/**
 * Dispatcher:
 * - valkyrie-aero -> keeps the sketchy painterly UI (StreamStartsSketchyPanel)
 * - all other 9 designs -> uses the Image 1 ACTION STARTS IN UI (StreamStartsActionPanel)
 */
export default function StreamStartsPanel(props) {
  const docDesign = typeof document !== 'undefined' ? (document.documentElement?.getAttribute('data-design') || '') : '';
  const presetKey = String(props.designPresetId || docDesign || 'jolly-roger').trim();
  if (presetKey === 'electric-volt') {
    const details = props.tournamentDetails || {};
    const schedHdr = props.schedule?.header || {};
    const header = {
      brand: resolveTournamentBrand(schedHdr, details),
      logo: resolveTournamentLogoUrl(schedHdr, details),
      subtitle: schedHdr.subtitle || resolveTournamentSubtitle(schedHdr, details)
    };
    return (
      <ElectricVoltScheduleAndStartPoster
        variant="starting"
        streamStarts={props.streamStarts}
        schedule={props.schedule}
        header={header}
        obsMode={props.obsMode}
      />
    );
  }
  if (presetKey === 'valkyrie-aero') {
    const details = props.tournamentDetails || {};
    const schedHdr = props.schedule?.header || {};
    const header = {
      brand: resolveTournamentBrand(schedHdr, details),
      logo: resolveTournamentLogoUrl(schedHdr, details),
      subtitle: schedHdr.subtitle || resolveTournamentSubtitle(schedHdr, details)
    };
    return (
      <ValkyrieAeroScheduleAndStartPoster
        variant="starting"
        streamStarts={props.streamStarts}
        schedule={props.schedule}
        header={header}
        obsMode={props.obsMode}
      />
    );
  }
  if (presetKey === 'theme-4-frost') {
    const details = props.tournamentDetails || {};
    const schedHdr = props.schedule?.header || {};
    const header = {
      brand: resolveTournamentBrand(schedHdr, details),
      logo: resolveTournamentLogoUrl(schedHdr, details),
      subtitle: schedHdr.subtitle || resolveTournamentSubtitle(schedHdr, details)
    };
    return (
      <FrostIceStartingScreen
        streamStarts={props.streamStarts}
        schedule={props.schedule}
        header={header}
        obsMode={props.obsMode}
      />
    );
  }
  if (presetKey === 'jolly-roger') {
    const details = props.tournamentDetails || {};
    const schedHdr = props.schedule?.header || {};
    const header = {
      brand: resolveTournamentBrand(schedHdr, details),
      logo: resolveTournamentLogoUrl(schedHdr, details),
      subtitle: schedHdr.subtitle || resolveTournamentSubtitle(schedHdr, details)
    };
    return (
      <JollyRogerStartingScreen
        streamStarts={props.streamStarts}
        schedule={props.schedule}
        header={header}
        obsMode={props.obsMode}
      />
    );
  }
  return <StreamStartsActionPanel {...props} designPresetId={presetKey} />;
}

