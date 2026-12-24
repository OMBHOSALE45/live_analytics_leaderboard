import { useCallback, useEffect, useRef, useState } from 'react';
import { appendAuthParams, getApiBaseUrls, getOverlayKeyFromLocation, resolveStandingsLogo } from '../utils/authApi';

const preloadedTournamentAssets = new Set();
function preloadAssetsFromList(urls) {
  if (typeof Image === 'undefined' || !Array.isArray(urls)) return;
  for (const raw of urls) {
    const url = resolveStandingsLogo(raw);
    if (!url || preloadedTournamentAssets.has(url)) continue;
    preloadedTournamentAssets.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') img.decode().catch(() => {});
  }
}

export function useTournamentState({ token = '' } = {}) {
  const [tournament, setTournament] = useState(null);
  const [zoneSession, setZoneSession] = useState(null);
  const [timerSession, setTimerSession] = useState(null);
  const [availableLogos, setAvailableLogos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const lastTournamentSigRef = useRef('');
  const lastLogosSigRef = useRef('');

  const overlayKey = getOverlayKeyFromLocation();

  const applyTimerPayload = useCallback((tData) => {
    if (!tData || typeof tData !== 'object') return;
    const offset = Number.isFinite(Number(tData.serverNowMs))
      ? Number(tData.serverNowMs) - Date.now()
      : 0;
    setTimerSession({ ...tData, _clockOffsetMs: offset });
  }, []);

  const applyZonePayload = useCallback((zData) => {
    if (!zData || typeof zData !== 'object') return;
    const offset = Number.isFinite(Number(zData.serverNowMs))
      ? Number(zData.serverNowMs) - Date.now()
      : 0;
    setZoneSession({ ...zData, _clockOffsetMs: offset });
  }, []);

  const applyPayload = useCallback((data) => {
    if (!data || typeof data !== 'object') return;
    if (data.leaderboard && data.schedule) {
      const nextObj = {
        tournamentDetails: data.tournamentDetails || null,
        leaderboard: data.leaderboard,
        schedule: data.schedule,
        underMapAd: data.underMapAd || null,
        streamStarts: data.streamStarts || null,
        zoneConfig: data.zoneConfig || null,
        designTheme: data.designTheme || null
      };
      const nextSig = JSON.stringify(nextObj);
      if (nextSig !== lastTournamentSigRef.current) {
        lastTournamentSigRef.current = nextSig;
        setTournament(nextObj);
        const cumLogos = (nextObj.leaderboard?.cumulativeStandings || []).map((r) => r?.logo);
        const mapPhotos = (nextObj.schedule?.fixtures || []).map((f) => f?.mapPhoto);
        preloadAssetsFromList([...cumLogos, ...mapPhotos]);
      }
    }
    if (data.designTheme?.presetId && typeof window !== 'undefined' && typeof window.__applyOverlayDesign === 'function') {
      window.__applyOverlayDesign(data.designTheme.presetId);
    }
    if (data.zone && typeof data.zone === 'object') {
      applyZonePayload(data.zone);
    }
    if (data.timer && typeof data.timer === 'object') {
      applyTimerPayload(data.timer);
    }
    if (Array.isArray(data.availableLogos)) {
      const logosSig = JSON.stringify(data.availableLogos);
      if (logosSig !== lastLogosSigRef.current) {
        lastLogosSigRef.current = logosSig;
        setAvailableLogos(data.availableLogos);
        preloadAssetsFromList(data.availableLogos.map((l) => l?.url));
      }
    }
    setAuthRequired(false);
    setLoading(false);
  }, [applyTimerPayload, applyZonePayload]);

  const fetchTimerState = useCallback(async () => {
    const reqPath = appendAuthParams('/api/timer/state', { overlayKey });
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    for (const url of getApiBaseUrls(reqPath)) {
      try {
        const res = await fetch(url, { headers });
        if (res.ok) {
          applyTimerPayload(await res.json());
          return true;
        }
      } catch {
        // try next URL
      }
    }
    return false;
  }, [applyTimerPayload, overlayKey, token]);

  const fetchZoneState = useCallback(async () => {
    const reqPath = appendAuthParams('/api/zone/state', { overlayKey });
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    for (const url of getApiBaseUrls(reqPath)) {
      try {
        const res = await fetch(url, { headers });
        if (res.ok) {
          applyZonePayload(await res.json());
          return true;
        }
      } catch {
        // try next URL
      }
    }
    return false;
  }, [applyZonePayload, overlayKey, token]);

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

    fetchTournamentState();
    fetchZoneState();
    fetchTimerState();

    const authSuffixParams = { overlayKey, token };
    const handleEvent = (raw) => {
      if (cancelled) return;
      try {
        const msg = JSON.parse(raw);
        if (msg?.type === 'tournament:update' && msg.data) {
          applyPayload(msg.data);
        } else if (msg?.type === 'design:update' && msg.data?.presetId) {
          setTournament((prev) => (prev ? { ...prev, designTheme: msg.data } : prev));
          if (typeof window !== 'undefined' && typeof window.__applyOverlayDesign === 'function') {
            window.__applyOverlayDesign(msg.data.presetId);
          }
        } else if (msg?.type === 'zone:update' && msg.data) {
          applyZonePayload(msg.data);
        } else if (msg?.type === 'timer:update' && msg.data) {
          applyTimerPayload(msg.data);
        }
      } catch {
        // ignore bad frame
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer !== null) return;
      const wait = retryDelayMs;
      retryDelayMs = Math.min(10000, Math.round(retryDelayMs * 1.6));
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectWs();
      }, wait);
    };

    const connectWs = () => {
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
        const isDevHttpPort = window.location.protocol === 'http:' && ['5173', '5174', '5175', '4173'].includes(window.location.port);
        const wsHost = isDevHttpPort ? `${window.location.hostname}:3001` : window.location.host;
        const baseWs = appendAuthParams(`${proto}//${wsHost}/ws`, authSuffixParams);
        const wsTarget = `${baseWs}${baseWs.includes('?') ? '&' : '?'}subscribe=tournament,zone,timer,design`;
        const nextWs = new WebSocket(wsTarget);
        ws = nextWs;
        nextWs.onopen = () => {
          if (cancelled || ws !== nextWs) return;
          wsConnected = true;
          retryDelayMs = 1000;
        };
        nextWs.onmessage = (ev) => handleEvent(ev.data);
        nextWs.onerror = () => {
          wsConnected = false;
        };
        nextWs.onclose = () => {
          if (ws !== nextWs) return;
          ws = null;
          wsConnected = false;
          scheduleReconnect();
        };
      } catch {
        wsConnected = false;
        scheduleReconnect();
      }
    };

    connectWs();

    // Only poll HTTP while WebSocket is disconnected (keeps HTTP/1.1 slots completely free)
    pollTimer = setInterval(() => {
      if (!cancelled && !wsConnected) fetchTournamentState();
    }, 8000);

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
  }, [applyPayload, applyTimerPayload, applyZonePayload, fetchTimerState, fetchTournamentState, fetchZoneState, overlayKey, token]);

  return {
    tournament,
    zoneSession,
    timerSession,
    availableLogos,
    loading,
    authRequired,
    applyTournamentPayload: applyPayload,
    applyZonePayload,
    applyTimerPayload,
    refreshTournament: fetchTournamentState,
    refreshZoneState: fetchZoneState,
    refreshTimerState: fetchTimerState
  };
}
