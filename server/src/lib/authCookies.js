// The two login cookies. Both are httpOnly: JavaScript in the browser cannot read
// them, so a malicious script cannot steal them.
import { env } from '../config/env.js';

export const ACCESS_COOKIE = 'bh_access';
export const REFRESH_COOKIE = 'bh_refresh';

// The refresh cookie is only ever sent to the auth endpoints, nowhere else.
const REFRESH_COOKIE_PATH = '/api/v1/auth';

function baseOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    ...(env.COOKIE_DOMAIN && { domain: env.COOKIE_DOMAIN }),
  };
}

export function setAuthCookies(res, { accessToken, refreshToken, refreshExpiresAt }) {
  const sessionMaxAge = refreshExpiresAt.getTime() - Date.now();

  // The JWT inside expires after 15 minutes; the cookie lives as long as the session so
  // the server can answer "expired, please refresh" instead of "not logged in".
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseOptions(),
    sameSite: 'lax',
    path: '/api',
    maxAge: sessionMaxAge,
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...baseOptions(),
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    maxAge: sessionMaxAge,
  });
}

export function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions(), sameSite: 'lax', path: '/api' });
  res.clearCookie(REFRESH_COOKIE, {
    ...baseOptions(),
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
  });
}
