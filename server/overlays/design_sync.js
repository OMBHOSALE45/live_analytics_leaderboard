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
  const designOverride = (params.get('design') || '').trim();
  if (designOverride) {
    applyDesignId(designOverride);
    return;
  }

  applyDesignId('ffws-default');

  const streamOrigin = (
    params.get('server') ||
    (window.location.protocol.startsWith('http') ? window.location.origin : 'http://127.0.0.1:3001')
  ).replace(/\/+$/, '');
  const overlayKey = (params.get('key') || '').trim();
  const keyQs = overlayKey ? '?key=' + encodeURIComponent(overlayKey) : '';

  let eventSource = null;
  let reconnectTimer = null;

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

  function scheduleReconnect() {
    if (reconnectTimer !== null) return;
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      connectStream();
    }, 2000);
  }

  function connectStream() {
    if (isAdminLocation()) return;
    if (eventSource) {
      try { eventSource.close(); } catch (_) {}
      eventSource = null;
    }
    try {
      eventSource = new EventSource(streamOrigin + '/api/stream' + keyQs);
    } catch (_) {
      scheduleReconnect();
      return;
    }
    eventSource.addEventListener('design', function (evt) {
      try {
        const d = JSON.parse(evt.data);
        if (d && d.presetId) applyDesignId(d.presetId);
      } catch (_) {}
    });
    eventSource.onmessage = function (evt) {
      try {
        const msg = JSON.parse(evt.data);
        if (msg?.type === 'design:update' && msg.data?.presetId) {
          applyDesignId(msg.data.presetId);
        } else if (msg?.type === 'tournament:update' && msg.data?.designTheme?.presetId) {
          applyDesignId(msg.data.designTheme.presetId);
        }
      } catch (_) {}
    };
    eventSource.onerror = function () {
      try { eventSource.close(); } catch (_) {}
      eventSource = null;
      scheduleReconnect();
    };
  }

  fetchCurrentDesign();
  connectStream();
  setInterval(fetchCurrentDesign, 8000);

  window.__applyOverlayDesign = applyDesignId;
})();

