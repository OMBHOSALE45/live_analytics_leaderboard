import React from 'react';
import AmbientSnowDust from './AmbientSnowDust';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';

function getOrdinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function CrownIcon({ className = 'w-3 h-3' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}

/**
 * Electric Volt Final Standings & Game Standings poster matching Spec 2.2:
 * Matte Charcoal (#141418), Elevated Graphite (#1E1E24), Electric Yellow (#FFE500),
 * Royal Cobalt Blue (#1D52FF), tabular numbers & sharp polygon cuts.
 */
export default function ElectricVoltFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false,
  showBooyahsCol = false
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const rest = ordered.slice(1, 12);
  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstBooyahs = Number(first?.booyahs || 0);
  const firstPlayers = Array.isArray(first?.players) ? first.players.slice(0, 4) : [];

  const titleText = String(header.title || (showBooyahsCol ? 'FINAL STANDINGS' : 'GAME STANDINGS')).toUpperCase();
  const bankedLabel = gamesBanked > 0
    ? `${gamesBanked} MATCH${gamesBanked > 1 ? 'ES' : ''} BANKED`
    : (viewLabel || 'STANDINGS STAGE');

  const rowGridClass = showBooyahsCol
    ? 'grid-cols-[54px_minmax(0,1fr)_96px_64px_64px_76px] gap-1.5'
    : 'grid-cols-[54px_minmax(0,1fr)_72px_72px_82px] gap-2';

  return (
    <div
      data-design="electric-volt"
      className={`poster-stage relative overflow-hidden rounded-lg border border-[#2d2d38] bg-[#141418] text-white select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      }`}
      style={{
        fontFamily: "'Barlow Condensed', 'Inter', sans-serif",
        backgroundImage:
          'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
        backgroundSize: '30px 30px'
      }}
    >
      {/* Sharp Geometric Yellow & Cobalt Corner Accents */}
      <div
        className="pointer-events-none absolute -top-10 -left-12 w-72 h-44 bg-[#1d52ff]"
        style={{ clipPath: 'polygon(0 0, 72% 0, 26% 100%, 0 100%)' }}
      />
      <div
        className="pointer-events-none absolute top-0 left-24 w-48 h-12 bg-[#ffe500]"
        style={{ clipPath: 'polygon(14% 0, 88% 0, 56% 100%, 0 100%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-12 -right-10 w-80 h-56 bg-[#ffe500]"
        style={{ clipPath: 'polygon(78% 0, 100% 0, 100% 100%, 16% 100%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-10 right-24 w-52 h-32 bg-[#1d52ff]"
        style={{ clipPath: 'polygon(56% 0, 90% 0, 32% 100%, 0 100%)' }}
      />
      <AmbientSnowDust count={40} fallDistance={660} className="z-[1]" />

      <div className={`relative z-10 ${obsCompact ? 'px-5 py-3 flex-1 flex flex-col justify-between gap-2 min-h-0' : 'p-5 space-y-4'}`}>
        {/* TOP HEADER */}
        <div className="flex items-center justify-between gap-4 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-[205px]">
            <div className="w-10 h-10 bg-[#ffe500] border border-[#1d52ff] flex items-center justify-center overflow-hidden flex-shrink-0">
              {header.logo ? (
                <img src={header.logo} alt={header.brandTitle || 'Logo'} className="w-full h-full object-contain p-0.5 bg-[#141418]" />
              ) : (
                <span className="font-esports font-black italic text-sm text-[#141418] leading-none">
                  {getTournamentInitials(header.brandTitle || 'FF')}
                </span>
              )}
            </div>
            <div className="leading-tight min-w-0">
              {header.brandTitle && (
                <div className="font-esports font-black italic text-base uppercase tracking-wider text-white truncate max-w-[165px]">
                  {header.brandTitle}
                </div>
              )}
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#a0a0b0]" style={{ fontFamily: "'Inter', sans-serif" }}>
                {bankedLabel}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center text-center flex-1 min-w-0">
            <div className="flex items-center justify-center gap-2.5">
              <span className="font-esports font-black italic text-3xl text-[#ffe500] leading-none">«</span>
              <h2 className={`font-esports font-black italic uppercase tracking-wider leading-none text-white ${obsCompact ? 'text-[40px]' : 'text-3xl sm:text-5xl'}`}>
                {titleText}
              </h2>
              <span className="font-esports font-black italic text-3xl text-white leading-none">»</span>
            </div>

            <div className="mt-1 flex items-center justify-center gap-1.5">
              {header.subtitle && (
                <div
                  className="px-3.5 py-0.5 bg-[#ffe500] text-[#141418] font-esports font-black italic text-xs uppercase tracking-wider"
                  style={{ clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)' }}
                >
                  {header.subtitle}
                </div>
              )}
              {(header.matchLabel || viewLabel) && (
                <div
                  className="px-3.5 py-0.5 bg-[#1d52ff] text-white font-esports font-black italic text-xs uppercase tracking-wider"
                  style={{ clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)' }}
                >
                  {header.matchLabel || viewLabel}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end text-right min-w-[205px] leading-tight">
            {header.groupLabel && (
              <div className="font-esports font-black italic text-lg uppercase tracking-wider text-white">
                {header.groupLabel}
              </div>
            )}
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#a0a0b0]" style={{ fontFamily: "'Inter', sans-serif" }}>
              CUMULATIVE • {gamesBanked || 1}G
            </div>
          </div>
        </div>

        {/* MAIN CONTENT: Left #1 Hero Spotlight + Right #2..#12 Table */}
        <div className="grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)] gap-3 flex-1 min-h-0">
          {/* LEFT #1 HERO PANEL */}
          <div
            className="relative flex flex-col justify-between p-3 bg-[#141418] border-[1.5px] border-[#ffe500] overflow-hidden"
            style={{
              backgroundImage:
                'repeating-conic-gradient(from 0deg at 50% 42%, rgba(255,255,255,0.035) 0deg 10deg, transparent 10deg 22deg)'
            }}
          >
            <div className="relative z-10 flex items-center justify-between">
              <div
                className="px-5 py-1 -ml-3 bg-[#ffe500] text-[#141418] font-esports font-black italic text-xl leading-none"
                style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%)' }}
              >
                1ST
              </div>
              {firstBooyahs > 0 && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1e1e24] border border-[#ffe500]/75 text-[#ffe500] font-esports font-black italic text-xs leading-none">
                  <CrownIcon className="w-3 h-3 flex-shrink-0" />
                  <span>BOOYAH ×{firstBooyahs}</span>
                </div>
              )}
            </div>

            <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-2 my-1">
              <div className="w-28 h-28 flex items-center justify-center">
                {firstLogo ? (
                  <img src={firstLogo} alt={first?.name || '1st Place'} className="w-full h-full object-contain" />
                ) : (
                  <div className="w-24 h-24 bg-[#1e1e24] border-2 border-[#ffe500] flex items-center justify-center font-esports font-black italic text-3xl text-[#ffe500]">
                    {(first?.clanTag || '1ST').slice(0, 4)}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 max-w-full px-1">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: first?.color || '#ffe500' }} />
                <span className="font-esports font-black italic text-2xl uppercase tracking-wide text-white truncate">
                  {first?.name || 'AWAITING #1'}
                </span>
              </div>

              {firstPlayers.length > 0 && (
                <div className="grid grid-cols-4 gap-1 w-full px-0.5">
                  {firstPlayers.map((p, idx) => (
                    <div
                      key={idx}
                      className="px-1 py-0.5 bg-[#1e1e24] border border-white/10 text-[9px] font-bold uppercase text-[#a0a0b0] truncate text-center"
                      style={{ fontFamily: "'Inter', sans-serif" }}
                      title={p?.name || ''}
                    >
                      {p?.name || `P${idx + 1}`}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-1.5 pt-1 tabular-nums">
              <div className="border border-white/15 bg-[#1e1e24] flex flex-col">
                <div className="bg-[#1d52ff] py-0.5 text-center font-esports font-black text-[9.5px] uppercase tracking-wider text-white">ELIMS PTS</div>
                <div className="py-1.5 text-center font-esports font-black text-2xl leading-none text-white">{first?.elimsPts ?? first?.elims ?? 0}</div>
              </div>
              <div className="border border-white/15 bg-[#1e1e24] flex flex-col">
                <div className="bg-[#1d52ff] py-0.5 text-center font-esports font-black text-[9.5px] uppercase tracking-wider text-white">PLACEMENT</div>
                <div className="py-1.5 text-center font-esports font-black text-2xl leading-none text-white">{first?.placementPts ?? first?.placementPoints ?? 0}</div>
              </div>
              <div className="border border-[#ffe500] bg-[#141418] flex flex-col">
                <div className="bg-[#ffe500] py-0.5 text-center font-esports font-black text-[9.5px] uppercase tracking-wider text-[#141418]">TOTAL PTS</div>
                <div className="py-1.5 text-center font-esports font-black text-2xl leading-none text-[#ffe500]">{first?.totalPts ?? first?.points ?? 0}</div>
              </div>
            </div>
          </div>

          {/* RIGHT TABLE (#2ND..#12TH) */}
          <div className="flex flex-col min-h-0 justify-between">
            <div className={`grid ${rowGridClass} items-end px-1 pb-1.5 flex-shrink-0`}>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#a0a0b0] text-center" style={{ fontFamily: "'Inter', sans-serif" }}>RANK</div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#a0a0b0] pl-2" style={{ fontFamily: "'Inter', sans-serif" }}>TEAM</div>
              {showBooyahsCol && (
                <div className="bg-[#ffe500] text-[#141418] py-0.5 text-center font-esports font-black text-[11px] uppercase tracking-wider">TOTAL BOOYAHS</div>
              )}
              <div className="bg-[#1d52ff] text-white py-0.5 text-center font-esports font-black text-[11px] uppercase tracking-wider">ELIMS</div>
              <div className="bg-[#1d52ff] text-white py-0.5 text-center font-esports font-black text-[11px] uppercase tracking-wider">PLACE</div>
              <div className="bg-[#ffe500] text-[#141418] py-0.5 text-center font-esports font-black text-[11px] uppercase tracking-wider">TOTAL</div>
            </div>

            <div className="flex-1 flex flex-col justify-between gap-1 min-h-0">
              {rest.map((team, idx) => {
                const rank = idx + 2;
                const logoUrl = resolveStandingsLogo(team?.logo || team?.logoFile);
                const booyahCount = Number(team?.booyahs || 0);
                const elims = team?.elimsPts ?? team?.elims ?? 0;
                const place = team?.placementPts ?? team?.placementPoints ?? 0;
                const total = team?.totalPts ?? team?.points ?? 0;

                return (
                  <div
                    key={team?.colorName || team?.id || `ev-rank-${rank}`}
                    className={`relative grid ${rowGridClass} items-center flex-1 min-h-0 bg-[#1e1e24] border border-white/10 px-1 overflow-hidden tabular-nums`}
                  >
                    <span
                      className="pointer-events-none absolute top-0 left-0 w-2 h-2 bg-[#ffe500]"
                      style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
                    />
                    <div
                      className="h-[78%] bg-[#1d52ff] text-white flex items-center justify-center font-esports font-black italic text-sm leading-none ml-1"
                      style={{ clipPath: 'polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)' }}
                    >
                      {getOrdinal(rank)}
                    </div>
                    <div className="flex items-center gap-2 min-w-0 pl-1">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: team?.color || '#ffe500' }} />
                      {logoUrl ? (
                        <img src={logoUrl} alt={team?.name || `Team ${rank}`} className="w-6 h-6 object-contain flex-shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      ) : (
                        <span className="w-6 h-6 bg-[#141418] border border-white/15 flex items-center justify-center font-esports font-black text-[10px] text-[#ffe500] flex-shrink-0">
                          {(team?.clanTag || '?').slice(0, 3)}
                        </span>
                      )}
                      <span className="font-esports font-black italic uppercase tracking-wide text-[16px] text-white truncate">
                        {team?.name || 'AWAITING TEAM'}
                      </span>
                    </div>
                    {showBooyahsCol && (
                      <div className="flex items-center justify-center">
                        {booyahCount > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#141418] border border-[#ffe500]/75 text-[#ffe500] font-esports font-black text-xs leading-none">
                            <CrownIcon className="w-3 h-3" />
                            <span>{booyahCount}</span>
                          </span>
                        ) : null}
                      </div>
                    )}
                    <div className="text-center font-esports font-black text-lg leading-none text-white">{elims}</div>
                    <div className="text-center font-esports font-black text-lg leading-none text-white">{place}</div>
                    <div className="text-center font-esports font-black text-xl leading-none text-[#ffe500]">{total}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
