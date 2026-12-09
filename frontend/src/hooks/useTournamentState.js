import { useCallback, useEffect, useRef, useState } from 'react';
import { appendAuthParams, getApiBaseUrls, getOverlayKeyFromLocation } from '../utils/authApi';

export function useTournamentState({ token = '' } = {}) {
  const [tournament, setTournament] = useState(null);
  const [availableLogos, setAvailableLogos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const lastTournamentSigRef = useRef('');
  const lastLogosSigRef = useRef('');

  const overlayKey = getOverlayKeyFromLocation();

  const applyPayload = useCallback((data) => {
    if (!data || typeof data !== 'object') return;
    if (data.leaderboard && data.schedule) {
      const nextObj = {
        leaderboard: data.leaderboard,
        schedule: data.schedule
      };
      const nextSig = JSON.stringify(nextObj);
      if (nextSig !== lastTournamentSigRef.current) {
        lastTournamentSigRef.current = nextSig;
        setTournament(nextObj);
      }
    }
    if (Array.isArray(data.availableLogos)) {
      const logosSig = JSON.stringify(data.availableLogos);
      if (logosSig !== lastLogosSigRef.current) {
        lastLogosSigRef.current = logosSig;
        setAvailableLogos(data.availableLogos);
      }
    }
    setAuthRequired(false);
    setLoading(false);
  }, []);

  const fetchTournamentState = useCallback(async () => {
    const reqPath = appendAuthParams('/api/tournament/state', { overlayKey });
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    for (const url of getApiBaseUrls(reqPath)) {
      try {
        const res = await fetch(url, { headers });
        if (res.status === 401 || res.status === 403) {
          setAuthRequired(true);
          setLoading(false);
          return false;
        }
        if (res.ok) {
          const data = await res.json();
          applyPayload(data);
          return true;
        }
      } catch {
        // try next URL
      }
    }
    setLoading(false);
    return false;
  }, [applyPayload, overlayKey, token]);

  useEffect(() => {
    let cancelled = false;
    let sse = null;
    let ws = null;
    let pollTimer = null;

    fetchTournamentState();

    const authSuffixParams = { overlayKey, token };
    const handleEvent = (raw) => {
      if (cancelled) return;
      try {
        const msg = JSON.parse(raw);
        if (msg?.type === 'tournament:update' && msg.data) {
          applyPayload(msg.data);
        }
      } catch {
        // ignore bad frame
      }
    };

    try {
      sse = new EventSource(appendAuthParams('/api/stream', authSuffixParams));
      sse.onmessage = (ev) => handleEvent(ev.data);
    } catch {
      // ignore SSE fallback failure
    }

    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsTarget = appendAuthParams(`${proto}//${window.location.host}/ws`, authSuffixParams);
      ws = new WebSocket(wsTarget);
      ws.onmessage = (ev) => handleEvent(ev.data);
    } catch {
      // ignore WS failure
    }

    pollTimer = setInterval(() => {
      if (!cancelled) fetchTournamentState();
    }, 8000);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      try { sse?.close(); } catch { /* noop */ }
      try { ws?.close(); } catch { /* noop */ }
    };
  }, [applyPayload, fetchTournamentState, overlayKey, token]);

  return {
    tournament,
    availableLogos,
    loading,
    authRequired,
    applyTournamentPayload: applyPayload,
    refreshTournament: fetchTournamentState
  };
}
