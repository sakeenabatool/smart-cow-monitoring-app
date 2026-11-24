// CowPulse local auth server (development only).
// Users live in data/users.json; sessions are signed JWTs (7 days).
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';

import { burnTime, hashPassword, verifyPassword } from './passwords.js';
import { findByEmail, newId, normaliseEmail, publicUser, readUsers, updateUsers, USERS_FILE } from './store.js';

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
const TOKEN_TTL = '7d';
const MIN_PASSWORD = 6;

const DEMO = { name: 'Demo Farmer', email: 'demo@cowpulse.com', password: 'cowpulse123' };

// ---------- helpers ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (res, status, error, message) => res.status(status).json({ error, message });
const str = (v) => (typeof v === 'string' ? v : '');

// Logged-out tokens are refused until they expire. Kept in memory: a restart forgets them, but the
// app deletes its copy of the token on logout anyway, and every token expires after 7 days.
const revoked = new Map(); // jti → expiry (ms)
const pruneRevoked = () => {
  const now = Date.now();
  for (const [jti, exp] of revoked) if (exp < now) revoked.delete(jti);
};

const signToken = (user) => jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: TOKEN_TTL, jwtid: randomUUID() });

/** Express middleware: requires `Authorization: Bearer <token>`; sets req.auth = { userId, jti, exp }. */
function requireAuth(req, res, next) {
  const [scheme, token] = str(req.headers.authorization).split(' ');
  if (scheme !== 'Bearer' || !token) return fail(res, 401, 'NO_TOKEN', 'Not signed in.');
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (revoked.has(payload.jti)) return fail(res, 401, 'TOKEN_REVOKED', 'Your session has ended. Please log in again.');
    req.auth = { userId: payload.sub, jti: payload.jti, exp: payload.exp * 1000 };
    next();
  } catch (e) {
    const expired = e instanceof jwt.TokenExpiredError;
    return fail(res, 401, expired ? 'TOKEN_EXPIRED' : 'BAD_TOKEN', expired ? 'Your session has expired. Please log in again.' : 'Not signed in.');
  }
}

// ---------- app ----------
const app = express();
app.disable('x-powered-by');
app.use(cors()); // dev server: any origin (Expo web, phone on the LAN)
app.use(express.json({ limit: '10kb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/auth/signup', async (req, res, next) => {
  try {
    const name = str(req.body?.name).trim();
    const email = normaliseEmail(str(req.body?.email));
    const password = str(req.body?.password);
    if (!name) return fail(res, 400, 'INVALID_NAME', 'Please enter your name.');
    if (name.length > 80) return fail(res, 400, 'INVALID_NAME', 'Name must be 80 characters or fewer.');
    if (!EMAIL_RE.test(email) || email.length > 254) return fail(res, 400, 'INVALID_EMAIL', 'Please enter a valid email address.');
    if (password.length < MIN_PASSWORD)
      return fail(res, 400, 'WEAK_PASSWORD', `Password must be at least ${MIN_PASSWORD} characters.`);
    if (password.length > 200) return fail(res, 400, 'WEAK_PASSWORD', 'Password must be 200 characters or fewer.');

    const { passwordHash, salt } = await hashPassword(password);
    const user = await updateUsers((users) => {
      if (findByEmail(users, email)) return { result: null };
      const created = { id: newId(), name, email, passwordHash, salt, createdAt: new Date().toISOString() };
      return { users: [...users, created], result: created };
    });
    if (!user) return fail(res, 409, 'EMAIL_TAKEN', 'An account with this email already exists.');

    console.log(`[auth] signup ${email}`);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

app.post('/auth/login', async (req, res, next) => {
  try {
    const email = normaliseEmail(str(req.body?.email));
    const password = str(req.body?.password);
    if (!email || !password) return fail(res, 400, 'MISSING_FIELDS', 'Please enter your email and password.');

    const user = findByEmail(await readUsers(), email);
    if (!user) {
      await burnTime(password); // same timing as a wrong password: don't reveal which emails exist
      return fail(res, 401, 'INVALID_CREDENTIALS', 'Wrong email or password.');
    }
    if (!(await verifyPassword(password, user))) return fail(res, 401, 'INVALID_CREDENTIALS', 'Wrong email or password.');

    console.log(`[auth] login ${user.email}`);
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

app.get('/auth/me', requireAuth, async (req, res, next) => {
  try {
    const user = (await readUsers()).find((u) => u.id === req.auth.userId);
    if (!user) return fail(res, 401, 'USER_NOT_FOUND', 'This account no longer exists.');
    res.json({ user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

app.post('/auth/logout', requireAuth, (req, res) => {
  pruneRevoked();
  revoked.set(req.auth.jti, req.auth.exp);
  res.json({ ok: true });
});

app.use((_req, res) => fail(res, 404, 'NOT_FOUND', 'Not found.'));

// Errors: log the message only (never request bodies, which may hold passwords).
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') return fail(res, 400, 'BAD_JSON', 'Request body must be JSON.');
  console.error('[auth] error:', err?.message ?? err);
  fail(res, 500, 'SERVER_ERROR', 'Something went wrong on the server.');
});

// ---------- start ----------
async function seedDemo() {
  const created = await updateUsers(async (users) => {
    if (findByEmail(users, DEMO.email)) return { result: false };
    const { passwordHash, salt } = await hashPassword(DEMO.password);
    const demo = { id: newId(), name: DEMO.name, email: DEMO.email, passwordHash, salt, createdAt: new Date().toISOString() };
    return { users: [...users, demo], result: true };
  });
  console.log(`[auth] ${created ? 'Seeded' : 'Demo'} account → email: ${DEMO.email}  password: ${DEMO.password}`);
}

await seedDemo();
app.listen(PORT, HOST, () => {
  console.log(`[auth] CowPulse auth server on http://${HOST}:${PORT} (users: ${USERS_FILE})`);
});
