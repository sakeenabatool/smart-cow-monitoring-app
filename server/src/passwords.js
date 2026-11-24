// Password hashing with Node's built-in scrypt and a random per-user salt.
// Plain-text passwords are never stored or logged.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** @returns {Promise<Buffer>} */
function derive(password, salt) {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** @returns {Promise<{ passwordHash: string, salt: string }>} hex strings */
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const passwordHash = (await derive(password, salt)).toString('hex');
  return { passwordHash, salt };
}

/** Constant-time comparison of the derived key with the stored hash. */
export async function verifyPassword(password, { passwordHash, salt }) {
  const expected = Buffer.from(passwordHash, 'hex');
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// A fixed dummy record so a login for an unknown email takes as long as a wrong password.
let dummy;
export async function burnTime(password) {
  dummy ??= await hashPassword('not-a-real-password');
  await verifyPassword(password, dummy);
}
