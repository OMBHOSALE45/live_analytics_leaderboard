# Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture

## 1. Objective
Upgrade the Live Esports Scoreboard system so it can be safely shared with trusted streamers and tournament admins:
* **MySql Authentication & RBAC:** Persistent user accounts (`SUPER_ADMIN` and `ADMIN`) stored in MySql (hosted free on Neon/Supabase to keep zero DB RAM overhead on the local i3 laptop, or local MySql).
* **Single-Port Tailscale Funnel Exposure:** Expose the Node.js server (`:3001`) over HTTPS via `tailscale funnel` so trusted streamers can load the transparent OBS overlay (`/?obs=1`) from anywhere, and authorized admins can log into `/admin` from their own systems.
* **Protected Vision Ingest & Two-Layer State Merge:** Prevent external spoofing on the public Funnel URL using a secret `X-Vision-Key`, and merge `visionTeams` + `adminOverrides` on the server so OpenCV never overwrites admin edits.

---

## 2. System & Network Architecture (Tailscale Funnel)

```text
[Vision Engines (LAN / Local)]
   └── POST /api/scoreboard/sync (Header: X-Vision-Key)
                │
                ▼
┌──────────────────────────────────────────────────────────┐
│  Node.js Express Server (127.0.0.1:3001)                 │
│  ├── Serves React Production Build (frontend/dist)       │
│  ├── Merges: visionTeams + adminOverrides -> liveState   │
│  ├── SSE Push: GET /api/stream (< 50ms to all clients)   │
│  └── Connects to MySql (Users, Audit Logs, Teams)   │
└──────────────────────────────────────────────────────────┘
                │
                ▼  tailscale funnel --bg 3001
   https://<your-pc>.<tailnet>.ts.net  (Public HTTPS)
        ├── /?obs=1&key=<OVERLAY_KEY>  ──▶ Trusted Streamers' OBS Browser Source
        ├── /                          ──▶ Public / Caster Live Dashboard
        └── /admin                     ──▶ Owner & Trusted Admins (Login Required)
```

### Route & Security Matrix

| Route / Endpoint | Access Level | Protection Mechanism |
| :--- | :--- | :--- |
| `/?obs=1&key=...` | Trusted Streamers (OBS) | Optional `OVERLAY_KEY` query param (no login needed in OBS) |
| `GET /api/state`, `GET /api/stream` | Read-Only Public / OBS | Checks `OVERLAY_KEY` if configured; strictly read-only |
| `POST /api/scoreboard/sync` | Vision Engine Only | Mandatory `X-Vision-Key` header (blocks public Funnel spoofing) |
| `POST /api/auth/login` | Public | Verifies bcrypt password hash against MySql, returns JWT |
| `/admin` & `/api/admin/*` | Authenticated Admins | `Authorization: Bearer <JWT>` + `is_active = true` check |
| `/api/admin/users/*` | Owner Only | Requires `role === 'SUPER_ADMIN'` |

---

## 3. Database Schema (MySql)

Use **MySql** (`pg` npm package) — recommended on **Neon.tech** or **Supabase** free tier so the local broadcast laptop uses 0 MB of RAM for the database.

Create `server/db/schema.sql`:

```sql
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'ADMIN', -- 'SUPER_ADMIN' | 'ADMIN'
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  username VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,               -- 'KILL_DELTA', 'POINTS_DELTA', 'FORCE_DEAD', 'RESET_MATCH', etc.
  target_team VARCHAR(32),
  payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Environment Variables (`server/.env`)
```env
PORT=3001
DATABASE_URL=MySql://user:password@host/dbname?sslmode=require
JWT_SECRET=replace_with_64_char_random_hex
VISION_API_KEY=replace_with_secret_vision_key
OVERLAY_KEY=ffws2026
SUPER_ADMIN_USER=owner
SUPER_ADMIN_PASS=ChangeMeStrongPass123!
```

---

## 4. Backend Implementation (`server/`)

### Phase 1: Database & Auth Setup
1. Install dependencies in `server/`:
   ```bash
   npm install pg bcryptjs jsonwebtoken dotenv cors express-rate-limit
   ```
2. Create `server/db/index.js`:
   * Initializes `pg.Pool` using `process.env.DATABASE_URL`.
   * Runs `schema.sql` on startup.
   * Seeds the initial `SUPER_ADMIN` user from `.env` if `users` table is empty.
3. Create `server/middleware/auth.js`:
   * `requireAdmin`: Verifies `Bearer <token>`, confirms user is still `is_active` in DB, attaches `req.user = { id, username, role }`.
   * `requireSuperAdmin`: Runs after `requireAdmin`, enforces `req.user.role === 'SUPER_ADMIN'`.
   * `requireVisionKey`: Checks `req.headers['x-vision-key'] === process.env.VISION_API_KEY` on `/api/scoreboard/sync` and `/api/spectator/active`.
   * Add `express-rate-limit` on `POST /api/auth/login` (e.g., max 15 attempts per 15 minutes) since the server is exposed via Tailscale Funnel.

### Phase 2: Two-Layer State Merge & Instant SSE Broadcast
1. Maintain two separate in-memory layers in `server/server.js`:
   * `visionTeams`: Raw squad data updated only by `POST /api/scoreboard/sync`.
   * `adminOverrides`: Persisted to `server/admin_overrides.json`, keyed by `colorName` (e.g., `RED`, `BLUE`, `PINK`):
     ```json
     {
       "RED": { "killDelta": 1,  "forceDead": false }
     }
     ```
2. Create `computeFinalLeaderboard()`:
   * For each team:
     * `finalKills = Math.max(0, visionKills + (override.killDelta || 0))`
     * 
     * `totalPoints = finalKills + bonusPoints`
     * If `override.forceDead === true`: force `alive = 0` and mark all 4 players `alive: false, hp: 0`.
   * Apply custom names from `server/color_teams.json`.
   * Sort by `totalPoints DESC`, then `finalKills DESC`, then `alive DESC`, and assign `rank = 1..N`.
3. Add **Server-Sent Events (`GET /api/stream`)**:
   * Keep an array of connected SSE `res` clients (OBS overlays + Admin panels).
   * Whenever Vision syncs OR an Admin triggers an action, run `broadcastState()` to push the merged JSON to all clients in `< 50ms`.

### Phase 3: REST Endpoints
* **Auth:**
  * `POST /api/auth/login` — returns `{ token, user: { id, username, role } }`.
  * `GET /api/auth/me` (`requireAdmin`) — validates current session on page refresh.
* **Admin Leaderboard Actions (`requireAdmin`, each logs to `admin_audit_logs`):**
  * `POST /api/admin/kill` — `{ teamKey, delta }` (`+1` or `-1`).
  * `POST /api/admin/points` — `{ teamKey, delta }` (`+1`, `-1`, `+12` Booyah, etc.).
  * `POST /api/admin/status` — `{ teamKey, forceDead: boolean }`.
  * `POST /api/admin/clear-overrides` — resets `adminOverrides` only.
  * `POST /api/admin/reset-match` — resets `visionTeams` and `adminOverrides` for a new match.
* **User Management (`requireSuperAdmin`):**
  * `GET /api/admin/users` — list all admin accounts.
  * `POST /api/admin/users` — create a new trusted `ADMIN` account `{ username, password }`.
  * `PATCH /api/admin/users/:id` — toggle `is_active` (instant revoke) or reset password.
  * `GET /api/admin/audit` — returns latest 50 audit log entries.
* **Serve Production Frontend:**
  * Serve `frontend/dist` via `express.static` and add a wildcard fallback (`app.get('*', ...)`) returning `frontend/dist/index.html` so `/admin` works cleanly on refresh over Tailscale Funnel.

---

## 5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`)

1. **Remove Direct `live_state.json` Writes:**
   * Stop writing directly to `frontend/public/live_state.json`, `frontend/dist/live_state.json`, and `server/live_state.json` inside `_ai_worker_loop()`. Node.js is now the sole source of truth so admin overrides are never clobbered.
2. **Send `X-Vision-Key` Header:**
   * Read `VISION_API_KEY` from environment/CLI arg (`--api-key`) and include `'X-Vision-Key': self.api_key` in the `POST /api/scoreboard/sync` request headers.

---

## 6. Frontend UI & Admin Architecture (`frontend/`)

Use relative API paths (`/api/...`) instead of hardcoded `http://127.0.0.1:3001` so the exact same React build works locally on `localhost:3001`, over LAN IP, and over `https://<pc>.<tailnet>.ts.net`.

### View Routing (`frontend/src/App.jsx`)
1. **`?obs=1` (OBS Transparent Overlay Mode):**
   * Transparent background (`obs-mode` CSS class).
   * Connects to `new EventSource('/api/stream?key=' + overlayKey)`.
   * Renders only the broadcast Leaderboard + Active Team HP HUD. Zero login, zero controls.
2. **`/` (Public / Caster View):**
   * Read-only live dashboard connected to `/api/stream`.
3. **`/admin` (Protected Admin Panel):**
   * Checks stored JWT via `GET /api/auth/me`. If missing/invalid, renders `<AdminLogin />`.
   * Once authenticated, renders `<AdminDashboard />` with 4 clean tabs:
     * **Tab 1 — Live Controls:** Compact table of all teams showing `Color`, `Team Name`, `Vision Kills`, `Delta`, `Final Kills`, `Bonus Pts`, `Total Pts`, and `Alive`. Quick action buttons per row: `[-1 Kill]`, `[+1 Kill]`, `[-1 Pt]`, `[+1 Pt]`, `[+12]`, `[Mark Dead / Restore]`. Top bar has `[Clear Overrides]` and `[Reset Match]` (with confirm dialog).
     * **Tab 2 — Team & Player Names:** The 8-color manual naming table (`ColorTeamTable.jsx`) synced to `POST /api/color-teams`.
     * **Tab 3 — Admin Users (`SUPER_ADMIN` only):** Form to add trusted admin accounts (`username` + `password`) and a table with `[Disable / Enable]` buttons to revoke access anytime.
     * **Tab 4 — Audit Log:** Live list of recent admin actions (`"alex added +1 kill to TEAM RED — 12s ago"`).

---

## 7. Tailscale Funnel Setup & Deployment Steps

1. **Build the React Frontend once:**
   ```bash
   cd frontend && npm run build
   ```
2. **Start the Node.js Backend:**
   ```bash
   cd server && node server.js
   ```
3. **Expose Port `3001` via Tailscale Funnel:**
   ```bash
   tailscale funnel --bg 3001
   ```
   *(Verify with `tailscale funnel status` — note your HTTPS URL, e.g., `https://broadcast-pc.tail1234.ts.net`.)*
4. **Share Links:**
   * **For Trusted Streamers' OBS Browser Source:**
     `https://broadcast-pc.tail1234.ts.net/?obs=1&key=ffws2026`
   * **For Your System & Trusted Admins:**
     `https://broadcast-pc.tail1234.ts.net/admin` (log in with accounts created in Tab 3).
5. **Turn Off Funnel After Tournament (Optional Security Habit):**
   ```bash
   tailscale funnel --https=443 off
   ```

---

## 8. Verification Checklist
1. Log into `/admin` with the seeded `SUPER_ADMIN` account and create a second `ADMIN` account.
2. Open `https://<your-pc>.<tailnet>.ts.net/?obs=1&key=ffws2026` inside OBS Browser Source on a different network/device and verify transparent rendering.
3. Click `+1 Kill`, `+12 Pts`, and `Mark Dead` from the second admin's browser — confirm the OBS overlay updates in `< 100ms` and stays intact even after `scoreboard_detector.py` sends its next sync.
4. Disable the second admin account from the `SUPER_ADMIN` Users tab and confirm their next API call returns `401 Unauthorized`.
5. Confirm `POST /api/scoreboard/sync` without `X-Vision-Key` returns `403 Forbidden`.