import React, { useCallback, useEffect, useState } from 'react';
import './App.css';
import SvgDefs from './components/SvgDefs';
import LeaderboardCard from './components/LeaderboardCard';
import AdminLogin from './components/AdminLogin';
import GameStandingsPoster from './components/GameStandingsPoster';
import GameSchedulePoster from './components/GameSchedulePoster';
import StreamStartsPanel from './components/StreamStartsPanel';
import CastersDeskPanel from './components/CastersDeskPanel';
import AllTeamsPanel from './components/AllTeamsPanel';
import TacticalMapSplitPanel from './components/TacticalMapSplitPanel';
import AdminDashboard from './pages/AdminDashboard';
import ObsOverlay from './pages/ObsOverlay';
import { useLeaderboard } from './hooks/useLeaderboard';
import { useTournamentState } from './hooks/useTournamentState';
import { adminApiFetch, getStoredToken, setStoredToken } from './utils/authApi';
import { resolveTournamentBrand, resolveTournamentLogoUrl, resolveTournamentSubtitle } from './utils/tournamentMeta';

function resolveRouteMode() {
  if (typeof window === 'undefined') return 'public';
  const cleanSearch = (window.location.search || '').replace(/&amp;/gi, '&');
  const params = new URLSearchParams(cleanSearch);
  const viewParam = (params.get('view') || '').toLowerCase();
  const obsParam = (params.get('obs') || '').toLowerCase();
  if (viewParam === 'final' || obsParam === 'final') return 'final';
  if (viewParam === 'game' || obsParam === 'game') return 'game';
  if (viewParam === 'standings' || obsParam === 'standings') return 'standings';
  if (viewParam === 'schedule' || obsParam === 'schedule') return 'schedule';
  if (viewParam === 'starting' || viewParam === 'stream-starts' || obsParam === 'starting') return 'starting';
  if (viewParam === 'casters' || viewParam === 'desk' || obsParam === 'casters' || obsParam === 'desk') return 'casters';
  if (viewParam === 'teams' || viewParam === 'all-teams' || obsParam === 'teams') return 'teams';
  if (viewParam === 'split' || viewParam === 'map-split' || obsParam === 'split') return 'split';
  if (obsParam === '1' || obsParam === 'true') return 'obs';
  const p = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const h = window.location.hash.toLowerCase();
  if (p === '/final' || h.startsWith('#/final')) return 'final';
  if (p === '/game' || h.startsWith('#/game')) return 'game';
  if (p === '/standings' || h.startsWith('#/standings')) return 'standings';
  if (p === '/schedule' || h.startsWith('#/schedule')) return 'schedule';
  if (p === '/starting' || p === '/stream-starts' || h.startsWith('#/starting')) return 'starting';
  if (p === '/casters' || p === '/desk' || h.startsWith('#/casters') || h.startsWith('#/desk')) return 'casters';
  if (p === '/teams' || p === '/all-teams' || h.startsWith('#/teams') || h.startsWith('#/all-teams')) return 'teams';
  if (p === '/split' || p === '/map-split' || h.startsWith('#/split') || h.startsWith('#/map-split')) return 'split';
  if (p === '/obs' || h.startsWith('#/obs')) return 'obs';
  if (p.startsWith('/admin') || h.startsWith('#/admin') || h.startsWith('#/referee')) {
    return 'admin';
  }
  return 'public';
}

function StandingsBroadcastRoute({ forcedKind = '' }) {
  const { tournament, loading, authRequired } = useTournamentState();
  if (authRequired) {
    return (
      <div className="w-[1085px] h-[610px] ff-bg-mesh flex items-center justify-center p-4 text-amber-300 font-esports text-2xl uppercase overflow-hidden">
        Valid ?key= required to view Tournament Standings
      </div>
    );
  }
  if (loading || !tournament) {
    return (
      <div className="w-[1085px] h-[610px] bg-[#0d0521] flex items-center justify-center text-cyan-300 font-esports text-2xl uppercase overflow-hidden">
        Loading Standings Stage...
      </div>
    );
  }
  const lb = tournament.leaderboard || {};
  const gamesBanked = Number(lb.gamesBanked || 0);
  const urlGame = typeof window !== 'undefined'
    ? (new URLSearchParams(window.location.search).get('game') || '').toLowerCase()
    : '';

  let selectedKey = 'final';
  if (forcedKind === 'final' || urlGame === 'final') {
    selectedKey = 'final';
  } else if (forcedKind === 'game') {
    if (/^\d+$/.test(urlGame)) {
      selectedKey = `game-${urlGame}`;
    } else if (String(lb.activeView || '').startsWith('game-')) {
      selectedKey = lb.activeView;
    } else if (lb.lastMatch?.matchNumber) {
      selectedKey = `game-${lb.lastMatch.matchNumber}`;
    } else {
      selectedKey = 'game-1';
    }
  } else if (/^\d+$/.test(urlGame)) {
    selectedKey = `game-${urlGame}`;
  } else {
    selectedKey = lb.activeView || 'final';
  }

  let rows = lb.cumulativeStandings || [];
  let posterHeader = { ...(lb.header || {}) };
  let gamesForBadge = gamesBanked;
  if (selectedKey.startsWith('game-')) {
    const gNum = selectedKey.slice('game-'.length);
    const rec = lb.games?.[gNum];
    rows = rec?.teams || [];
    posterHeader = { ...posterHeader, title: 'GAME STANDINGS', matchLabel: `GAME ${gNum}` };
    gamesForBadge = rec ? 1 : 0;
  } else {
    posterHeader = { ...posterHeader, title: 'FINAL STANDINGS', matchLabel: `ALL GAMES (${gamesBanked})` };
  }

  return (
    <div className="w-[1085px] h-[610px] bg-transparent p-0 m-0 overflow-hidden flex items-stretch justify-stretch">
      <GameStandingsPoster
        header={posterHeader}
        rows={rows}
        gamesBanked={gamesForBadge}
        obsCompact
        showBooyahs={!selectedKey.startsWith('game-')}
        designPresetId={tournament?.designTheme?.presetId || ''}
        tournamentDetails={tournament?.tournamentDetails || null}
      />
    </div>
  );
}

function ScheduleBroadcastRoute() {
  const { tournament, loading, authRequired } = useTournamentState();
  if (authRequired) {
    return (
      <div className="w-[1085px] h-[610px] ff-bg-mesh flex items-center justify-center p-4 text-amber-300 font-esports text-2xl uppercase overflow-hidden">
        Valid ?key= required to view Match Schedule
      </div>
    );
  }
  if (loading || !tournament) {
    return (
      <div className="w-[1085px] h-[610px] bg-[#0d0521] flex items-center justify-center text-cyan-300 font-esports text-2xl uppercase overflow-hidden">
        Loading Match Schedule...
      </div>
    );
  }
  const sched = tournament.schedule || {};
  const isTransparent = sched.highlightConfig?.mode === 'transparent';

  return (
    <div className={`w-[1085px] h-[610px] ${isTransparent ? 'bg-transparent' : 'bg-[#0c041d]'} p-0 m-0 overflow-hidden flex items-stretch justify-stretch`}>
      <GameSchedulePoster
        header={sched.header}
        highlightConfig={sched.highlightConfig}
        fixtures={sched.fixtures}
        obsMode
        designPresetId={tournament?.designTheme?.presetId || ''}
        tournamentDetails={tournament?.tournamentDetails || null}
      />
    </div>
  );
}

function StreamStartsBroadcastRoute() {
  const { tournament, loading, authRequired } = useTournamentState();
  if (authRequired) {
    return (
      <div className="w-[1085px] h-[610px] ff-bg-mesh flex items-center justify-center p-4 text-amber-300 font-esports text-2xl uppercase overflow-hidden">
        Valid ?key= required to view Stream Starts In Panel
      </div>
    );
  }
  if (loading || !tournament) {
    return (
      <div className="w-[1085px] h-[610px] bg-[#0d0521] flex items-center justify-center text-cyan-300 font-esports text-2xl uppercase overflow-hidden">
        Loading Stream Starts In Stage...
      </div>
    );
  }
  const ss = tournament.streamStarts || {};
  const sched = tournament.schedule || {};
  const isTransparent = ss.videoSource === 'transparent' || sched.highlightConfig?.mode === 'transparent';
  return (
    <div className={`w-[1085px] h-[610px] ${isTransparent ? 'bg-transparent' : 'bg-[#0c041d]'} p-0 m-0 overflow-hidden flex items-stretch justify-stretch`}>
      <StreamStartsPanel
        streamStarts={ss}
        schedule={sched}
        leaderboardHeader={tournament.leaderboard?.header || {}}
        tournamentDetails={tournament.tournamentDetails || null}
        obsMode
        designPresetId={tournament?.designTheme?.presetId || ''}
      />
    </div>
  );
}

function CastersDeskBroadcastRoute() {
  const { tournament, loading, authRequired } = useTournamentState();
  if (authRequired) {
    return (
      <div className="w-[1085px] h-[610px] ff-bg-mesh flex items-center justify-center p-4 text-amber-300 font-esports text-2xl uppercase overflow-hidden">
        Valid ?key= required to view Casters Desk
      </div>
    );
  }
  if (loading || !tournament) {
    return (
      <div className="w-[1085px] h-[610px] bg-[#0d0521] flex items-center justify-center text-cyan-300 font-esports text-2xl uppercase overflow-hidden">
        Loading Casters Desk...
      </div>
    );
  }
  return (
    <div className="w-screen h-screen bg-transparent p-0 m-0 overflow-hidden">
      <CastersDeskPanel
        tournament={tournament}
        obsMode
        designPresetId={tournament?.designTheme?.presetId || ''}
      />
    </div>
  );
}

function AllTeamsBroadcastRoute() {
  const { tournament, loading, authRequired } = useTournamentState();
  const { teams } = useLeaderboard();
  if (authRequired) {
    return (
      <div className="w-[1085px] h-[610px] ff-bg-mesh flex items-center justify-center p-4 text-amber-300 font-esports text-2xl uppercase overflow-hidden">
        Valid ?key= required to view All Teams
      </div>
    );
  }
  if (loading || !tournament) {
    return (
      <div className="w-[1085px] h-[610px] bg-[#0d0521] flex items-center justify-center text-cyan-300 font-esports text-2xl uppercase overflow-hidden">
        Loading All Teams Stage...
      </div>
    );
  }
  return (
    <div className="w-[1085px] h-[610px] bg-[#0c041d] p-0 m-0 overflow-hidden flex items-stretch justify-stretch">
      <AllTeamsPanel
        teams={teams}
        tournament={tournament}
        obsMode
        designPresetId={tournament?.designTheme?.presetId || ''}
      />
    </div>
  );
}

function TacticalSplitBroadcastRoute() {
  const { tournament, loading, authRequired } = useTournamentState();
  const { teams, matchInfo } = useLeaderboard();
  if (authRequired) {
    return (
      <div className="w-[1085px] h-[610px] ff-bg-mesh flex items-center justify-center p-4 text-amber-300 font-esports text-2xl uppercase overflow-hidden">
        Valid ?key= required to view Tactical Map Split
      </div>
    );
  }
  if (loading || !tournament) {
    return (
      <div className="w-[1085px] h-[610px] bg-[#141418] flex items-center justify-center text-[#FFE500] font-esports text-2xl uppercase overflow-hidden">
        Loading Tactical Map Split...
      </div>
    );
  }
  const liveState = {
    leaderboard: teams,
    match: matchInfo,
    spectatorTeam: teams?.find((t) => t?.isSpectated) || teams?.[0] || null
  };
  return (
    <div className="w-[1085px] h-[610px] bg-transparent p-0 m-0 overflow-hidden">
      <TacticalMapSplitPanel
        tournament={tournament}
        liveState={liveState}
        obsMode
        designPresetId={tournament?.designTheme?.presetId || ''}
      />
    </div>
  );
}

function ObsRoute() {
  const { teams, flashTeamId, hasLoaded } = useLeaderboard();
  const { tournament } = useTournamentState();
  return <ObsOverlay teams={teams} flashTeamId={flashTeamId} tournament={tournament} liveReady={hasLoaded} />;
}

function PublicRoute() {
  const {
    teams,
    connected,
    authRequired,
    flashTeamId,
    matchInfo
  } = useLeaderboard();
  const { tournament } = useTournamentState();
  const [keyInput, setKeyInput] = useState('');
  const details = tournament?.tournamentDetails || {};
  const tourneyName = resolveTournamentBrand(tournament?.leaderboard?.header || {}, details);
  const tourneySub = resolveTournamentSubtitle(tournament?.leaderboard?.header || {}, details);
  const tourneyLogo = resolveTournamentLogoUrl({}, details);
  const bannerLabel = [tourneyName, tourneySub, details.groupLabel].filter(Boolean).join(' • ') || 'LIVE STANDINGS';

  const handleUnlockKey = (e) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (!cleaned) return;
    const url = new URL(window.location.href);
    url.searchParams.set('key', cleaned);
    window.location.href = url.toString();
  };

  if (authRequired) {
    return (
      <div className="min-h-screen ff-bg-mesh tactical-grid flex items-center justify-center p-4 text-white font-rajdhani">
        <form
          onSubmit={handleUnlockKey}
          className="w-full max-w-sm bg-[#140a28]/95 border border-purple-600/50 rounded-md p-6 shadow-2xl space-y-3"
        >
          <h1 className="font-esports font-black text-2xl uppercase text-[#F6C33B]">
            Tournament Viewer Key Required
          </h1>
          <p className="text-xs text-purple-300">
            Enter the shared <code className="text-cyan-300">?key=</code> passphrase to view live standings.
          </p>
          <input
            type="password"
            required
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Access key..."
            className="w-full px-3 py-2 rounded bg-black/50 border border-purple-700/60 text-sm focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            className="w-full py-2 rounded font-esports font-black text-base uppercase bg-cyan-400 text-[#091c2e] hover:brightness-110"
          >
            Unlock Standings
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen ff-bg-mesh tactical-grid text-white p-4 md:p-6 font-rajdhani">
      <SvgDefs />
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Read-Only Public Status Strip */}
        <header className="flex flex-wrap items-center justify-between gap-3 bg-[#120824]/90 border border-purple-800/60 rounded-md px-4 py-2.5 shadow-lg">
          <div className="flex items-center gap-2.5">
            <span className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="font-esports font-black text-xl uppercase tracking-wider text-white">
              {tourneyName ? `${tourneyName} • LIVE STANDINGS` : 'LIVE STANDINGS'}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono font-bold">
            <span className="px-2.5 py-1 rounded bg-black/40 border border-purple-900 text-emerald-400">
              ALIVE: {matchInfo.squadsAlive}/12
            </span>
            <span className="px-2.5 py-1 rounded bg-black/40 border border-purple-900 text-amber-300">
              ELIMS: {matchInfo.totalKills}
            </span>
            <a
              href="/admin"
              className="px-3 py-1 rounded bg-purple-950/90 border border-purple-700/60 text-cyan-300 hover:border-cyan-400 transition"
            >
              Admin
            </a>
          </div>
        </header>

        {/* Main Tournament Stage Card (420x750 fitting all 12 teams) */}
        <div className="flex justify-center">
          <div className="obs-stage-frame w-[420px] h-[750px] bg-[#0a0517] border border-purple-900/60 rounded-xl p-2 shadow-2xl flex flex-col items-center">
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
              teams={teams}
              flashTeamId={flashTeamId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminSessionView({ user, token, onLogout }) {
  const leaderboardState = useLeaderboard({ token });
  const tournamentState = useTournamentState({ token });
  return (
    <AdminDashboard
      user={user}
      leaderboardState={leaderboardState}
      tournamentState={tournamentState}
      onLogout={onLogout}
    />
  );
}

function AdminRoute() {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(getStoredToken()));
  const [notice, setNotice] = useState('');

  const handleLogout = useCallback((reason = '') => {
    setStoredToken('');
    setToken('');
    setUser(null);
    setChecking(false);
    if (reason) setNotice(String(reason));
  }, []);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const res = await adminApiFetch('/api/auth/me', {}, handleLogout);
        if (mounted && res?.user) {
          setUser(res.user);
        }
      } catch (err) {
        if (mounted) handleLogout(err?.message || 'Session expired');
      } finally {
        if (mounted) setChecking(false);
      }
    })();
    return () => { mounted = false; };
  }, [token, handleLogout]);

  if (checking) {
    return (
      <div className="min-h-screen ff-bg-mesh tactical-grid flex items-center justify-center text-cyan-300 font-esports text-2xl uppercase">
        Verifying Admin Session...
      </div>
    );
  }

  if (!user || !token) {
    return (
      <AdminLogin
        notice={notice}
        onLoginSuccess={(loggedUser, newToken) => {
          setNotice('');
          setToken(newToken);
          setUser(loggedUser);
        }}
      />
    );
  }

  return <AdminSessionView user={user} token={token} onLogout={handleLogout} />;
}

export default function App() {
  const mode = resolveRouteMode();
  if (mode === 'obs') return <ObsRoute />;
  if (mode === 'final') return <StandingsBroadcastRoute forcedKind="final" />;
  if (mode === 'game') return <StandingsBroadcastRoute forcedKind="game" />;
  if (mode === 'standings') return <StandingsBroadcastRoute />;
  if (mode === 'schedule') return <ScheduleBroadcastRoute />;
  if (mode === 'starting') return <StreamStartsBroadcastRoute />;
  if (mode === 'casters') return <CastersDeskBroadcastRoute />;
  if (mode === 'teams') return <AllTeamsBroadcastRoute />;
  if (mode === 'split') return <TacticalSplitBroadcastRoute />;
  if (mode === 'admin') return <AdminRoute />;
  return <PublicRoute />;
}
