import React from 'react';
import SvgDefs from '../components/SvgDefs';
import LeaderboardCard from '../components/LeaderboardCard';

export default function ObsOverlay({ teams, onTeamClick, flashTeamId, onMarkDead }) {
  // Sort teams deterministically: total match points first, then elims, alive, defaultRank
  const sortedTeams = [...teams].sort((a, b) => {
    const ptsA = a.points ?? a.elims ?? 0;
    const ptsB = b.points ?? b.elims ?? 0;
    if (ptsB !== ptsA) return ptsB - ptsA;
    if (b.elims !== a.elims) return b.elims - a.elims;
    if (b.alive !== a.alive) return b.alive - a.alive;
    return a.defaultRank - b.defaultRank;
  });

  return (
    <div 
      className="w-full min-h-screen flex flex-col items-center justify-start p-4 bg-transparent"
      style={{ backgroundColor: 'transparent' }}
    >
      <SvgDefs />

      {/* Main Tournament Stage Card (550x850 fitting all 12 teams) */}
      <div className="w-[550px] h-[850px] bg-[#0a0517] border border-purple-900/60 rounded-xl p-2.5 shadow-2xl flex flex-col items-center animate-fadeIn">
        {/* Single-Line Tournament Name Header */}
        <div className="w-full bg-[#14082e] border border-purple-500/50 rounded-lg px-3 py-1.5 flex items-center gap-2.5 shadow-2xl mb-2 flex-shrink-0">
          {/* FFWS Golden Crest Emblem */}
          <div className="w-7 h-7 flex-shrink-0 relative flex items-center justify-center bg-gradient-to-br from-amber-400 via-amber-500 to-purple-900 rounded p-[1.5px] shadow-[0_0_12px_rgba(246,195,59,0.5)]">
            <div className="w-full h-full bg-[#120726] flex items-center justify-center rounded-[2px]">
              <svg className="w-3.5 h-3.5 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L15 8L21 9L16.5 13.5L18 19.5L12 16L6 19.5L7.5 13.5L3 9L9 8L12 2Z" />
              </svg>
            </div>
          </div>
          <span className="font-esports font-black text-amber-400 text-[17px] tracking-wide uppercase leading-none whitespace-nowrap truncate">
            FREE FIRE WORLD SERIES • FFWS 2025 GRAND FINALS
          </span>
        </div>

        {/* Live Game Standings Leaderboard Card */}
        <LeaderboardCard
          teams={sortedTeams}
          onTeamClick={onTeamClick}
          flashTeamId={flashTeamId}
          onMarkDead={onMarkDead}
        />
      </div>
    </div>
  );
}
