// CowPulse local auth server (development only).
// Users live in data/users.json; sessions are signed JWTs (7 days).
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';

import { createApp, DEMO, seedDemo } from './app.js';
import { USERS_FILE } from './store.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = join(ROOT, '.env');

// ---------- config ----------
dotenv.config({ path: ENV_FILE, quiet: true });
if (!process.env.JWT_SECRET) {
  // First run without server/.env: create one with a random secret (server/.env is git-ignored).
  const secret = randomBytes(48).toString('hex');
  const existing = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8') : '';
  writeFileSync(ENV_FILE, `${existing}${existing && !existing.endsWith('\n') ? '\n' : ''}JWT_SECRET=${secret}\n`, {
    mode: 0o600,
  });
  process.env.JWT_SECRET = secret;
  console.log('[auth] No JWT_SECRET found — generated one and saved it to server/.env');
}
const JWT_SECRET = process.env.JWT_SECRET;
const PORT = Number(process.env.PORT ?? 4000);
const HOST = process.env.HOST ?? '0.0.0.0';

// ---------- start ----------
const created = await seedDemo();
console.log(`[auth] ${created ? 'Seeded' : 'Demo'} account → email: ${DEMO.email}  password: ${DEMO.password}`);
createApp({ jwtSecret: JWT_SECRET }).listen(PORT, HOST, () => {
  console.log(`[auth] CowPulse auth server on http://${HOST}:${PORT} (users: ${USERS_FILE})`);
});
