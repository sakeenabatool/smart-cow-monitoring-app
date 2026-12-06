/**
 * Password Security Module - Cryptographically secure password handling
 * 
 * This module implements best practices for password security:
 * - scrypt hashing: Memory-hard algorithm resistant to GPU/ASIC attacks
 * - Random salt: 16-byte unique salt per user prevents rainbow tables
 * - Timing-safe comparison: Prevents timing attacks that leak password info
 * - Constant-time login: Provides consistent performance regardless of user existence
 * 
 * Plain-text passwords are NEVER stored or logged at any point.
 */

import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// Hashing parameters - balance security with performance
const KEY_LENGTH = 64;                                        // Output size in bytes (512 bits)
const SCRYPT_OPTIONS = { 
  N: 16384,                                                   // CPU/memory cost (2^14 = 16384 iterations)
  r: 8,                                                       // Block size factor
  p: 1,                                                       // Parallelization factor
  maxmem: 64 * 1024 * 1024                                   // Max memory: 64 MB
};

/**
 * Derive a hash key from a password and salt using scrypt
 * 
 * scrypt is a memory-hard key derivation function that:
 * - Requires significant CPU and memory, making brute-force attacks expensive
 * - Resists GPU and ASIC acceleration due to high memory requirements
 * - Current parameters: ~100ms on modern CPU, ~64MB RAM per hash
 * 
 * @param {string} password - Plaintext password to hash
 * @param {Buffer|string} salt - Salt value (buffer or hex string)
 * @returns {Promise<Buffer>} 64-byte derived key
 * @private
 */
function derive(password, salt) {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/**
 * Hash a password for storage
 * Generates a random salt and returns both hash and salt as hex strings
 * 
 * @param {string} password - Plaintext password to hash (should be validated for length first)
 * @returns {Promise<{passwordHash: string, salt: string}>} Hex-encoded hash and salt
 * @example
 *   const { passwordHash, salt } = await hashPassword('userPassword123');
 *   // Store both values in the user record
 */
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const passwordHash = (await derive(password, salt)).toString('hex');
  return { passwordHash, salt };
}

/**
 * Verify a password against stored hash using timing-safe comparison
 * 
 * Uses constant-time comparison (timingSafeEqual) to prevent timing attacks.
 * Timing attacks work by measuring how long comparison takes - if the function
 * returns early on first mismatch, an attacker can gradually guess the hash.
 * timingSafeEqual always compares all bytes.
 * 
 * @param {string} password - Plaintext password to verify
 * @param {{passwordHash: string, salt: string}} storedRecord - Hash and salt from storage
 * @returns {Promise<boolean>} True if password matches stored hash
 * @example
 *   const isValid = await verifyPassword(inputPassword, user);
 */
export async function verifyPassword(password, { passwordHash, salt }) {
  const expected = Buffer.from(passwordHash, 'hex');
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * Dummy record for constant-time login flow
 * Prevents timing attacks that reveal whether an email exists
 * @private
 */
let dummy;

/**
 * Perform a fake password verification to consume time
 * 
 * This function ensures that:
 * - Login for unknown email takes ~same time as known email with wrong password
 * - Prevents attackers from enumerating valid emails via timing
 * - Called even when user not found, before returning INVALID_CREDENTIALS error
 * 
 * @param {string} password - Password to burn time on (not actually verified)
 * @returns {Promise<void>}
 */
export async function burnTime(password) {
  dummy ??= await hashPassword('not-a-real-password');
  await verifyPassword(password, dummy);
}
