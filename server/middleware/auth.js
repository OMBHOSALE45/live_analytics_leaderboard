import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import db from '../db/index.js';

function timingSafeMatch(provided, expected) {
  const a = Buffer.from(String(provided || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getJwtSecret() {
  return String(process.env.JWT_SECRET || 'dev_insecure_jwt_secret_change_in_env').trim();
}

export function getVisionApiKey() {
  return String(process.env.VISION_API_KEY || '').trim();
}

export function getOverlayKey() {
  return String(process.env.OVERLAY_KEY || '').trim();
}

export function signAdminToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

export function verifyTokenRaw(token) {
  if (!token) return null;
  try {
    return jwt.verify(String(token), getJwtSecret());
  } catch {
    return null;
  }
}

async function verifyJwtUser(rawToken) {
  const decoded = verifyTokenRaw(rawToken);
  if (!decoded || decoded.id === undefined) {
    return { ok: false, status: 401, error: 'Invalid or expired session token' };
  }

  let user = null;
  try {
    user = await db.getUserById(decoded.id);
  } catch (err) {
    console.warn('[Auth DB Lookup Warning]', err?.message || err);
    return { ok: false, status: 503, error: 'Database temporarily unavailable — please retry' };
  }
  if (!user || user.is_active !== true) {
    return { ok: false, status: 401, error: 'Account disabled or revoked' };
  }

  return {
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      is_active: user.is_active
    }
  };
}

export async function authenticateAdminRequest(req) {
  const authHeader = String(req.headers['authorization'] || '');
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return { ok: false, status: 401, error: 'Missing Authorization Bearer token' };
  return verifyJwtUser(match[1].trim());
}

export function checkVisionKeyRequest(req) {
  const configured = getVisionApiKey();
  if (!configured) return true; // Allows open local testing if explicitly unset
  const headerVal = req.headers['x-vision-key'];
  return timingSafeMatch(headerVal, configured);
}

export async function checkReadAccess(req, urlObj) {
  const overlayKey = getOverlayKey();
  if (!overlayKey) return true;

  const queryKey = urlObj?.searchParams?.get('key') || req.headers['x-overlay-key'];
  if (queryKey && timingSafeMatch(queryKey, overlayKey)) {
    return true;
  }
  const authHeader = String(req.headers['authorization'] || '');
  if (authHeader.startsWith('Bearer ')) {
    const authRes = await authenticateAdminRequest(req);
    if (authRes.ok) return true;
  }
  const queryToken = urlObj?.searchParams?.get('token');
  if (queryToken) {
    const tokenRes = await verifyJwtUser(queryToken.trim());
    if (tokenRes.ok) return true;
  }
  return false;
}

// Sliding-window in-memory rate limiter for /api/auth/login (protects Tailscale Funnel exposure)
const loginAttempts = new Map(); // ip -> number[] timestamps
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 15;

export function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}

export function checkLoginRateLimit(ip) {
  const now = Date.now();
  const prev = (loginAttempts.get(ip) || []).filter((ts) => now - ts < LOGIN_WINDOW_MS);
  if (prev.length >= LOGIN_MAX_ATTEMPTS) {
    loginAttempts.set(ip, prev);
    const oldest = prev[0];
    const retryAfterSec = Math.max(1, Math.ceil((LOGIN_WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  prev.push(now);
  loginAttempts.set(ip, prev);
  return { allowed: true, retryAfterSec: 0 };
}

export function clearLoginRateLimit(ip) {
  loginAttempts.delete(ip);
}
