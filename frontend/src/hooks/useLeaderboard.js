import { useState, useEffect, useRef, useCallback } from 'react';
import { initialTeams } from '../data/teamsData';
import { appendAuthParams, getApiBaseUrls, getOverlayKeyFromLocation, resolveStandingsLogo } from '../utils/authApi';

const preloadedLogoSet = new Set();
function preloadTeamLogos(teams) {
  if (typeof Image === 'undefined' || !Array.isArray(teams)) return;
  for (const t of teams) {
    const url = resolveStandingsLogo(t?.logo || t?.logoFile);
    if (!url || preloadedLogoSet.has(url)) continue;
    preloadedLogoSet.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') img.decode().catch(() => {});
  }
}

function normalizeStatePayload(rawTeams) {
  if (!Array.isArray(rawTeams) || rawTeams.length === 0) return [];
  return rawTeams.map((st, idx) => ({
    id: st.id || `team-${idx + 1}`,
    name: st.name || st.colorName || `TEAM ${idx + 1}`,
    clanTag: st.clanTag || st.tag || `${idx + 1}`,
    color: st.color || '#A49696',
    colorName: st.colorName || 'GRAY',
    logo: st.logo || st.logoFile || '',
    logoFile: st.logoFile || '',
    elims: st.elims ?? st.kills ?? 0,
    kills: st.kills ?? st.elims ?? 0,
    points: st.points ?? st.elims ?? st.kills ?? 0,
    killPoints: st.killPoints ?? st.kills ?? st.elims ?? 0,
    placementPoints: st.placementPoints ?? 0,
    visionKills: st.visionKills ?? st.kills ?? st.elims ?? 0,
    visionAlive: st.visionAlive ?? st.alive ?? 4,
    adminOverrides: st.adminOverrides || { killDelta: 0, pointsDelta: 0, forceDead: null },
    defaultRank: st.defaultRank ?? st.rank ?? idx + 1,
    rank: st.rank ?? idx + 1,
    alive: st.alive ?? 4,
    totalPlayers: st.totalPlayers ?? 4,
    damage: st.damage ?? (st.elims ?? st.kills ?? 0) * 150,
    hp: st.hp ?? 100,
    isSpectated: Boolean(st.isSpectated),
    players: Array.isArray(st.players) ? st.players : []
  }));
}

export function sortTeamsDeterministically(teams) {
  return [...(teams || [])].sort((a, b) => {
    const aPts = a.points ?? a.elims ?? 0;
    const bPts = b.points ?? b.elims ?? 0;
    if (bPts !== aPts) return bPts - aPts;
    const aElims = a.elims ?? a.kills ?? 0;
    const bElims = b.elims ?? b.kills ?? 0;
    if (bElims !== aElims) return bElims - aElims;
    const aAlive = a.alive ?? 0;
    const bAlive = b.alive ?? 0;
    if (bAlive !== aAlive) return bAlive - aAlive;
    return (a.defaultRank ?? 99) - (b.defaultRank ?? 99);
  });
}

export function useLeaderboard({ token = '' } = {}) {
  const [teams, setTeams] = useState([]);
  const [killEvents, setKillEvents] = useState([]);
  const [spectatorHp, setSpectatorHp] = useState(null);
  const [spectatorTeam, setSpectatorTeam] = useState(null);
  const [adminOverrides, setAdminOverrides] = useState({});
  const [resetEpoch, setResetEpoch] = useState(0);
  const [connected, setConnected] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [flashTeamId, setFlashTeamId] = useState(null);
  const [lastSyncMs, setLastSyncMs] = useState(null);
  const [elimQueueState, setElimQueueState] = useState({
    queue: [],
    manualModeOnly: false,
    deadScrollActive: false,
    active: null,
    queuedCount: 0
  });
  const [killLeaderState, setKillLeaderState] = useState({
    leader: null,
    active: null
  });
  const prevElimsRef = useRef({});
  const killSeqRef = useRef(0);
  const killSeqByTeamRef = useRef({});
  const lastEpochRef = useRef(null);
  const overlayKey = getOverlayKeyFromLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.recordTeamKill = function recordTeamKill(teamObj, delta = 1) {
      if (!teamObj) return;
      const next = (teamObj.elims ?? teamObj.kills ?? 0) + delta;
      teamObj.elims = next;
      teamObj.kills = next;
      if (delta > 0) {
        killSeqRef.current += 1;
        teamObj.killSeq = killSeqRef.current;
        if (teamObj.id) killSeqByTeamRef.current[teamObj.id] = killSeqRef.current;
      }
    };
    return () => {
      try { delete window.recordTeamKill; } catch { /* noop */ }
    };
  }, []);

  const applyServerState = useCallback((payload) => {
    if (!payload) return;
    const epoch = payload.match?.resetEpoch ?? payload.resetEpoch;
    if (typeof epoch === 'number') {
      if (lastEpochRef.current !== null && epoch !== lastEpochRef.current) {
        prevElimsRef.current = {};
        killSeqRef.current = 0;
        killSeqByTeamRef.current = {};
      }
      lastEpochRef.current = epoch;
      setResetEpoch(epoch);
    }
    const nextHp = payload.spectatorHp !== undefined ? payload.spectatorHp : payload.match?.spectatorHp;
    if (nextHp !== undefined) {
      setSpectatorHp(nextHp || null);
    }
    const nextSpecTeam = payload.spectatorTeam !== undefined ? payload.spectatorTeam : payload.match?.spectatorTeam;
    if (nextSpecTeam !== undefined) {
      setSpectatorTeam(nextSpecTeam || null);
    }
    if (payload.adminOverrides && typeof payload.adminOverrides === 'object') {
      setAdminOverrides(payload.adminOverrides);
    }
    if (Array.isArray(payload.killFeed)) {
      setKillEvents(payload.killFeed);
    }

    const incomingTeams = Array.isArray(payload.leaderboard)
      ? payload.leaderboard
      : (Array.isArray(payload.teams) ? payload.teams : null);
    if (incomingTeams) {
      const normalized = normalizeStatePayload(incomingTeams);
      // Detect kill increases for flash feedback & monotonic recency tie-breaker
      for (const t of normalized) {
        const prevVal = prevElimsRef.current[t.id];
        if (prevVal !== undefined && t.elims > prevVal) {
          killSeqRef.current += 1;
          killSeqByTeamRef.current[t.id] = killSeqRef.current;
          setFlashTeamId(t.id);
          setTimeout(() => setFlashTeamId((cur) => (cur === t.id ? null : cur)), 850);
        } else if (t.elims < (prevVal ?? 0)) {
          killSeqByTeamRef.current[t.id] = 0;
        }
        t.killSeq = Math.max(Number(t.killSeq || 0), killSeqByTeamRef.current[t.id] || 0);
        prevElimsRef.current[t.id] = t.elims;
      }
      setTeams(normalized);
      preloadTeamLogos(normalized);
      setLastSyncMs(Date.now());
    }
    setAuthRequired(false);
  }, []);

  const fetchMatchSnapshot = useCallback(async () => {
    const reqPath = appendAuthParams('/api/match', { overlayKey });
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    for (const url of getApiBaseUrls(reqPath)) {
      try {
        const res = await fetch(url, { headers });
        if (res.status === 401 || res.status === 403) {
          setAuthRequired(true);
          setConnected(false);
          return false;
        }
        if (res.ok) {
          const data = await res.json();
          applyServerState(data);
          setConnected(true);
          return true;
        }
      } catch {
        // try next candidate
      }
    }
    return false;
  }, [applyServerState, overlayKey, token]);

  useEffect(() => {
    let cancelled = false;
    let ws = null;
    let wsConnected = false;
    let retryDelayMs = 1000;
    let pollTimer = null;
    let reconnectTimer = null;

    // Claim design channel so design_sync.js does not open a duplicate WebSocket
    if (typeof window !== 'undefined' && typeof window.__claimDesignChannel === 'function') {
      window.__claimDesignChannel();
    } else if (typeof window !== 'undefined') {
      window.__ffwsDesignClaimed = true;
    }

    fetchMatchSnapshot();

    const authSuffixParams = { overlayKey, token };

    const handleRealtimeMessage = (rawData) => {
      if (cancelled) return;
      try {
        const msg = JSON.parse(rawData);
        if (msg.type === 'init' || msg.type === 'leaderboard:update' || msg.type === 'STATE_UPDATE') {
          applyServerState(msg.data || msg);
          setConnected(true);
        } else if (msg.type === 'elimination:queue' && msg.data) {
          setElimQueueState(msg.data);
        } else if (msg.type === 'elimination:reset') {
          setElimQueueState((cur) => ({ ...cur, queue: [], active: null, queuedCount: 0, deadScrollActive: false }));
        } else if (msg.type === 'kill_leader:state' && msg.data) {
          setKillLeaderState(msg.data);
        } else if (msg.type === 'kill_leader:notify' && msg.data) {
          setKillLeaderState((cur) => ({ ...cur, active: msg.data }));
        } else if (msg.type === 'kill_leader:hide') {
          setKillLeaderState((cur) => ({ ...cur, active: null }));
        } else if (msg.type === 'kill_leader:reset') {
          setKillLeaderState((cur) => ({ ...cur, active: null }));
        } else if (msg.type === 'design:update' && msg.data?.presetId) {
          if (typeof window !== 'undefined' && typeof window.__applyOverlayDesign === 'function') {
            window.__applyOverlayDesign(msg.data.presetId);
          }
        } else if (msg.type === 'MATCH_RESET' || msg.type === 'match_reset') {
          prevElimsRef.current = {};
          killSeqRef.current = 0;
          killSeqByTeamRef.current = {};
          fetchMatchSnapshot();
        } else if (msg.type === 'KILL_EVENT' && msg.data?.state) {
          applyServerState(msg.data.state);
        } else if (Array.isArray(msg.leaderboard) || Array.isArray(msg.teams)) {
          applyServerState(msg);
          setConnected(true);
        }
      } catch {
        // ignore bad WS frame
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer !== null) return;
      const wait = retryDelayMs;
      retryDelayMs = Math.min(10000, Math.round(retryDelayMs * 1.6));
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectStream();
      }, wait);
    };

    const connectStream = () => {
      if (cancelled) return;
      if (ws) {
        try {
          ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
          ws.close();
        } catch { /* noop */ }
        ws = null;
      }
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        const isDevHttpPort = window.location.protocol === 'http:' && ['5173', '5174', '5175', '4173'].includes(window.location.port);
        const wsHost = isDevHttpPort ? `${window.location.hostname}:3001` : host;
        const baseWs = appendAuthParams(`${proto}//${wsHost}/ws`, authSuffixParams);
        const wsTarget = `${baseWs}${baseWs.includes('?') ? '&' : '?'}subscribe=leaderboard,design,elimination,kill_leader`;
        const nextWs = new WebSocket(wsTarget);
        ws = nextWs;
        nextWs.onopen = () => {
          if (cancelled || ws !== nextWs) return;
          wsConnected = true;
          retryDelayMs = 1000;
          setConnected(true);
        };
        nextWs.onmessage = (ev) => handleRealtimeMessage(ev.data);
        nextWs.onerror = () => {
          wsConnected = false;
        };
        nextWs.onclose = () => {
          if (ws !== nextWs) return;
          ws = null;
          wsConnected = false;
          if (!cancelled) {
            setConnected(false);
            scheduleReconnect();
          }
        };
      } catch {
        wsConnected = false;
        scheduleReconnect();
      }
    };

    connectStream();
    // Only poll HTTP snapshot while WebSocket is disconnected (keeps HTTP/1.1 slots free)
    pollTimer = setInterval(() => {
      if (!cancelled && !wsConnected) fetchMatchSnapshot();
    }, 6000);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      clearTimeout(reconnectTimer);
      if (ws) {
        try {
          ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
          ws.close();
        } catch { /* noop */ }
        ws = null;
      }
    };
  }, [applyServerState, fetchMatchSnapshot, overlayKey, token]);

  const sortedTeams = sortTeamsDeterministically(teams.length > 0 ? teams : initialTeams);
  const squadsAlive = sortedTeams.filter((t) => (t.alive ?? 0) > 0).length;
  const totalKills = sortedTeams.reduce((sum, t) => sum + (t.elims ?? t.kills ?? 0), 0);

  return {
    teams: sortedTeams,
    rawTeams: teams,
    hasLoaded: teams.length > 0,
    killEvents,
    spectatorHp,
    spectatorTeam,
    adminOverrides,
    resetEpoch,
    connected,
    authRequired,
    flashTeamId,
    lastSyncMs,
    elimQueueState,
    setElimQueueState,
    killLeaderState,
    setKillLeaderState,
    matchInfo: {
      map: 'BERMUDA',
      totalKills,
      squadsAlive
    },
    applyServerState,
    refreshState: fetchMatchSnapshot
  };
}
