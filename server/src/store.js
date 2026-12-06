/**
 * User Store Module - Manages persistent user storage and atomic operations
 * 
 * This module handles all user data persistence with the following guarantees:
 * - Atomic writes: Uses temp file + rename to prevent corruption on crashes
 * - Sequential updates: Request queue ensures no data loss from concurrent operations
 * - File safety: Unix mode 0o600 (read/write by owner only) for user data
 * 
 * Users are stored in `data/users.json` as a JSON array. The queue prevents
 * race conditions where two concurrent updates might overwrite each other.
 */

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve data directory relative to this module's location
const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
export const USERS_FILE = join(DATA_DIR, 'users.json');

/** 
 * Type definition for internal User storage
 * @typedef {{
 *   id: string,              // UUID
 *   name: string,            // User's display name
 *   email: string,           // Unique email (stored lowercase)
 *   passwordHash: string,    // scrypt hash
 *   salt: string,            // 16-byte salt (hex-encoded)
 *   createdAt: string        // ISO 8601 timestamp
 * }} User
 */

/**
 * Read all users from storage
 * Creates an empty users.json if file doesn't exist
 * @returns {Promise<User[]>} Array of user objects
 * @throws {Error} If users.json exists but is invalid JSON or not an array
 */
export async function readUsers() {
  try {
    const users = JSON.parse(await readFile(USERS_FILE, 'utf8'));
    if (!Array.isArray(users)) throw new Error('users.json must contain an array');
    return users;
  } catch (e) {
    if (e.code === 'ENOENT') {
      // File doesn't exist - create it as an empty array
      await writeUsers([]); 
      return [];
    }
    throw e;
  }
}

/**
 * Write users array to disk with atomic guarantee
 * Uses atomic rename strategy to prevent half-written files on crash
 * 
 * Process:
 * 1. Create temp file with unique name
 * 2. Write to temp file with restricted permissions
 * 3. Atomically rename temp to target (all-or-nothing on same filesystem)
 * 
 * @param {User[]} users - Array of users to persist
 * @throws {Error} If write fails or temp filesystem differs from data dir
 * @private
 */
async function writeUsers(users) {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${USERS_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(users, null, 2) + '\n', { mode: 0o600 });
  await rename(tmp, USERS_FILE); // atomic replace on the same filesystem
}

/**
 * Request queue for serializing updates
 * Ensures updates don't race: each write completes before the next read
 * @type {Promise<any>}
 * @private
 */
let queue = Promise.resolve();

/**
 * Atomically update users with read-modify-write logic
 * 
 * This function serializes all updates through a queue to ensure:
 * - No lost updates from concurrent operations
 * - Consistent read of all users during modification
 * - Option to skip write if data unchanged
 * 
 * @template T
 * @param {(users: User[]) => Promise<{users?: User[], result: T}> | {users?: User[], result: T}} fn
 *   Callback that reads users and returns modifications.
 *   If 'users' is omitted from result, no write occurs (useful for read-only operations).
 *   If 'users' is provided, the array is persisted.
 * @returns {Promise<T>} The result from fn callback
 * @example
 *   const newUser = await updateUsers(async (users) => {
 *     const user = { id: newId(), ...userData };
 *     return { users: [...users, user], result: user };
 *   });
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

/**
 * Normalize email for case-insensitive storage and comparison
 * @param {string} email - Email address to normalize
 * @returns {string} Trimmed lowercase email
 */
export const normaliseEmail = (email) => String(email).trim().toLowerCase();

/**
 * Find a user by email address (case-insensitive)
 * @param {User[]} users - User array to search
 * @param {string} email - Email to find (case-insensitive)
 * @returns {User | undefined} User object or undefined if not found
 */
export const findByEmail = (users, email) => users.find((u) => u.email.toLowerCase() === normaliseEmail(email));

/**
 * Convert internal User to public representation
 * Removes sensitive fields (passwordHash, salt) before sending to client
 * This is the ONLY user shape that should ever be sent over HTTP
 * 
 * @param {User} user - Internal user object
 * @returns {{id: string, name: string, email: string, createdAt: string}} Public user object
 */
export const publicUser = ({ id, name, email, createdAt }) => ({ id, name, email, createdAt });

/**
 * Generate a new unique user ID
 * @returns {string} UUID v4
 */
export const newId = () => randomUUID();
