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
    const clean = String(rawId || 'ffws-default').trim() || 'ffws-default';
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

  applyDesignId('ffws-default');

  const overlayKey = (params.get('key') || '').trim();
  const keyQs = overlayKey ? '?key=' + encodeURIComponent(overlayKey) : '';

  const wsOrigin = streamOrigin.replace(/^http/i, 'ws');
  const wsUrl = wsOrigin + '/ws' + keyQs;
  const sseUrl = streamOrigin + '/api/stream' + keyQs;

  let socket = null;
  let eventSource = null;
  let reconnectTimer = null;
  let wsEverOpened = false;
  let wsConnected = false;
  let sseConnected = false;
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
    if (socket) {
      try { socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null; socket.close(); } catch (_) {}
      socket = null;
    }
    if (eventSource) {
      try { eventSource.close(); } catch (_) {}
      eventSource = null;
    }
    wsConnected = false;
    sseConnected = false;
  }

  function handleStreamPayload(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'design:update' && msg.data && msg.data.presetId) {
      applyDesignId(msg.data.presetId);
    } else if (msg.type === 'tournament:update' && msg.data && msg.data.designTheme && msg.data.designTheme.presetId) {
      applyDesignId(msg.data.designTheme.presetId);
    }
  }

  function scheduleReconnect(delayMs) {
    if (reconnectTimer !== null) return;
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      connectStream();
    }, delayMs || 1500);
  }

  function connectSseFallback() {
    if (isAdminLocation() || eventSource) return;
    try {
      eventSource = new EventSource(sseUrl);
    } catch (_) {
      scheduleReconnect(2000);
      return;
    }
    eventSource.onopen = function () {
      sseConnected = true;
      lastRxMs = Date.now();
    };
    eventSource.addEventListener('design', function (evt) {
      lastRxMs = Date.now();
      try {
        const d = JSON.parse(evt.data);
        if (d && d.presetId) applyDesignId(d.presetId);
      } catch (_) {}
    });
    eventSource.onmessage = function (evt) {
      lastRxMs = Date.now();
      try {
        handleStreamPayload(JSON.parse(evt.data));
      } catch (_) {}
    };
    eventSource.onerror = function () {
      sseConnected = false;
      try { eventSource.close(); } catch (_) {}
      eventSource = null;
      scheduleReconnect(2000);
    };
  }

  function connectStream() {
    if (isAdminLocation()) return;
    closeTransport();
    if (typeof WebSocket === 'function') {
      try {
        const ws = new WebSocket(wsUrl);
        socket = ws;
        ws.onopen = function () {
          wsConnected = true;
          wsEverOpened = true;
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
          if (!wsEverOpened) connectSseFallback();
          else scheduleReconnect(1500);
        };
        return;
      } catch (_) {
        socket = null;
      }
    }
    connectSseFallback();
  }

  fetchCurrentDesign();
  connectStream();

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
    if (!document.hidden) fetchCurrentDesign();
  });

  setInterval(function () {
    if (wsConnected && lastRxMs > 0 && (Date.now() - lastRxMs) > 35000) {
      connectStream();
      return;
    }
    // Always run lightweight backup sync so static/proxy overlays never get stuck on stale theme
    fetchCurrentDesign();
  }, 4000);

  window.__applyOverlayDesign = applyDesignId;
})();

