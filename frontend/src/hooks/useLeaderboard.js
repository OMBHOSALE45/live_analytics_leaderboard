import { useState, useEffect, useRef, useCallback } from 'react';
import { initialTeams } from '../data/teamsData';
import { appendAuthParams, getApiBaseUrls, getOverlayKeyFromLocation } from '../utils/authApi';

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
  const prevElimsRef = useRef({});
  const overlayKey = getOverlayKeyFromLocation();

  const applyServerState = useCallback((payload) => {
    if (!payload) return;
    const epoch = payload.match?.resetEpoch ?? payload.resetEpoch;
    if (typeof epoch === 'number') {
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
      // Detect kill increases for flash feedback
      for (const t of normalized) {
        const prevVal = prevElimsRef.current[t.id];
        if (prevVal !== undefined && t.elims > prevVal) {
          setFlashTeamId(t.id);
          setTimeout(() => setFlashTeamId((cur) => (cur === t.id ? null : cur)), 850);
        }
        prevElimsRef.current[t.id] = t.elims;
      }
      setTeams(normalized);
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
    let sse = null;
    let pollTimer = null;
    let reconnectTimer = null;

    fetchMatchSnapshot();

    const authSuffixParams = { overlayKey, token };
    const connectStream = () => {
      if (cancelled) return;
      try {
        const handleRealtimeMessage = (rawData) => {
          if (cancelled) return;
          try {
            const msg = JSON.parse(rawData);
            if (msg.type === 'init' || msg.type === 'leaderboard:update' || msg.type === 'STATE_UPDATE') {
              applyServerState(msg.data || msg);
              setConnected(true);
            } else if (msg.type === 'MATCH_RESET' || msg.type === 'match_reset') {
              prevElimsRef.current = {};
              fetchMatchSnapshot();
            } else if (msg.type === 'KILL_EVENT' && msg.data?.state) {
              applyServerState(msg.data.state);
            } else if (Array.isArray(msg.leaderboard) || Array.isArray(msg.teams)) {
              applyServerState(msg);
              setConnected(true);
            }
          } catch {
            // ignore parse failure
          }
        };

        const sseUrl = appendAuthParams('/api/stream', authSuffixParams);
        sse = new EventSource(sseUrl);
        sse.onmessage = (ev) => handleRealtimeMessage(ev.data);
        sse.addEventListener('state', (ev) => handleRealtimeMessage(ev.data));
        sse.addEventListener('match_reset', (ev) => {
          if (cancelled) return;
          try {
            const data = JSON.parse(ev.data);
            prevElimsRef.current = {};
            applyServerState(data?.state || { leaderboard: initialTeams, resetEpoch: data?.resetEpoch });
          } catch {
            prevElimsRef.current = {};
          }
        });
        sse.onopen = () => {
          if (!cancelled) setConnected(true);
        };
        sse.onerror = () => {
          if (!cancelled) {
            setConnected(false);
          }
        };
      } catch {
        // Fallback to WS + polling
      }

      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        const isDevHttpPort = window.location.protocol === 'http:' && ['5173', '5174', '5175', '4173'].includes(window.location.port);
        const wsHost = isDevHttpPort ? `${window.location.hostname}:3001` : host;
        const wsTarget = appendAuthParams(`${proto}//${wsHost}/ws`, authSuffixParams);
        ws = new WebSocket(wsTarget);
        ws.onopen = () => {
          if (!cancelled) setConnected(true);
        };
        ws.onmessage = (ev) => {
          if (cancelled) return;
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'init' || msg.type === 'leaderboard:update' || msg.type === 'STATE_UPDATE') {
              applyServerState(msg.data || msg);
            } else if (msg.type === 'MATCH_RESET') {
              prevElimsRef.current = {};
              fetchMatchSnapshot();
            } else if (msg.type === 'KILL_EVENT' && msg.data?.state) {
              applyServerState(msg.data.state);
            } else if (Array.isArray(msg.leaderboard) || Array.isArray(msg.teams)) {
              applyServerState(msg);
            }
          } catch {
            // ignore bad WS frame
          }
        };
        ws.onclose = () => {
          if (!cancelled) {
            clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => {
              if (!cancelled && (!ws || ws.readyState === WebSocket.CLOSED)) {
                fetchMatchSnapshot();
              }
            }, 3000);
          }
        };
      } catch {
        // ignore WS failure; SSE + poll cover updates
      }
    };

    connectStream();
    pollTimer = setInterval(() => {
      if (!cancelled) fetchMatchSnapshot();
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      clearTimeout(reconnectTimer);
      try { sse?.close(); } catch { /* noop */ }
      try { ws?.close(); } catch { /* noop */ }
    };
  }, [applyServerState, fetchMatchSnapshot, overlayKey, token]);

  const sortedTeams = sortTeamsDeterministically(teams.length > 0 ? teams : initialTeams);
  const squadsAlive = sortedTeams.filter((t) => (t.alive ?? 0) > 0).length;
  const totalKills = sortedTeams.reduce((sum, t) => sum + (t.elims ?? t.kills ?? 0), 0);

  return {
    teams: sortedTeams,
    rawTeams: teams,
    killEvents,
    spectatorHp,
    spectatorTeam,
    adminOverrides,
    resetEpoch,
    connected,
    authRequired,
    flashTeamId,
    lastSyncMs,
    matchInfo: {
      map: 'BERMUDA',
      totalKills,
      squadsAlive
    },
    refreshState: fetchMatchSnapshot
  };
}
