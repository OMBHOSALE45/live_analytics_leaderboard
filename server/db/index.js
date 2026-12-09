import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');
const LOCAL_FALLBACK_PATH = path.join(__dirname, 'local_auth_fallback.json');

const { Pool } = pg;

class SupabaseDataStore {
  constructor() {
    this.mode = 'uninitialized'; // 'supabase-postgres' | 'supabase-rest' | 'local-fallback'
    this.pool = null;
    this.supabaseUrl = '';
    this.supabaseKey = '';
    this.localData = { users: [], logs: [], nextUserId: 1, nextLogId: 1 };
  }

  _saveLocalFallback() {
    try {
      fs.writeFileSync(LOCAL_FALLBACK_PATH, JSON.stringify(this.localData, null, 2), 'utf8');
    } catch {}
  }

  _loadLocalFallback() {
    try {
      if (fs.existsSync(LOCAL_FALLBACK_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(LOCAL_FALLBACK_PATH, 'utf8'));
        if (parsed && Array.isArray(parsed.users)) {
          this.localData = {
            users: parsed.users,
            logs: Array.isArray(parsed.logs) ? parsed.logs : [],
            tournamentStates: parsed.tournamentStates && typeof parsed.tournamentStates === 'object'
              ? parsed.tournamentStates
              : {},
            nextUserId: Number(parsed.nextUserId) || (parsed.users.length + 1),
            nextLogId: Number(parsed.nextLogId) || ((parsed.logs?.length || 0) + 1)
          };
        }
      }
    } catch {}
  }

  async _rest(endpoint, { method = 'GET', body, prefer } = {}) {
    const headers = {
      apikey: this.supabaseKey,
      Authorization: `Bearer ${this.supabaseKey}`,
      'Content-Type': 'application/json'
    };
    if (prefer) headers.Prefer = prefer;
    const res = await fetch(`${this.supabaseUrl}/rest/v1/${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const msg = json?.message || json?.error_description || text || `Supabase HTTP ${res.status}`;
      throw new Error(msg);
    }
    return json;
  }

  async init() {
    const dbUrl = String(process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '').trim();
    const isPlaceholderDb = !dbUrl || dbUrl.includes('[YOUR_PROJECT_REF]') || dbUrl.includes('[YOUR_DB_PASSWORD]');
    const supaUrl = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const supaKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

    if (!isPlaceholderDb) {
      const isLocalPg = /localhost|127\.0\.0\.1|::1/i.test(dbUrl);
      this.pool = new Pool({
        connectionString: dbUrl,
        ssl: isLocalPg ? false : { rejectUnauthorized: false },
        max: 5,
        idleTimeoutMillis: 10000,
        connectionTimeoutMillis: 15000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000
      });
      this.pool.on('error', (err) => {
        console.warn('[PG Pool Idle Warning]', err.message);
      });
      const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
      await this._pgQuery(schemaSql);
      this.mode = 'supabase-postgres';
    } else if (supaUrl && supaKey && !supaUrl.includes('[YOUR_PROJECT_REF]')) {
      this.supabaseUrl = supaUrl;
      this.supabaseKey = supaKey;
      // Verify schema tables exist
      await this._rest('users?select=id&limit=1');
      this.mode = 'supabase-rest';
    } else {
      this._loadLocalFallback();
      this.mode = 'local-fallback';
      console.warn('[DB Warning] Supabase DATABASE_URL / SUPABASE_URL not configured in server/.env. Using local JSON fallback for auth.');
    }

    await this._seedSuperAdminIfEmpty();
    return this.mode;
  }

  async _pgQuery(sql, params = []) {
    try {
      return await this.pool.query(sql, params);
    } catch (err) {
      const msg = String(err?.message || '');
      const isTransient = /terminated|timeout|ECONNRESET|ETIMEDOUT|EPIPE|Connection ended/i.test(msg);
      if (!isTransient) throw err;
      await new Promise((r) => setTimeout(r, 150));
      return await this.pool.query(sql, params);
    }
  }

  async _seedSuperAdminIfEmpty() {
    const ownerUser = String(process.env.SUPER_ADMIN_USER || 'owner').trim();
    const ownerPass = String(process.env.SUPER_ADMIN_PASS || 'ChangeMeStrongPass123!');
    const existing = await this.listUsers();
    if (existing.length > 0) return;

    const passwordHash = await bcrypt.hash(ownerPass, 10);
    await this.createAdminUser({
      username: ownerUser,
      passwordHash,
      role: 'SUPER_ADMIN'
    });
    console.log(`[DB:${this.mode}] Seeded initial SUPER_ADMIN account '${ownerUser}'.`);
  }

  async getUserByUsername(username) {
    const clean = String(username || '').trim();
    if (!clean) return null;
    if (this.mode === 'supabase-postgres') {
      const res = await this._pgQuery(
        'SELECT id, username, password_hash, role, is_active, created_at FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
        [clean]
      );
      return res.rows[0] || null;
    }
    if (this.mode === 'supabase-rest') {
      const rows = await this._rest(`users?select=id,username,password_hash,role,is_active,created_at&username=ilike.${encodeURIComponent(clean)}&limit=1`);
      return rows[0] || null;
    }
    return this.localData.users.find((u) => u.username.toLowerCase() === clean.toLowerCase()) || null;
  }

  async getUserById(id) {
    const numId = Number(id);
    if (!Number.isFinite(numId)) return null;
    if (this.mode === 'supabase-postgres') {
      const res = await this._pgQuery(
        'SELECT id, username, role, is_active, created_at FROM users WHERE id = $1 LIMIT 1',
        [numId]
      );
      return res.rows[0] || null;
    }
    if (this.mode === 'supabase-rest') {
      const rows = await this._rest(`users?select=id,username,role,is_active,created_at&id=eq.${numId}&limit=1`);
      return rows[0] || null;
    }
    const found = this.localData.users.find((u) => Number(u.id) === numId);
    if (!found) return null;
    const { password_hash: _ignored, ...safe } = found;
    return safe;
  }

  async listUsers() {
    if (this.mode === 'supabase-postgres') {
      const res = await this._pgQuery(
        'SELECT id, username, role, is_active, created_at FROM users ORDER BY id ASC'
      );
      return res.rows;
    }
    if (this.mode === 'supabase-rest') {
      return await this._rest('users?select=id,username,role,is_active,created_at&order=id.asc');
    }
    return this.localData.users.map(({ password_hash: _ignored, ...safe }) => safe);
  }

  async createAdminUser({ username, passwordHash, role = 'ADMIN' }) {
    const cleanName = String(username || '').trim();
    const safeRole = role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN';
    if (!cleanName || cleanName.length < 2) {
      throw new Error('Username must be at least 2 characters.');
    }

    if (this.mode === 'supabase-postgres') {
      try {
        const res = await this._pgQuery(
          `INSERT INTO users (username, password_hash, role, is_active)
           VALUES ($1, $2, $3, TRUE)
           RETURNING id, username, role, is_active, created_at`,
          [cleanName, passwordHash, safeRole]
        );
        return res.rows[0];
      } catch (err) {
        if (err.code === '23505') throw new Error(`Username '${cleanName}' already exists.`);
        throw err;
      }
    }

    if (this.mode === 'supabase-rest') {
      const rows = await this._rest('users?select=id,username,role,is_active,created_at', {
        method: 'POST',
        prefer: 'return=representation',
        body: { username: cleanName, password_hash: passwordHash, role: safeRole, is_active: true }
      });
      return rows[0];
    }

    if (this.localData.users.some((u) => u.username.toLowerCase() === cleanName.toLowerCase())) {
      throw new Error(`Username '${cleanName}' already exists.`);
    }
    const created = {
      id: this.localData.nextUserId++,
      username: cleanName,
      password_hash: passwordHash,
      role: safeRole,
      is_active: true,
      created_at: new Date().toISOString()
    };
    this.localData.users.push(created);
    this._saveLocalFallback();
    const { password_hash: _ignored, ...safe } = created;
    return safe;
  }

  async updateAdminUser(id, { is_active, passwordHash, role } = {}) {
    const numId = Number(id);
    if (!Number.isFinite(numId)) throw new Error('Invalid user ID.');

    if (this.mode === 'supabase-postgres') {
      const fields = [];
      const values = [];
      let idx = 1;
      if (typeof is_active === 'boolean') {
        fields.push(`is_active = $${idx++}`);
        values.push(is_active);
      }
      if (passwordHash) {
        fields.push(`password_hash = $${idx++}`);
        values.push(passwordHash);
      }
      if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
        fields.push(`role = $${idx++}`);
        values.push(role);
      }
      if (fields.length === 0) return await this.getUserById(numId);
      values.push(numId);
      const res = await this._pgQuery(
        `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}
         RETURNING id, username, role, is_active, created_at`,
        values
      );
      return res.rows[0] || null;
    }

    if (this.mode === 'supabase-rest') {
      const patch = {};
      if (typeof is_active === 'boolean') patch.is_active = is_active;
      if (passwordHash) patch.password_hash = passwordHash;
      if (role === 'ADMIN' || role === 'SUPER_ADMIN') patch.role = role;
      const rows = await this._rest(`users?id=eq.${numId}&select=id,username,role,is_active,created_at`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: patch
      });
      return rows[0] || null;
    }

    const found = this.localData.users.find((u) => Number(u.id) === numId);
    if (!found) return null;
    if (typeof is_active === 'boolean') found.is_active = is_active;
    if (passwordHash) found.password_hash = passwordHash;
    if (role === 'ADMIN' || role === 'SUPER_ADMIN') found.role = role;
    this._saveLocalFallback();
    const { password_hash: _ignored, ...safe } = found;
    return safe;
  }

  async logAdminAudit({ userId = null, username, action, targetTeam = null, payload = {} }) {
    const entry = {
      user_id: userId ? Number(userId) : null,
      username: String(username || 'unknown'),
      action: String(action || 'ACTION'),
      target_team: targetTeam ? String(targetTeam) : null,
      payload: payload && typeof payload === 'object' ? payload : {}
    };

    try {
      if (this.mode === 'supabase-postgres') {
        await this._pgQuery(
          `INSERT INTO admin_audit_logs (user_id, username, action, target_team, payload)
           VALUES ($1, $2, $3, $4, $5::jsonb)`,
          [entry.user_id, entry.username, entry.action, entry.target_team, JSON.stringify(entry.payload)]
        );
        return;
      }
      if (this.mode === 'supabase-rest') {
        await this._rest('admin_audit_logs', { method: 'POST', body: entry });
        return;
      }
      this.localData.logs.unshift({
        id: this.localData.nextLogId++,
        ...entry,
        created_at: new Date().toISOString()
      });
      if (this.localData.logs.length > 200) {
        this.localData.logs.length = 200;
      }
      this._saveLocalFallback();
    } catch (err) {
      console.warn('[DB Audit Warning]', err.message);
    }
  }

  async getRecentAuditLogs(limit = 50) {
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    if (this.mode === 'supabase-postgres') {
      const res = await this._pgQuery(
        `SELECT id, user_id, username, action, target_team, payload, created_at
         FROM admin_audit_logs
         ORDER BY created_at DESC, id DESC
         LIMIT $1`,
        [safeLimit]
      );
      return res.rows;
    }
      if (this.mode === 'supabase-rest') {
      return await this._rest(
        `admin_audit_logs?select=id,user_id,username,action,target_team,payload,created_at&order=created_at.desc,id.desc&limit=${safeLimit}`
      );
    }
    return this.localData.logs.slice(0, safeLimit);
  }

  async getTournamentState(stateKey) {
    const cleanKey = String(stateKey || 'default').trim().slice(0, 64);
    if (!cleanKey) return null;
    try {
      if (this.mode === 'supabase-postgres') {
        const res = await this._pgQuery(
          'SELECT data, updated_at FROM tournament_states WHERE state_key = $1 LIMIT 1',
          [cleanKey]
        );
        return res.rows[0]?.data || null;
      }
      if (this.mode === 'supabase-rest') {
        const rows = await this._rest(`tournament_states?select=data,updated_at&state_key=eq.${encodeURIComponent(cleanKey)}&limit=1`);
        return rows[0]?.data || null;
      }
      const statesMap = this.localData.tournamentStates || {};
      return statesMap[cleanKey] || null;
    } catch (err) {
      console.warn('[DB Tournament Read Warning]', err.message);
      return null;
    }
  }

  async saveTournamentState(stateKey, data) {
    const cleanKey = String(stateKey || 'default').trim().slice(0, 64);
    if (!cleanKey) return;
    const payload = data && typeof data === 'object' ? data : {};
    try {
      if (this.mode === 'supabase-postgres') {
        await this._pgQuery(
          `INSERT INTO tournament_states (state_key, data, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (state_key)
           DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
          [cleanKey, JSON.stringify(payload)]
        );
        return;
      }
      if (this.mode === 'supabase-rest') {
        await this._rest('tournament_states?on_conflict=state_key', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: { state_key: cleanKey, data: payload, updated_at: new Date().toISOString() }
        });
        return;
      }
      if (!this.localData.tournamentStates || typeof this.localData.tournamentStates !== 'object') {
        this.localData.tournamentStates = {};
      }
      this.localData.tournamentStates[cleanKey] = payload;
      this._saveLocalFallback();
    } catch (err) {
      console.warn('[DB Tournament Write Warning]', err.message);
    }
  }
}

export const db = new SupabaseDataStore();
export default db;

