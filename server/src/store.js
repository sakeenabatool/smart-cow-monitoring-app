// User store: a JSON array in data/users.json. Writes go to a temp file first, then rename,
// so a crash mid-write never leaves a half-written users.json.
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// USERS_FILE env var overrides the location (tests use a temporary file, never the real one).
export const USERS_FILE = process.env.USERS_FILE ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'users.json');
const DATA_DIR = dirname(USERS_FILE);

/** @typedef {{ id: string, name: string, email: string, passwordHash: string, salt: string, createdAt: string }} User */

/** @returns {Promise<User[]>} */
export async function readUsers() {
  try {
    const users = JSON.parse(await readFile(USERS_FILE, 'utf8'));
    if (!Array.isArray(users)) throw new Error('users.json must contain an array');
    return users;
  } catch (e) {
    if (e.code === 'ENOENT') {
      await writeUsers([]); // create the file if missing
      return [];
    }
    throw e;
  }
}

/** @param {User[]} users */
async function writeUsers(users) {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${USERS_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(users, null, 2) + '\n', { mode: 0o600 });
  await rename(tmp, USERS_FILE); // atomic replace on the same filesystem
}

// Serialise read-modify-write cycles so two signups can't overwrite each other.
let queue = Promise.resolve();
/**
 * @template T
 * @param {(users: User[]) => Promise<{ users?: User[], result: T }> | { users?: User[], result: T }} fn
 * @returns {Promise<T>}
 */
export function updateUsers(fn) {
  const run = queue.then(async () => {
    const users = await readUsers();
    const { users: next, result } = await fn(users);
    if (next) await writeUsers(next);
    return result;
  });
  queue = run.catch(() => {}); // keep the queue alive after an error
  return run;
}

export const normaliseEmail = (email) => String(email).trim().toLowerCase();

/** @param {User[]} users @param {string} email */
export const findByEmail = (users, email) => users.find((u) => u.email.toLowerCase() === normaliseEmail(email));

/** @returns {Omit<User, 'passwordHash' | 'salt'>} the only user shape that ever leaves the server */
export const publicUser = ({ id, name, email, createdAt }) => ({ id, name, email, createdAt });

export const newId = () => randomUUID();
