import React, { useCallback, useEffect, useState } from 'react';
import './App.css';
import SvgDefs from './components/SvgDefs';
import LeaderboardCard from './components/LeaderboardCard';
import LiveSpectatorHealthCard from './components/LiveSpectatorHealthCard';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import ObsOverlay from './pages/ObsOverlay';
import { useLeaderboard } from './hooks/useLeaderboard';
import { adminApiFetch, getStoredToken, setStoredToken } from './utils/authApi';

function resolveRouteMode() {
  if (typeof window === 'undefined') return 'public';
  const params = new URLSearchParams(window.location.search);
  if (params.get('obs') === '1' || params.get('obs') === 'true') return 'obs';
  const p = window.location.pathname.toLowerCase();
  const h = window.location.hash.toLowerCase();
  if (p.startsWith('/admin') || h.startsWith('#/admin') || h.startsWith('#/referee')) {
    return 'admin';
  }
  return 'public';
}

function ObsRoute() {
  const { teams, flashTeamId } = useLeaderboard();
  return <ObsOverlay teams={teams} flashTeamId={flashTeamId} />;
}

function PublicRoute() {
  const {
    teams,
    spectatorHp,
    spectatorTeam,
    connected,
    authRequired,
    flashTeamId,
    matchInfo
  } = useLeaderboard();
  const [keyInput, setKeyInput] = useState('');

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
              FREE FIRE WORLD SERIES • LIVE STANDINGS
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

        <main className="grid grid-cols-1 lg:grid-cols-[minmax(0,560px)_1fr] gap-6 items-start justify-center">
          <div className="w-full">
            <LeaderboardCard teams={teams} flashTeamId={flashTeamId} />
          </div>
          <div className="flex flex-col items-start">
            <LiveSpectatorHealthCard
              spectatorHp={spectatorHp}
              fallbackTeam={spectatorTeam || teams[0]}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

function AdminSessionView({ user, token, onLogout }) {
  const leaderboardState = useLeaderboard({ token });
  return (
    <AdminDashboard
      user={user}
      leaderboardState={leaderboardState}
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
  if (mode === 'admin') return <AdminRoute />;
  return <PublicRoute />;
}
