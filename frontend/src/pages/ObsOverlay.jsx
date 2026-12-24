import React from 'react';
import SvgDefs from '../components/SvgDefs';
import LeaderboardCard from '../components/LeaderboardCard';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';

export default function ObsOverlay({ teams, flashTeamId, tournament = null }) {
  const details = tournament?.tournamentDetails || {};
  const tourneyName = resolveTournamentBrand(tournament?.leaderboard?.header || {}, details);
  const tourneySub = resolveTournamentSubtitle(tournament?.leaderboard?.header || {}, details);
  const tourneyLogo = resolveTournamentLogoUrl({}, details);
  const bannerLabel = [tourneyName, tourneySub, details.groupLabel].filter(Boolean).join(' • ') || 'LIVE STANDINGS';

  // In-Game Kill Leaderboard sorts strictly by live match kills -> alive count -> slot order
  const sortedTeams = [...(teams || [])]
    .sort((a, b) => {
      const aElims = a.elims ?? a.kills ?? 0;
      const bElims = b.elims ?? b.kills ?? 0;
      if (bElims !== aElims) return bElims - aElims;
      const aAlive = a.alive ?? 0;
      const bAlive = b.alive ?? 0;
      if (bAlive !== aAlive) return bAlive - aAlive;
      return (a.defaultRank ?? 99) - (b.defaultRank ?? 99);
    })
    .map((team, idx) => ({ ...team, rank: idx + 1 }));

  return (
    <div
      className="w-[420px] h-[750px] bg-transparent flex items-start justify-start p-0 m-0 overflow-hidden select-none"
      data-purpose="obs-transparent-overlay"
    >
      <SvgDefs />

      {/* Main Tournament Stage Card (420x750 fitting all 12 teams cleanly across all themes) */}
      <div className="obs-stage-frame w-[420px] h-[750px] box-border overflow-hidden bg-[#0a0517] border border-purple-900/60 rounded-xl p-2 shadow-2xl flex flex-col items-center">
        {/* Single-Line Tournament Name Header */}
        <div className="obs-banner-header w-full bg-[#14082e] border border-purple-500/50 rounded-lg px-2.5 py-1.5 flex items-center gap-2 shadow-2xl mb-1.5 flex-shrink-0">
          {/* Tournament Crest Emblem */}
          <div className="w-6 h-6 flex-shrink-0 relative flex items-center justify-center bg-gradient-to-br from-amber-400 via-amber-500 to-purple-900 rounded p-[1.5px] shadow-[0_0_12px_rgba(246,195,59,0.5)]">
            <div className="w-full h-full bg-[#120726] flex items-center justify-center rounded-[2px] overflow-hidden">
              {tourneyLogo ? (
                <img src={tourneyLogo} alt={tourneyName || 'Logo'} className="w-full h-full object-contain" />
              ) : (
                <svg className="w-3 h-3 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L15 8L21 9L16.5 13.5L18 19.5L12 16L6 19.5L7.5 13.5L3 9L9 8L12 2Z" />
                </svg>
              )}
            </div>
          </div>
          <span className="obs-banner-title font-esports font-black text-amber-400 text-[13.5px] tracking-wide uppercase leading-none whitespace-nowrap truncate">
            {bannerLabel}
          </span>
        </div>

        {/* Live Game Standings Leaderboard Card */}
        <LeaderboardCard
          teams={sortedTeams}
          flashTeamId={flashTeamId}
        />
      </div>
    </div>
  );
}
