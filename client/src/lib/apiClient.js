// Small wrapper around fetch used by every API call in the app.
// - Sends cookies (login session)
// - Always returns parsed `data`, or throws an ApiError with a readable message
// - When the 15-minute access token has expired, silently refreshes the session ONCE
//   (shared by all requests that expired at the same moment) and retries the request.
// - When the session cannot be refreshed or the server says "not logged in", fires
//   SESSION_EXPIRED_EVENT: the app logs the user out on screen and asks them to log in.

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

/** Fired on window when the session could not be refreshed (the user must log in again). */
export const SESSION_EXPIRED_EVENT = 'bhilore:session-expired';

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function send(path, { body, headers, ...options } = {}) {
  const isJsonBody = body !== undefined && !(body instanceof FormData);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers: {
        Accept: 'application/json',
        ...(isJsonBody && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: isJsonBody ? JSON.stringify(body) : body,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  if (response.status === 204) return undefined;
  const payload = await response.json().catch(() => null);

  if (!response.ok || payload?.success === false) {
    throw new ApiError(payload?.error?.message || `Request failed (${response.status})`, {
      status: response.status,
      code: payload?.error?.code,
      details: payload?.error?.details,
    });
  }
  return payload?.data;
}

let refreshInFlight = null;

/** One refresh at a time, shared by every request that needs it. */
function refreshSession() {
  refreshInFlight ??= send('/auth/refresh', { method: 'POST' }).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/**
 * @param {string} path      e.g. '/health'
 * @param {RequestInit & { body?: unknown }} [options]
 */
export async function apiRequest(path, options = {}) {
  try {
    return await send(path, options);
  } catch (error) {
    // The server no longer knows this session (cookie gone, logged out elsewhere, or the
    // server's login secret changed): tell the app, which asks the user to log in again
    // instead of showing a confusing error on the page.
    if (error.code === 'UNAUTHENTICATED' && !path.startsWith('/auth/')) {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
      throw error;
    }
    const canRefresh = error.code === 'TOKEN_EXPIRED' && !path.startsWith('/auth/refresh');
    if (!canRefresh) throw error;

    try {
      await refreshSession();
    } catch (refreshError) {
      // REFRESH_CONFLICT = another tab refreshed first; its new cookies are already set
      if (refreshError.code !== 'REFRESH_CONFLICT') {
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
        throw refreshError;
      }
    }
    return send(path, options); // retry once with the fresh session
  }
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};
