/**
 * Shared broadcast visual tokens & map swatch gradients for:
 *  - Stream Starts In (ACTION STARTS IN — Image 1, all themes except valkyrie-aero)
 *  - Casters Desk (TALENT DESK — Image 2, all 10 themes)
 *  - All Teams (TEAMS PLAYING — Image 3, all 10 themes)
 * Exact preset IDs match server/tournament_store.js DESIGN_PRESETS.
 */
export const BROADCAST_SLATE_THEMES = {
  'jolly-roger': {
    id: 'jolly-roger',
    label: 'JOLLY ROGER',
    bgGrad: 'linear-gradient(120deg, #2d0909 0%, #7d1515 48%, #360c0c 100%)',
    slashColor: 'rgba(212, 175, 55, 0.14)',
    slashDeep: 'rgba(12, 6, 5, 0.34)',
    bgPhoto: '/jolly-roger/deck_bg.jpg',
    bgPhotoOpacity: 0.24,
    accent: '#D4AF37',
    accentDark: '#1E0806',
    titlePrimary: '#F5EFE6',
    titleSecondary: '#1A0706',
    timerBg: '#260908',
    timerBorder: '#D4AF37',
    timerText: '#FFF8E7',
    frameBorder: '#D4AF37',
    frameGlow: 'rgba(212, 175, 55, 0.38)',
    frameTint: 'rgba(22, 8, 6, 0.72)',
    cardBg: '#F4EDE0',
    cardText: '#1A0A08',
    cardSub: '#6E261F',
    cardShadow: 'rgba(10, 4, 3, 0.45)',
    particle: '#F6D778',
    gridLine: 'rgba(245, 239, 230, 0.08)',
    fontDisplay: "'Cinzel', 'Barlow Condensed', serif",
    fontBody: "'Barlow Condensed', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#3A0A0A',
    badgeText: '#FFF8E7'
  },
  samurai: {
    id: 'samurai',
    label: 'SHOGUNATE',
    bgGrad: 'linear-gradient(120deg, #6E1010 0%, #C6281C 52%, #8F1515 100%)',
    slashColor: 'rgba(245, 235, 213, 0.14)',
    slashDeep: 'rgba(20, 8, 6, 0.25)',
    bgPhoto: '/samurai/schedule_bg.jpg',
    bgPhotoOpacity: 0.2,
    accent: '#E5B94C',
    accentDark: '#1D0C0A',
    titlePrimary: '#FAF2DF',
    titleSecondary: '#1A0B08',
    timerBg: '#330A09',
    timerBorder: '#E5B94C',
    timerText: '#FAF2DF',
    frameBorder: '#E5B94C',
    frameGlow: 'rgba(229, 185, 76, 0.42)',
    frameTint: 'rgba(34, 10, 8, 0.68)',
    cardBg: '#F8EFE0',
    cardText: '#180B09',
    cardSub: '#7A1A14',
    cardShadow: 'rgba(18, 7, 5, 0.4)',
    particle: '#FDE68A',
    gridLine: 'rgba(250, 242, 223, 0.09)',
    fontDisplay: "'Permanent Marker', 'Barlow Condensed', sans-serif",
    fontBody: "'Barlow Condensed', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#3B0A0A',
    badgeText: '#FAF2DF'
  },
  'theme-4-frost': {
    id: 'theme-4-frost',
    label: 'FROST CRYSTAL',
    bgGrad: 'linear-gradient(120deg, #023E8A 0%, #0096C7 52%, #00B4D8 100%)',
    slashColor: 'rgba(224, 247, 255, 0.2)',
    slashDeep: 'rgba(2, 30, 68, 0.26)',
    accent: '#CAF0F8',
    accentDark: '#03254C',
    titlePrimary: '#FFFFFF',
    titleSecondary: '#03254C',
    timerBg: '#03254C',
    timerBorder: '#90E0EF',
    timerText: '#FFFFFF',
    frameBorder: '#90E0EF',
    frameGlow: 'rgba(144, 224, 239, 0.48)',
    frameTint: 'rgba(3, 31, 66, 0.62)',
    cardBg: '#F2FAFF',
    cardText: '#041E3E',
    cardSub: '#006E9C',
    cardShadow: 'rgba(2, 26, 58, 0.35)',
    particle: '#E0F7FF',
    gridLine: 'rgba(255, 255, 255, 0.12)',
    fontDisplay: "'Exo 2', 'Barlow Condensed', sans-serif",
    fontBody: "'Exo 2', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#03254C',
    badgeText: '#CAF0F8'
  },
  'theme-8-celestial-amethyst': {
    id: 'theme-8-celestial-amethyst',
    label: 'CELESTIAL',
    bgGrad: 'linear-gradient(120deg, #2B0C5E 0%, #7E22CE 50%, #4C1D95 100%)',
    slashColor: 'rgba(247, 178, 103, 0.18)',
    slashDeep: 'rgba(17, 5, 38, 0.3)',
    accent: '#F7B267',
    accentDark: '#1A0736',
    titlePrimary: '#FBF4FF',
    titleSecondary: '#F7B267',
    timerBg: '#1D093A',
    timerBorder: '#F7B267',
    timerText: '#FFF6E8',
    frameBorder: '#F7B267',
    frameGlow: 'rgba(247, 178, 103, 0.42)',
    frameTint: 'rgba(24, 7, 52, 0.68)',
    cardBg: '#FAF3FF',
    cardText: '#1A0936',
    cardSub: '#6D28D9',
    cardShadow: 'rgba(15, 4, 34, 0.42)',
    particle: '#FDE68A',
    gridLine: 'rgba(255, 255, 255, 0.09)',
    fontDisplay: "'Cinzel Decorative', 'Cinzel', serif",
    fontBody: "'Plus Jakarta Sans', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#270A4E',
    badgeText: '#FDE68A'
  },
  'theme-ff-old-winterlands': {
    id: 'theme-ff-old-winterlands',
    label: 'WINTERLANDS',
    bgGrad: 'linear-gradient(120deg, #0C2340 0%, #1D4E89 48%, #9E1B32 100%)',
    slashColor: 'rgba(108, 229, 255, 0.18)',
    slashDeep: 'rgba(5, 16, 30, 0.3)',
    accent: '#FFB703',
    accentDark: '#0A1A2F',
    titlePrimary: '#F6FBFF',
    titleSecondary: '#FFB703',
    timerBg: '#0E1F38',
    timerBorder: '#6CE5FF',
    timerText: '#FFFFFF',
    frameBorder: '#FFB703',
    frameGlow: 'rgba(255, 183, 3, 0.4)',
    frameTint: 'rgba(7, 20, 38, 0.68)',
    cardBg: '#F4FAFF',
    cardText: '#0A1A2F',
    cardSub: '#B91C2E',
    cardShadow: 'rgba(5, 15, 29, 0.4)',
    particle: '#BAE6FD',
    gridLine: 'rgba(255, 255, 255, 0.1)',
    fontDisplay: "'Oswald', 'Barlow Condensed', sans-serif",
    fontBody: "'Montserrat', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#7A1123',
    badgeText: '#FFFFFF'
  },
  'vice-city': {
    id: 'vice-city',
    label: 'VICE CITY',
    bgGrad: 'linear-gradient(120deg, #6B0F6E 0%, #FF2E97 48%, #FF7B39 100%)',
    slashColor: 'rgba(0, 245, 212, 0.2)',
    slashDeep: 'rgba(30, 6, 48, 0.24)',
    accent: '#00F5D4',
    accentDark: '#21052C',
    titlePrimary: '#FFF7FC',
    titleSecondary: '#21052C',
    timerBg: '#270738',
    timerBorder: '#00F5D4',
    timerText: '#FFFFFF',
    frameBorder: '#00F5D4',
    frameGlow: 'rgba(0, 245, 212, 0.42)',
    frameTint: 'rgba(32, 7, 46, 0.62)',
    cardBg: '#FFF6F0',
    cardText: '#21052C',
    cardSub: '#C0136E',
    cardShadow: 'rgba(28, 4, 42, 0.38)',
    particle: '#FEF08A',
    gridLine: 'rgba(255, 255, 255, 0.12)',
    fontDisplay: "'Bebas Neue', 'Teko', sans-serif",
    fontBody: "'Teko', 'Barlow Condensed', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#2E073F',
    badgeText: '#00F5D4'
  },
  'arctic-titanium': {
    id: 'arctic-titanium',
    label: 'ARCTIC TITANIUM',
    bgGrad: 'linear-gradient(120deg, #0A1F38 0%, #0284C7 54%, #0F3459 100%)',
    slashColor: 'rgba(224, 242, 254, 0.18)',
    slashDeep: 'rgba(4, 12, 24, 0.32)',
    accent: '#7DD3FC',
    accentDark: '#061526',
    titlePrimary: '#F0F9FF',
    titleSecondary: '#061526',
    timerBg: '#081B30',
    timerBorder: '#38BDF8',
    timerText: '#E0F2FE',
    frameBorder: '#38BDF8',
    frameGlow: 'rgba(56, 189, 248, 0.42)',
    frameTint: 'rgba(5, 19, 36, 0.68)',
    cardBg: '#F0F8FF',
    cardText: '#061526',
    cardSub: '#0369A1',
    cardShadow: 'rgba(4, 12, 24, 0.42)',
    particle: '#E0F2FE',
    gridLine: 'rgba(224, 242, 254, 0.1)',
    fontDisplay: "'Exo 2', 'Rajdhani', sans-serif",
    fontBody: "'Rajdhani', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#08203A',
    badgeText: '#7DD3FC'
  },
  'hyper-street': {
    id: 'hyper-street',
    label: 'HYPER STREET',
    bgGrad: 'linear-gradient(120deg, #3B0B6B 0%, #FF2E63 48%, #FF6B2B 100%)',
    slashColor: 'rgba(255, 230, 0, 0.2)',
    slashDeep: 'rgba(18, 4, 34, 0.28)',
    accent: '#FFE600',
    accentDark: '#140624',
    titlePrimary: '#FFFDF0',
    titleSecondary: '#140624',
    timerBg: '#1F0835',
    timerBorder: '#FFE600',
    timerText: '#FFE600',
    frameBorder: '#FFE600',
    frameGlow: 'rgba(255, 230, 0, 0.4)',
    frameTint: 'rgba(24, 6, 38, 0.65)',
    cardBg: '#FFFBEB',
    cardText: '#130624',
    cardSub: '#BE123C',
    cardShadow: 'rgba(16, 4, 30, 0.4)',
    particle: '#FFE600',
    gridLine: 'rgba(255, 255, 255, 0.11)',
    fontDisplay: "'Bungee', 'Barlow Condensed', sans-serif",
    fontBody: "'Chakra Petch', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#1D0632',
    badgeText: '#FFE600'
  },
  'obsidian-gold': {
    id: 'obsidian-gold',
    label: 'IMPERIAL GOLD',
    bgGrad: 'linear-gradient(120deg, #120C06 0%, #B45309 52%, #78350F 100%)',
    slashColor: 'rgba(254, 240, 138, 0.16)',
    slashDeep: 'rgba(5, 3, 1, 0.38)',
    accent: '#FEF08A',
    accentDark: '#140B02',
    titlePrimary: '#FFFBEB',
    titleSecondary: '#140B02',
    timerBg: '#1A0F04',
    timerBorder: '#F59E0B',
    timerText: '#FEF08A',
    frameBorder: '#F59E0B',
    frameGlow: 'rgba(245, 158, 11, 0.4)',
    frameTint: 'rgba(18, 11, 4, 0.72)',
    cardBg: '#FFF9EB',
    cardText: '#120A02',
    cardSub: '#92400E',
    cardShadow: 'rgba(8, 5, 2, 0.46)',
    particle: '#FEF08A',
    gridLine: 'rgba(254, 240, 138, 0.08)',
    fontDisplay: "'Cinzel', 'Barlow Condensed', serif",
    fontBody: "'Rajdhani', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#241404',
    badgeText: '#FEF08A'
  },
  'valkyrie-aero': {
    id: 'valkyrie-aero',
    label: 'VALKYRIE AERO',
    bgGrad: 'linear-gradient(120deg, #0B0E17 0%, #E11D48 54%, #7F1D32 100%)',
    slashColor: 'rgba(248, 250, 252, 0.16)',
    slashDeep: 'rgba(5, 6, 10, 0.34)',
    accent: '#FF2A4B',
    accentDark: '#090B12',
    titlePrimary: '#F8FAFC',
    titleSecondary: '#090B12',
    timerBg: '#111521',
    timerBorder: '#FF2A4B',
    timerText: '#FFFFFF',
    frameBorder: '#FF2A4B',
    frameGlow: 'rgba(255, 42, 75, 0.44)',
    frameTint: 'rgba(10, 12, 20, 0.72)',
    cardBg: '#F8FAFC',
    cardText: '#090B12',
    cardSub: '#BE123C',
    cardShadow: 'rgba(5, 6, 12, 0.44)',
    particle: '#FECDD3',
    gridLine: 'rgba(248, 250, 252, 0.09)',
    fontDisplay: "'Barlow Condensed', 'Oswald', sans-serif",
    fontBody: "'Chakra Petch', sans-serif",
    fontMono: "'Space Mono', monospace",
    badgeBg: '#1A0A12',
    badgeText: '#F8FAFC'
  }
};

export function resolveBroadcastSlateTheme(designPresetId = '') {
  const docDesign = typeof document !== 'undefined' ? (document.documentElement?.getAttribute('data-design') || '') : '';
  const key = String(designPresetId || docDesign || 'jolly-roger').trim();
  return BROADCAST_SLATE_THEMES[key] || BROADCAST_SLATE_THEMES['jolly-roger'];
}

export function resolveMapSwatchGradient(mapName = '') {
  const m = String(mapName || '').toUpperCase();
  if (m.includes('BERMUDA')) return 'linear-gradient(135deg, #0077b6 0%, #00c49a 100%)';
  if (m.includes('PURGATORY')) return 'linear-gradient(135deg, #2563eb 0%, #7dd3fc 100%)';
  if (m.includes('KALAHARI')) return 'linear-gradient(135deg, #c2410c 0%, #fb923c 100%)';
  if (m.includes('SOLARA')) return 'linear-gradient(135deg, #a16207 0%, #facc15 100%)';
  if (m.includes('NEXTERRA')) return 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)';
  if (m.includes('ALPINE')) return 'linear-gradient(135deg, #334155 0%, #94a3b8 100%)';
  return 'linear-gradient(135deg, #374151 0%, #9ca3af 100%)';
}

export function resolveBroadcastMediaUrl(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';
  if (/^(?:https?:|data:|blob:)/i.test(s) || s.startsWith('/uploads/') || s.startsWith('/api/')) return s;
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

export function splitHeadlineTwoTone(rawHeadline, fallbackA, fallbackB) {
  const clean = String(rawHeadline || '').trim().toUpperCase();
  if (!clean) return [fallbackA, fallbackB];
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return [parts[0], ''];
  return [parts[0], parts.slice(1).join(' ')];
}

/**
 * Shared floating diagonal-slash background particles & light grid overlay.
 */
export const SLASH_PARTICLES = [
  { x: 14, y: 18, s: 3 }, { x: 26, y: 84, s: 2.5 }, { x: 42, y: 12, s: 2 },
  { x: 58, y: 92, s: 3 }, { x: 71, y: 16, s: 2.5 }, { x: 84, y: 82, s: 3 },
  { x: 93, y: 24, s: 2 }, { x: 8, y: 66, s: 2.5 }, { x: 35, y: 95, s: 2 },
  { x: 64, y: 8, s: 2 }, { x: 89, y: 60, s: 2.5 }, { x: 19, y: 46, s: 2 }
];

