/**
 * Computes an effective combat-power score for a single squad from standing/knocked
 * players, HP levels, and slight kill momentum.
 */
export function computeTeamSurvivalScore(team) {
  if (!team || team.eliminated) return 0;

  const players = Array.isArray(team.players) ? team.players.slice(0, 4) : [];
  const rawAlive = Math.max(0, Math.min(4, Number(team.alive ?? 0)));
  if (rawAlive <= 0 && !players.some((p) => p && p.alive && p.hpState !== 'DEAD' && Number(p.hp ?? 100) > 0)) {
    return 0;
  }

  let effectiveUnits = 0;
  let standingCount = 0;
  let knockedCount = 0;

  if (players.length > 0) {
    for (let i = 0; i < 4; i++) {
      const p = players[i];
      if (!p || !p.alive || p.hpState === 'DEAD' || Number(p.hp ?? 100) <= 0) {
        continue;
      }
      const hpNorm = Math.max(0, Math.min(100, Number(p.hp ?? 100))) / 100;
      if (p.hpState === 'KNOCKED') {
        knockedCount += 1;
        effectiveUnits += 0.25 + 0.15 * hpNorm;
      } else {
        standingCount += 1;
        effectiveUnits += 1.0 + 0.35 * hpNorm;
      }
    }
  } else {
    standingCount = rawAlive;
    effectiveUnits = rawAlive * 1.35;
  }

  if (effectiveUnits <= 0) return 0;

  // All remaining members knocked leaves the squad fragile without an active standing shooter
  if (standingCount === 0 && knockedCount > 0) {
    effectiveUnits *= 0.35;
  }

  // Super-linear squad-size exponent captures crossfire/revive advantage (4v2v1)
  const squadPower = Math.pow(effectiveUnits, 1.45);
  const kills = Math.max(0, Number(team.kills ?? team.elims ?? 0));
  const momentumBoost = 1 + Math.min(0.25, kills * 0.015);

  return squadPower * momentumBoost;
}

/**
 * Assigns integer win percentages (0..100) across remaining alive squads.
 * Sums to exact 100% across all alive squads using largest-remainder rounding.
 */
export function computeWinProbabilities(allAliveTeams, targetTeams = allAliveTeams) {
  if (!Array.isArray(targetTeams) || targetTeams.length === 0) return [];

  const pool = Array.isArray(allAliveTeams) && allAliveTeams.length > 0 ? allAliveTeams : targetTeams;
  const poolScores = pool.map((t) => computeTeamSurvivalScore(t));
  const totalPoolScore = poolScores.reduce((sum, s) => sum + s, 0);

  if (totalPoolScore <= 0) {
    return targetTeams.map((t) => ({ ...t, winPercent: 0 }));
  }

  // Largest-remainder rounding across the full alive pool so integers remain exact
  const rawExact = poolScores.map((s) => (s / totalPoolScore) * 100);
  const floored = rawExact.map((v) => Math.floor(v));
  let remainder = 100 - floored.reduce((a, b) => a + b, 0);

  const byFraction = rawExact
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < byFraction.length && remainder > 0; i++) {
    if (poolScores[byFraction[i].idx] > 0) {
      floored[byFraction[i].idx] += 1;
      remainder -= 1;
    }
  }

  const pctByTeamRef = new Map();
  pool.forEach((team, idx) => {
    pctByTeamRef.set(team, floored[idx]);
  });

  return targetTeams.map((team) => ({
    ...team,
    winPercent: pctByTeamRef.has(team)
      ? pctByTeamRef.get(team)
      : Math.round((computeTeamSurvivalScore(team) / totalPoolScore) * 100),
  }));
}

/**
 * Extracts the remaining last 4 alive teams from the main leaderboard.
 * Merges live spectator HP/knocked states and calculates live win percentages.
 */
export function extractRemainingTop4Teams(
  leaderboard,
  spectatorTeam = null,
  spectatorHp = null,
  onlyWhenFourOrLess = false
) {
  if (!Array.isArray(leaderboard) || leaderboard.length === 0) {
    return [];
  }

  const aliveTeams = leaderboard.filter(
    (t) => t && !t.eliminated && Number(t.alive ?? 0) > 0
  );

  if (onlyWhenFourOrLess && (aliveTeams.length === 0 || aliveTeams.length > 4)) {
    return [];
  }

  const specHpPlayers = Array.isArray(spectatorHp?.players) ? spectatorHp.players : [];
  const hpBySlot = new Map(specHpPlayers.map((p) => [Number(p.slot), p]));
  const specColor = String(spectatorTeam?.colorName || '').trim().toUpperCase();
  const specId = spectatorTeam?.id;

  const enrichedAlive = aliveTeams.map((team) => {
    const teamColor = String(team.colorName || '').trim().toUpperCase();
    const isSpecMatch = Boolean(
      team.isSpectated ||
      (specId && team.id === specId) ||
      (specColor && teamColor && teamColor === specColor)
    );

    const basePlayers = Array.isArray(team.players) ? team.players.slice(0, 4) : [];
    const targetAliveCount = Math.max(0, Math.min(4, Number(team.alive ?? 0)));

    const mergedPlayers = [0, 1, 2, 3].map((idx) => {
      const slotNum = idx + 1;
      const tp = basePlayers[idx] || {};
      const liveHp = isSpecMatch ? hpBySlot.get(slotNum) : null;

      if (liveHp) {
        const hpVal = Number(liveHp.hp ?? 0);
        const state = liveHp.isRed || liveHp.state === 'KNOCKED'
          ? 'KNOCKED'
          : (liveHp.state === 'DEAD' || hpVal <= 0 ? 'DEAD' : 'ALIVE');
        return {
          slot: slotNum,
          name: tp.name || `Player_${slotNum}`,
          kills: Number(tp.kills ?? 0),
          alive: state !== 'DEAD',
          hpState: state,
          hp: hpVal,
        };
      }

      const fallbackAlive = basePlayers.length > 0 ? tp.alive !== false : idx < targetAliveCount;
      const state = tp.hpState || tp.state || (fallbackAlive ? 'ALIVE' : 'DEAD');
      return {
        slot: slotNum,
        name: tp.name || `Player_${slotNum}`,
        kills: Number(tp.kills ?? 0),
        alive: fallbackAlive && state !== 'DEAD',
        hpState: fallbackAlive ? state : 'DEAD',
        hp: typeof tp.hp === 'number' ? tp.hp : (fallbackAlive ? 100 : 0),
      };
    });

    const liveAliveFromHp = isSpecMatch && specHpPlayers.length > 0 && !team.eliminated
      ? mergedPlayers.filter((p) => p.alive).length
      : targetAliveCount;
    const standingCount = mergedPlayers.filter((p) => p.alive && p.hpState !== 'KNOCKED').length;
    const totalHp = mergedPlayers.reduce((sum, p) => sum + (p.alive ? Math.max(0, Number(p.hp ?? 0)) : 0), 0);

    return {
      ...team,
      isSpectated: isSpecMatch,
      alive: liveAliveFromHp,
      eliminated: Boolean(team.eliminated || liveAliveFromHp <= 0),
      standingCount,
      totalHp,
      kills: Number(team.kills ?? team.elims ?? 0),
      players: mergedPlayers,
    };
  });

  // Sort strictly by remaining survival strength so Top 4 always reflects the strongest active squads
  const activePool = enrichedAlive
    .filter((t) => !t.eliminated && t.alive > 0)
    .sort((a, b) => {
      if (b.alive !== a.alive) return b.alive - a.alive;
      if (b.standingCount !== a.standingCount) return b.standingCount - a.standingCount;
      if (b.totalHp !== a.totalHp) return b.totalHp - a.totalHp;
      if (b.kills !== a.kills) return b.kills - a.kills;
      return Number(a.rank ?? 99) - Number(b.rank ?? 99);
    });
  const top4 = activePool.slice(0, 4);
  return computeWinProbabilities(activePool, top4);
}
