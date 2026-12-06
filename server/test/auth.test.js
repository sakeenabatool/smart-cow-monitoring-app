// Auth server tests (node:test + supertest). They use a temporary users file — never server/data/users.json.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import jwt from 'jsonwebtoken';
import request from 'supertest';

const TMP = mkdtempSync(join(tmpdir(), 'cowpulse-auth-'));
const USERS_FILE = join(TMP, 'users.json');
const REAL_USERS_FILE = resolve(fileURLToPath(import.meta.url), '..', '..', 'data', 'users.json');
const SECRET = randomBytes(32).toString('hex'); // generated per run: no secret literal in the repo

// Must be set before store.js is loaded (it reads USERS_FILE once).
process.env.USERS_FILE = USERS_FILE;
const { createApp, seedDemo, DEMO } = await import('../src/app.js');
const store = await import('../src/store.js');

const realBefore = (() => {
  try {
    return statSync(REAL_USERS_FILE).mtimeMs;
  } catch {
    return null; // no real file on CI
  }
})();

let app;
before(() => {
  app = createApp({ jwtSecret: SECRET });
});
after(() => rmSync(TMP, { recursive: true, force: true }));

const signup = (body) => request(app).post('/auth/signup').send(body);
const login = (body) => request(app).post('/auth/login').send(body);
const users = () => JSON.parse(readFileSync(USERS_FILE, 'utf8'));

describe('test isolation', () => {
  test('the store writes to the temporary users file', () => {
    assert.equal(store.USERS_FILE, USERS_FILE);
    assert.notEqual(resolve(store.USERS_FILE), REAL_USERS_FILE);
  });
});

describe('sign-up', () => {
  test('creates an account and returns a token and the public user', async () => {
    const res = await signup({ name: 'Farmer A', email: 'a@farm.test', password: 'secret123' });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.deepEqual(Object.keys(res.body.user).sort(), ['createdAt', 'email', 'id', 'name']);
    assert.equal(res.body.user.email, 'a@farm.test');
    assert.equal(jwt.verify(res.body.token, SECRET).sub, res.body.user.id);
  });

  test('a duplicate email is rejected (409), also with different case', async () => {
    const res = await signup({ name: 'Copy', email: 'A@Farm.Test', password: 'another1' });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'EMAIL_TAKEN');
    assert.equal(users().filter((u) => u.email === 'a@farm.test').length, 1);
  });

  test('a password under 6 characters is rejected', async () => {
    const res = await signup({ name: 'Short', email: 'short@farm.test', password: '12345' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'WEAK_PASSWORD');
  });

  test('an invalid email is rejected', async () => {
    const res = await signup({ name: 'Bad', email: 'not-an-email', password: 'secret123' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'INVALID_EMAIL');
  });

  test('the stored password is a salted scrypt hash, not the password', () => {
    const u = users().find((x) => x.email === 'a@farm.test');
    assert.ok(u);
    assert.equal(u.password, undefined);
    assert.ok(!JSON.stringify(u).includes('secret123'));
    assert.match(u.passwordHash, /^[0-9a-f]{128}$/); // 64-byte scrypt key, hex
    assert.match(u.salt, /^[0-9a-f]{32}$/); // 16-byte salt, hex
  });

  test('the same password gets a different hash for each user (per-user salt)', async () => {
    await signup({ name: 'Farmer B', email: 'b@farm.test', password: 'secret123' });
    const [a, b] = ['a@farm.test', 'b@farm.test'].map((e) => users().find((u) => u.email === e));
    assert.notEqual(a.salt, b.salt);
    assert.notEqual(a.passwordHash, b.passwordHash);
  });
});

describe('login', () => {
  test('the right password logs in', async () => {
    const res = await login({ email: 'a@farm.test', password: 'secret123' });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'a@farm.test');
    assert.equal(res.body.user.passwordHash, undefined);
  });

  test('a wrong password is rejected (401)', async () => {
    const res = await login({ email: 'a@farm.test', password: 'wrong-password' });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'INVALID_CREDENTIALS');
    assert.equal(res.body.token, undefined);
  });

  test('an unknown email gets the same answer as a wrong password', async () => {
    const res = await login({ email: 'nobody@farm.test', password: 'secret123' });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'INVALID_CREDENTIALS');
  });

  test('the seeded demo account can log in', async () => {
    assert.equal(await seedDemo(), true);
    assert.equal(await seedDemo(), false); // only once
    const res = await login({ email: DEMO.email, password: DEMO.password });
    assert.equal(res.status, 200);
  });
});

describe('protected routes need a valid token', () => {
  test('no token → 401 NO_TOKEN', async () => {
    const res = await request(app).get('/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'NO_TOKEN');
  });

  test('a garbage token → 401 BAD_TOKEN', async () => {
    const res = await request(app).get('/auth/me').set('Authorization', 'Bearer not.a.jwt');
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'BAD_TOKEN');
  });

  test('a token signed with another secret → 401 BAD_TOKEN', async () => {
    const forged = jwt.sign({ sub: users()[0].id }, 'some-other-secret', { expiresIn: '1h', jwtid: 'x' });
    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${forged}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'BAD_TOKEN');
  });

  test('an expired token → 401 TOKEN_EXPIRED', async () => {
    const expired = jwt.sign({ sub: users()[0].id, exp: Math.floor(Date.now() / 1000) - 60 }, SECRET, { jwtid: 'old' });
    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${expired}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'TOKEN_EXPIRED');
  });

  test('a valid token → 200 with the user', async () => {
    const { body } = await login({ email: 'a@farm.test', password: 'secret123' });
    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${body.token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'a@farm.test');
  });

  test('after logout the same token is refused (TOKEN_REVOKED)', async () => {
    const { body } = await login({ email: 'a@farm.test', password: 'secret123' });
    const auth = ['Authorization', `Bearer ${body.token}`];
    assert.equal((await request(app).post('/auth/logout').set(...auth)).status, 200);
    const res = await request(app).get('/auth/me').set(...auth);
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'TOKEN_REVOKED');
  });

  test('logout itself needs a token', async () => {
    assert.equal((await request(app).post('/auth/logout')).status, 401);
  });
});

describe('the real users file is untouched', () => {
  test('server/data/users.json was not modified by the tests', () => {
    let now = null;
    try {
      now = statSync(REAL_USERS_FILE).mtimeMs;
    } catch {
      // absent before and after: fine
    }
    assert.equal(now, realBefore);
  });
});
