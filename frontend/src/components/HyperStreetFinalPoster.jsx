import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';

function CrownIcon({ className = 'w-3 h-3' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}

function ComicRow({ team, rankNum, compact = false, isCompactLeft = false }) {
  const logoUrl = resolveStandingsLogo(team?.logo || team?.logoFile);
  const booyahCount = Number(team?.booyahs || 0);
  const elims = team?.elimsPts ?? team?.elims ?? 0;
  const place = team?.placementPts ?? team?.placementPoints ?? 0;
  const total = team?.totalPts ?? team?.points ?? 0;

  const gridCols = isCompactLeft
    ? (compact
        ? 'grid-cols-[36px_minmax(0,1fr)_198px]'
        : 'grid-cols-[42px_minmax(0,1fr)_224px]')
    : (compact
        ? 'grid-cols-[42px_minmax(0,1fr)_256px]'
        : 'grid-cols-[48px_minmax(0,1fr)_288px]');

  const yellowStatsCols = isCompactLeft
    ? (compact ? 'grid-cols-[80px_38px_38px_42px]' : 'grid-cols-[90px_44px_44px_46px]')
    : (compact ? 'grid-cols-[90px_54px_54px_58px]' : 'grid-cols-[104px_60px_60px_64px]');

  const rowHeight = isCompactLeft
    ? (compact ? 'h-[37px]' : 'h-[42px]')
    : (compact ? 'flex-1 min-h-0 max-h-[45px]' : 'h-[46px]');

  return (
    <div className={`hyper-comic-row grid ${gridCols} items-stretch ${rowHeight} rounded-xs overflow-hidden shadow-[0_3px_10px_rgba(90,8,12,0.4)] border-y-2 border-r-2 border-[#1ea8ff]`}>
      {/* Black Rank Badge (#1..#12) */}
      <div className="bg-[#0d0f15] border-r-2 border-[#1ea8ff] flex items-center justify-center font-esports font-black italic text-sm text-white tabular-nums">
        #{rankNum}
      </div>

      {/* Pure White Team Bar */}
      <div className="bg-white flex items-center gap-1.5 px-2 min-w-0">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={team?.name || `Team ${rankNum}`}
            className={`${isCompactLeft ? 'w-5 h-5' : 'w-6 h-6'} object-contain flex-shrink-0`}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        ) : (
          <span className={`${isCompactLeft ? 'w-5 h-5 text-[9px]' : 'w-6 h-6 text-[10px]'} rounded-xs bg-[#0d1526] text-[#ffe229] flex items-center justify-center font-esports font-black flex-shrink-0`}>
            {(team?.clanTag || '?').slice(0, 3)}
          </span>
        )}
        <span
          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: team?.color || '#ef4444' }}
        />
        <span className={`font-esports font-black uppercase tracking-wide text-[#0d1526] truncate ${
          isCompactLeft ? 'text-sm leading-none' : 'text-[15px] leading-none'
        }`}>
          {team?.name || 'AWAITING TEAM'}
        </span>
      </div>

      {/* Arcade Yellow Stat Ribbon: TOTAL BOOYAHS | ELIMS | PLACE | TOTAL */}
      <div className={`grid ${yellowStatsCols} items-center bg-gradient-to-r from-[#ffe229] via-[#ffd519] to-[#f4be00] text-[#11131a] border-l-2 border-[#0d0f15] tabular-nums`}>
        <div className="flex items-center justify-center h-full px-0.5">
          {booyahCount > 0 ? (
            <span
              className="inline-flex items-center justify-center gap-0.5 px-1.5 py-[1px] rounded-xs bg-[#0d0f15] text-[#ffe229] font-esports font-black text-xs leading-none"
              title={`${booyahCount} Booyah Win${booyahCount === 1 ? '' : 's'}`}
            >
              <CrownIcon className="w-3 h-3 flex-shrink-0" />
              <span>{booyahCount}</span>
            </span>
          ) : null}
        </div>
        <div className="font-esports font-black text-sm text-center border-l border-[#0d0f15]/30 h-full flex items-center justify-center">
          {elims}
        </div>
        <div className="font-esports font-black text-sm text-center border-l border-[#0d0f15]/30 h-full flex items-center justify-center">
          {place}
        </div>
        <div className="font-esports font-black text-base text-center border-l border-[#0d0f15]/45 h-full flex items-center justify-center bg-black/[0.06]">
          {total}
        </div>
      </div>
    </div>
  );
}

/**
 * Hyper Street Neo-Tokyo Final Standings poster matching the fiery red-orange
 * street comic broadcast layout with Left #1 Hero + #1-#3 rows and Right #4-#12 table.
 */
export default function HyperStreetFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const top3 = ordered.slice(0, 3);
  const rest = ordered.slice(3, 12);
  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstBooyahs = Number(first?.booyahs || 0);

  return (
    <div
      className={`hyper-final-stage relative overflow-hidden rounded-lg border-2 border-[#ffe229] bg-[#dc261d] text-white shadow-[0_14px_45px_rgba(120,12,12,0.65)] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 22% 88%, rgba(255, 196, 26, 0.38) 0%, transparent 48%), radial-gradient(circle at 75% 15%, rgba(255, 72, 24, 0.45) 0%, transparent 50%), linear-gradient(135deg, #d7191a 0%, #f13d1c 56%, #ff6b1a 100%)'
      }}
    >
      {/* Street Comic Diagonal Color Accents Top-Left & Bottom-Right */}
      <div
        className="pointer-events-none absolute -top-8 -left-10 w-56 h-40 bg-[#1ea8ff] opacity-85"
        style={{ clipPath: 'polygon(0 0, 100% 0, 28% 100%, 0 75%)' }}
      />
      <div
        className="pointer-events-none absolute -top-4 left-8 w-44 h-28 bg-[#ffe229] opacity-85"
        style={{ clipPath: 'polygon(22% 0, 88% 0, 12% 100%, 0 72%)' }}
      />

      <div className={`relative z-10 ${obsCompact ? 'px-5 py-3 flex-1 flex flex-col justify-between gap-2 min-h-0' : 'p-5 space-y-4'}`}>
        {/* TOP BROADCAST HEADER */}
        <div className={`flex items-center justify-between gap-4 flex-shrink-0 ${obsCompact ? 'h-[86px]' : ''}`}>
          {/* Top-Left Brand Crest */}
          <div className="flex items-center gap-2.5 min-w-[155px]">
            <div className="px-3 py-1.5 rounded-sm bg-[#0d0f15] border-2 border-white shadow-[3px_3px_0_#ffe229] flex items-center justify-center leading-none">
              {header.logo ? (
                <img src={header.logo} alt={header.brandTitle || 'Logo'} className="w-7 h-7 object-contain" />
              ) : (
                <span className="font-esports font-black italic text-base tracking-wider text-white">
                  {getTournamentInitials(header.brandTitle)}
                </span>
              )}
            </div>
            <div className="text-[10px] font-mono font-bold uppercase text-white/95 drop-shadow">
              {viewLabel || (gamesBanked > 0 ? `${gamesBanked}G BANKED` : 'STANDINGS')}
            </div>
          </div>

          {/* Center Giant White Title + Sky-Blue Angled Subtitle Pill */}
          <div className="flex flex-col items-center text-center flex-1 min-w-0">
            <h2
              className={`font-esports font-black uppercase tracking-tight leading-none text-white drop-shadow-[0_4px_0_rgba(110,10,10,0.45)] truncate max-w-full ${
                obsCompact ? 'text-[46px]' : 'text-4xl sm:text-5xl'
              }`}
            >
              {header.title || 'FINAL STANDINGS'}
            </h2>
            <div className="relative mt-1 inline-flex items-center">
              <div
                className="px-6 py-0.5 bg-[#1fa8ff] border-b-[3px] border-[#ffe229] shadow-[3px_3px_0_rgba(0,0,0,0.3)]"
                style={{ transform: 'skewX(-16deg)' }}
              >
                <span className="inline-block font-esports font-black italic uppercase tracking-wider text-sm text-white" style={{ transform: 'skewX(16deg)' }}>
                  {[header.subtitle, header.matchLabel || `ALL GAMES (${gamesBanked})`].filter(Boolean).join(' / ')}
                </span>
              </div>
            </div>
          </div>

          {/* Top-Right Arcade Yellow Stage Tab */}
          <div className="flex items-center justify-end min-w-[155px]">
            {(header.groupLabel || header.brandTitle) && (
              <div
                className="px-4 py-1.5 bg-[#ffe229] border-2 border-[#0d0f15] shadow-[3px_3px_0_#0d0f15] text-[#0d0f15] text-right leading-tight"
                style={{ transform: 'skewX(-12deg)' }}
              >
                <div style={{ transform: 'skewX(12deg)' }}>
                  {header.groupLabel && (
                    <div className="font-esports font-black uppercase text-sm leading-none">
                      {header.groupLabel}
                    </div>
                  )}
                  {header.brandTitle && (
                    <div className="font-mono font-bold text-[10px] uppercase">
                      {header.brandTitle}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* MAIN 2-COLUMN BODY: LEFT (#1 Hero Card + #1-#3 Rows) | RIGHT (#4-#12 Table) */}
        <div className={`grid items-stretch ${obsCompact ? 'grid-cols-[442px_minmax(0,1fr)] gap-3 flex-1 min-h-0' : 'grid-cols-1 lg:grid-cols-[450px_minmax(0,1fr)] gap-4'}`}>
          {/* LEFT PODIUM COLUMN */}
          <div className="flex flex-col justify-between gap-2 min-h-0">
            {/* #1 Hero Comic Spotlight Box */}
            <div
              className={`relative flex-1 min-h-0 rounded-xs border-[3px] border-[#1ea8ff] overflow-hidden flex flex-col justify-between shadow-[0_8px_22px_rgba(80,5,5,0.45)] ${
                obsCompact ? 'p-3' : 'p-4 min-h-[240px]'
              }`}
              style={{
                backgroundImage:
                  'repeating-conic-gradient(from -10deg at 36% 42%, rgba(255,226,41,0.34) 0deg 14deg, rgba(220,38,29,0.88) 14deg 28deg)'
              }}
            >
              {/* Center #1 Logo & Squad */}
              <div className="relative z-10 flex items-center justify-between gap-3 flex-1 min-h-0">
                <div className="flex flex-col items-start justify-center min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 bg-[#0d0f15] text-[#ffe229] font-esports font-black italic text-xs uppercase tracking-wider">
                      #1 OVERALL
                    </span>
                    {firstBooyahs > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ffe229] text-[#0d0f15] font-esports font-black text-xs uppercase">
                        <CrownIcon className="w-3 h-3" /> ×{firstBooyahs}
                      </span>
                    )}
                  </div>
                  {Array.isArray(first?.players) && first.players.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {first.players.slice(0, 4).map((p, idx) => (
                        <span
                          key={idx}
                          className="px-1.5 py-0.5 bg-[#0d0f15]/85 border border-white/25 text-[10px] font-bold text-white truncate max-w-[115px]"
                        >
                          {typeof p === 'string' ? p : (p?.name || `P${idx + 1}`)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* White Team Card Crest */}
                <div className={`${obsCompact ? 'w-28 h-24' : 'w-32 h-28'} bg-white border-2 border-[#0d0f15] shadow-[4px_4px_0_#0d0f15] p-2 flex items-center justify-center flex-shrink-0`}>
                  {firstLogo ? (
                    <img
                      src={firstLogo}
                      alt={first?.name || '1st Place'}
                      className="w-full h-full object-contain"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : (
                    <span className="font-esports font-black text-2xl text-[#0d0f15]">
                      {first?.clanTag || '#1'}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom Hero Banner: BOOYAH! Street Stamp + Sky-Blue Winner Name */}
              <div className="relative z-10 flex items-center justify-between gap-2 mt-2 flex-shrink-0">
                <div
                  className="px-3 py-1 bg-[#0d0f15] border-2 border-[#ffe229] shadow-[3px_3px_0_rgba(0,0,0,0.45)]"
                  style={{ transform: 'skewX(-10deg)' }}
                >
                  <span className="inline-block font-esports font-black italic text-2xl leading-none text-white tracking-wider drop-shadow-[0_2px_0_#ef4444]">
                    BOOYAH!
                  </span>
                </div>

                <div
                  className="flex-1 min-w-0 px-4 py-1 bg-[#1fa8ff] border-2 border-white shadow-[3px_3px_0_#0d0f15] text-center"
                  style={{ transform: 'skewX(-12deg)' }}
                >
                  <div className="truncate font-esports font-black uppercase text-xl leading-none text-white" style={{ transform: 'skewX(12deg)' }}>
                    {first?.name || 'AWAITING TEAM'}
                  </div>
                </div>
              </div>
            </div>

            {/* #1 - #3 Header Bar + Rows */}
            <div className="flex flex-col flex-shrink-0">
              <div className={`grid ${obsCompact ? 'grid-cols-[36px_minmax(0,1fr)_198px]' : 'grid-cols-[42px_minmax(0,1fr)_224px]'} items-center flex-shrink-0`}>
                <div />
                <div />
                <div className={`grid ${obsCompact ? 'grid-cols-[80px_38px_38px_42px]' : 'grid-cols-[90px_44px_44px_46px]'} items-center bg-[#0d0f15] border-t-2 border-x-2 border-[#1ea8ff] py-0.5 text-[8px] font-esports font-black uppercase text-white text-center`}>
                  <span className="whitespace-nowrap px-0.5">TOTAL BOOYAHS</span>
                  <span>ELIMS</span>
                  <span>PLACE</span>
                  <span className="text-[#ffe229]">TOTAL</span>
                </div>
              </div>

              <div className="flex flex-col gap-[4px]">
                {top3.map((team, idx) => (
                  <ComicRow
                    key={team.colorName || idx}
                    team={team}
                    rankNum={team.rank || idx + 1}
                    compact={obsCompact}
                    isCompactLeft
                  />
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: #4 TO #12 TABLE */}
          <div className="flex flex-col min-h-0">
            {/* Dark Header Bar Aligned Over Yellow Columns */}
            <div className={`grid ${obsCompact ? 'grid-cols-[42px_minmax(0,1fr)_256px]' : 'grid-cols-[48px_minmax(0,1fr)_288px]'} items-center flex-shrink-0 mb-1`}>
              <div />
              <div />
              <div className={`grid ${obsCompact ? 'grid-cols-[90px_54px_54px_58px]' : 'grid-cols-[104px_60px_60px_64px]'} items-center bg-[#0d0f15] border-t-2 border-x-2 border-[#1ea8ff] py-1 text-[9.5px] font-esports font-black uppercase text-white text-center shadow`}>
                <span className="whitespace-nowrap px-0.5">TOTAL BOOYAHS</span>
                <span>ELIMS</span>
                <span>PLACE</span>
                <span className="text-[#ffe229]">TOTAL</span>
              </div>
            </div>

            {/* Rows #4..#12 */}
            <div className={obsCompact ? 'flex-1 flex flex-col justify-between gap-[4px] min-h-0' : 'space-y-1.5'}>
              {rest.length === 0 ? (
                <div className="p-8 text-center rounded bg-[#0d0f15]/85 border-2 border-[#1ea8ff] text-white text-sm font-bold">
                  No additional teams recorded yet.
                </div>
              ) : (
                rest.map((team, idx) => (
                  <ComicRow
                    key={team.colorName || idx}
                    team={team}
                    rankNum={team.rank || idx + 4}
                    compact={obsCompact}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

