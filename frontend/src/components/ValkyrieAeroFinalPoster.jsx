import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';

function padTwo(n) {
  return String(Math.max(0, Number(n) || 0)).padStart(2, '0');
}

function CrownIcon({ className = 'w-3 h-3' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}

function SplitHalfTable({ teams = [], startRank = 1, compact = false }) {
  const rowGrid = compact
    ? 'grid-cols-[38px_minmax(0,1fr)_88px_38px_38px_44px] gap-1'
    : 'grid-cols-[44px_minmax(0,1fr)_96px_46px_46px_54px] gap-1.5';

  return (
    <div className="flex flex-col min-w-0">
      {/* Rows inside split half */}
      <div className={compact ? 'flex flex-col gap-[6px]' : 'space-y-2'}>
        {teams.map((team, idx) => {
          const rankNum = team?.rank || startRank + idx;
          const logoUrl = resolveStandingsLogo(team?.logo || team?.logoFile);
          const booyahCount = Number(team?.booyahs || 0);
          const elims = team?.elimsPts ?? team?.elims ?? 0;
          const place = team?.placementPts ?? team?.placementPoints ?? 0;
          const total = team?.totalPts ?? team?.points ?? 0;

          return (
            <div
              key={team?.colorName || rankNum}
              className={`valkyrie-split-row grid ${rowGrid} items-stretch rounded-xs overflow-hidden bg-gradient-to-r from-[#13151c] via-[#101218] to-[#0b0d11] border-b border-[#ff2a4b]/45 shadow-[0_4px_14px_rgba(0,0,0,0.6)] ${
                compact ? 'h-[45px]' : 'h-[50px]'
              }`}
            >
              {/* Signature Razor Crimson Left Notched Rank Tab */}
              <div
                className="relative bg-gradient-to-b from-[#ff3149] to-[#d91a34] flex items-center justify-center font-esports font-black text-base text-white tabular-nums pr-1"
                style={{
                  clipPath: 'polygon(0 0, 86% 0, 100% 34%, 84% 50%, 100% 66%, 86% 100%, 0 100%)'
                }}
              >
                {padTwo(rankNum)}
              </div>

              {/* Identity: Logo + Team Name */}
              <div className="flex items-center gap-2 min-w-0 px-1.5">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={team.name}
                    className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} object-contain flex-shrink-0 drop-shadow`}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <span className={`${compact ? 'w-6 h-6 text-[9px]' : 'w-7 h-7 text-[10px]'} rounded-xs bg-[#1c202c] border border-white/15 flex items-center justify-center font-esports font-bold text-[#ff2a4b] flex-shrink-0`}>
                    {(team?.clanTag || '?').slice(0, 3)}
                  </span>
                )}
                <span
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: team?.color || '#ff2a4b' }}
                />
                <span className={`font-esports font-bold uppercase tracking-wide text-[#f2efe2] truncate ${
                  compact ? 'text-[15px] leading-none' : 'text-lg leading-none'
                }`}>
                  {team?.name || 'AWAITING TEAM'}
                </span>
              </div>

              {/* Total Booyahs (show only if team has won) */}
              <div className="flex items-center justify-center min-h-[20px]">
                {booyahCount > 0 ? (
                  <span
                    className="inline-flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-xs bg-[#ff2a4b]/20 border border-[#ff2a4b]/60 text-[#fde68a] font-esports font-black text-xs leading-none tabular-nums"
                    title={`${booyahCount} Booyah Win${booyahCount === 1 ? '' : 's'}`}
                  >
                    <CrownIcon className="w-3 h-3 text-[#f3ca52] flex-shrink-0" />
                    <span>{booyahCount}</span>
                  </span>
                ) : null}
              </div>

              {/* Elims */}
              <div className="flex items-center justify-center font-esports font-bold text-[15px] text-[#f2efe2] tabular-nums">
                {elims}
              </div>

              {/* Placement */}
              <div className="flex items-center justify-center font-esports font-bold text-[15px] text-zinc-300 tabular-nums">
                {place}
              </div>

              {/* Total */}
              <div className="flex items-center justify-center font-esports font-black text-base text-white bg-white/[0.04] tabular-nums pr-1">
                {total}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Valkyrie Aero Final Standings poster matching the wide split 01-06 / 07-12
 * carbon charcoal, cream headline, crimson red ribbon layout from the reference photo.
 */
export default function ValkyrieAeroFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const leftTeams = ordered.slice(0, 6);
  const rightTeams = ordered.slice(6, 12);

  const headerGrid = obsCompact
    ? 'grid-cols-[38px_minmax(0,1fr)_88px_38px_38px_44px] gap-1'
    : 'grid-cols-[44px_minmax(0,1fr)_96px_46px_46px_54px] gap-1.5';

  const tickerParts = [header.brandTitle, header.groupLabel, header.matchLabel || 'FINAL STANDINGS'].filter(Boolean);
  const tickerText = `${tickerParts.join('  ✦  ')}  ✦  `;

  return (
    <div
      className={`valkyrie-final-stage relative overflow-hidden rounded-lg border border-white/15 bg-[#0a0b0f] text-white shadow-[0_16px_50px_rgba(0,0,0,0.88)] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 52% 96%, rgba(225, 29, 72, 0.36) 0%, rgba(159, 18, 57, 0.16) 42%, transparent 72%), radial-gradient(circle at 20% 20%, rgba(255, 255, 255, 0.04) 0%, transparent 45%), linear-gradient(160deg, #13151c 0%, #0b0c10 55%, #16090e 100%)'
      }}
    >
      {/* Subtle Carbon Micro-Grid Overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(45deg, rgba(255,255,255,0.03) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.03) 75%), linear-gradient(45deg, rgba(255,255,255,0.03) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.03) 75%)',
          backgroundSize: '12px 12px',
          backgroundPosition: '0 0, 6px 6px'
        }}
      />

      {/* Right Edge Vertical Caution Ribbon & Crimson Accent Border */}
      <div className="pointer-events-none absolute top-0 bottom-0 right-0 w-4 bg-gradient-to-b from-[#ff2a4b] via-[#e11d48] to-[#be123c] z-20" />
      <div className="pointer-events-none absolute top-0 bottom-0 right-4 w-5 bg-[#0e1016]/95 border-l border-white/15 flex items-center justify-center overflow-hidden z-20">
        <span
          className="font-mono font-bold text-[8.5px] uppercase tracking-[0.28em] text-zinc-300/80 whitespace-nowrap"
          style={{ writingMode: 'vertical-rl' }}
        >
          {tickerText.repeat(3)}
        </span>
      </div>

      {/* Bottom-Left Angled Caution Ribbon */}
      <div
        className="pointer-events-none absolute -bottom-2 -left-16 w-[460px] h-5 bg-[#0b0d12]/95 border-y border-[#ff2a4b]/60 flex items-center justify-center overflow-hidden z-0"
        style={{ transform: 'rotate(11deg)' }}
      >
        <span className="font-mono font-bold text-[8.5px] uppercase tracking-[0.28em] text-zinc-300/75 whitespace-nowrap">
          {tickerText.repeat(3)}
        </span>
      </div>

      <div className={`relative z-10 ${obsCompact ? 'pl-6 pr-11 pt-4 pb-8 flex-1 flex flex-col justify-center gap-3 min-h-0' : 'pl-5 pr-12 py-6 space-y-5'}`}>
        {/* TOP HEADER: Large Cream/Gold OVERALL STANDINGS + Split White/Dark Subtitle Bar */}
        <div className={`flex flex-col items-center text-center flex-shrink-0 ${obsCompact ? 'mb-3' : 'mb-4'}`}>
          {(header.brandTitle || viewLabel || header.logo) && (
            <div className="flex items-center justify-center gap-2 text-[10px] font-mono uppercase tracking-[0.4em] text-zinc-400 mb-0.5">
              {header.logo && (
                <img src={header.logo} alt={header.brandTitle || 'Logo'} className="w-5 h-5 object-contain" />
              )}
              <span>{[header.brandTitle, viewLabel].filter(Boolean).join(' • ')}</span>
            </div>
          )}
          <h2
            className={`font-esports font-black uppercase tracking-tight leading-[0.95] drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)] ${
              obsCompact ? 'text-[52px]' : 'text-4xl sm:text-5xl md:text-6xl'
            }`}
            style={{ color: '#e9e1b6' }}
          >
            {header.title || 'FINAL STANDINGS'}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3">
            {(header.groupLabel || header.subtitle) && (
              <span className={`font-esports font-black uppercase tracking-wider text-white ${obsCompact ? 'text-2xl leading-none' : 'text-2xl sm:text-3xl'}`}>
                {[header.groupLabel, header.subtitle].filter(Boolean).join(' • ')}
              </span>
            )}
            <span
              className="px-4 py-1 bg-[#141720]/95 border border-white/15 font-esports font-bold uppercase tracking-[0.16em] text-zinc-200 text-xs shadow"
              style={{ transform: 'skewX(-14deg)' }}
            >
              <span className="inline-block" style={{ transform: 'skewX(14deg)' }}>
                {header.matchLabel || `ALL GAMES (${gamesBanked})`}
              </span>
            </span>
          </div>
        </div>

        {/* FULL-WIDTH JOINED TABLE PANEL (Shared Red Column Header + Split 01-06 | 07-12 Tables) */}
        <div className="flex flex-col flex-1 min-h-0">
          {/* Shared Red Gradient Column Header across Both Halves */}
          <div
            className={`grid rounded-t-xs border-b border-white/15 shadow-md flex-shrink-0 ${
              obsCompact ? 'grid-cols-2 gap-2 mb-1.5' : 'grid-cols-1 lg:grid-cols-2 gap-3 mb-2'
            }`}
            style={{
              backgroundImage: 'linear-gradient(90deg, #991b2b 0%, #dc263b 25%, #b91c2c 50%, #dc263b 75%, #991b2b 100%)'
            }}
          >
            {[0, 1].map((colIdx) => (
              <div
                key={colIdx}
                className={`grid ${headerGrid} items-center py-1.5 px-1 text-[10px] font-esports font-black uppercase tracking-wider text-[#0e0a0b] ${
                  colIdx === 1 && !obsCompact ? 'hidden lg:grid' : ''
                }`}
              >
                <div className="text-center">#</div>
                <div className="pl-2">TEAM</div>
                <div className="text-center whitespace-nowrap text-[9.5px]">TOTAL BOOYAHS</div>
                <div className="text-center">ELIMS</div>
                <div className="text-center">PLACE</div>
                <div className="text-center pr-1">TOTAL</div>
              </div>
            ))}
          </div>

          {/* 01-06 Left | 07-12 Right Split Tables */}
          {ordered.length === 0 ? (
            <div className="p-8 text-center rounded bg-[#11131a] border border-white/10 text-zinc-400 text-sm">
              No standings recorded yet.
            </div>
          ) : (
            <div className={`grid ${obsCompact ? 'grid-cols-2 gap-2' : 'grid-cols-1 lg:grid-cols-2 gap-3'}`}>
              <SplitHalfTable teams={leftTeams} startRank={1} compact={obsCompact} />
              <SplitHalfTable teams={rightTeams} startRank={7} compact={obsCompact} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
