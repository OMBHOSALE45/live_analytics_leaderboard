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

function DiamondMark({ className = 'w-3 h-3' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2L22 12L12 22L2 12Z" />
    </svg>
  );
}

function CrestDiamondBadge({ sizeClass = 'w-11 h-11 rounded-xl' }) {
  return (
    <div
      className={`${sizeClass} bg-gradient-to-br from-[#F7D76E] via-[#F2C344] to-[#DDA224] flex items-center justify-center shadow-[0_0_22px_rgba(242,195,68,0.45)] border border-[#FFF2B2]/60 flex-shrink-0`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="#22103B" strokeWidth="2.1" className="w-6 h-6" aria-hidden="true">
        <path d="M6 4h12l4 5-10 11L2 9l4-5z" strokeLinejoin="round" />
        <path d="M2 9h20M12 4l-3 5 3 11 3-11-3-5z" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function PodiumCard({ team, rank, compact = false, hero = false }) {
  const logoUrl = resolveStandingsLogo(team?.logo || team?.logoFile);
  const booyahs = Number(team?.booyahs || 0);
  const placePts = team?.placementPts ?? team?.placementPoints ?? 0;
  const elimsPts = team?.elimsPts ?? team?.elims ?? 0;
  const totalPts = team?.totalPts ?? team?.points ?? 0;

  const spineWidth = hero ? (compact ? 'w-[42px]' : 'w-[46px]') : (compact ? 'w-[28px]' : 'w-[32px]');
  const statsWidth = hero ? (compact ? 'w-[96px]' : 'w-[104px]') : (compact ? 'w-[66px]' : 'w-[74px]');
  const logoBoxClass = hero
    ? (compact ? 'w-20 h-20' : 'w-24 h-24')
    : (compact ? 'w-12 h-12' : 'w-14 h-14');

  return (
    <div
      className={`amethyst-podium-card relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#b99aff]/40 bg-gradient-to-br from-[#1e0f3d]/90 via-[#130829]/95 to-[#0b0419]/95 shadow-[0_10px_28px_rgba(7,2,18,0.82),inset_0_1px_0_rgba(233,213,255,0.2)] ${
        hero ? (compact ? 'p-2.5 flex-1 min-h-0' : 'p-3.5 min-h-[250px]') : (compact ? 'p-2 h-full min-h-0' : 'p-2.5 min-h-[195px]')
      }`}
    >
      {/* Subtle radial glow behind team crest */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background: 'radial-gradient(circle at 48% 42%, rgba(139, 92, 246, 0.28) 0%, transparent 62%)'
        }}
      />

      {/* Top 3-Column Body: Left Rank/Booyah Spine | Center Team Logo | Right Stat Pills */}
      <div className="relative z-10 flex items-stretch justify-between gap-2 flex-1 min-h-0">
        {/* Left Vertical Rank & Booyah Spine */}
        <div className={`${spineWidth} flex flex-col items-center justify-between gap-1 rounded-lg bg-[#0d051c]/75 border border-purple-300/25 py-1 px-0.5 flex-shrink-0`}>
          <div className={`w-full rounded bg-[#2d1a59]/90 border border-purple-300/30 text-center font-esports font-black text-white tabular-nums ${
            hero ? 'py-0.5 text-sm leading-tight' : 'py-[1px] text-[11px] leading-tight'
          }`}>
            {padTwo(rank)}
          </div>

          <div className="flex-1 flex items-center justify-center min-h-0 overflow-hidden">
            <span
              className={`font-esports font-black italic uppercase tracking-wider whitespace-nowrap ${
                booyahs > 0 ? 'text-[#FDE68A] drop-shadow-[0_0_8px_rgba(250,204,21,0.55)]' : 'text-purple-300/45'
              } ${hero ? 'text-[11px]' : 'text-[8.5px]'}`}
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              BOOYAH
            </span>
          </div>

          <div className={`w-full rounded border text-center font-esports font-black tabular-nums ${
            booyahs > 0
              ? 'bg-gradient-to-b from-[#F7D76E]/25 to-[#b45309]/30 border-[#F6C33B]/70 text-[#FDE68A]'
              : 'bg-[#211245]/60 border-purple-300/20 text-purple-300/50'
          } ${hero ? 'py-0.5 text-sm leading-tight' : 'py-[1px] text-[11px] leading-tight'}`}>
            {booyahs > 0 ? padTwo(booyahs) : '—'}
          </div>
        </div>

        {/* Center Team Emblem */}
        <div className="flex-1 min-w-0 flex items-center justify-center">
          <div className={`${logoBoxClass} flex items-center justify-center relative`}>
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={team?.name || `Team ${rank}`}
                className="w-full h-full object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.85)]"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <div className="w-full h-full rounded-xl bg-[#27134e]/85 border border-purple-300/35 flex items-center justify-center font-esports font-black text-purple-100 text-2xl">
                {team?.clanTag || padTwo(rank)}
              </div>
            )}
          </div>
        </div>

        {/* Right 3 Stacked Amethyst Stat Pills */}
        <div className={`${statsWidth} flex flex-col justify-center ${hero ? 'gap-1.5' : 'gap-1'} flex-shrink-0`}>
          {[
            { label: 'PLACE', val: placePts, highlight: false },
            { label: 'ELIMS', val: elimsPts, highlight: false },
            { label: 'TOTAL', val: totalPts, highlight: true }
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-md border px-2 flex items-center justify-between tabular-nums ${
                stat.highlight
                  ? 'bg-gradient-to-r from-[#4b318d] to-[#6546b8] border-purple-200/45 shadow-[0_2px_10px_rgba(124,58,237,0.35)]'
                  : 'bg-[#362266]/85 border-purple-300/25'
              } ${hero ? 'py-1' : 'py-[3px]'}`}
            >
              <span className={`font-mono font-bold uppercase tracking-wider text-purple-200/85 ${hero ? 'text-[10px]' : 'text-[8.5px]'}`}>
                {stat.label}
              </span>
              <span className={`font-esports font-black text-white leading-none ${hero ? 'text-base' : 'text-xs'}`}>
                {stat.val}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Bright Amethyst Team Name Bar */}
      <div
        className={`relative z-10 w-full rounded-md bg-gradient-to-r from-[#462d85] via-[#5e41ad] to-[#462d85] border border-purple-200/35 flex items-center justify-center gap-2 px-3 shadow-md flex-shrink-0 ${
          hero ? 'h-[32px] mt-2' : 'h-[24px] mt-1.5'
        }`}
      >
        <span
          className="w-2 h-2 rounded-full flex-shrink-0 ring-1 ring-white/40"
          style={{ backgroundColor: team?.color || '#B366FF' }}
        />
        <span className={`font-esports font-bold uppercase tracking-wide text-white truncate ${hero ? 'text-lg leading-none' : 'text-sm leading-none'}`}>
          {team?.name || 'AWAITING TEAM'}
        </span>
      </div>
    </div>
  );
}

/**
 * Celestial Amethyst 3D Final Standings poster matching the Top-3 left podium + 4th-12th right table layout.
 */
export default function CelestialAmethystFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const second = ordered[1] || null;
  const third = ordered[2] || null;
  const rest = ordered.slice(3);

  const tableGridClass = obsCompact
    ? 'grid-cols-[38px_minmax(0,1fr)_104px_54px_54px_64px] gap-1.5'
    : 'grid-cols-[44px_minmax(0,1fr)_116px_64px_64px_76px] gap-2';

  return (
    <div
      className={`amethyst-final-stage relative overflow-hidden rounded-xl border border-[#b38eff]/45 bg-[#0a0417] text-white shadow-[0_0_55px_rgba(124,58,237,0.45)] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 24% 38%, rgba(139, 92, 246, 0.32) 0%, transparent 52%), radial-gradient(ellipse at 85% 15%, rgba(192, 132, 252, 0.22) 0%, transparent 45%), linear-gradient(150deg, #090314 0%, #1b0b38 48%, #26114d 72%, #0c041a 100%)'
      }}
    >
      {/* Subtle Cosmic Horizon Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(196, 181, 253, 0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(196, 181, 253, 0.16) 1px, transparent 1px)',
          backgroundSize: '44px 44px'
        }}
      />

      {/* Glowing Violet Crystalline Edge Shards */}
      <div
        className="pointer-events-none absolute -left-10 top-12 h-56 w-40 bg-gradient-to-br from-purple-400/20 via-fuchsia-500/10 to-transparent blur-[1px]"
        style={{ clipPath: 'polygon(0 0, 100% 18%, 68% 100%, 0 82%)' }}
      />
      <div
        className="pointer-events-none absolute -right-8 top-4 h-60 w-44 bg-gradient-to-bl from-purple-300/25 via-indigo-500/12 to-transparent blur-[1px]"
        style={{ clipPath: 'polygon(22% 0, 100% 0, 100% 90%, 0 42%)' }}
      />

      <div className={`relative z-10 ${obsCompact ? 'p-3.5 flex-1 flex flex-col justify-between gap-2 min-h-0' : 'p-5 space-y-4'}`}>
        {/* TOP HEADER BANNER */}
        <div className={`flex items-center justify-between gap-4 flex-shrink-0 ${obsCompact ? 'h-[70px]' : ''}`}>
          {/* Top-Left Brand Crest */}
          <div className="flex items-center gap-2.5 min-w-[165px]">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#5d3fa6] to-[#231047] border border-purple-300/45 flex flex-col items-center justify-center shadow-[0_0_16px_rgba(168,85,247,0.45)] flex-shrink-0 overflow-hidden">
              {header.logo ? (
                <img src={header.logo} alt={header.brandTitle || 'Logo'} className="w-full h-full object-contain p-1" />
              ) : (
                <span className="font-esports font-black italic text-[11px] leading-none text-white">
                  {getTournamentInitials(header.brandTitle)}
                </span>
              )}
            </div>
            <div className="leading-tight">
              {header.brandTitle && (
                <div className="font-esports font-bold text-sm uppercase tracking-wider text-purple-100">
                  {header.brandTitle}
                </div>
              )}
              <div className="text-[10px] font-mono uppercase tracking-wider text-purple-300/80">
                {viewLabel || (gamesBanked > 0 ? `${gamesBanked} GAMES BANKED` : 'CUMULATIVE STAGE')}
              </div>
            </div>
          </div>

          {/* Top-Center Futuristic Title */}
          <div className="flex flex-col items-center text-center min-w-0 flex-1">
            {header.brandTitle && (
              <div className="text-[9.5px] font-mono uppercase tracking-[0.45em] text-purple-200/80 mb-0.5">
                {header.brandTitle} • PRESENTS
              </div>
            )}
            <h2
              className={`amethyst-final-title font-esports font-black uppercase tracking-wider leading-none drop-shadow-[0_0_18px_rgba(168,85,247,0.65)] truncate max-w-full ${
                obsCompact ? 'text-[30px]' : 'text-3xl sm:text-4xl'
              }`}
              style={{
                background: 'linear-gradient(180deg, #FFFFFF 15%, #EFE4FF 65%, #C4A5FF 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}
            >
              {header.title || 'FINAL STANDINGS'} {header.groupLabel ? `• ${header.groupLabel}` : ''}
            </h2>
            <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.26em] text-purple-200/85 mt-1">
              {[header.subtitle, header.matchLabel || `ALL GAMES (${gamesBanked})`].filter(Boolean).join(' • ')}
            </div>
          </div>

          {/* Top-Right Signature Gold Diamond Crest + Group Label */}
          <div className="flex items-center justify-end gap-2.5 min-w-[165px]">
            <div className="text-right leading-tight">
              {header.groupLabel && (
                <div className="font-esports font-bold text-base uppercase text-white">
                  {header.groupLabel}
                </div>
              )}
              <div className="text-[10px] font-mono font-bold text-[#F7D76E]">
                {gamesBanked > 0 ? `${gamesBanked} MATCHES` : 'OVERALL'}
              </div>
            </div>
            <CrestDiamondBadge sizeClass={obsCompact ? 'w-11 h-11 rounded-xl' : 'w-12 h-12 rounded-xl'} />
          </div>
        </div>

        {/* MAIN 2-COLUMN BODY: Left Top-3 Podium | Right 4th..12th Table */}
        <div className={`grid items-stretch ${obsCompact ? 'grid-cols-[384px_minmax(0,1fr)] gap-3 flex-1 min-h-0' : 'grid-cols-1 lg:grid-cols-[390px_minmax(0,1fr)] gap-5'}`}>
          {/* LEFT: Top 3 Podium (1st Hero on top, 2nd & 3rd side-by-side below) */}
          <div className={`flex flex-col ${obsCompact ? 'h-full min-h-0 gap-2' : 'gap-2.5'}`}>
            {/* Diamond Pill Header */}
            <div className="flex items-center justify-center flex-shrink-0">
              <div className="inline-flex items-center gap-2.5 px-5 py-1 rounded-md bg-gradient-to-r from-[#2c1957] via-[#462c85] to-[#2c1957] border border-purple-300/35 shadow-[0_0_16px_rgba(139,92,246,0.3)]">
                <DiamondMark className="w-2.5 h-2.5 text-purple-200" />
                <span className="font-esports font-bold text-xs uppercase tracking-[0.2em] text-white">
                  OVERALL STANDINGS
                </span>
                <DiamondMark className="w-2.5 h-2.5 text-purple-200" />
              </div>
            </div>

            {/* 1st Place Hero Card */}
            <PodiumCard team={first} rank={1} compact={obsCompact} hero />

            {/* 2nd & 3rd Side-by-Side Podium Cards */}
            <div className={`grid grid-cols-2 gap-2 flex-shrink-0 ${obsCompact ? 'h-[202px]' : ''}`}>
              <PodiumCard team={second} rank={2} compact={obsCompact} />
              <PodiumCard team={third} rank={3} compact={obsCompact} />
            </div>
          </div>

          {/* RIGHT: 4TH - 12TH Standings Table (Keeping all columns identical) */}
          <div className={`flex flex-col ${obsCompact ? 'h-full min-h-0' : ''}`}>
            {/* Table Header Capsule */}
            <div className={`grid ${tableGridClass} items-center rounded-lg bg-gradient-to-r from-[#211142] via-[#341c64] to-[#211142] border border-purple-300/35 px-2.5 flex-shrink-0 shadow-md ${obsCompact ? 'h-[34px] mb-1.5' : 'py-1.5 mb-2'}`}>
              <div className="font-esports font-bold text-xs text-center text-purple-200">#</div>
              <div className="font-esports font-bold text-xs uppercase tracking-wider text-purple-100 pl-2">
                TEAM
              </div>
              <div className="h-[22px] flex items-center justify-center rounded bg-[#4e348c]/85 border border-[#F7D76E]/45 text-[#FDE68A] font-esports font-black italic text-[10px] leading-none uppercase px-1 whitespace-nowrap">
                TOTAL BOOYAHS
              </div>
              <div className="font-esports font-bold text-[11px] uppercase text-center text-purple-100">
                ELIMS
              </div>
              <div className="font-esports font-bold text-[11px] uppercase text-center text-purple-100">
                PLACE
              </div>
              <div className="h-[22px] flex items-center justify-center rounded bg-[#6244b3] border border-purple-200/40 font-esports font-black text-[11px] uppercase text-center text-white shadow">
                TOTAL
              </div>
            </div>

            {/* Rows 4..12 */}
            <div className={obsCompact ? 'flex-1 flex flex-col justify-between gap-[5px] min-h-0' : 'space-y-1.5'}>
              {rest.length === 0 ? (
                <div className="p-8 text-center rounded-lg bg-[#120726]/85 border border-purple-400/25 text-purple-200 text-sm">
                  No additional teams recorded yet.
                </div>
              ) : (
                rest.map((team, idx) => {
                  const rankNum = team.rank || idx + 4;
                  const logoUrl = resolveStandingsLogo(team.logo || team.logoFile);
                  const booyahCount = Number(team.booyahs || 0);
                  const elims = team.elimsPts ?? team.elims ?? 0;
                  const place = team.placementPts ?? team.placementPoints ?? 0;
                  const total = team.totalPts ?? team.points ?? 0;
                  return (
                    <div
                      key={team.colorName || idx}
                      className={`amethyst-row grid ${tableGridClass} items-center px-2.5 rounded-lg border border-purple-300/25 bg-gradient-to-r from-[#130829]/95 via-[#1b0c38]/92 to-[#130829]/95 shadow-[inset_0_1px_0_rgba(216,180,254,0.1)] ${
                        obsCompact ? 'flex-1 min-h-0 max-h-[47px]' : 'py-1.5'
                      }`}
                    >
                      {/* Rank */}
                      <div className="font-esports font-bold text-base text-center text-white tabular-nums">
                        {padTwo(rankNum)}
                      </div>

                      {/* Identity: Logo + Signature Amethyst Pill Team Name */}
                      <div className="flex items-center gap-2 min-w-0">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={team.name}
                            className={`${obsCompact ? 'w-6 h-6' : 'w-7 h-7'} rounded object-contain flex-shrink-0`}
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span className={`${obsCompact ? 'w-6 h-6 text-[10px]' : 'w-7 h-7 text-xs'} rounded bg-[#2a1554] border border-purple-300/30 flex items-center justify-center font-esports font-bold text-purple-200 flex-shrink-0`}>
                            {(team.clanTag || '?').slice(0, 3)}
                          </span>
                        )}
                        <div className="flex-1 min-w-0 rounded bg-gradient-to-r from-[#4b318a]/90 to-[#5d3fa6]/85 border border-purple-300/25 px-2.5 py-0.5 flex items-center gap-1.5 shadow-sm">
                          <span
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ backgroundColor: team.color || '#B366FF' }}
                          />
                          <span className="text-[11px] font-mono font-bold text-purple-200/85 truncate max-w-[44px] flex-shrink-0">
                            {team.clanTag}
                          </span>
                          <span className={`font-esports font-bold uppercase tracking-wide text-white truncate ${obsCompact ? 'text-base leading-none' : 'text-lg leading-tight'}`}>
                            {team.name}
                          </span>
                        </div>
                      </div>

                      {/* Total Booyahs (show win badge only if team has won) */}
                      <div className="flex items-center justify-center min-h-[22px]">
                        {booyahCount > 0 ? (
                          <span
                            className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded bg-amber-400/20 border border-[#F6C33B]/70 text-[#FDE68A] font-esports font-black text-sm leading-none tabular-nums shadow-sm"
                            title={`${booyahCount} Booyah Win${booyahCount === 1 ? '' : 's'}`}
                          >
                            <CrownIcon className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{booyahCount}</span>
                          </span>
                        ) : null}
                      </div>

                      {/* Elims */}
                      <div className="font-esports font-bold text-base text-center text-white/95 tabular-nums">
                        {elims}
                      </div>

                      {/* Placement */}
                      <div className="font-esports font-bold text-base text-center text-purple-100/90 tabular-nums">
                        {place}
                      </div>

                      {/* Highlighted Total Pill */}
                      <div className="flex items-center justify-center">
                        <div className="w-full rounded bg-gradient-to-b from-[#5d41a8] to-[#462d85] border border-purple-200/35 py-0.5 text-center font-esports font-black text-base leading-tight text-white tabular-nums shadow">
                          {total}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

