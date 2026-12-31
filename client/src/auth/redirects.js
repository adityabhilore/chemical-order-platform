// Where to send a user after login, and protection against "open redirect" tricks
// (e.g. /login?next=https://evil.example must never leave our site).

/** Returns `next` only if it is a path on THIS site, otherwise null. */
export function safeNextPath(next) {
  if (typeof next !== 'string') return null;
  // Browsers silently drop tabs and line breaks from addresses ("/\t/evil.example"
  // becomes "//evil.example") and treat "\" like "/", so both are refused anywhere.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return null;
  if (!next.startsWith('/') || next.startsWith('//')) return null;
  return next;
}

export function homeFor(user) {
  return user?.role === 'ADMIN' ? '/admin' : '/account';
}

/** After login: the page they wanted (if allowed for their role), else their home. */
export function destinationAfterLogin(user, next) {
  const path = safeNextPath(next);
  if (!path) return homeFor(user);
  if (path.startsWith('/admin') && user?.role !== 'ADMIN') return homeFor(user);
  if (path === '/login' || path === '/register') return homeFor(user);
  return path;
}
