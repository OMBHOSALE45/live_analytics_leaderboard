const TOKEN_STORAGE_KEY = 'ffws_admin_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts
  }
}

export function getOverlayKeyFromLocation() {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('key') || '').trim();
  } catch {
    return '';
  }
}

export function appendAuthParams(rawPath, { overlayKey = '', token = '' } = {}) {
  const key = overlayKey || getOverlayKeyFromLocation();
  const params = new URLSearchParams();
  if (key) params.set('key', key);
  if (token) params.set('token', token);
  const qs = params.toString();
  if (!qs) return rawPath;
  return `${rawPath}${rawPath.includes('?') ? '&' : '?'}${qs}`;
}

let _configuredShareOrigin = '';
let _configuredShareKey = '';

function normalizePublicHostOrigin(rawHost) {
  const s = String(rawHost || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s.replace(/\/+$/, '');
  const cleanHost = s.replace(/\/.*$/, '');
  if (typeof window === 'undefined') return `http://${cleanHost}:3001`;
  const hasPort = /:\d+$/.test(cleanHost);
  const proto = 'http:';
  const port = hasPort ? '' : `:${window.location.port || '3001'}`;
  return `${proto}//${cleanHost}${port}`;
}

export function setShareOriginConfig({ origin, overlayKey } = {}) {
  if (typeof origin === 'string') {
    _configuredShareOrigin = origin.replace(/\/+$/, '');
  }
  if (typeof overlayKey === 'string') {
    _configuredShareKey = overlayKey.trim();
  }
}

export function getPublicBaseOrigin() {
  try {
    const envHost = (import.meta.env?.VITE_PUBLIC_HOST || import.meta.env?.VITE_TAILSCALE_IP || '').trim();
    if (envHost) return normalizePublicHostOrigin(envHost);
  } catch {
    // Ignore missing import.meta.env
  }
  if (_configuredShareOrigin) return _configuredShareOrigin;
  if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  return 'http://127.0.0.1:3001';
}

export function buildOverlayShareUrl(pathSuffix, explicitKey = '') {
  const path = String(pathSuffix || '/').startsWith('/') ? String(pathSuffix || '/') : `/${pathSuffix}`;
  const base = getPublicBaseOrigin().replace(/\/+$/, '');
  const key = String(explicitKey || _configuredShareKey || getOverlayKeyFromLocation() || '').trim();
  if (!key) return `${base}${path}`;
  return `${base}${path}${path.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}`;
}

export async function copyTextToClipboard(text) {
  const value = String(text ?? '');
  if (!value || typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to execCommand fallback on HTTP WAN/LAN origins
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  const prevSelection = document.getSelection?.()?.rangeCount
    ? document.getSelection().getRangeAt(0)
    : null;
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, value.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
    if (prevSelection && document.getSelection) {
      const sel = document.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(prevSelection);
    }
  }
  return ok;
}

export function getApiBaseUrls(relativePath) {
  const urls = [relativePath];
  if (typeof window !== 'undefined') {
    const port = window.location.port;
    const host = window.location.hostname || '127.0.0.1';
    if (window.location.protocol === 'http:' && (port === '5173' || port === '5174' || port === '5175' || port === '4173')) {
      urls.push(`http://${host}:3001${relativePath}`);
    }
  }
  return urls;
}

export async function adminApiFetch(path, options = {}, onUnauthorized = null) {
  const token = getStoredToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const targetPath = appendAuthParams(path);
  let lastError = null;
  for (const url of getApiBaseUrls(targetPath)) {
    try {
      const res = await fetch(url, {
        ...options,
        headers
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && path !== '/api/auth/login') {
        setStoredToken('');
        if (typeof onUnauthorized === 'function') onUnauthorized(data.error || 'Session expired or revoked');
      }
      if (!res.ok) {
        const err = new Error(data.error || `Request failed (${res.status})`);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    } catch (err) {
      if (err?.status) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error('Backend server unreachable');
}

export async function adminMediaUpload(file, onUnauthorized = null) {
  const token = getStoredToken();
  const headers = {
    'X-File-Name': encodeURIComponent(file.name || 'media.bin'),
    ...(file.type ? { 'Content-Type': file.type } : {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const targetPath = appendAuthParams('/api/media/upload');
  let lastError = null;
  for (const url of getApiBaseUrls(targetPath)) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: file
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setStoredToken('');
        if (typeof onUnauthorized === 'function') onUnauthorized(data.error || 'Session expired');
      }
      if (!res.ok) {
        const err = new Error(data.error || `Upload failed (${res.status})`);
        err.status = res.status;
        throw err;
      }
      return data;
    } catch (err) {
      if (err?.status) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error('Upload failed');
}

export function resolveStandingsLogo(rawLogo) {
  if (!rawLogo) return '';
  const s = String(rawLogo).trim();
  if (!s) return '';
  if (/^(?:https?:|data:|blob:)/i.test(s) || s.startsWith('/api/') || s.startsWith('/uploads/')) {
    return s;
  }
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

