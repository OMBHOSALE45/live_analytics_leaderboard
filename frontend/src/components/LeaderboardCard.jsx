import React from 'react';
import { getRankSuffix } from '../data/teamsData';

function resolveTeamLogoUrl(rawLogo) {
  const s = String(rawLogo || '').trim();
  if (!s) return null;
  if (/^(?:https?:|data:|blob:)/i.test(s)) return s;
  if (s.startsWith('/api/')) return s;
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

export default function LeaderboardCard({
  teams,
  onTeamClick,
  flashTeamId,
  onSelectSquad,
  onMarkDead
}) {
  const ROW_HEIGHT = 61; // 54px row + 7px gap -> all 12 rows (725px) fit cleanly inside 550x850 card

  // Authentic Free Fire 4 slanted player survival status bars (////) with Live Health Telemetry
  const renderAliveBars = (team) => {
    const bars = [];
    const totalBars = 4;
    const players = Array.isArray(team.players) ? team.players : [];
    const aliveCount = typeof team.alive === 'number' ? team.alive : 4;

    for (let i = 0; i < totalBars; i++) {
      const p = players[i];
      const isPlayerAlive = p !== undefined ? Boolean(p.alive) : i < aliveCount;
      const playerHp = p && typeof p.hp === 'number' ? p.hp : (isPlayerAlive ? 100 : 0);

      bars.push(
        <div
          key={i}
          className="relative flex flex-col justify-end w-3.5 h-7 bg-gray-950/80 border border-purple-800/60 rounded-xs overflow-hidden transform -skew-x-[14deg]"
          title={`Squad Member ${i + 1} (${p?.name || 'Player'}): ${playerHp.toFixed(1)}% HP [${isPlayerAlive ? 'ALIVE' : 'ELIMINATED'}]`}
        >
          <div
            className="w-full transition-all duration-300 rounded-xs"
            style={{
              height: `${Math.max(0, Math.min(100, playerHp))}%`,
              backgroundColor: !isPlayerAlive ? '#3a3a3a' : playerHp > 50 ? '#00e676' : playerHp > 25 ? '#ffeb3b' : '#ff1744',
              boxShadow: isPlayerAlive && playerHp > 0 ? `0 0 5px ${playerHp > 50 ? '#00e676' : playerHp > 25 ? '#ffeb3b' : '#ff1744'}` : 'none'
            }}
          />
        </div>
      );
    }
    return bars;
  };

  return (
    <main
      className="w-full flex-1 flex flex-col drop-shadow-2xl relative z-10 min-h-0"
      data-purpose="leaderboard-overlay"
    >
      {/* Leaderboard Slanted Headers matching FFWS official graphic */}
      <div
        className="w-full h-[28px] flex items-end justify-between pl-0.5 pr-3 mb-2 relative z-10"
        data-purpose="table-header-tabs"
      >
        {/* GAME STANDINGS Slanted Blue Polygon */}
        <div className="relative bg-gradient-to-r from-[#59c9ed] to-[#7ee7ff] text-[#0d2238] font-black italic tracking-tighter px-4 py-1 header-poly transform -skew-x-[12deg] shadow-lg">
          <span className="inline-block transform skew-x-[12deg] text-base font-esports uppercase font-black tracking-normal">
            GAME STANDINGS
          </span>
        </div>

        {/* Right Column Header Tabs: ELIMS | PTS | (Alive Bars Spacer) */}
        <div className="flex items-end gap-3">
          <div className="w-[72px] flex justify-center">
            <div className="relative bg-gradient-to-r from-[#6ce8ff] to-[#54c7ec] text-[#0c2438] font-black italic px-3 py-0.5 elims-poly transform -skew-x-[14deg] shadow-lg flex items-center justify-center min-w-[54px]">
              <span className="inline-block transform skew-x-[14deg] text-xs font-esports uppercase font-black tracking-wider text-center">
                ELIMS
              </span>
              <div className="elims-notch"></div>
            </div>
          </div>

          <div className="w-[72px] flex justify-center">
            <div className="relative bg-gradient-to-r from-[#ffe270] to-[#f6c33b] text-[#1b1202] font-black italic px-3 py-0.5 elims-poly transform -skew-x-[14deg] shadow-lg flex items-center justify-center min-w-[54px]">
              <span className="inline-block transform skew-x-[14deg] text-xs font-esports uppercase font-black tracking-wider text-center">
                PTS
              </span>
              <div className="elims-notch" style={{ borderTopColor: '#f6c33b' }}></div>
            </div>
          </div>

          <div className="w-[84px]" aria-hidden="true" />
        </div>
      </div>

      {/* Dynamic Rows Leaderboard with Animated Rank Re-ordering */}
      <section
        aria-label="Free Fire Live Standings"
        className="w-full select-none relative transition-all duration-300"
        data-purpose="team-rows-container"
        id="leaderboard-rows-container"
        style={{ height: `${Math.max(1, teams.length) * ROW_HEIGHT - 7}px` }}
      >
        {teams.length === 0 ? (
          <div className="p-8 text-center bg-[#150a26]/90 border border-purple-500/30 rounded shadow-xl flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-cyan-300 font-esports text-lg tracking-wider">AWAITING VIDEO STREAM SCAN</span>
            <p className="text-xs text-purple-300/80 font-rajdhani">Start the video detector to auto-plot teams by color & live kills</p>
          </div>
        ) : (
          teams.map((team, rankIndex) => {
            const rank = team.rank || rankIndex + 1;
            const isFirst = rank === 1;
            const isFlashing = flashTeamId === team.id;
            const isDead = team.alive === 0 || Boolean(team.eliminated);
            const squadColor = team.color || '#00E5FF';
            const teamLogoUrl = resolveTeamLogoUrl(team.logo);

            return (
              <div
                key={team.id || `team-${rankIndex}`}
                id={`row-${team.id}`}
                className={`team-row flex items-stretch cursor-pointer group ${isFlashing ? 'flash-score' : ''}`}
                data-purpose={`team-row-${team.id}`}
                title={`Click to inspect squad ${team.name}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '54px',
                  transform: `translateY(${rankIndex * ROW_HEIGHT}px)`,
                  transition: 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.3s ease',
                  zIndex: 20 - rankIndex
                }}
                onClick={() => {
                  if (onSelectSquad) onSelectSquad(team);
                  else if (onTeamClick) onTeamClick(team.id);
                }}
              >
                {/* Rank Parallelogram Badge */}
                <div
                  className={`rank-badge w-11 flex items-center justify-center font-black italic tracking-tighter text-lg skew-badge transition-all duration-300 ${isFirst
                    ? 'bg-gradient-to-br from-[#ffd84d] to-[#F6C33B] text-[#1b1202] shadow-[0_0_14px_rgba(246,195,59,0.55)] border-t border-amber-200/50'
                    : 'bg-gradient-to-br from-[#8d5fed] to-[#7B4BE5] text-white border-t border-purple-300/30'
                    }`}
                >
                  <span className="rank-text unskew font-esports font-black text-lg leading-none">
                    {getRankSuffix(rank)}
                  </span>
                </div>

                {/* Team Main Banner Body */}
                <div
                  className="flex-1 ml-1 px-3 py-1 bg-gradient-to-r from-[#211438] via-[#1a0e2e] to-[#120824] grid grid-cols-[minmax(0,1fr)_72px_72px_84px] items-center gap-3 border-y border-purple-900/60 shadow-md group-hover:border-purple-500/80 group-hover:from-[#2c194a] transition-colors duration-150 relative"
                  style={{ borderLeft: `4px solid ${squadColor}` }}
                >
                  {/* Left Info: Team Color Emblem, Logo & Name */}
                  <div className="flex items-center gap-2.5 min-w-0 justify-self-start">
                    {/* Team Color Pill */}
                    <span
                      className="w-4 h-4 rounded-full flex-shrink-0 shadow-sm"
                      style={{
                        backgroundColor: squadColor,
                        boxShadow: `0 0 8px ${squadColor}`
                      }}
                    />

                    {/* Optional Team Logo */}
                    {teamLogoUrl && (
                      <img
                        key={teamLogoUrl}
                        src={teamLogoUrl}
                        alt={team.clanTag || team.name}
                        className="w-8 h-8 rounded-sm object-contain flex-shrink-0"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}

                    {/* Team Name */}
                    <span className="team-name text-white font-esports font-black text-[26px] tracking-wide uppercase leading-none drop-shadow whitespace-nowrap truncate">
                      {team.name}
                    </span>
                  </div>

                  {/* Elims */}
                  <span className="elims-count font-esports text-amber-300 font-black text-[26px] w-[72px] text-center tracking-normal leading-none drop-shadow tabular-nums">
                    {team.elims ?? team.kills ?? 0}
                  </span>

                  {/* Total Team Match Points (right before alive bars) */}
                  <span className="points-count font-esports text-cyan-300 font-black text-[26px] w-[72px] text-center tracking-normal leading-none drop-shadow tabular-nums">
                    {team.points ?? team.elims ?? team.kills ?? 0}
                  </span>

                  {/* Rightmost: Survival Tally Bars (4 per squad) */}
                  <div className="tally-bars flex items-center gap-[7px] justify-center flex-shrink-0 w-[84px]">
                    {renderAliveBars(team)}
                  </div>
                </div>

                {/* Manual Eliminate Button (~70px past right end of row) */}
                {onMarkDead && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMarkDead(team);
                    }}
                    disabled={isDead}
                    title={isDead ? `${team.name} is DEAD` : `Mark ${team.name} as DEAD`}
                    style={{ left: 'calc(100% + 70px)' }}
                    className={`absolute top-1/2 -translate-y-1/2 px-2 py-1 rounded text-[10px] font-esports font-bold uppercase tracking-wider border whitespace-nowrap transition-all ${
                      isDead
                        ? 'bg-gray-900/75 border-gray-700/60 text-gray-500 cursor-default opacity-60'
                        : 'bg-red-950/90 hover:bg-red-700 border-red-500/75 text-red-200 hover:text-white shadow-md cursor-pointer'
                    }`}
                  >
                    DEAD
                  </button>
                )}
              </div>
            );
          })
        )}
      </section>
    </main>
  );
}

