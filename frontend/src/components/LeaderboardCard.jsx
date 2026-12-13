import React from 'react';
import { getRankSuffix } from '../data/teamsData';

function resolveTeamLogoUrl(rawLogo) {
  const s = String(rawLogo || '').trim();
  if (!s) return null;
  if (/^(?:https?:|data:|blob:)/i.test(s)) return s;
  if (s.startsWith('/api/')) return s;
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

function getSlotBarState(team, i) {
  const players = Array.isArray(team?.players) ? team.players : [];
  const aliveCount = typeof team?.alive === 'number' ? team.alive : Number(team?.alive ?? 4);
  const p = players[i];
  const isPlayerAlive = p !== undefined ? Boolean(p.alive) : i < aliveCount;
  const playerHp = p && typeof p.hp === 'number' ? p.hp : (isPlayerAlive ? 100 : 0);
  const teamDead = Boolean(team?.eliminated) || (Number.isFinite(aliveCount) && aliveCount <= 0);
  const barLive = !teamDead && isPlayerAlive && playerHp > 0;
  return { p, isPlayerAlive, playerHp: teamDead ? 0 : playerHp, barLive };
}

function isTeamAliveOnBoard(team) {
  if (!team || Boolean(team.eliminated)) return false;
  const aliveNum = Number(team.alive ?? 4);
  if (Number.isFinite(aliveNum) && aliveNum <= 0) return false;
  for (let i = 0; i < 4; i++) {
    if (getSlotBarState(team, i).barLive) return true;
  }
  return false;
}

export default function LeaderboardCard({
  teams,
  onTeamClick,
  flashTeamId,
  onSelectSquad,
  onMarkDead
}) {
  const ROW_HEIGHT = 53; // 47px row + 6px gap -> all 12 rows (630px) fit cleanly inside 420x750 card in all themes
  const aliveTeamsCount = teams.filter(isTeamAliveOnBoard).length;

  // Authentic Free Fire 4 slanted player survival status bars (////) with Live Health Telemetry
  const renderAliveBars = (team) => {
    const bars = [];
    for (let i = 0; i < 4; i++) {
      const { p, playerHp, barLive } = getSlotBarState(team, i);

      bars.push(
        <div
          key={i}
          className="relative flex flex-col justify-end w-3 h-6 bg-gray-950/80 border border-purple-800/60 rounded-xs overflow-hidden transform -skew-x-[14deg]"
          title={`Squad Member ${i + 1} (${p?.name || 'Player'}): ${playerHp.toFixed(1)}% HP [${barLive ? 'ALIVE' : 'ELIMINATED'}]`}
        >
          <div
            className="w-full transition-all duration-300 rounded-xs"
            style={{
              height: `${Math.max(0, Math.min(100, playerHp))}%`,
              backgroundColor: !barLive ? '#3a3a3a' : playerHp > 50 ? '#00e676' : playerHp > 25 ? '#ffeb3b' : '#ff1744',
              boxShadow: barLive ? `0 0 5px ${playerHp > 50 ? '#00e676' : playerHp > 25 ? '#ffeb3b' : '#ff1744'}` : 'none'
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
        className="w-full h-[24px] flex items-end justify-between pl-0.5 pr-2.5 mb-1.5 relative z-10"
        data-purpose="table-header-tabs"
      >
        {/* IN-GAME KILL LEADERBOARD Slanted Blue Polygon */}
        <div className="relative bg-gradient-to-r from-[#59c9ed] to-[#7ee7ff] text-[#0d2238] font-black italic tracking-tighter px-3 py-0.5 header-poly transform -skew-x-[12deg] shadow-lg">
          <span className="inline-block transform skew-x-[12deg] text-sm font-esports uppercase font-black tracking-normal">
            GAME STANDINGS
          </span>
        </div>

        {/* Right Column Header Tabs: ELIMS | (Alive Bars Spacer) */}
        <div className="flex items-end gap-2.5">
          <div className="w-[56px] flex justify-center">
            <div className="relative bg-gradient-to-r from-[#6ce8ff] to-[#54c7ec] text-[#0c2438] font-black italic px-2.5 py-0.5 elims-poly transform -skew-x-[14deg] shadow-lg flex items-center justify-center min-w-[48px]">
              <span className="inline-block transform skew-x-[14deg] text-[11px] font-esports uppercase font-black tracking-wider text-center">
                ELIMS
              </span>
              <div className="elims-notch"></div>
            </div>
          </div>

          <div className="w-[76px]" aria-hidden="true" />
        </div>
      </div>

      {/* Dynamic Rows Leaderboard with Animated Rank Re-ordering */}
      <section
        aria-label="Free Fire Live Standings"
        className="w-full select-none relative transition-all duration-300"
        data-purpose="team-rows-container"
        id="leaderboard-rows-container"
        style={{ height: `${Math.max(1, teams.length) * ROW_HEIGHT - 6}px` }}
      >
        {teams.length === 0 ? (
          <div className="p-8 text-center bg-[#150a26]/90 border border-purple-500/30 rounded shadow-xl flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-cyan-300 font-esports text-lg tracking-wider">AWAITING VIDEO STREAM SCAN</span>
            <p className="text-xs text-purple-300/80 font-rajdhani">Start the video detector to auto-plot teams by color & live kills</p>
          </div>
        ) : (
          <>
            {/* Fixed 1..N Rank Column (ranks stay stationary while teams shuffle on the right) */}
            {teams.map((_, rankIndex) => {
              const rank = rankIndex + 1;
              const isFirst = rank === 1;
              return (
                <div
                  key={`rank-slot-${rank}`}
                  className="flex items-stretch pointer-events-none select-none"
                  style={{
                    position: 'absolute',
                    top: `${rankIndex * ROW_HEIGHT}px`,
                    left: 0,
                    width: '40px',
                    height: '47px',
                    zIndex: 30
                  }}
                >
                  <div
                    className={`rank-badge w-10 flex items-center justify-center font-black italic tracking-tighter text-base skew-badge transition-colors duration-300 ${isFirst
                      ? 'is-first bg-gradient-to-br from-[#ffd84d] to-[#F6C33B] text-[#1b1202] shadow-[0_0_14px_rgba(246,195,59,0.55)] border-t border-amber-200/50'
                      : 'bg-gradient-to-br from-[#8d5fed] to-[#7B4BE5] text-white border-t border-purple-300/30'
                      }`}
                  >
                    <span className="rank-text unskew font-esports font-black text-base leading-none">
                      {getRankSuffix(rank)}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Moving Team Banners Column (only teams glide up/down by kills & standings) */}
            {teams.map((team, rankIndex) => {
              const isFlashing = flashTeamId === team.id;
              const teamAlive = isTeamAliveOnBoard(team);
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
                    left: '44px',
                    right: 0,
                    height: '47px',
                    transform: `translateY(${rankIndex * ROW_HEIGHT}px)`,
                    transition: 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.3s ease',
                    zIndex: 20 - rankIndex
                  }}
                  onClick={() => {
                    if (onSelectSquad) onSelectSquad(team);
                    else if (onTeamClick) onTeamClick(team.id);
                  }}
                >
                  {/* Team Main Banner Body */}
                  <div
                    className="obs-row-body flex-1 px-2.5 py-1 bg-gradient-to-r from-[#211438] via-[#1a0e2e] to-[#120824] grid grid-cols-[minmax(0,1fr)_56px_76px] items-center gap-2.5 border-y border-purple-900/60 shadow-md group-hover:border-purple-500/80 group-hover:from-[#2c194a] transition-colors duration-150 relative"
                    style={{ borderLeft: `4px solid ${squadColor}` }}
                  >
                    {/* Left Info: Team Color Emblem, Logo & Name */}
                    <div className="flex items-center gap-2 min-w-0 justify-self-start">
                      {/* Team Color Pill */}
                      <span
                        className="w-3.5 h-3.5 rounded-full flex-shrink-0 shadow-sm"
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
                          className="w-7 h-7 rounded-sm object-contain flex-shrink-0"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      )}

                      {/* Team Name */}
                      <span className="team-name text-white font-esports font-black text-[22px] tracking-wide uppercase leading-none drop-shadow whitespace-nowrap truncate">
                        {team.name}
                      </span>
                    </div>

                    {/* Elims */}
                    <span className="elims-count font-esports text-amber-300 font-black text-[24px] w-[56px] text-center tracking-normal leading-none drop-shadow tabular-nums">
                      {team.elims ?? team.kills ?? 0}
                    </span>

                    {/* Rightmost: Survival Tally Bars (4 per squad) */}
                    <div className="tally-bars flex items-center gap-[6px] justify-center flex-shrink-0 w-[76px]">
                      {renderAliveBars(team)}
                    </div>
                  </div>

                  {/* Manual Eliminate Button (only on alive teams when <= 4 squads remain alive) */}
                  {onMarkDead && aliveTeamsCount <= 4 && teamAlive && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkDead(team);
                      }}
                      title={`Mark ${team.name} as DEAD`}
                      style={{ left: 'calc(100% + 70px)' }}
                      className="absolute top-1/2 -translate-y-1/2 px-2 py-1 rounded text-[10px] font-esports font-bold uppercase tracking-wider border whitespace-nowrap transition-all bg-red-950/90 hover:bg-red-700 border-red-500/75 text-red-200 hover:text-white shadow-md cursor-pointer"
                    >
                      DEAD
                    </button>
                  )}
                </div>
              );
            })}
          </>
        )}
      </section>
    </main>
  );
}

