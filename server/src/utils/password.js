// Password hashing with bcrypt. Used by the admin seed now and by Auth in Phase 3.
// We never store or log plain passwords, only the bcrypt hash.
import bcrypt from 'bcrypt';

// Cost 12 ≈ 200–300 ms per hash: slow enough to resist brute force, fast enough for login.
const SALT_ROUNDS = 12;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 72; // bcrypt ignores anything after 72 bytes

export function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export function verifyPassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}
