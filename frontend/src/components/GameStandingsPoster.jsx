import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';

function getOrdinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export default function GameStandingsPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = ''
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const rest = ordered.slice(1);
  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);

  return (
    <div
      className="poster-stage relative w-full overflow-hidden rounded-lg border border-purple-500/40 bg-[#100626] text-white shadow-[0_0_60px_rgba(91,33,182,0.45)] select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 22% 52%, rgba(168,85,247,0.34) 0%, transparent 45%), radial-gradient(circle at 82% 20%, rgba(236,72,153,0.16) 0%, transparent 40%), linear-gradient(135deg, #0d0521 0%, #1c0b3e 52%, #0d041d 100%)'
      }}
    >
      {/* Background angled geometric shards */}
      <div
        className="pointer-events-none absolute -top-12 right-1/4 h-72 w-40 bg-purple-600/10"
        style={{ transform: 'skewX(-22deg)' }}
      />
      <div
        className="pointer-events-none absolute bottom-0 left-1/3 h-64 w-56 bg-indigo-500/10"
        style={{ transform: 'skewX(-22deg)' }}
      />

      <div className="relative z-10 p-4 md:p-6 space-y-5">
        {/* Micro Top Ticker */}
        <div className="text-center text-[10px] font-mono tracking-[0.45em] text-purple-300/75 uppercase">
          FFWS GLOBAL FINALS 2026
        </div>

        {/* Poster Header: Emblem | GAME STANDINGS + Pill | GROUP B&C */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-12 h-12 rounded-md bg-gradient-to-br from-[#F6C33B] via-[#f59e0b] to-[#92400e] p-[2px] shadow-[0_0_18px_rgba(246,195,59,0.4)] flex-shrink-0">
              <div className="w-full h-full rounded-[4px] bg-[#16082f] flex flex-col items-center justify-center leading-none">
                <span className="font-esports font-black text-[11px] text-[#F6C33B] tracking-wider">FFWS</span>
                <span className="font-mono font-bold text-[8px] text-cyan-300">2026</span>
              </div>
            </div>
            <div className="leading-tight">
              <div className="font-esports font-black text-base uppercase tracking-wider text-white">
                {header.brandTitle || 'FFWS GF2026'}
              </div>
              <div className="text-[11px] font-mono text-purple-300 uppercase">
                {viewLabel || (gamesBanked > 0 ? `${gamesBanked} MATCH${gamesBanked > 1 ? 'ES' : ''} BANKED` : 'STANDINGS STAGE')}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center text-center">
            <h2
              className="poster-title font-esports font-black italic text-3xl sm:text-4xl md:text-5xl uppercase tracking-wider leading-none drop-shadow-[0_4px_14px_rgba(0,0,0,0.8)]"
              style={{
                background: 'linear-gradient(180deg, #FFF7CC 0%, #F6C33B 55%, #D97706 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}
            >
              {header.title || 'GAME STANDINGS'}
            </h2>
            <div className="mt-1.5 flex items-center justify-center gap-1">
              <span
                className="px-3 py-0.5 bg-gradient-to-r from-[#ff2e79] to-[#e11d48] text-white font-esports font-black italic text-xs uppercase tracking-wider shadow"
                style={{ transform: 'skewX(-16deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(16deg)' }}>
                  {header.subtitle || 'WEEK 2 DAY 3'}
                </span>
              </span>
              <span
                className="px-3 py-0.5 bg-gradient-to-r from-[#5BE2FF] to-[#0284c7] text-[#081b2e] font-esports font-black italic text-xs uppercase tracking-wider shadow"
                style={{ transform: 'skewX(-16deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(16deg)' }}>
                  {header.matchLabel || 'GAME 1'}
                </span>
              </span>
            </div>
          </div>

          <div className="text-right min-w-[110px]">
            <div className="font-esports font-black italic text-2xl sm:text-3xl uppercase leading-none text-white drop-shadow">
              {header.groupLabel || 'GROUP B&C'}
            </div>
            {gamesBanked > 0 && (
              <div className="text-[11px] font-mono font-bold text-[#F6C33B] mt-0.5">
                CUMULATIVE • {gamesBanked}G
              </div>
            )}
          </div>
        </div>

        {/* Main 2-Column Body: Left #1 Winner Card | Right 2nd..12th Table */}
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-5 items-stretch">
          {/* LEFT: #1 Spotlight Card */}
          <div className="poster-spotlight relative flex flex-col justify-between rounded-md border-2 border-[#F6C33B]/80 bg-gradient-to-b from-[#6d28d9]/65 via-[#3b0764]/80 to-[#14072b]/95 p-4 shadow-[0_0_32px_rgba(168,85,247,0.4)] overflow-hidden min-h-[390px]">
            {/* Purple sunbeam streaks */}
            <div
              className="pointer-events-none absolute inset-0 opacity-35"
              style={{
                background:
                  'repeating-conic-gradient(from -15deg at 50% 42%, rgba(216,180,254,0.22) 0deg 8deg, transparent 8deg 20deg)'
              }}
            />

            <div className="relative z-10 flex items-center justify-between">
              <span
                className="px-3 py-1 bg-gradient-to-r from-[#ffd84d] to-[#F6C33B] text-[#1f1200] font-esports font-black italic text-xl uppercase shadow-lg"
                style={{ transform: 'skewX(-14deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(14deg)' }}>1ST</span>
              </span>
              {Number(first?.booyahs || 0) > 0 && (
                <span className="px-2.5 py-0.5 rounded bg-amber-400/20 border border-[#F6C33B]/70 text-[#F6C33B] font-esports font-black text-xs uppercase tracking-wider">
                  BOOYAH ×{first.booyahs}
                </span>
              )}
            </div>

            {/* Center Team Crest & Squad */}
            <div className="relative z-10 my-4 flex flex-col items-center text-center gap-3">
              <div
                className="w-28 h-28 rounded-xl border-2 flex items-center justify-center bg-[#120726]/85 shadow-2xl p-2"
                style={{
                  borderColor: first?.color || '#F6C33B',
                  boxShadow: `0 0 28px ${(first?.color || '#F6C33B')}55`
                }}
              >
                {firstLogo ? (
                  <img
                    src={firstLogo}
                    alt={first?.name || '1st Place'}
                    className="w-full h-full object-contain drop-shadow-xl"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <span className="font-esports font-black text-4xl text-[#F6C33B]">
                    {first?.clanTag || '1ST'}
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center justify-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: first?.color || '#F6C33B' }}
                  />
                  <span className="font-esports font-black italic text-3xl uppercase tracking-wide text-white drop-shadow">
                    {first?.name || 'AWAITING TEAM'}
                  </span>
                </div>
                {Array.isArray(first?.players) && first.players.length > 0 && (
                  <div className="mt-2 flex flex-wrap justify-center gap-1">
                    {first.players.slice(0, 4).map((p, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-black/45 border border-purple-500/40 text-[10px] font-semibold text-purple-100 truncate max-w-[120px]"
                      >
                        {typeof p === 'string' ? p : (p?.name || `P${idx + 1}`)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom 3 Stat Tiles */}
            <div className="relative z-10 grid grid-cols-3 gap-2 text-center">
              <div className="bg-[#0e061f]/90 border border-purple-700/60 rounded overflow-hidden">
                <div className="bg-[#5BE2FF] text-[#092033] font-esports font-black text-[10px] uppercase py-0.5 tracking-wider">
                  ELIMS PTS
                </div>
                <div className="font-esports font-black text-3xl text-white py-1 tabular-nums">
                  {first?.elimsPts ?? first?.elims ?? 0}
                </div>
              </div>
              <div className="bg-[#0e061f]/90 border border-purple-700/60 rounded overflow-hidden">
                <div className="bg-[#5BE2FF] text-[#092033] font-esports font-black text-[10px] uppercase py-0.5 tracking-wider">
                  PLACEMENT
                </div>
                <div className="font-esports font-black text-3xl text-white py-1 tabular-nums">
                  {first?.placementPts ?? first?.placementPoints ?? 0}
                </div>
              </div>
              <div className="bg-[#0e061f]/90 border border-pink-500/70 rounded overflow-hidden">
                <div className="bg-[#ff2e79] text-white font-esports font-black text-[10px] uppercase py-0.5 tracking-wider">
                  TOTAL PTS
                </div>
                <div className="font-esports font-black text-3xl text-[#F6C33B] py-1 tabular-nums">
                  {first?.totalPts ?? first?.points ?? 0}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 2ND - 12TH Standings Table */}
          <div className="flex flex-col">
            {/* Header Column Tabs */}
            <div className="grid grid-cols-[56px_minmax(0,1fr)_76px_84px_84px] items-end gap-2 px-2 mb-1.5">
              <div />
              <div className="text-[11px] font-mono uppercase tracking-wider text-purple-300/75 font-bold">
                TEAM
              </div>
              <div className="poster-col-elim bg-[#5BE2FF] text-[#092033] font-esports font-black italic text-[11px] uppercase text-center py-0.5 rounded-xs shadow">
                ELIMS
              </div>
              <div className="poster-col-place bg-[#5BE2FF] text-[#092033] font-esports font-black italic text-[11px] uppercase text-center py-0.5 rounded-xs shadow">
                PLACE
              </div>
              <div className="poster-col-total bg-[#ff2e79] text-white font-esports font-black italic text-[11px] uppercase text-center py-0.5 rounded-xs shadow">
                TOTAL
              </div>
            </div>

            {/* Ranked Rows 2..12 */}
            <div className="space-y-1.5">
              {rest.length === 0 ? (
                <div className="p-8 text-center rounded bg-black/30 border border-purple-900/50 text-purple-300 text-sm">
                  No additional teams recorded yet.
                </div>
              ) : (
                rest.map((team, idx) => {
                  const rankNum = team.rank || idx + 2;
                  const logoUrl = resolveStandingsLogo(team.logo || team.logoFile);
                  return (
                    <div
                      key={team.colorName || idx}
                      className="poster-row grid grid-cols-[56px_minmax(0,1fr)_76px_84px_84px] items-center gap-2 px-2 py-1.5 rounded-xs border border-purple-800/50 bg-gradient-to-r from-[#241145]/90 via-[#1a0b34]/95 to-[#120724]/95 hover:border-purple-500/70 transition"
                    >
                      {/* Rank Badge */}
                      <div className="flex items-center justify-center relative">
                        <span
                          className="poster-rank-pill w-11 py-0.5 text-center font-esports font-black italic text-base bg-purple-950/90 border border-purple-600/50 text-purple-100"
                          style={{ transform: 'skewX(-14deg)' }}
                        >
                          <span className="inline-block" style={{ transform: 'skewX(14deg)' }}>
                            {getOrdinal(rankNum)}
                          </span>
                        </span>
                      </div>

                      {/* Identity: Color Dot + Logo + Tag + Name */}
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: team.color || '#A49696' }}
                        />
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={team.name}
                            className="w-7 h-7 rounded object-contain flex-shrink-0 bg-black/35 p-0.5"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span className="w-7 h-7 rounded bg-purple-950/90 border border-purple-700/50 flex items-center justify-center font-esports font-black text-xs text-cyan-300 flex-shrink-0">
                            {(team.clanTag || '?').slice(0, 3)}
                          </span>
                        )}
                        <span className="text-xs font-mono font-bold text-purple-300 w-12 truncate flex-shrink-0">
                          {team.clanTag}
                        </span>
                        <span className="font-esports font-black text-xl uppercase tracking-wide text-white truncate">
                          {team.name}
                        </span>
                        {Number(team.booyahs || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/15 border border-[#F6C33B]/50 text-[#F6C33B] font-esports font-bold text-[10px] uppercase flex-shrink-0">
                            {team.booyahs}W
                          </span>
                        )}
                      </div>

                      {/* Elims */}
                      <div className="font-esports font-black text-xl text-center text-white tabular-nums border-l border-purple-800/60">
                        {team.elimsPts ?? team.elims ?? 0}
                      </div>

                      {/* Placement */}
                      <div className="font-esports font-black text-xl text-center text-purple-100 tabular-nums border-l border-purple-800/60">
                        {team.placementPts ?? team.placementPoints ?? 0}
                      </div>

                      {/* Total */}
                      <div className="font-esports font-black text-2xl text-center text-[#F6C33B] tabular-nums border-l border-purple-800/60">
                        {team.totalPts ?? team.points ?? 0}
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
