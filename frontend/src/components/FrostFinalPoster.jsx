import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';

function padTwo(n) {
  return String(Math.max(0, Number(n) || 0)).padStart(2, '0');
}

function CrownIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}

function CrestDiamondBadge({ sizeClass = 'w-10 h-10 rounded-xl' }) {
  return (
    <div
      className={`${sizeClass} bg-gradient-to-br from-[#F7D76E] via-[#F2C344] to-[#DDA224] flex items-center justify-center shadow-[0_6px_18px_rgba(242,195,68,0.45)] border border-[#FFF5C8]/80 flex-shrink-0`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="#182A3B" strokeWidth="2.1" className="w-5 h-5" aria-hidden="true">
        <path d="M6 4h12l4 5-10 11L2 9l4-5z" strokeLinejoin="round" />
        <path d="M2 9h20M12 4l-3 5 3 11 3-11-3-5z" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/**
 * Frost Ice Crystal Final Standings poster matching the full-width #1 hero strip
 * and 2nd-12th glacier-teal / frosted-ice table from the reference image.
 */
export default function FrostFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const rest = ordered.slice(1);
  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstBooyahs = Number(first?.booyahs || 0);

  const rowGridClass = obsCompact
    ? 'grid-cols-[40px_36px_minmax(0,1fr)_218px_72px] gap-1.5'
    : 'grid-cols-[46px_42px_minmax(0,1fr)_242px_84px] gap-2';

  const statsTripleGrid = obsCompact
    ? 'grid-cols-[98px_60px_60px]'
    : 'grid-cols-[110px_66px_66px]';

  return (
    <div
      className={`frost-final-stage relative overflow-hidden rounded-xl border-2 border-white/90 bg-[#e6f6fe] text-[#092438] shadow-[0_14px_45px_rgba(9,45,74,0.45)] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 50% 0%, #ffffff 0%, #e5f5fd 28%, rgba(168,218,242,0.55) 56%, transparent 78%), linear-gradient(180deg, #f3fbff 0%, #cce8f7 32%, #76b1cf 66%, #1f4b66 88%, #102a3c 100%)'
      }}
    >
      {/* Frosted Ice Crystal Framing Shards on Left & Right Edges */}
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-36 bg-gradient-to-r from-[#87c7e8]/65 via-[#d8f1fc]/35 to-transparent"
        style={{ clipPath: 'polygon(0 0, 82% 14%, 58% 48%, 94% 78%, 42% 100%, 0 100%)' }}
      />
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-36 bg-gradient-to-l from-[#87c7e8]/65 via-[#d8f1fc]/35 to-transparent"
        style={{ clipPath: 'polygon(18% 12%, 100% 0, 100% 100%, 58% 100%, 8% 76%, 44% 45%)' }}
      />
      {/* Top Hanging Glacial Icicle Highlights */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-75"
        style={{
          background:
            'radial-gradient(circle at 20% 0%, rgba(255,255,255,0.95) 0%, transparent 45%), radial-gradient(circle at 80% 0%, rgba(255,255,255,0.95) 0%, transparent 45%)'
        }}
      />

      <div
        className={`relative z-10 w-full mx-auto ${
          obsCompact ? 'max-w-[935px] px-4 py-2.5 flex-1 flex flex-col justify-between min-h-0' : 'max-w-[980px] p-5 space-y-3'
        }`}
      >
        {/* TOP HEADER */}
        <div className={`relative flex items-center justify-between gap-3 flex-shrink-0 ${obsCompact ? 'h-[66px] mb-1' : 'mb-2'}`}>
          {/* Left Emblem Badge */}
          <div className="flex items-center gap-2 min-w-[160px]">
            <div className="px-2.5 py-1 rounded-md bg-gradient-to-b from-[#17465f] to-[#0d2a3d] border border-white/80 text-white shadow-md flex items-center gap-1.5">
              {header.logo ? (
                <img src={header.logo} alt={header.brandTitle || 'Logo'} className="w-5 h-5 object-contain" />
              ) : (
                <span className="font-esports font-black italic text-xs tracking-wider text-[#8be4ff]">
                  {getTournamentInitials(header.brandTitle)}
                </span>
              )}
            </div>
            <div className="text-[10px] font-mono font-bold uppercase text-[#164159] leading-tight">
              {viewLabel || (gamesBanked > 0 ? `${gamesBanked}G BANKED` : 'OVERALL')}
            </div>
          </div>

          {/* Center Condensed Dark Glacial Title */}
          <div className="flex flex-col items-center text-center flex-1 min-w-0">
            {header.brandTitle && (
              <div className="text-[9.5px] font-mono font-bold uppercase tracking-[0.35em] text-[#17445c]">
                {header.brandTitle}
              </div>
            )}
            <h2
              className={`frost-final-title font-esports font-black uppercase tracking-tight leading-none truncate max-w-full ${
                obsCompact ? 'text-[34px]' : 'text-4xl sm:text-5xl'
              }`}
              style={{
                background: 'linear-gradient(180deg, #062135 0%, #154b6b 62%, #24688c 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 2px 6px rgba(255,255,255,0.85))'
              }}
            >
              {header.title || 'FINAL STANDINGS'}
            </h2>
            <div className="text-[10.5px] font-esports font-bold uppercase tracking-[0.22em] text-[#0e344b]">
              {[header.subtitle, header.groupLabel, header.matchLabel].filter(Boolean).join(' • ')}
            </div>
          </div>

          {/* Right Signature Gold Diamond Crest + Rank Info */}
          <div className="flex items-center justify-end gap-2.5 min-w-[160px]">
            <div className="text-right leading-tight">
              {header.groupLabel && (
                <div className="font-esports font-black text-sm uppercase text-[#0c2d42]">
                  {header.groupLabel}
                </div>
              )}
              <div className="text-[10px] font-mono font-bold text-[#174a66]">
                {gamesBanked > 0 ? `ALL GAMES (${gamesBanked})` : 'CUMULATIVE'}
              </div>
            </div>
            <CrestDiamondBadge sizeClass={obsCompact ? 'w-10 h-10 rounded-xl' : 'w-11 h-11 rounded-xl'} />
          </div>
        </div>

        {/* #1 HERO FULL-WIDTH STRIP (Matches top Team 1 banner in reference photo) */}
        <div
          className={`flex items-stretch justify-between gap-2 flex-shrink-0 ${
            obsCompact ? 'h-[74px] mb-1.5' : 'mb-3'
          }`}
        >
          {/* Left Pale Ice Square Logo Box */}
          <div className={`relative rounded-lg bg-gradient-to-br from-[#f2fbff] to-[#cbe8f7] border-2 border-white shadow-[0_6px_18px_rgba(9,45,74,0.28)] flex items-center justify-center p-1.5 flex-shrink-0 ${
            obsCompact ? 'w-[76px] h-[74px]' : 'w-20 h-20'
          }`}>
            <span className="absolute -top-1.5 -left-1.5 px-1.5 py-[1px] rounded bg-[#0e3349] border border-white/80 text-[9px] font-esports font-black text-white shadow">
              01
            </span>
            {firstLogo ? (
              <img
                src={firstLogo}
                alt={first?.name || '1st Place'}
                className="w-full h-full object-contain drop-shadow"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <span className="font-esports font-black text-xl text-[#0b2b40]">
                {first?.clanTag || '1ST'}
              </span>
            )}
          </div>

          {/* Center Wide Glacier-Teal Team 1 Banner */}
          <div
            className="relative flex-1 min-w-0 rounded-lg border border-[#a5dcf5]/75 shadow-[0_8px_22px_rgba(7,31,48,0.38)] overflow-hidden flex items-center justify-center px-4"
            style={{
              backgroundImage:
                'repeating-linear-gradient(125deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 2px, transparent 2px, transparent 22px), linear-gradient(135deg, #0d3247 0%, #1d5673 50%, #0f3a52 100%)'
            }}
          >
            <div className="flex items-center gap-2.5 max-w-full min-w-0">
              <span
                className="w-3 h-3 rounded-full flex-shrink-0 ring-2 ring-white/50"
                style={{ backgroundColor: first?.color || '#48CAE4' }}
              />
              {first?.clanTag && first?.clanTag !== first?.name && (
                <span className="px-2 py-0.5 rounded bg-white/15 border border-white/25 text-xs font-mono font-bold text-[#bdeeff] flex-shrink-0">
                  {first.clanTag}
                </span>
              )}
              <span className={`font-esports font-black uppercase tracking-wide text-white truncate drop-shadow ${
                obsCompact ? 'text-[28px] leading-none' : 'text-3xl'
              }`}>
                {first?.name || 'AWAITING TEAM'}
              </span>
            </div>
          </div>

          {/* Right Stacked Pale-Ice Stat Block (Top row: Total Booyahs | Elims | Place; Bottom row: Total) */}
          <div className={`flex flex-col justify-between gap-1 flex-shrink-0 ${obsCompact ? 'w-[296px]' : 'w-[334px]'}`}>
            <div className="grid grid-cols-3 text-center text-[9px] font-esports font-black uppercase tracking-wider text-[#0c3148] leading-none px-1">
              <span>TOTAL BOOYAHS</span>
              <span>ELIMS</span>
              <span>PLACE</span>
            </div>
            <div className="grid grid-cols-3 items-center rounded-md bg-gradient-to-r from-[#effaff] to-[#cce9f8] border border-white shadow-sm py-0.5 text-center tabular-nums">
              <div className="flex items-center justify-center min-h-[20px]">
                {firstBooyahs > 0 ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded bg-amber-400/25 border border-amber-500/60 text-[#082438] font-esports font-black text-xs leading-none">
                    <CrownIcon className="w-3 h-3 text-amber-600" />
                    <span>{firstBooyahs}</span>
                  </span>
                ) : null}
              </div>
              <div className="font-esports font-black text-lg leading-none text-[#082438] border-l border-[#99cde6]/70">
                {first?.elimsPts ?? first?.elims ?? 0}
              </div>
              <div className="font-esports font-black text-lg leading-none text-[#082438] border-l border-[#99cde6]/70">
                {first?.placementPts ?? first?.placementPoints ?? 0}
              </div>
            </div>
            <div className="rounded-md bg-gradient-to-r from-[#effaff] to-[#cce9f8] border border-white shadow-sm py-0.5 px-3 flex items-center justify-center gap-2 tabular-nums">
              <span className="font-esports font-bold text-[10px] uppercase tracking-wider text-[#154866]">
                TOTAL
              </span>
              <span className="font-esports font-black text-xl leading-none text-[#062033]">
                {first?.totalPts ?? first?.points ?? 0}
              </span>
            </div>
          </div>
        </div>

        {/* TABLE HEADER ROW (Keeping all columns identical) */}
        <div
          className={`grid ${rowGridClass} items-center text-[10px] font-esports font-black uppercase tracking-wider text-[#092b40] flex-shrink-0 ${
            obsCompact ? 'h-[20px] mb-1' : 'py-1'
          }`}
        >
          <div className="text-center">#</div>
          <div />
          <div className="text-center">TEAM</div>
          <div className={`grid ${statsTripleGrid} items-center text-center`}>
            <span className="whitespace-nowrap text-[9.5px]">TOTAL BOOYAHS</span>
            <span>ELIMS</span>
            <span>PLACE</span>
          </div>
          <div className="text-center">TOTAL</div>
        </div>

        {/* TABLE BODY: 2ND TO 12TH (11 Frosted Rows) */}
        <div className={obsCompact ? 'flex-1 flex flex-col justify-between gap-[3px] min-h-0' : 'space-y-1.5'}>
          {rest.length === 0 ? (
            <div className="p-6 text-center rounded-md bg-white/75 border border-white text-[#0d334c] font-semibold text-sm">
              No additional teams recorded yet.
            </div>
          ) : (
            rest.map((team, idx) => {
              const rankNum = team.rank || idx + 2;
              const logoUrl = resolveStandingsLogo(team.logo || team.logoFile);
              const booyahCount = Number(team.booyahs || 0);
              const elims = team.elimsPts ?? team.elims ?? 0;
              const place = team.placementPts ?? team.placementPoints ?? 0;
              const total = team.totalPts ?? team.points ?? 0;
              const rowHeightClass = obsCompact ? 'flex-1 min-h-0 max-h-[34px]' : 'h-[38px]';

              return (
                <div
                  key={team.colorName || idx}
                  className={`frost-final-row grid ${rowGridClass} items-stretch ${rowHeightClass}`}
                >
                  {/* Dark Glacier Rank Pill */}
                  <div className="rounded-md bg-gradient-to-b from-[#17465f] to-[#0d2d40] border border-[#9fdcf6]/55 flex items-center justify-center font-esports font-bold text-sm text-white tabular-nums shadow-sm">
                    {padTwo(rankNum)}
                  </div>

                  {/* Pale Ice Logo Box */}
                  <div className="rounded-md bg-gradient-to-br from-[#effaff] to-[#cce9f8] border border-white flex items-center justify-center p-0.5 shadow-sm overflow-hidden">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={team.name}
                        className="w-full h-full object-contain"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <span className="font-esports font-black text-[10px] text-[#092a40]">
                        {(team.clanTag || '?').slice(0, 3)}
                      </span>
                    )}
                  </div>

                  {/* Dark Glacier-Teal Team Name Bar */}
                  <div
                    className="rounded-md border border-[#8ed0ee]/60 px-2.5 flex items-center gap-2 min-w-0 shadow-sm"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(125deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 2px, transparent 2px, transparent 18px), linear-gradient(90deg, #123e54 0%, #1e5773 58%, #14435a 100%)'
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0 ring-1 ring-white/40"
                      style={{ backgroundColor: team.color || '#48CAE4' }}
                    />
                    <span className="text-[11px] font-mono font-bold text-[#a6e6ff] w-11 truncate flex-shrink-0">
                      {team.clanTag}
                    </span>
                    <span className={`font-esports font-bold uppercase tracking-wide text-white truncate ${obsCompact ? 'text-base leading-none' : 'text-lg leading-none'}`}>
                      {team.name}
                    </span>
                  </div>

                  {/* Joined Pale-Ice Block: Total Booyahs | Elims | Place */}
                  <div className={`grid ${statsTripleGrid} items-center rounded-md bg-gradient-to-r from-[#eef9ff] via-[#ddf2fd] to-[#c9e8f8] border border-white text-[#082438] shadow-sm tabular-nums`}>
                    <div className="flex items-center justify-center h-full">
                      {booyahCount > 0 ? (
                        <span
                          className="inline-flex items-center justify-center gap-1 px-2 py-[2px] rounded bg-amber-400/25 border border-amber-500/60 text-[#082438] font-esports font-black text-xs leading-none"
                          title={`${booyahCount} Booyah Win${booyahCount === 1 ? '' : 's'}`}
                        >
                          <CrownIcon className="w-3 h-3 text-amber-600 flex-shrink-0" />
                          <span>{booyahCount}</span>
                        </span>
                      ) : null}
                    </div>
                    <div className="font-esports font-bold text-base text-center leading-none border-l border-[#a3d4ec]/70 h-full flex items-center justify-center">
                      {elims}
                    </div>
                    <div className="font-esports font-bold text-base text-center leading-none border-l border-[#a3d4ec]/70 h-full flex items-center justify-center">
                      {place}
                    </div>
                  </div>

                  {/* Separate Far-Right Pale-Ice TOTAL Capsule */}
                  <div className="rounded-md bg-gradient-to-b from-[#effaff] to-[#cbe8f7] border border-white flex items-center justify-center font-esports font-black text-lg text-[#062033] tabular-nums shadow-sm">
                    {total}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

