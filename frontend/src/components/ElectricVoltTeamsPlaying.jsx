import React, { useEffect, useState } from 'react';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';

// Default 12-slot palette matching spec when a team slot has no custom color
const DEFAULT_SLOT_COLORS = [
  '#E61C24', // #01 S8UL
  '#FF1F8F', // #02 TG
  '#8A2BE2', // #03 RNTX
  '#1D52FF', // #04 LOS
  '#00B8B8', // #05 GODL
  '#00E676', // #06 LOUD
  '#16A34A', // #07 RRQ
  '#FFE500', // #08 FX
  '#FF6B00', // #09 FL
  '#8C5214', // #10 BRU
  '#B8B8C2', // #11 TAG
  '#2B5B84'  // #12 RES
];

const DEFAULT_SLOT_TAGS = [
  'S8UL', 'TG', 'RNTX', 'LOS',
  'GODL', 'LOUD', 'RRQ', 'FX',
  'FL', 'BRU', 'TAG', 'RES'
];

function StudioEyeEmblem() {
  return (
    <svg viewBox="0 0 180 180" className="w-[216px] h-[216px] flex-shrink-0" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="evTpMetal" x1="0" y1="0" x2="0" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3F4F6" />
          <stop offset="48%" stopColor="#9CA3AF" />
          <stop offset="100%" stopColor="#4B5563" />
        </linearGradient>
        <linearGradient id="evTpMetalDark" x1="0" y1="0" x2="180" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#262934" />
          <stop offset="100%" stopColor="#0E1015" />
        </linearGradient>
      </defs>
      {/* Royal Blue Hex / Shield Backing */}
      <polygon points="90,14 162,56 162,126 90,168 18,126 18,56" fill="#1D52FF" />
      {/* Outer Chamfered Dark Pentagon Frame */}
      <polygon points="90,6 158,54 134,148 46,148 22,54" fill="url(#evTpMetalDark)" stroke="url(#evTpMetal)" strokeWidth="5" strokeLinejoin="miter" />
      {/* Inner Silver Beveled Pentagon */}
      <polygon points="90,26 138,62 120,130 60,130 42,62" fill="#14161C" stroke="url(#evTpMetal)" strokeWidth="3.5" strokeLinejoin="miter" />
      {/* Futuristic Eye Aperture */}
      <path d="M40 90 C54 62 72 54 90 54 C108 54 126 62 140 90 C126 118 108 126 90 126 C72 126 54 118 40 90 Z" fill="#141418" stroke="url(#evTpMetal)" strokeWidth="5" />
      <circle cx="90" cy="90" r="24" fill="#1C1E26" stroke="url(#evTpMetal)" strokeWidth="3.5" />
      <path d="M90 68 L104 82 L95 82 Z M112 90 L98 104 L98 95 Z M90 112 L76 98 L85 98 Z M68 90 L82 76 L82 85 Z" fill="#D1D5DB" />
      <circle cx="90" cy="90" r="8.5" fill="#141418" stroke="#E5E7EB" strokeWidth="2.5" />
    </svg>
  );
}

/**
 * Electric Volt 1920x1080 "TEAMS PLAYING" broadcast overlay.
 * Preserves all dynamic team bindings, logos, slot numbers, squad count, and event/day labels.
 */
export default function ElectricVoltTeamsPlaying({
  orderedTeams = [],
  tournament = null,
  obsMode = false,
  titleFirst = 'TEAMS',
  titleSecond = 'PLAYING'
}) {
  const [stageScale, setStageScale] = useState(1);

  useEffect(() => {
    const update = () => {
      const sx = window.innerWidth / 1920;
      const sy = window.innerHeight / 1080;
      setStageScale(Math.min(sx, sy));
    };
    if (!obsMode) return undefined;
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [obsMode]);

  const details = tournament?.tournamentDetails || null;
  const brandTitle = (
    resolveTournamentBrand(tournament?.schedule?.header || tournament?.leaderboard?.header || {}, details) || 'EVE'
  ).toUpperCase();
  const tourneyLogo = resolveTournamentLogoUrl({}, details);
  const rawSub = resolveTournamentSubtitle(tournament?.schedule?.header || {}, details).toUpperCase();
  const dedupedSub = rawSub
    .split('•')
    .map((s) => s.trim())
    .filter((s, i, arr) => s && arr.indexOf(s) === i)
    .join(' • ');
  const dayLabel = dedupedSub || 'DAY 1';
  const watermarkText = brandTitle.split(/\s+/).filter(Boolean).slice(0, 3).map((w) => (w.length <= 4 ? w : w[0])).join('').slice(0, 4) || 'EVE';

  const cards = Array.from({ length: 12 }, (_, idx) => {
    const t = orderedTeams[idx];
    const hasReal = t && t.name && !/^TEAM \d+$/i.test(t.name);
    const defaultColor = DEFAULT_SLOT_COLORS[idx];
    const color = hasReal ? (t.color && t.color !== '#64748b' ? t.color : defaultColor) : defaultColor;
    const tag = hasReal ? (t.clanTag || t.name) : DEFAULT_SLOT_TAGS[idx];
    const logo = t?.logo || '';
    const isJpeg = /\.jpe?g(?:\?|#|$)/i.test(logo);
    return {
      key: t?.key || `ev-slot-${idx + 1}`,
      slotNum: idx + 1,
      tag: String(tag).toUpperCase(),
      name: hasReal ? t.name : DEFAULT_SLOT_TAGS[idx],
      logo,
      isJpeg,
      color
    };
  });

  const stage = (
    <div
      data-design="electric-volt"
      className="relative w-[1920px] h-[1080px] box-border overflow-hidden select-none"
      style={{
        padding: '46px 56px',
        backgroundColor: '#141418',
        backgroundImage: `
          repeating-linear-gradient(0deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 1px, transparent 1px, transparent 3px),
          repeating-linear-gradient(-45deg, rgba(255,255,255,0.012) 0px, rgba(255,255,255,0.012) 64px, transparent 64px, transparent 180px)
        `,
        fontFamily: "'Barlow Condensed', 'Arial Narrow', sans-serif",
        textTransform: 'uppercase'
      }}
    >
      {/* Delicate Background Geometric Circuit Traces + Outer Hardware Frame */}
      <svg viewBox="0 0 1920 1080" className="absolute inset-0 w-full h-full pointer-events-none z-0" fill="none" aria-hidden="true">
        {/* Faint diagonal geometric circuit traces */}
        <g stroke="rgba(255,255,255,0.048)" strokeWidth="1.4" fill="none">
          <polyline points="120,0 240,120 420,120 520,20" />
          <polyline points="680,0 790,110 990,110 1120,240" />
          <polyline points="120,1080 280,920 460,920 560,1020" />
          <polyline points="920,1080 1040,960 1280,960 1390,850" />
          <circle cx="420" cy="120" r="4" />
          <circle cx="990" cy="110" r="4" />
          <circle cx="460" cy="920" r="4" />
          <circle cx="1280" cy="960" r="4" />
        </g>

        {/* Outer Chamfered Hairline Frame */}
        <polygon
          points="72,26 610,26 630,38 1290,38 1310,26 1848,26 1894,72 1894,1008 1848,1054 1310,1054 1290,1042 630,1042 610,1054 72,1054 26,1008 26,72"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.5"
          fill="none"
        />

        {/* Chunky Electric Yellow #FFE500 Corner Brackets */}
        <polygon points="16,136 16,66 66,16 176,16 166,28 72,28 28,72 28,126" fill="#FFE500" />
        <polygon points="1904,136 1904,66 1854,16 1744,16 1754,28 1848,28 1892,72 1892,126" fill="#FFE500" />
        <polygon points="16,944 16,1014 66,1064 176,1064 166,1052 72,1052 28,1008 28,954" fill="#FFE500" />
        <polygon points="1904,944 1904,1014 1854,1064 1744,1064 1754,1052 1848,1052 1892,1008 1892,954" fill="#FFE500" />

        {/* Tiny Detached Royal Blue #1D52FF Outer Corner Triangles */}
        <polygon points="16,18 52,18 16,54" fill="#1D52FF" />
        <polygon points="1904,18 1868,18 1904,54" fill="#1D52FF" />
        <polygon points="16,1062 52,1062 16,1026" fill="#1D52FF" />
        <polygon points="1904,1062 1868,1062 1904,1026" fill="#1D52FF" />
      </svg>

      {/* Subtle Oversized Dark-Gray Watermark Monogram Behind Top-Right of Grid (above Card #04) */}
      <div
        className="absolute pointer-events-none select-none z-[1] font-black italic leading-none tracking-[0.04em]"
        style={{
          left: '1088px',
          top: '54px',
          fontSize: '215px',
          color: '#434752',
          opacity: 0.16
        }}
        aria-hidden="true"
      >
        {watermarkText}
      </div>

      {/* Main Two-Column CSS Grid: 1fr Left 12-Team Area | 340px Right Tactical Sidebar */}
      <div
        className="relative z-10 w-full h-full"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 340px',
          gap: '32px'
        }}
      >
        {/* LEFT COLUMN: Header + 4x3 Parallelogram Team Grid */}
        <div className="flex flex-col min-w-0 h-full">
          {/* Header Row */}
          <header className="flex items-center gap-[22px] pt-[30px] pb-[34px] pr-[12px]">
            {/* Slanted Solid #FFE500 Anchor Tab + Trailing #1D52FF Stripe */}
            <div className="flex items-stretch flex-shrink-0 -ml-[56px]">
              <div
                className="w-[106px] h-[52px]"
                style={{ backgroundColor: '#FFE500', transform: 'skewX(-20deg)' }}
              />
              <div
                className="w-[14px] h-[52px] ml-[7px]"
                style={{ backgroundColor: '#1D52FF', transform: 'skewX(-20deg)' }}
              />
            </div>

            <h1 className="text-[78px] font-black italic leading-none tracking-[0.025em] whitespace-nowrap flex-shrink-0">
              <span className="text-white">{titleFirst}</span>{' '}
              <span className="text-[#FFE500]">{titleSecond}</span>
            </h1>

            {/* Split Hairline Rule: #FFE500 Upper + Shorter #1D52FF Lower */}
            <div className="flex-1 flex flex-col justify-center gap-[7px] min-w-[120px] pt-[6px]">
              <div className="w-full h-[2px] bg-[#FFE500]" />
              <div className="w-[62%] h-[2px] bg-[#1D52FF]" />
            </div>
          </header>

          {/* 4x3 Parallelogram Card Grid */}
          <div
            className="flex-1 min-h-0 px-[22px] pb-[10px]"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(3, minmax(0, 1fr))',
              gap: '20px 22px'
            }}
          >
            {cards.map((card) => (
              <div
                key={card.key}
                className="relative flex flex-col justify-between box-border min-h-0 min-w-0 overflow-hidden"
                style={{
                  height: '100%',
                  background: 'linear-gradient(180deg, #1E1E26 0%, #131318 100%)',
                  border: '1.5px solid #FFE500',
                  borderTop: `4.5px solid ${card.color}`,
                  transform: 'skewX(-8deg)',
                  padding: '12px 16px 14px'
                }}
              >
                {/* Crisp Bottom-Right Inner Royal Blue Corner Triangle */}
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    right: '5px',
                    bottom: '5px',
                    width: '18px',
                    height: '18px',
                    backgroundColor: '#1D52FF',
                    clipPath: 'polygon(100% 0, 100% 100%, 0 100%)',
                    pointerEvents: 'none'
                  }}
                />

                {/* Counter-Skewed Upright Interior */}
                <div
                  className="w-full h-full flex flex-col items-center justify-between min-h-0"
                  style={{ transform: 'skewX(8deg)' }}
                >
                  <div className="w-full flex items-center justify-between px-1 flex-shrink-0">
                    <span className="text-[21px] font-bold leading-none text-white tracking-[0.02em] tabular-nums">
                      #{String(card.slotNum).padStart(2, '0')}
                    </span>
                    <span
                      className="w-[12px] h-[12px] rounded-full flex-shrink-0"
                      style={{ backgroundColor: card.color }}
                    />
                  </div>

                  <div className="flex-1 w-full flex items-center justify-center min-h-0 overflow-hidden py-1">
                    {card.logo ? (
                      <img
                        src={card.logo}
                        alt={card.name}
                        draggable={false}
                        className="object-contain bg-transparent select-none"
                        style={{
                          width: '65%',
                          height: '58%',
                          maxWidth: '210px',
                          maxHeight: '132px',
                          ...(card.isJpeg ? { mixBlendMode: 'lighten' } : {})
                        }}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          const fb = e.currentTarget.nextElementSibling;
                          if (fb) fb.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <div
                      className="items-center justify-center px-4 py-2 font-black italic text-[42px] tracking-[0.04em] leading-none text-white"
                      style={{
                        display: card.logo ? 'none' : 'flex',
                        borderBottom: `3px solid ${card.color}`
                      }}
                    >
                      {card.tag}
                    </div>
                  </div>

                  <div
                    className="w-full text-center text-[30px] font-extrabold leading-none text-white tracking-[0.04em] truncate flex-shrink-0"
                    title={card.name}
                  >
                    {card.tag}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT SIDEBAR: Recessed Chamfered Tactical Panel */}
        <aside className="relative w-[340px] h-full flex flex-col items-center justify-center overflow-hidden">
          <svg
            viewBox="0 0 340 988"
            className="absolute inset-0 w-full h-full pointer-events-none z-0"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Outer #FFE500 Chamfered Frame Rails */}
            <polygon
              points="30,3 310,3 337,30 337,958 310,985 30,985 3,958 3,30"
              fill="#141418"
              stroke="#FFE500"
              strokeWidth="4"
              strokeLinejoin="miter"
            />
            {/* Thicker #FFE500 Corner Brackets */}
            <polyline points="6,88 6,30 30,6 92,6" stroke="#FFE500" strokeWidth="8" fill="none" />
            <polyline points="248,6 310,6 334,30 334,88" stroke="#FFE500" strokeWidth="8" fill="none" />
            <polyline points="6,900 6,958 30,982 92,982" stroke="#FFE500" strokeWidth="8" fill="none" />
            <polyline points="248,982 310,982 334,958 334,900" stroke="#FFE500" strokeWidth="8" fill="none" />

            {/* Detached Outer #1D52FF Corner Triangles */}
            <polygon points="0,0 24,0 0,24" fill="#1D52FF" />
            <polygon points="340,0 316,0 340,24" fill="#1D52FF" />
            <polygon points="0,988 24,988 0,964" fill="#1D52FF" />
            <polygon points="340,988 316,988 340,964" fill="#1D52FF" />

            {/* Three Tiny Horizontal #FFE500 Square Dots at Top Center-Right */}
            <g fill="#FFE500">
              <rect x="242" y="24" width="6" height="6" />
              <rect x="256" y="24" width="6" height="6" />
              <rect x="270" y="24" width="6" height="6" />
            </g>

            {/* Thin Yellow Crosshair Reticles (+) Near All 4 Inner Corners */}
            <g stroke="#FFE500" strokeWidth="1.2" strokeOpacity="0.8">
              <line x1="28" y1="54" x2="48" y2="54" /><line x1="38" y1="44" x2="38" y2="64" />
              <line x1="292" y1="54" x2="312" y2="54" /><line x1="302" y1="44" x2="302" y2="64" />
              <line x1="28" y1="934" x2="48" y2="934" /><line x1="38" y1="924" x2="38" y2="944" />
              <line x1="292" y1="934" x2="312" y2="934" /><line x1="302" y1="924" x2="302" y2="944" />
            </g>

            {/* Bottom-Right Inner Wall Vertical #FFE500 + #1D52FF Parallel Bars */}
            <rect x="316" y="772" width="5" height="66" fill="#FFE500" />
            <rect x="325" y="790" width="5" height="106" fill="#1D52FF" />
            <rect x="316" y="848" width="5" height="32" fill="#1D52FF" />
          </svg>

          {/* Centered Vertical Stack */}
          <div className="relative z-10 w-full px-8 flex flex-col items-center text-center gap-6">
            {/* 1. Studio / Tournament Logo Emblem */}
            <div className="mb-4 flex items-center justify-center">
              {tourneyLogo ? (
                <img
                  src={tourneyLogo}
                  alt={brandTitle}
                  className="w-[210px] h-[210px] object-contain bg-transparent"
                  style={/\.jpe?g(?:\?|#|$)/i.test(tourneyLogo) ? { mixBlendMode: 'lighten' } : undefined}
                />
              ) : (
                <StudioEyeEmblem />
              )}
            </div>

            {/* 2. Slanted Royal Blue "12 SQUADS" Pill with #FFE500 Left Bar */}
            <div
              className="px-7 py-2"
              style={{
                backgroundColor: '#1D52FF',
                borderLeft: '8px solid #FFE500',
                transform: 'skewX(-16deg)'
              }}
            >
              <span
                className="inline-block text-white text-[30px] font-extrabold italic leading-none tracking-[0.05em]"
                style={{ transform: 'skewX(16deg)' }}
              >
                12 SQUADS
              </span>
            </div>

            {/* 3. Bold Condensed Italic White Title ("EVE") */}
            <div className="text-[64px] font-black italic text-white leading-[0.94] tracking-[0.03em] max-w-full break-words">
              {brandTitle}
            </div>

            {/* 4. Bold Uppercase Electric Yellow Day Text ("DAY 1") */}
            <div className="text-[36px] font-extrabold text-[#FFE500] leading-none tracking-[0.05em]">
              {dayLabel}
            </div>

            {/* 5. Thin Split Horizontal Divider (#FFE500 over #1D52FF) */}
            <div className="w-[196px] flex flex-col items-center gap-[5px]">
              <div className="w-full h-[2px] bg-[#FFE500]" />
              <div className="w-[62%] h-[2px] bg-[#1D52FF]" />
            </div>

            {/* 6. Clean Wide-Tracked Subtitle */}
            <div className="text-[26px] font-bold text-[#FFE500] leading-none tracking-[0.16em]">
              ELECTRIC VOLT
            </div>
          </div>
        </aside>
      </div>
    </div>
  );

  if (obsMode) {
    return (
      <div className="fixed inset-0 w-screen h-screen overflow-hidden flex items-center justify-center bg-[#141418]">
        <div
          className="relative flex-shrink-0"
          style={{ width: `${1920 * stageScale}px`, height: `${1080 * stageScale}px` }}
        >
          <div
            className="origin-top-left"
            style={{ width: '1920px', height: '1080px', transform: `scale(${stageScale})` }}
          >
            {stage}
          </div>
        </div>
      </div>
    );
  }

  return stage;
}
