import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import db from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const username = String(process.env.SUPER_ADMIN_USER || 'owner').trim();
const password = String(process.env.SUPER_ADMIN_PASS || '');

if (!username || password.length < 6) {
  console.error('SUPER_ADMIN_USER and SUPER_ADMIN_PASS (min 6 chars) must be set in server/.env');
  process.exit(1);
}

const mode = await db.init();
const hash = await bcrypt.hash(password, 10);
const existing = await db.getUserByUsername(username);

if (existing) {
  await db.updateAdminUser(existing.id, { passwordHash: hash, is_active: true });
  console.log(`[sync-owner:${mode}] Updated password for '${username}' (id=${existing.id}).`);
} else {
  const created = await db.createAdminUser({
    username,
    passwordHash: hash,
    role: 'SUPER_ADMIN'
  });
  console.log(`[sync-owner:${mode}] Created SUPER_ADMIN '${username}' (id=${created.id}).`);
}

process.exit(0);

