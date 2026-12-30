import React, { useCallback, useEffect, useState } from 'react';
import ColorTeamTable from '../components/ColorTeamTable';
import TournamentDetailsTab from '../components/TournamentDetailsTab';
import LeaderboardStandingsTab from '../components/LeaderboardStandingsTab';
import MatchScheduleTab from '../components/MatchScheduleTab';
import OverlayBrandingTab from '../components/OverlayBrandingTab';
import DesignSelectorTab from '../components/DesignSelectorTab';
import { adminApiFetch, buildOverlayShareUrl, copyTextToClipboard, getOverlayKeyFromLocation, setShareOriginConfig } from '../utils/authApi';
import { computeTimerSnapshot, computeZoneSnapshot, formatMMSS } from '../utils/zoneTimer';

const CANONICAL_COLOR_ORDER = [
  'GRAY', 'COBALT BLUE', 'RED', 'PINK', 'PURPLE', 'BLUE',
  'CYAN', 'MINT GREEN', 'GREEN', 'YELLOW', 'ORANGE', 'BROWN'
];

const FFWS_PLACEMENT_OPTIONS = [
  { rank: 1, label: '1st (+12 Booyah)' },
  { rank: 2, label: '2nd (+9 Pts)' },
  { rank: 3, label: '3rd (+8 Pts)' },
  { rank: 4, label: '4th (+7 Pts)' },
  { rank: 5, label: '5th (+6 Pts)' },
  { rank: 6, label: '6th (+5 Pts)' },
  { rank: 7, label: '7th (+4 Pts)' },
  { rank: 8, label: '8th (+3 Pts)' },
  { rank: 9, label: '9th (+2 Pts)' },
  { rank: 10, label: '10th (+1 Pt)' },
  { rank: 11, label: '11th (+0 Pts)' },
  { rank: 12, label: '12th (+0 Pts)' }
];

function resolveTeamLogoUrl(rawLogo) {
  if (!rawLogo) return '';
  const s = String(rawLogo).trim();
  if (!s) return '';
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/api/')) return s;
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

export default function AdminDashboard({
  user,
  leaderboardState,
  tournamentState,
  onLogout
}) {
  const {
    teams,
    connected,
    matchInfo,
    lastSyncMs,
    elimQueueState,
    setElimQueueState,
    killLeaderState,
    setKillLeaderState,
    applyServerState,
    refreshState
  } = leaderboardState;
  const {
    tournament,
    zoneSession,
    timerSession,
    availableLogos,
    applyTournamentPayload,
    applyZonePayload,
    applyTimerPayload,
    refreshTournament
  } = tournamentState || {};
  const [zoneNowMs, setZoneNowMs] = useState(() => Date.now());
  const [activeTab, setActiveTab] = useState('live');
  const [actionBusy, setActionBusy] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [confirmReset, setConfirmReset] = useState(false);

  // Share Links helper state
  const [shareKey, setShareKey] = useState(() => getOverlayKeyFromLocation());
  const [copiedLabel, setCopiedLabel] = useState('');
  const [networkInfo, setNetworkInfo] = useState(null);
  const [shareBaseMode, setShareBaseMode] = useState('auto'); // 'auto' (Tailscale WAN if HTTP) | 'tailscale' | 'lan' | 'current'

  // Super Admin Users state
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [newUserForm, setNewUserForm] = useState({ username: '', password: '', role: 'ADMIN' });
  const [resetPwTarget, setResetPwTarget] = useState({ id: null, password: '' });

  // Lobby Background Music state synced with window.__ffLobbyBgm (/api/design/sync.js)
  const [bgmState, setBgmState] = useState(() => (
    typeof window !== 'undefined' && window.__ffLobbyBgm
      ? window.__ffLobbyBgm.getState()
      : { playing: false, muted: false, volume: 0.35, waitingGesture: false }
  ));

  useEffect(() => {
    const syncBgm = () => {
      if (window.__ffLobbyBgm) {
        setBgmState(window.__ffLobbyBgm.getState());
      }
    };
    syncBgm();
    const timer = setTimeout(syncBgm, 300);
    window.addEventListener('ff-lobby-bgm-change', syncBgm);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('ff-lobby-bgm-change', syncBgm);
    };
  }, []);

  const handleToggleBgm = () => {
    if (!window.__ffLobbyBgm) return;
    if (bgmState.waitingGesture && !bgmState.muted && !bgmState.playing) {
      window.__ffLobbyBgm.play();
    } else {
      window.__ffLobbyBgm.toggleMute();
    }
    setBgmState(window.__ffLobbyBgm.getState());
  };

  const handleBgmVolume = (e) => {
    const vol = Number(e.target.value);
    if (window.__ffLobbyBgm) {
      window.__ffLobbyBgm.setVolume(vol);
      setBgmState(window.__ffLobbyBgm.getState());
    }
  };

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const notify = (type, text) => {
    setFeedback({ type, text });
    if (type === 'ok') {
      setTimeout(() => {
        setFeedback((cur) => (cur.text === text ? { type: '', text: '' } : cur));
      }, 3500);
    }
  };

  const loadUsers = useCallback(async () => {
    if (!isSuperAdmin) return;
    setUsersLoading(true);
    try {
      const res = await adminApiFetch('/api/admin/users', {}, onLogout);
      setUsers(Array.isArray(res?.users) ? res.users : []);
    } catch (err) {
      notify('err', err?.message || 'Failed to load admin users');
    } finally {
      setUsersLoading(false);
    }
  }, [isSuperAdmin, onLogout]);

  useEffect(() => {
    if (activeTab === 'users' && isSuperAdmin) loadUsers();
  }, [activeTab, isSuperAdmin, loadUsers]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [netRes, keyRes] = await Promise.allSettled([
        adminApiFetch('/api/network-info', {}, onLogout),
        isSuperAdmin ? adminApiFetch('/api/admin/overlay-key', {}, onLogout) : Promise.resolve(null)
      ]);
      if (!mounted) return;
      if (netRes.status === 'fulfilled' && netRes.value && typeof netRes.value === 'object') {
        setNetworkInfo(netRes.value);
      }
      if (keyRes.status === 'fulfilled' && typeof keyRes.value?.overlayKey === 'string') {
        setShareKey(keyRes.value.overlayKey);
      }
    })();
    return () => { mounted = false; };
  }, [isSuperAdmin, onLogout]);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3001';
  const currentPort = (typeof window !== 'undefined' && window.location.port) ? window.location.port : String(networkInfo?.port || 3001);
  const tailscaleOrigin = networkInfo?.tailscaleIp ? `http://${networkInfo.tailscaleIp}:${currentPort}` : '';
  const tailscaleOnline = Boolean(networkInfo?.tailscaleOnline);
  const lanOrigin = networkInfo?.lanIps?.[0] ? `http://${networkInfo.lanIps[0]}:${currentPort}` : '';
  const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const resolvedShareOrigin = shareBaseMode === 'current'
    ? currentOrigin
    : shareBaseMode === 'lan'
      ? (lanOrigin || currentOrigin)
      : shareBaseMode === 'tailscale'
        ? (tailscaleOrigin || currentOrigin)
        : (isHttpsPage ? currentOrigin : ((tailscaleOnline && tailscaleOrigin) || lanOrigin || tailscaleOrigin || currentOrigin));

  useEffect(() => {
    setShareOriginConfig({ origin: resolvedShareOrigin, overlayKey: shareKey });
  }, [resolvedShareOrigin, shareKey]);

  const handleSaveOverlayKey = async (e) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setActionBusy('overlay-key');
    try {
      const cleaned = shareKey.trim();
      const res = await adminApiFetch(
        '/api/admin/overlay-key',
        { method: 'POST', body: JSON.stringify({ overlayKey: cleaned }) },
        onLogout
      );
      setShareKey(res?.overlayKey ?? cleaned);
      notify(
        'ok',
        cleaned
          ? 'Overlay Key saved & enforced immediately across OBS, Schedule, and Viewer links!'
          : 'Overlay Key cleared (public/OBS overlays are now open without ?key=).'
      );
    } catch (err) {
      notify('err', err?.message || 'Failed to update overlay key');
    } finally {
      setActionBusy('');
    }
  };

  const runLiveAction = async (busyKey, path, body, okMsg) => {
    setActionBusy(busyKey);
    try {
      const res = await adminApiFetch(
        path,
        { method: 'POST', body: JSON.stringify(body || {}) },
        onLogout
      );
      if (res?.tournament && typeof applyTournamentPayload === 'function') {
        applyTournamentPayload(res.tournament);
      }
      if (res?.queueState && typeof setElimQueueState === 'function') {
        setElimQueueState(res.queueState);
      }
      if (res?.state && typeof applyServerState === 'function') {
        applyServerState(res.state);
      } else {
        await refreshState();
      }
      notify('ok', okMsg);
    } catch (err) {
      notify('err', err?.message || 'Action failed');
    } finally {
      setActionBusy('');
    }
  };

  const handleElimQueueAction = async (busyKey, body, okMsg) => {
    setActionBusy(busyKey);
    try {
      const res = await adminApiFetch(
        '/api/admin/elimination/queue',
        { method: 'POST', body: JSON.stringify(body || {}) },
        onLogout
      );
      if (res?.queueState && typeof setElimQueueState === 'function') {
        setElimQueueState(res.queueState);
      }
      if (res?.state && typeof applyServerState === 'function') {
        applyServerState(res.state);
      }
      if (res?.tournament && typeof applyTournamentPayload === 'function') {
        applyTournamentPayload(res.tournament);
      }
      if (res?.action === 'enqueue' || (res?.action === 'toggle' && res?.alreadyQueued === false)) {
        const teamLabel = body?.teamLabel || res?.colorName || 'Team';
        if (res?.placementAlreadyLocked && res?.assignedPlacementRank) {
          notify('ok', `${teamLabel}: Queued #${res.position} • Placement kept locked (#${res.assignedPlacementRank})`);
        } else if (res?.assignedPlacementRank) {
          notify('ok', `${teamLabel}: Queued #${res.position} • Assigned Pos #${res.assignedPlacementRank} (+${res.placementPoints ?? 0} pts)`);
        } else {
          notify('ok', `${teamLabel}: Queued #${res.position} (all 12 placements already assigned)`);
        }
      } else if (okMsg) {
        notify('ok', okMsg);
      }
    } catch (err) {
      notify('err', err?.message || 'Elimination queue action failed');
    } finally {
      setActionBusy('');
    }
  };

  const handleKillLeaderAction = async (action = 'notify', teamKey = null) => {
    setActionBusy(`kl-${action}`);
    try {
      const path = action === 'hide' ? '/api/admin/kill-leader/hide' : '/api/admin/kill-leader/notify';
      const body = action === 'notify' && teamKey ? { teamKey } : {};
      const res = await adminApiFetch(
        path,
        { method: 'POST', body: JSON.stringify(body) },
        onLogout
      );
      if (res?.killLeader && typeof setKillLeaderState === 'function') {
        setKillLeaderState(res.killLeader);
      }
      notify(
        'ok',
        action === 'hide'
          ? 'Kill Leader notification hidden'
          : `Kill Leader promoted on overlay: ${res?.active?.name || 'Leader'} (${res?.active?.kills ?? 0} kills)`
      );
    } catch (err) {
      notify('err', err?.message || `Kill Leader ${action} failed`);
    } finally {
      setActionBusy('');
    }
  };

  useEffect(() => {
    if (!zoneSession?.active && !timerSession?.active) return;
    const id = setInterval(() => setZoneNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [zoneSession?.active, timerSession?.active]);

  const handleTimerAction = async (action) => {
    setActionBusy(`timer-${action}`);
    try {
      const res = await adminApiFetch(
        `/api/timer/${action}`,
        { method: 'POST', body: '{}' },
        onLogout
      );
      if (res?.timer && typeof applyTimerPayload === 'function') {
        applyTimerPayload(res.timer);
      }
      notify('ok', res?.action === 'start' ? 'Top-Bar Match Timer started' : 'Top-Bar Match Timer stopped & reset');
    } catch (err) {
      notify('err', err?.message || `Timer ${action} failed`);
    } finally {
      setActionBusy('');
    }
  };

  const handleHudAction = async (action) => {
    setActionBusy(`hud-${action}`);
    try {
      const res = await adminApiFetch(
        `/api/hud/${action}`,
        { method: 'POST', body: '{}' },
        onLogout
      );
      if (res?.timer && typeof applyTimerPayload === 'function') {
        applyTimerPayload(res.timer);
      }
      if (res?.zone && typeof applyZonePayload === 'function') {
        applyZonePayload(res.zone);
      }
      notify(
        'ok',
        res?.action === 'start'
          ? 'Top-Bar Timer & Safe Zone HUD started together'
          : 'Top-Bar Timer & Safe Zone HUD stopped and reset'
      );
    } catch (err) {
      notify('err', err?.message || `HUD ${action} failed`);
    } finally {
      setActionBusy('');
    }
  };

  const handleZoneAction = async (action) => {
    setActionBusy(`zone-${action}`);
    try {
      const res = await adminApiFetch(
        `/api/zone/${action}`,
        { method: 'POST', body: '{}' },
        onLogout
      );
      if (res?.zone && typeof applyZonePayload === 'function') {
        applyZonePayload(res.zone);
      }
      const msgMap = {
        start: 'Safe Zone Timer started (Zone 1)',
        restart: 'Safe Zone Timer restarted cleanly from Zone 1',
        next: 'Advanced to next Safe Zone phase',
        reset: 'Safe Zone HUD reset to Standby'
      };
      notify('ok', msgMap[action] || `Zone ${action} executed`);
    } catch (err) {
      notify('err', err?.message || `Zone ${action} failed`);
    } finally {
      setActionBusy('');
    }
  };

  const handleResetMatch = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    setConfirmReset(false);
    await runLiveAction('reset', '/api/admin/reset-match', {}, 'Match reset to initial baseline (epoch incremented)');
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setActionBusy('create-user');
    try {
      await adminApiFetch(
        '/api/admin/users',
        {
          method: 'POST',
          body: JSON.stringify({
            username: newUserForm.username.trim(),
            password: newUserForm.password,
            role: newUserForm.role
          })
        },
        onLogout
      );
      setNewUserForm({ username: '', password: '', role: 'ADMIN' });
      notify('ok', 'Admin account created');
      await loadUsers();
    } catch (err) {
      notify('err', err?.message || 'Could not create user');
    } finally {
      setActionBusy('');
    }
  };

  const handleToggleUserActive = async (targetUser) => {
    setActionBusy(`toggle-${targetUser.id}`);
    try {
      await adminApiFetch(
        `/api/admin/users/${targetUser.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ is_active: !targetUser.is_active })
        },
        onLogout
      );
      notify('ok', `Account ${targetUser.username} ${!targetUser.is_active ? 'enabled' : 'revoked'}`);
      await loadUsers();
    } catch (err) {
      notify('err', err?.message || 'Failed to update account');
    } finally {
      setActionBusy('');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetPwTarget.id || resetPwTarget.password.length < 8) {
      notify('err', 'New password must be at least 8 characters');
      return;
    }
    setActionBusy(`pw-${resetPwTarget.id}`);
    try {
      await adminApiFetch(
        `/api/admin/users/${resetPwTarget.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ password: resetPwTarget.password })
        },
        onLogout
      );
      setResetPwTarget({ id: null, password: '' });
      notify('ok', 'Password updated cleanly');
    } catch (err) {
      notify('err', err?.message || 'Failed to reset password');
    } finally {
      setActionBusy('');
    }
  };

  const buildShareUrl = (pathSuffix) => {
    return buildOverlayShareUrl(pathSuffix, shareKey);
  };

  const copyShareLink = async (label, pathSuffix) => {
    const url = buildShareUrl(pathSuffix);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(''), 2000);
      notify('ok', `Copied ${label}: ${url}`);
    } else {
      notify('ok', `Share URL: ${url}`);
    }
  };

  const tabs = [
    { id: 'live', label: 'Live Controls' },
    { id: 'tournament', label: 'Tournament Details' },
    { id: 'teams', label: 'Team & Player Names' },
    { id: 'standings', label: 'Leaderboard' },
    { id: 'schedule', label: 'Match Schedule & Highlights' },
    { id: 'overlays', label: 'Overlays & Zones' },
    { id: 'design', label: 'Design' },
    ...(isSuperAdmin ? [{ id: 'users', label: 'Admin Users' }] : [])
  ];

  return (
    <div className="min-h-screen ff-bg-mesh tactical-grid text-white p-4 md:p-6 font-rajdhani">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Top Command Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 bg-[#140929]/95 border border-purple-700/50 rounded-md px-4 py-3 shadow-xl">
          <div className="flex items-center gap-3">
            <span className={`w-3 h-3 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <div>
              <h1 className="font-esports font-black text-2xl md:text-3xl uppercase tracking-wide text-[#F6C33B] leading-none">
                {tournament?.tournamentDetails?.name
                  ? `${tournament.tournamentDetails.name} • ADMIN CONSOLE`
                  : 'REFEREE & ADMIN CONSOLE'}
              </h1>
              <p className="text-xs text-purple-300 mt-0.5">
                {connected ? 'Live Server Stream Connected' : 'Polling Fallback Active'} •{' '}
                {lastSyncMs ? `Updated ${new Date(lastSyncMs).toLocaleTimeString()}` : 'Waiting telemetry'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
            {/* Background Lobby Music Control (Winterlands I) */}
            <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-black/50 border border-purple-700/70">
              <button
                type="button"
                onClick={handleToggleBgm}
                title="Toggle Winterlands I Lobby Music"
                className={`flex items-center gap-1.5 uppercase tracking-wide transition ${
                  bgmState.playing
                    ? 'text-emerald-300'
                    : bgmState.muted
                      ? 'text-purple-400 hover:text-purple-200'
                      : 'text-amber-300 hover:text-amber-200'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${
                  bgmState.playing ? 'bg-emerald-400 animate-pulse' : bgmState.muted ? 'bg-purple-600' : 'bg-amber-400'
                }`} />
                <span>{bgmState.playing ? 'BGM ON' : bgmState.muted ? 'BGM MUTED' : 'PLAY BGM'}</span>
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={Number.isFinite(bgmState.volume) ? bgmState.volume : 0.35}
                onChange={handleBgmVolume}
                title="Lobby BGM Volume"
                className="w-16 h-1 accent-cyan-400 cursor-pointer"
              />
            </div>

            <span className="px-3 py-1.5 rounded bg-black/50 border border-purple-800/70 font-mono">
              SQUADS: <span className="text-emerald-400">{matchInfo.squadsAlive}/12</span> • KILLS:{' '}
              <span className="text-amber-300">{matchInfo.totalKills}</span>
            </span>

            <span className="px-3 py-1.5 rounded bg-purple-950/90 border border-cyan-500/40 text-cyan-200 uppercase">
              {user?.username} ({user?.role})
            </span>

            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded bg-[#1d0e3b] border border-purple-700/60 hover:border-cyan-400 text-purple-100 transition"
            >
              Public View
            </a>

            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded bg-red-950/80 border border-red-600/60 text-red-200 hover:bg-red-900/70 transition uppercase"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Shareable OBS & Funnel Links Bar */}
        <section className="flex flex-wrap items-center justify-between gap-2 bg-[#100622]/90 border border-purple-900/60 rounded-md px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="uppercase tracking-wider text-purple-300 font-bold mr-1">
              Quick Overlay Links:
            </span>
            {networkInfo && (tailscaleOrigin || lanOrigin) && (
              <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-[11px] font-mono text-emerald-200 mr-1">
                <span>Host:</span>
                <select
                  aria-label="Share URL Host"
                  value={shareBaseMode}
                  onChange={(e) => setShareBaseMode(e.target.value)}
                  className="bg-transparent text-emerald-300 font-bold focus:outline-none cursor-pointer"
                >
                  {tailscaleOrigin && <option value={tailscaleOnline ? 'auto' : 'tailscale'} className="bg-[#120824]">Tailscale ({networkInfo.tailscaleIp}:{currentPort}{tailscaleOnline ? '' : ' - offline'})</option>}
                  {lanOrigin && <option value={!tailscaleOnline ? 'auto' : 'lan'} className="bg-[#120824]">LAN ({networkInfo.lanIps[0]}:{currentPort})</option>}
                  <option value="current" className="bg-[#120824]">Current ({currentOrigin.replace(/^https?:\/\//, '')})</option>
                </select>
              </div>
            )}
            {[
              { label: 'In-Game Kill Leaderboard', path: '/?obs=1' },
              { label: 'Final Standing', path: '/?view=final' },
              { label: 'Game Standing', path: '/?view=game' },
              { label: 'Match Schedule', path: '/?view=schedule' },
              { label: 'Stream Starts In', path: '/?view=starting' },
              { label: 'Casters Desk', path: '/?view=casters' },
              { label: 'All Teams', path: '/?view=teams' },
              { label: 'Map & Game Feed', path: '/?view=split' },
              { label: 'Top-4 Roster', path: '/top4/' },
              { label: 'Spectator HP', path: '/healthbar/' },
              { label: 'Spectator Top-Bar', path: '/overlays/topbar.html' },
              { label: 'Active Player HUD', path: '/overlays/active_player.html' },
              { label: 'Under-Map Ad', path: '/overlays/under_map_ad.html' },
              { label: 'Safe Zone HUD', path: '/overlays/zone_status.html' },
              { label: 'Game & Map Badge', path: '/overlays/game_badge.html' },
              { label: 'Team Eliminated', path: '/overlays/team_eliminated.html' },
              { label: 'Kill Leader', path: '/overlays/kill_leader.html' },
              { label: 'Public Viewer', path: '/' }
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => copyShareLink(item.label, item.path)}
                className="px-2.5 py-1 rounded bg-purple-950/80 border border-purple-700/50 hover:border-cyan-400 text-cyan-200 transition"
                title={buildShareUrl(item.path)}
              >
                {copiedLabel === item.label ? `Copied ${item.label}!` : `Copy ${item.label}`}
              </button>
            ))}
          </div>
          {isSuperAdmin ? (
            <form onSubmit={handleSaveOverlayKey} className="flex flex-wrap items-center gap-2">
              <span className="text-purple-300 font-semibold">Overlay Key:</span>
              <input
                type="text"
                value={shareKey}
                onChange={(e) => setShareKey(e.target.value)}
                placeholder="Blank = open overlays"
                className="w-40 px-2 py-1 rounded bg-black/50 border border-purple-800/70 text-xs text-amber-200 placeholder-purple-400/40 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={actionBusy === 'overlay-key'}
                className="px-3 py-1 rounded bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1a1000] font-esports font-black uppercase tracking-wider hover:brightness-110 transition disabled:opacity-60"
              >
                {actionBusy === 'overlay-key' ? 'Saving...' : 'Save Overlay Key'}
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 text-purple-400/80">
              <span>Overlay Key:</span>
              <span className="px-2 py-0.5 rounded bg-black/40 border border-purple-900/60 text-[11px] font-mono">
                {shareKey ? 'Protected (Super Admin Managed)' : 'Super Admin Only'}
              </span>
            </div>
          )}
        </section>

        {/* Tabs Navigation */}
        <nav className="flex flex-wrap gap-2 border-b border-purple-800/60 pb-2">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-t font-esports font-black text-base uppercase tracking-wider transition ${active
                    ? 'bg-gradient-to-r from-[#5BE2FF] to-[#34bce0] text-[#091c2e] shadow-md'
                    : 'bg-[#170c2f] text-purple-200 hover:bg-[#231247] border border-purple-800/50'
                  }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Global Status Toast */}
        {feedback.text && (
          <div
            className={`px-4 py-2.5 rounded border text-sm font-semibold ${feedback.type === 'err'
                ? 'bg-red-950/85 border-red-500/60 text-red-200'
                : 'bg-emerald-950/85 border-emerald-500/60 text-emerald-200'
              }`}
          >
            {feedback.text}
          </div>
        )}

        {/* TAB 1: LIVE CONTROLS */}
        {activeTab === 'live' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#140a28]/95 border border-purple-800/60 rounded-md p-3.5">
              <div>
                <h2 className="font-esports font-black text-xl uppercase text-cyan-300 tracking-wide">
                  Two-Layer Non-Destructive Score Adjustments
                </h2>
                <p className="text-xs text-purple-300/80">
                  Admin Kill / Point / Dead deltas persist cleanly across continuous Vision Engine updates.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(actionBusy)}
                  onClick={() =>
                    runLiveAction(
                      'clear-overrides',
                      '/api/admin/clear-overrides',
                      {},
                      'Cleared all admin deltas & restored raw Vision telemetry'
                    )
                  }
                  className="px-3.5 py-2 rounded text-xs font-bold uppercase tracking-wider bg-amber-950/80 border border-amber-500/60 text-amber-200 hover:bg-amber-900/70 transition"
                >
                  Clear Admin Overrides
                </button>

                <button
                  type="button"
                  disabled={Boolean(actionBusy)}
                  onClick={handleResetMatch}
                  className={`px-4 py-2 rounded text-xs font-black uppercase tracking-wider border transition ${confirmReset
                      ? 'bg-red-600 border-red-300 text-white animate-pulse'
                      : 'bg-red-950/80 border-red-600/60 text-red-200 hover:bg-red-900/80'
                    }`}
                >
                  {confirmReset ? 'CONFIRM RESET MATCH (WIN/KILLS -> 0)?' : 'Reset Match'}
                </button>
              </div>
            </div>

            {/* Live Top-Bar Match Timer & Safe Zone HUD Controls */}
            {(() => {
              const tSnap = computeTimerSnapshot(timerSession, zoneNowMs);
              const zSnap = computeZoneSnapshot(zoneSession, tournament?.zoneConfig, zoneNowMs);
              const bothIdle = !tSnap.active && (!zoneSession?.active || zSnap.phase === 'complete');
              return (
                <div className="bg-[#170933]/95 border border-purple-600/50 rounded-md px-3.5 py-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2 bg-black/40 border border-purple-500/50 rounded px-2.5 py-1">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-purple-300">Match Timer</span>
                        <span className={`font-mono font-black text-base tabular-nums ${tSnap.active ? 'text-emerald-300' : 'text-purple-200'}`}>
                          {tSnap.formatted}
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-[#230e48] border border-purple-400/50 font-esports font-black text-base text-white">
                        ZONE {zSnap.currentZone} / {zSnap.totalZones}
                      </span>
                      <div className="text-xs leading-tight">
                        <div className={`font-bold uppercase tracking-wider ${zSnap.phase === 'shrinking' ? 'text-rose-400' : (zSnap.phase === 'delay' || zSnap.phase === 'appear') ? 'text-amber-300' : 'text-purple-200'}`}>
                          {zSnap.phase === 'shrinking'
                            ? `Safe Zone is now shrinking (${formatMMSS(zSnap.phaseRemainingSec)})`
                            : zSnap.phase === 'appear'
                              ? `1st Safe Zone appears in ${formatMMSS(zSnap.phaseRemainingSec)}`
                              : zSnap.phase === 'delay'
                                ? `Safe Zone will shrink in ${formatMMSS(zSnap.phaseRemainingSec)}`
                                : zSnap.phase === 'complete'
                                  ? 'Final Safe Zone Closed'
                                  : 'Timer & Safe Zone Standby'}
                        </div>
                        <div className="text-[11px] text-purple-300/80 font-mono">
                          Zones Remaining: <strong className="text-cyan-300">{zSnap.remainingZones}</strong> • Top-Bar: <strong className={tSnap.active ? 'text-emerald-300' : 'text-slate-300'}>{tSnap.active ? 'RUNNING' : 'STOPPED'}</strong>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(actionBusy)}
                      onClick={() => handleHudAction(bothIdle ? 'start' : 'reset')}
                      className={`px-4 py-1.5 rounded font-black text-xs uppercase tracking-wider transition disabled:opacity-50 ${
                        bothIdle
                          ? 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-lg shadow-emerald-900/40'
                          : 'bg-rose-600 text-white hover:bg-rose-500 shadow-lg shadow-rose-950/50'
                      }`}
                    >
                      {bothIdle ? 'Start Timer & Safe Zone' : 'Stop & Reset Both'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-900/60 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-purple-300/80 uppercase font-bold mr-1">Top-Bar Timer:</span>
                      <button
                        type="button"
                        disabled={Boolean(actionBusy)}
                        onClick={() => handleTimerAction('start')}
                        className="px-2.5 py-1 rounded font-bold uppercase bg-emerald-900/70 border border-emerald-500/60 text-emerald-100 hover:bg-emerald-800 transition disabled:opacity-50"
                      >
                        Start Timer
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(actionBusy)}
                        onClick={() => handleTimerAction('reset')}
                        className="px-2.5 py-1 rounded font-bold uppercase bg-red-950/80 border border-red-600/60 text-red-200 hover:bg-red-900 transition disabled:opacity-50"
                      >
                        Stop / Reset Timer
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-purple-300/80 uppercase font-bold mr-1">Safe Zone:</span>
                      <button
                        type="button"
                        disabled={Boolean(actionBusy)}
                        onClick={() => handleZoneAction('start')}
                        className="px-2.5 py-1 rounded font-bold uppercase bg-emerald-900/70 border border-emerald-500/60 text-emerald-100 hover:bg-emerald-800 transition disabled:opacity-50"
                      >
                        Start Zone
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(actionBusy)}
                        onClick={() => handleZoneAction('next')}
                        className="px-2.5 py-1 rounded font-bold uppercase bg-indigo-900/90 border border-indigo-500/60 text-indigo-100 hover:bg-indigo-800 transition disabled:opacity-50"
                      >
                        Next Phase
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(actionBusy)}
                        onClick={() => handleZoneAction('reset')}
                        className="px-2.5 py-1 rounded font-bold uppercase bg-red-950/80 border border-red-600/60 text-red-200 hover:bg-red-900 transition disabled:opacity-50"
                      >
                        Stop / Reset Zone
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Dead-Team Elimination Queue & Always-Live Kill Leader Command Strip */}
            {(() => {
              const queueItems = Array.isArray(elimQueueState?.queue) ? elimQueueState.queue : [];
              const manualModeOnly = Boolean(elimQueueState?.manualModeOnly);
              const deadScrollActive = Boolean(elimQueueState?.deadScrollActive);
              const activeElim = elimQueueState?.active || null;
              const liveLeader = killLeaderState?.leader || [...teams].sort((a, b) => {
                const dk = (b.elims ?? b.kills ?? 0) - (a.elims ?? a.kills ?? 0);
                if (dk !== 0) return dk;
                return (b.killSeq ?? 0) - (a.killSeq ?? 0);
              })[0] || null;
              const leaderKills = Number(liveLeader?.elims ?? liveLeader?.kills ?? 0);
              const leaderLogo = resolveTeamLogoUrl(liveLeader?.logo || liveLeader?.logoFile);
              const klActive = Boolean(killLeaderState?.active);

              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {/* Dead-Team Elimination Queue */}
                  <div className="bg-[#170922]/95 border border-red-700/50 rounded-md px-3.5 py-3 flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-esports font-black text-base uppercase tracking-wider text-red-300">
                          Dead Team Elim Queue ({queueItems.length})
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${deadScrollActive
                            ? 'bg-emerald-950/90 border border-emerald-500/60 text-emerald-300'
                            : 'bg-black/40 border border-purple-800/60 text-purple-300/80'
                          }`}
                        >
                          {deadScrollActive ? 'Dead Scroll Active' : 'Waiting for Dead Scroll'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          disabled={Boolean(actionBusy)}
                          onClick={() =>
                            handleElimQueueAction(
                              'elim-mode',
                              { action: 'mode', manualModeOnly: !manualModeOnly },
                              !manualModeOnly
                                ? 'Elim Mode: MANUAL QUEUE ONLY (no auto-random eliminations)'
                                : 'Elim Mode: AUTO (manual queue still takes priority when non-empty)'
                            )
                          }
                          className={`px-2 py-1 rounded font-bold uppercase border transition ${manualModeOnly
                            ? 'bg-amber-500 border-amber-300 text-[#1a1000]'
                            : 'bg-black/40 border-purple-700/70 text-purple-200 hover:border-amber-400'
                          }`}
                          title="Toggle whether Vision can auto-fire unqueued dead teams"
                        >
                          {manualModeOnly ? 'Mode: Queue Only' : 'Mode: Auto + Queue'}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(actionBusy) || queueItems.length === 0}
                          onClick={() =>
                            handleElimQueueAction(
                              'elim-fire-next',
                              { action: 'fire-next' },
                              `Dispatched ${queueItems[0]?.name || 'next queued team'} to Eliminated overlay`
                            )
                          }
                          className="px-2.5 py-1 rounded font-black uppercase bg-red-600 hover:bg-red-500 border border-red-300/60 text-white transition disabled:opacity-40"
                        >
                          Fire Next
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(actionBusy) || queueItems.length === 0}
                          onClick={() =>
                            handleElimQueueAction(
                              'elim-clear',
                              { action: 'clear' },
                              'Cleared dead-team elimination queue'
                            )
                          }
                          className="px-2 py-1 rounded font-bold uppercase bg-black/40 hover:bg-red-950 border border-red-900/70 text-red-300 transition disabled:opacity-40"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 min-h-[28px]">
                      {queueItems.length === 0 ? (
                        <span className="text-xs text-purple-300/70 font-mono">
                          Queue empty — click <strong className="text-amber-300">Queue Elim</strong> under a team slot in death order (auto-assigns #12 → #1 placement pts, never repeated or overwritten).
                        </span>
                      ) : (
                        queueItems.map((q) => (
                          <span
                            key={q.colorName}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-bold text-amber-100 select-none ${q.detected
                                ? 'bg-cyan-500/20 border-cyan-400/80'
                                : 'bg-amber-500/20 border-amber-400/70'
                              }`}
                            title={q.detected ? 'Detected — waiting for earlier queue entries or cooldown' : 'Queued — waiting for OpenCV detection or Mark Dead'}
                          >
                            <span className="font-esports font-black text-amber-300">Q#{q.queuePos}</span>
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: q.color || '#A49696' }} />
                            <span>{q.name}</span>
                            {q.placementRank && (
                              <span className="text-[10px] font-mono px-1 rounded bg-cyan-950/90 border border-cyan-500/50 text-cyan-200">
                                #{q.placementRank} • {q.placementPoints ?? 0}P
                              </span>
                            )}
                            <span className={`text-[9px] font-mono px-1 rounded uppercase ${q.detected ? 'bg-cyan-900/90 text-cyan-200' : 'bg-amber-900/80 text-amber-200'}`}>
                              {q.detected ? 'DETECTED' : 'WAITING'}
                            </span>
                            <span className="text-[10px] font-mono text-amber-200/90">({q.kills}K)</span>
                          </span>
                        ))
                      )}
                      {activeElim && (
                        <span className="ml-auto px-2 py-0.5 rounded bg-red-600/30 border border-red-400/70 text-[11px] font-mono text-red-100">
                          Showing: <strong>{activeElim.name}</strong> ({activeElim.kills ?? activeElim.elims ?? 0}K)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Always-Live Kill Leader + Manual Notification Trigger */}
                  <div className="bg-[#181208]/95 border border-[#F6C33B]/50 rounded-md px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-black/50 border-2 border-[#F6C33B] flex items-center justify-center overflow-hidden flex-shrink-0">
                        {leaderLogo ? (
                          <img
                            src={leaderLogo}
                            alt={liveLeader?.name || 'Kill Leader'}
                            className="w-9 h-9 object-contain"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span className="font-esports font-black text-sm text-[#F6C33B]">
                            {(liveLeader?.clanTag || liveLeader?.name || 'KL').slice(0, 3).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#F6C33B]">
                            Live Kill Leader (Always Tracked)
                          </span>
                          {klActive && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/70 text-[9px] font-mono font-bold uppercase text-emerald-300">
                              On Air
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0 border border-white/30"
                            style={{ backgroundColor: liveLeader?.color || '#F6C33B' }}
                          />
                          <span className="font-esports font-black text-xl uppercase text-white truncate">
                            {liveLeader?.name || 'Awaiting Teams'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F6C33B]/20 border border-[#F6C33B]/60 font-esports font-black text-base text-[#F6C33B] tabular-nums">
                            {leaderKills} KILLS
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={Boolean(actionBusy) || !liveLeader}
                        onClick={() => handleKillLeaderAction('notify')}
                        className="px-3.5 py-2 rounded font-esports font-black text-sm uppercase tracking-wider bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1a1000] hover:brightness-110 shadow-md transition disabled:opacity-45"
                      >
                        {actionBusy === 'kl-notify' ? 'Promoting...' : 'Notify Kill Leader'}
                      </button>
                      {klActive && (
                        <button
                          type="button"
                          disabled={Boolean(actionBusy)}
                          onClick={() => handleKillLeaderAction('hide')}
                          className="px-2.5 py-2 rounded text-xs font-bold uppercase bg-black/50 border border-amber-500/50 text-amber-200 hover:bg-amber-950 transition"
                        >
                          Hide
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {(() => {
                const assignedRanks = new Map();
                const queuePosByColor = new Map();
                (Array.isArray(elimQueueState?.queue) ? elimQueueState.queue : []).forEach((q, qIdx) => {
                  if (q?.colorName) queuePosByColor.set(String(q.colorName).toUpperCase(), q.queuePos || qIdx + 1);
                });
                teams.forEach((item) => {
                  const r = Number(item?.adminOverrides?.placementRank || 0);
                  if (r >= 1 && r <= 12 && item?.colorName) {
                    assignedRanks.set(r, item.colorName);
                  }
                });
                return [...teams]
                  .sort((a, b) => {
                    const idxA = CANONICAL_COLOR_ORDER.indexOf(String(a.colorName || '').toUpperCase());
                    const idxB = CANONICAL_COLOR_ORDER.indexOf(String(b.colorName || '').toUpperCase());
                    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
                  })
                  .map((team, idx) => {
                    const ov = team.adminOverrides || {};
                    const killDelta = Number(ov.killDelta || 0);
                    const ptsDelta = Number(ov.pointsDelta || 0);
                    const forcedDead = ov.forceDead === true;
                    const forcedAlive = ov.forceDead === false;
                    const queuePos = queuePosByColor.get(String(team.colorName || '').toUpperCase()) || 0;
                    const isQueued = queuePos > 0 && !forcedDead;
                    const isLockedDead = forcedDead;
                    const isAlive = !forcedDead && (team.alive ?? 0) > 0;
                    const showMarkDead = !forcedDead && (isQueued || (team.alive ?? 0) > 0);
                    const logoUrl = resolveTeamLogoUrl(team.logo || team.logoFile);
                    const availableOptions = FFWS_PLACEMENT_OPTIONS.filter(
                      (opt) => !assignedRanks.has(opt.rank) || assignedRanks.get(opt.rank) === team.colorName
                    );

                    return (
                      <div
                        key={team.colorName || team.id}
                        className={`rounded-md border p-3.5 flex flex-col gap-3 transition ${isAlive || isQueued
                            ? 'bg-[#140a28]/95 border-purple-700/60'
                            : 'bg-[#0e071a]/80 border-purple-950/70 opacity-80'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-esports font-black text-lg w-8 h-8 rounded bg-purple-900/80 border border-purple-600/50 flex items-center justify-center text-[#F6C33B]">
                              #{idx + 1}
                            </span>
                            <span
                              className="w-3.5 h-3.5 rounded-full flex-shrink-0 border border-white/30"
                              style={{ backgroundColor: team.color || '#A49696' }}
                            />
                            {logoUrl && (
                              <img
                                src={logoUrl}
                                alt={team.name}
                                className="w-7 h-7 rounded object-contain flex-shrink-0 bg-black/40"
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-esports font-black text-xl uppercase truncate text-white">
                                  {team.name}
                                </span>
                                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-purple-300">
                                  {team.colorName}
                                </span>
                                {Number(team.placementPoints ?? 0) === 12 && (
                                  <span className="text-[10px] font-esports font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-400/20 border border-[#F6C33B] text-[#F6C33B]">
                                    BOOYAH WINNER
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-purple-300/80 font-mono">
                                {ov.placementRank ? (
                                  <>
                                    <span className="text-[#F6C33B] font-bold">Placement #{ov.placementRank}</span>
                                    <span className="text-purple-400/80"> • Pts Rank #{team.rank ?? idx + 1}</span>
                                  </>
                                ) : (
                                  <>Pts Rank #{team.rank ?? idx + 1}</>
                                )}
                                {' '}• Vision: {team.visionKills ?? team.elims} kills • {team.alive ?? 0}/4 alive
                                {isQueued && (
                                  <span className="ml-2 text-amber-300 font-bold">[QUEUED • WAITING]</span>
                                )}
                                {forcedDead && (
                                  <span className="ml-2 text-red-400 font-bold">[FORCE DEAD]</span>
                                )}
                                {forcedAlive && (
                                  <span className="ml-2 text-emerald-400 font-bold">[FORCE ALIVE]</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {[0, 1, 2, 3].map((barIdx) => (
                              <span
                                key={barIdx}
                                className={`w-2 h-5 rounded-xs ${barIdx < (team.alive ?? 0)
                                    ? 'bg-[#FFCC00] shadow-[0_0_6px_rgba(255,204,0,0.8)]'
                                    : 'bg-black/60 border border-purple-800/50'
                                  }`}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-900/50">
                          {/* Kills controls */}
                          <div className="flex items-center gap-1.5 bg-black/35 px-2.5 py-1.5 rounded border border-purple-900/50">
                            <span className="text-xs uppercase font-bold text-gray-300 mr-1">
                              Elims: <strong className="text-amber-300 text-base font-esports">{team.elims}</strong>
                              {killDelta !== 0 && (
                                <span className="ml-1 text-[11px] text-cyan-300">
                                  ({killDelta > 0 ? `+${killDelta}` : killDelta})
                                </span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                runLiveAction(
                                  `k-sub-${team.colorName}`,
                                  '/api/admin/kill',
                                  { teamKey: team.colorName, delta: -1 },
                                  `${team.name}: -1 Kill`
                                )
                              }
                              className="px-2 py-0.5 rounded bg-purple-900/80 hover:bg-purple-700 text-xs font-black"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runLiveAction(
                                  `k-add-${team.colorName}`,
                                  '/api/admin/kill',
                                  { teamKey: team.colorName, delta: 1 },
                                  `${team.name}: +1 Kill`
                                )
                              }
                              className="px-2 py-0.5 rounded bg-amber-500 text-black hover:bg-amber-400 text-xs font-black"
                            >
                              +1
                            </button>
                          </div>

                          {/* Points & Exclusive FFWS Placement Rank Selector */}
                          <div className="flex items-center gap-2 bg-black/35 px-2.5 py-1.5 rounded border border-purple-900/50">
                            <span className="text-xs uppercase font-bold text-gray-300">
                              Pts: <strong className="text-cyan-300 text-base font-esports">{team.points ?? team.elims}</strong>
                              {ptsDelta !== 0 && (
                                <span className="ml-1 text-[11px] text-amber-300">
                                  ({ptsDelta > 0 ? `+${ptsDelta}` : ptsDelta})
                                </span>
                              )}
                            </span>
                            <select
                              aria-label={`Placement position points for ${team.name}`}
                              value={ov.placementRank ? String(ov.placementRank) : ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const rankNum = val ? Number(val) : null;
                                runLiveAction(
                                  `pos-${team.colorName}`,
                                  '/api/admin/placement',
                                  { teamKey: team.colorName, placementRank: rankNum },
                                  rankNum
                                    ? `${team.name}: Position #${rankNum} placement points applied`
                                    : `${team.name}: Placement cleared (0 placement pts)`
                                );
                              }}
                              className="px-2 py-1 rounded bg-[#140a28] border border-purple-600/70 text-xs font-bold text-[#F6C33B] focus:outline-none focus:border-cyan-400"
                            >
                              <option value="">No Placement (0 Pts)</option>
                              {availableOptions.map((opt) => (
                                <option key={opt.rank} value={String(opt.rank)}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Dead-Team Queue & Dead / Restore status buttons */}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={Boolean(actionBusy) || isLockedDead || isQueued}
                              onClick={() =>
                                handleElimQueueAction(
                                  `q-elim-${team.colorName}`,
                                  { teamKey: team.colorName, teamLabel: team.name, action: 'enqueue' },
                                  `${team.name}: Queued for elimination (waiting for OpenCV or Mark Dead)`
                                )
                              }
                              className={`px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider border transition disabled:opacity-50 disabled:cursor-not-allowed ${isQueued
                                  ? 'bg-amber-600/40 border-amber-400/70 text-amber-100'
                                  : isLockedDead
                                    ? 'bg-zinc-900 border-zinc-700 text-zinc-400'
                                    : 'bg-amber-950/75 border-amber-500/60 text-amber-200 hover:bg-amber-900/70'
                                }`}
                              title={isLockedDead ? 'Dead — click Restore Alive to re-enable' : isQueued ? 'Queued — waiting for OpenCV detection, Mark Dead, or Fire Next' : 'Assign next placement rank and queue team (stays alive on Leaderboard until fired)'}
                            >
                              {isQueued ? `Queued #${queuePos}` : isLockedDead ? 'Dead (Locked)' : 'Queue Elim'}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                runLiveAction(
                                  `status-${team.colorName}`,
                                  '/api/admin/status',
                                  { teamKey: team.colorName, forceDead: showMarkDead },
                                  showMarkDead
                                    ? (isQueued ? `${team.name}: Detected (manual)` : `${team.name}: Marked DEAD`)
                                    : `${team.name}: Restored ALIVE`
                                )
                              }
                              className={`px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider border transition ${showMarkDead
                                  ? 'bg-red-950/80 border-red-500/60 text-red-200 hover:bg-red-900'
                                  : 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200 hover:bg-emerald-900'
                                }`}
                            >
                              {showMarkDead ? 'Mark Dead' : 'Restore Alive'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  });
              })()}
            </div>
          </div>
        )}

        {/* TAB: TOURNAMENT DETAILS */}
        {activeTab === 'tournament' && (
          <TournamentDetailsTab
            tournament={tournament}
            availableLogos={availableLogos}
            onUnauthorized={onLogout}
            onTournamentUpdated={applyTournamentPayload}
            notify={notify}
          />
        )}

        {/* TAB 2: TEAM & PLAYER NAMES */}
        {activeTab === 'teams' && (
          <ColorTeamTable
            onUnauthorized={onLogout}
            onSaved={async () => {
              await refreshState();
              if (typeof refreshTournament === 'function') await refreshTournament();
            }}
          />
        )}

        {/* TAB 3: CUMULATIVE LEADERBOARD & FINAL STANDINGS */}
        {activeTab === 'standings' && (
          <LeaderboardStandingsTab
            liveTeams={teams}
            tournament={tournament}
            onUnauthorized={onLogout}
            onTournamentUpdated={applyTournamentPayload}
            onRefreshLive={refreshState}
            notify={notify}
          />
        )}

        {/* TAB 4: MATCH SCHEDULE & AFTER-MATCH HIGHLIGHTS */}
        {activeTab === 'schedule' && (
          <MatchScheduleTab
            liveTeams={teams}
            tournament={tournament}
            availableLogos={availableLogos}
            onUnauthorized={onLogout}
            onTournamentUpdated={applyTournamentPayload}
            notify={notify}
          />
        )}

        {/* TAB 5: OVERLAYS (UNDER-MAP AD LOOP & SAFE ZONE HUD) */}
        {activeTab === 'overlays' && (
          <OverlayBrandingTab
            tournament={tournament}
            zoneSession={zoneSession}
            timerSession={timerSession}
            onUnauthorized={onLogout}
            onTournamentUpdated={applyTournamentPayload}
            onZoneAction={handleZoneAction}
            onTimerAction={handleTimerAction}
            onHudAction={handleHudAction}
            notify={notify}
          />
        )}

        {/* TAB 6: GLOBAL DESIGN STUDIO */}
        {activeTab === 'design' && (
          <DesignSelectorTab
            tournament={tournament}
            onUnauthorized={onLogout}
            onTournamentUpdated={applyTournamentPayload}
            notify={notify}
          />
        )}

        {/* TAB 3: ADMIN USERS (SUPER_ADMIN ONLY) */}
        {activeTab === 'users' && isSuperAdmin && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateUser}
              className="bg-[#140a28]/95 border border-purple-800/60 rounded-md p-4 flex flex-wrap items-end gap-3"
            >
              <div>
                <label className="block text-xs uppercase font-bold text-purple-300 mb-1">
                  New Username
                </label>
                <input
                  type="text"
                  required
                  value={newUserForm.username}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, username: e.target.value }))}
                  placeholder="referee_1"
                  className="px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs uppercase font-bold text-purple-300 mb-1">
                  Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newUserForm.password}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••"
                  className="px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs uppercase font-bold text-purple-300 mb-1">
                  Role
                </label>
                <select
                  value={newUserForm.role}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, role: e.target.value }))}
                  className="px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="ADMIN">ADMIN (Referee / Operator)</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN (Owner)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={actionBusy === 'create-user'}
                className="px-4 py-2 rounded font-esports font-black text-base uppercase tracking-wider bg-gradient-to-r from-[#F6C33B] to-[#ffa800] text-black hover:brightness-110 transition"
              >
                {actionBusy === 'create-user' ? 'CREATING...' : 'CREATE USER'}
              </button>
            </form>

            <div className="bg-[#120824]/95 border border-purple-800/60 rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-purple-900/60 flex items-center justify-between">
                <h2 className="font-esports font-black text-xl uppercase text-cyan-300">
                  Authorized Staff Accounts ({users.length})
                </h2>
                <button
                  type="button"
                  onClick={loadUsers}
                  className="text-xs px-3 py-1 rounded bg-purple-900/70 border border-purple-700/60 hover:border-cyan-400"
                >
                  {usersLoading ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>

              <div className="divide-y divide-purple-900/50">
                {users.map((u) => {
                  const isSelf = Number(u.id) === Number(user?.id) || String(u.id) === String(user?.id);
                  return (
                    <div
                      key={u.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-black uppercase ${u.is_active
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                              : 'bg-red-950 text-red-300 border border-red-700/60'
                            }`}
                        >
                          {u.is_active ? 'ACTIVE' : 'REVOKED'}
                        </span>
                        <span className="font-bold text-base text-white">{u.username}</span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-purple-950 text-cyan-300 border border-purple-800/60">
                          {u.role}
                        </span>
                        {isSelf && (
                          <span className="text-xs text-amber-300 font-bold">(You)</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {resetPwTarget.id === u.id ? (
                          <form onSubmit={handleResetPassword} className="flex items-center gap-1.5">
                            <input
                              type="password"
                              minLength={8}
                              required
                              placeholder="New password"
                              value={resetPwTarget.password}
                              onChange={(e) =>
                                setResetPwTarget((p) => ({ ...p, password: e.target.value }))
                              }
                              className="w-36 px-2 py-1 rounded bg-black border border-purple-600 text-xs"
                            />
                            <button
                              type="submit"
                              className="px-2.5 py-1 rounded bg-cyan-500 text-black text-xs font-black"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setResetPwTarget({ id: null, password: '' })}
                              className="px-2 py-1 rounded bg-purple-900 text-xs"
                            >
                              Cancel
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setResetPwTarget({ id: u.id, password: '' })}
                            className="px-3 py-1 rounded bg-purple-900/70 border border-purple-700/60 text-xs font-bold hover:border-cyan-400"
                          >
                            Reset Password
                          </button>
                        )}

                        {!isSelf && (
                          <button
                            type="button"
                            disabled={actionBusy === `toggle-${u.id}`}
                            onClick={() => handleToggleUserActive(u)}
                            className={`px-3 py-1 rounded text-xs font-black uppercase border ${u.is_active
                                ? 'bg-red-950/80 border-red-600/60 text-red-200 hover:bg-red-900'
                                : 'bg-emerald-950/80 border-emerald-600/60 text-emerald-200 hover:bg-emerald-900'
                              }`}
                          >
                            {u.is_active ? 'Disable Instantly' : 'Enable'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
