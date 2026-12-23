(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  function isAdminLocation() {
    const p = (window.location.pathname || '').toLowerCase();
    const h = (window.location.hash || '').toLowerCase();
    return p.startsWith('/admin') || h.startsWith('#/admin') || h.startsWith('#/referee');
  }

  function applyDesignId(rawId) {
    const root = document.documentElement;
    if (!root) return;
    if (isAdminLocation()) {
      root.setAttribute('data-admin-route', '1');
      root.removeAttribute('data-design');
      return;
    }
    root.removeAttribute('data-admin-route');
    const clean = String(rawId || 'jolly-roger').trim() || 'jolly-roger';
    if (root.getAttribute('data-design') !== clean) {
      root.setAttribute('data-design', clean);
    }
  }

  const params = new URLSearchParams(window.location.search || '');
  const streamOrigin = (
    params.get('server') ||
    (window.location.protocol.startsWith('http') ? window.location.origin : 'http://127.0.0.1:3001')
  ).replace(/\/+$/, '');

  // -------------------- LOBBY BACKGROUND MUSIC CONTROLLER --------------------
  // Plays "03. Free Fire Lobby - Winterlands I.mp3" across Admin Dashboard & all Designs/Overlays.
  (function initLobbyBgm() {
    if (window.__ffLobbyBgm) return;
    const STORAGE_MUTED = 'ff_lobby_bgm_muted';
    const STORAGE_VOL = 'ff_lobby_bgm_volume';
    const bgmParam = (params.get('bgm') || '').trim().toLowerCase();
    const muteParam = (params.get('mute') || '').trim().toLowerCase();
    const urlDisabled = (bgmParam === '0' || bgmParam === 'false' || bgmParam === 'off' || muteParam === '1' || muteParam === 'true');
    const urlForcedOn = (bgmParam === '1' || bgmParam === 'true' || bgmParam === 'on');

    const readMuted = () => {
      if (urlDisabled) return true;
      if (urlForcedOn) return false;
      try {
        return window.localStorage.getItem(STORAGE_MUTED) === '1';
      } catch (_) {
        return false;
      }
    };
    const readVolume = () => {
      try {
        const raw = Number(window.localStorage.getItem(STORAGE_VOL));
        if (Number.isFinite(raw) && raw >= 0 && raw <= 1) return raw;
      } catch (_) {}
      return 0.35;
    };

    const audio = new Audio(streamOrigin + '/api/audio/lobby-theme.mp3');
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = readVolume();
    audio.muted = readMuted();
    window.__ffLobbyBgmAudio = audio;

    let waitingGesture = false;
    let gestureAttached = false;

    const emitChange = () => {
      try {
        window.dispatchEvent(new CustomEvent('ff-lobby-bgm-change', { detail: api.getState() }));
      } catch (_) {}
    };

    const detachUnlock = () => {
      if (!gestureAttached) return;
      gestureAttached = false;
      window.removeEventListener('pointerdown', handleGesture, true);
      window.removeEventListener('keydown', handleGesture, true);
      window.removeEventListener('touchstart', handleGesture, true);
      window.removeEventListener('click', handleGesture, true);
    };

    function handleGesture() {
      if (readMuted()) {
        detachUnlock();
        return;
      }
      tryPlay();
    }

    const attachUnlock = () => {
      if (gestureAttached) return;
      gestureAttached = true;
      window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true });
      window.addEventListener('keydown', handleGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', handleGesture, { capture: true, passive: true });
      window.addEventListener('click', handleGesture, { capture: true, passive: true });
    };

    function tryPlay() {
      if (audio.muted) return Promise.resolve(false);
      try {
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          return p.then(
            () => {
              waitingGesture = false;
              detachUnlock();
              emitChange();
              return true;
            },
            () => {
              waitingGesture = true;
              attachUnlock();
              emitChange();
              return false;
            }
          );
        }
        waitingGesture = false;
        detachUnlock();
        emitChange();
        return Promise.resolve(true);
      } catch (_) {
        waitingGesture = true;
        attachUnlock();
        emitChange();
        return Promise.resolve(false);
      }
    }

    const api = {
      play: () => {
        try { window.localStorage.setItem(STORAGE_MUTED, '0'); } catch (_) {}
        audio.muted = false;
        return tryPlay();
      },
      pause: () => {
        audio.pause();
        emitChange();
      },
      setMuted: (muted) => {
        const next = Boolean(muted);
        audio.muted = next;
        try { window.localStorage.setItem(STORAGE_MUTED, next ? '1' : '0'); } catch (_) {}
        if (next) {
          audio.pause();
          waitingGesture = false;
          detachUnlock();
          emitChange();
        } else {
          tryPlay();
        }
      },
      toggleMute: () => {
        const currentlyPlaying = !audio.paused && !audio.muted;
        api.setMuted(currentlyPlaying);
        return !currentlyPlaying;
      },
      setVolume: (vol) => {
        const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
        audio.volume = clamped;
        try { window.localStorage.setItem(STORAGE_VOL, String(clamped)); } catch (_) {}
        emitChange();
      },
      getState: () => ({
        playing: !audio.paused && !audio.muted,
        muted: Boolean(audio.muted),
        volume: Number(audio.volume),
        waitingGesture: waitingGesture,
        src: audio.src
      })
    };

    audio.addEventListener('play', emitChange);
    audio.addEventListener('pause', emitChange);
    audio.addEventListener('volumechange', emitChange);
    window.addEventListener('storage', function (evt) {
      if (evt.key === STORAGE_MUTED && !urlDisabled && !urlForcedOn) {
        const m = evt.newValue === '1';
        audio.muted = m;
        if (m) {
          audio.pause();
          emitChange();
        } else {
          tryPlay();
        }
      } else if (evt.key === STORAGE_VOL) {
        const v = Number(evt.newValue);
        if (Number.isFinite(v) && v >= 0 && v <= 1) {
          audio.volume = v;
          emitChange();
        }
      }
    });

    window.__ffLobbyBgm = api;
    if (!audio.muted) {
      tryPlay();
    }
  })();

  const designOverride = (params.get('design') || '').trim();
  if (designOverride) {
    applyDesignId(designOverride);
    return;
  }

  applyDesignId('jolly-roger');

  const overlayKey = (params.get('key') || '').trim();
  const keyQs = overlayKey ? '?key=' + encodeURIComponent(overlayKey) : '';

  const wsOrigin = streamOrigin.replace(/^http/i, 'ws');
  const wsUrl = wsOrigin + '/ws' + keyQs + (keyQs ? '&' : '?') + 'subscribe=design';

  let socket = null;
  let reconnectTimer = null;
  let startTimer = null;
  let wsConnected = false;
  let claimedByHost = Boolean(window.__ffwsDesignClaimed);
  let retryDelayMs = 1000;
  let lastRxMs = 0;

  async function fetchCurrentDesign() {
    if (isAdminLocation()) {
      applyDesignId('');
      return;
    }
    const candidates = [
      streamOrigin + '/api/design' + keyQs,
      streamOrigin + '/api/tournament/state' + keyQs
    ];
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        const json = await res.json();
        const presetId = json?.designTheme?.presetId;
        if (presetId) {
          applyDesignId(presetId);
          return;
        }
      } catch (_) {}
    }
  }

  function closeTransport() {
    if (startTimer !== null) {
      clearTimeout(startTimer);
      startTimer = null;
    }
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (socket) {
      try { socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null; socket.close(); } catch (_) {}
      socket = null;
    }
    wsConnected = false;
  }

  function handleStreamPayload(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'design:update' && msg.data && msg.data.presetId) {
      applyDesignId(msg.data.presetId);
    } else if (msg.type === 'tournament:update' && msg.data && msg.data.designTheme && msg.data.designTheme.presetId) {
      applyDesignId(msg.data.designTheme.presetId);
    }
  }

  function scheduleReconnect() {
    if (claimedByHost || isAdminLocation() || reconnectTimer !== null) return;
    const wait = retryDelayMs;
    retryDelayMs = Math.min(10000, Math.round(retryDelayMs * 1.6));
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      connectStream();
    }, wait);
  }

  function connectStream() {
    if (claimedByHost || isAdminLocation()) return;
    closeTransport();
    if (typeof WebSocket !== 'function') return;
    try {
      const ws = new WebSocket(wsUrl);
      socket = ws;
      ws.onopen = function () {
        wsConnected = true;
        retryDelayMs = 1000;
        lastRxMs = Date.now();
      };
      ws.onmessage = function (evt) {
        lastRxMs = Date.now();
        try {
          handleStreamPayload(JSON.parse(evt.data));
        } catch (_) {}
      };
      ws.onerror = function () {
        wsConnected = false;
      };
      ws.onclose = function () {
        if (socket !== ws) return;
        socket = null;
        wsConnected = false;
        scheduleReconnect();
      };
    } catch (_) {
      socket = null;
      scheduleReconnect();
    }
  }

  // Host overlays that already maintain a WebSocket call this so ONLY 1 WS is opened per page (0 SSE!)
  window.__claimDesignChannel = function () {
    claimedByHost = true;
    window.__ffwsDesignClaimed = true;
    closeTransport();
  };

  fetchCurrentDesign();
  // Defer opening a standalone design-only WebSocket briefly so host overlay scripts can claim the channel first
  startTimer = setTimeout(function () {
    startTimer = null;
    if (!claimedByHost && !window.__ffwsDesignClaimed) {
      connectStream();
    }
  }, 150);

  // Instant same-browser sync fallback via BroadcastChannel + localStorage
  try {
    if (typeof BroadcastChannel === 'function') {
      const bc = new BroadcastChannel('ff_design_theme');
      bc.onmessage = function (ev) {
        if (ev && ev.data && ev.data.presetId) applyDesignId(ev.data.presetId);
      };
    }
  } catch (_) {}
  window.addEventListener('storage', function (evt) {
    if (evt && evt.key === 'ff_active_design_theme' && evt.newValue) {
      applyDesignId(evt.newValue);
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !claimedByHost) {
      fetchCurrentDesign();
      if (!wsConnected) connectStream();
    }
  });

  // Only poll if standalone WS is disconnected (saves HTTP/1.1 slots completely)
  setInterval(function () {
    if (claimedByHost || window.__ffwsDesignClaimed || isAdminLocation()) return;
    if (wsConnected && lastRxMs > 0 && (Date.now() - lastRxMs) > 65000) {
      connectStream();
      return;
    }
    if (!wsConnected) {
      fetchCurrentDesign();
    }
  }, 12000);

  window.__applyOverlayDesign = applyDesignId;
})();

