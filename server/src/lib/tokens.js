// Creating and checking login tokens (decision D-001).
//
// ACCESS TOKEN  = short-lived JWT (15 min) proving "this is user X with role Y".
// REFRESH TOKEN = long random string (7 days) used ONLY to get a new access token.
//                 We store just its SHA-256 hash, so a database leak exposes no usable tokens.
import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ISSUER = 'bhilore-api';
const AUDIENCE = 'bhilore-web';

export function signAccessToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    issuer: ISSUER,
    audience: AUDIENCE,
    algorithm: 'HS256',
    expiresIn: `${env.ACCESS_TOKEN_TTL_MINUTES}m`,
  });
}

/**
 * Returns { userId, role } or throws:
 *  - jwt.TokenExpiredError when the token is genuine but expired
 *  - jwt.JsonWebTokenError when it is invalid or tampered with
 */
export function verifyAccessToken(token) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: ISSUER,
    audience: AUDIENCE,
    algorithms: ['HS256'], // never accept "none" or other algorithms
  });
  return { userId: payload.sub, role: payload.role };
}

export const { TokenExpiredError } = jwt;

export function generateRefreshToken() {
  return randomBytes(48).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function refreshTokenExpiry(from = new Date()) {
  return new Date(from.getTime() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}
