import React from 'react';
import SvgDefs from '../components/SvgDefs';
import LeaderboardCard from '../components/LeaderboardCard';
import { sortTeamsDeterministically } from '../hooks/useLeaderboard';

export default function ObsOverlay({ teams, flashTeamId }) {
  const sortedTeams = sortTeamsDeterministically(teams);

  return (
    <div
      className="min-h-screen w-full bg-transparent flex items-start justify-end p-5 overflow-hidden select-none"
      data-purpose="obs-transparent-overlay"
    >
      <SvgDefs />
      <div className="w-[520px] max-w-full">
        <LeaderboardCard
          teams={sortedTeams}
          flashTeamId={flashTeamId}
        />
      </div>
    </div>
  );
}
