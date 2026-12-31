// Phase 3 browser flow: register, log in and out, protected pages, roles, expired
// sessions and the open-redirect guard (website build -> private test API).
import { createRequire } from 'node:module';
import { ADMIN, BASE, finish, launchBrowser, shotsDir } from '../lib/config.mjs';

// jsonwebtoken comes from the server package: the test signs a token the way the API does
const jwt = createRequire(new URL('../../server/package.json', import.meta.url))('jsonwebtoken');
const OUT = shotsDir('auth-flow');
const TEST_SECRET = 'test-only-secret-that-is-long-enough-0123456789'; // from server/test/setup-env.js
const results = [];
const check = (name, ok, extra = '') =>
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  -> ' + extra : ''}`);
const path = (page) => {
  const u = new URL(page.url());
  return u.pathname + u.search;
};
const focused = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return `${el.tagName.toLowerCase()}:${el.getAttribute('name') || (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40)}`;
  });
const toastText = async (page) =>
  (await page.locator('[role="status"],[role="alert"]').allTextContents()).join(' | ');
const unique = Date.now();
const email = `buyer.${unique}@example.com`;

const browser = await launchBrowser();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
});
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

// 1. Protected page while logged out
await page.goto(BASE + '/account', { waitUntil: 'networkidle' });
check(
  'Logged out /account -> /login?next=/account',
  path(page) === '/login?next=%2Faccount',
  path(page),
);
check('Login page explains why', await page.getByText('Please log in to continue.').isVisible());

// 2. Register: empty submit
await page.getByRole('link', { name: 'Create a business account' }).click();
await page.waitForURL('**/register?next=%2Faccount');
check('"Create account" link keeps ?next', path(page) === '/register?next=%2Faccount', path(page));
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForTimeout(200);
const invalid = await page
  .locator('[aria-invalid="true"]')
  .evaluateAll((els) => els.map((el) => el.name));
check(
  'Empty submit: 6 required fields invalid (GSTIN optional)',
  JSON.stringify(invalid) ===
    JSON.stringify(['name', 'email', 'phone', 'companyName', 'password', 'confirmPassword']),
  invalid.join(','),
);
check(
  'Focus moves to first invalid field',
  (await focused(page)) === 'input:name',
  await focused(page),
);

// 3. Bad values
await page.getByLabel('Full name').fill('Ravi Kumar');
await page.getByLabel('Work email').fill('not-an-email');
await page.getByLabel('Mobile number').fill('12345');
await page.getByLabel('Company name').fill('Kumar Chemicals Pvt Ltd');
await page.getByLabel('GSTIN').fill('ABC');
await page.locator('input[name="password"]').fill('short');
await page.getByLabel('Confirm password').fill('different');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForTimeout(200);
const msg = async (label, opts) => {
  const loc = typeof label === 'string' ? page.getByLabel(label, opts) : label;
  const id = await loc.getAttribute('aria-describedby');
  return id ? page.locator(`[id="${id}"]`).textContent() : null;
};
check('Email error shown + linked', !!(await msg('Work email')), await msg('Work email'));
check('Mobile error shown', !!(await msg('Mobile number')), await msg('Mobile number'));
check('GSTIN error shown', !!(await msg('GSTIN')), await msg('GSTIN'));
check(
  'Password rule error shown',
  !!(await msg(page.locator('input[name="password"]'))),
  await msg(page.locator('input[name="password"]')),
);
check(
  'Show-password toggle works',
  await (async () => {
    const b = page.getByRole('button', { name: 'Show password' }).first();
    await b.click();
    const t = await page.locator('input[name="password"]').getAttribute('type');
    await page.getByRole('button', { name: 'Hide password' }).first().click();
    return (
      t === 'text' &&
      (await page.locator('input[name="password"]').getAttribute('type')) === 'password'
    );
  })(),
);
await page.screenshot({ path: `${OUT}/register-errors.png`, fullPage: true });

// 4. Valid registration (phone with +91 and spaces, GSTIN lower-case)
await page.getByLabel('Work email').fill(email.toUpperCase());
await page.getByLabel('Mobile number').fill('+91 98765 43210');
await page.getByLabel('GSTIN').fill('27aapfu0939f1zv');
await page.locator('input[name="password"]').fill('Chemicals2026');
await page.getByLabel('Confirm password').fill('Chemicals2026');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForURL('**/account', { timeout: 8000 });
check(
  'Valid register -> lands on /account (the ?next page)',
  path(page) === '/account',
  path(page),
);
check('Success toast', (await toastText(page)).includes('Account created'), await toastText(page));
const body = await page.locator('main').innerText();
check('Account shows normalised email', body.includes(email), email);
check('Account shows phone as +91 98765 43210', body.includes('+91 98765 43210'));
check('Account shows GSTIN upper-cased', body.includes('27AAPFU0939F1ZV'));
check('Account shows company', body.includes('Kumar Chemicals Pvt Ltd'));
// The order list loads separately from the account details: wait for it (up to 5 s)
const ordersEmpty = await page
  .getByText('No order requests yet')
  .first()
  .waitFor({ timeout: 5000 })
  .then(
    () => true,
    () => false,
  );
check('Orders empty state shown', ordersEmpty);
await page.screenshot({ path: `${OUT}/account-1280.png`, fullPage: true });

// 5. Guest-only pages redirect when logged in
await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
check('Logged in /login -> /account', path(page) === '/account', path(page));
// 6. Customer on /admin
await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
check(
  'Customer /admin -> 403 page',
  (await page.locator('h1').textContent()).includes('access'),
  await page.locator('h1').textContent(),
);
const adminChunk = await page.evaluate(() =>
  performance.getEntriesByType('resource').some((r) => r.name.includes('AdminLayout')),
);
check('Admin code not downloaded for customer', !adminChunk);

// 7. Silent refresh: replace access cookie with an EXPIRED (but genuine) token
const me = await (await page.request.get(BASE + '/api/v1/auth/me')).json();
const expired = jwt.sign({ role: 'CUSTOMER' }, TEST_SECRET, {
  subject: me.data.user.id,
  issuer: 'bhilore-api',
  audience: 'bhilore-web',
  algorithm: 'HS256',
  expiresIn: -60,
});
await ctx.addCookies([
  {
    name: 'bh_access',
    value: expired,
    domain: 'localhost',
    path: '/api',
    httpOnly: true,
    sameSite: 'Lax',
  },
]);
const refreshCalls = [];
page.on('request', (r) => r.url().includes('/auth/refresh') && refreshCalls.push(r.url()));
await page.goto(BASE + '/account', { waitUntil: 'networkidle' });
check(
  'Expired access token: refreshed silently, still on /account',
  path(page) === '/account' && refreshCalls.length === 1,
  `${path(page)} refreshCalls=${refreshCalls.length}`,
);

// 8. User menu: keyboard + Esc + log out
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
const menuBtn = page.getByRole('button', { name: /account menu/ });
await menuBtn.click();
check(
  'User menu opens (aria-expanded=true)',
  (await menuBtn.getAttribute('aria-expanded')) === 'true',
);
check('Menu shows email', await page.getByText(email).first().isVisible());
await page.screenshot({ path: `${OUT}/user-menu.png` });
await page.keyboard.press('Escape');
check(
  'Esc closes menu, focus back on button',
  (await menuBtn.getAttribute('aria-expanded')) === 'false' &&
    (await focused(page)).includes('account menu'),
  await focused(page),
);
await menuBtn.click();
await page.getByRole('button', { name: 'Log out' }).click();
await page.waitForTimeout(600);
check(
  'Log out -> header shows Log in',
  await page.getByRole('link', { name: 'Log in' }).first().isVisible(),
);
check('Logged-out toast', (await toastText(page)).includes('logged out'), await toastText(page));
await page.goto(BASE + '/account', { waitUntil: 'networkidle' });
check('After logout /account -> login', path(page).startsWith('/login'), path(page));

// 9. Duplicate email
await page.goto(BASE + '/register', { waitUntil: 'networkidle' });
await page.getByLabel('Full name').fill('Someone Else');
await page.getByLabel('Work email').fill(email);
await page.getByLabel('Mobile number').fill('9123456789');
await page.getByLabel('Company name').fill('Other Co');
await page.locator('input[name="password"]').fill('Another2026x');
await page.getByLabel('Confirm password').fill('Another2026x');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForTimeout(800);
check(
  'Duplicate email -> error on the email field',
  ((await msg('Work email')) ?? '').includes('already exists'),
  await msg('Work email'),
);

// 10. Wrong password, then customer login with next=/admin (must NOT go to admin)
await page.goto(BASE + '/login?next=%2Fadmin', { waitUntil: 'networkidle' });
await page.getByLabel('Email').fill(email);
await page.locator('input[name="password"]').fill('WrongPassword1');
await page.getByRole('button', { name: 'Log in' }).click();
await page.waitForTimeout(800);
check(
  'Wrong password -> inline alert, stays on login',
  (await page.getByRole('alert').allTextContents())
    .join(' ')
    .includes('Invalid email or password') && path(page).startsWith('/login'),
);
await page.locator('input[name="password"]').fill('Chemicals2026');
await page.getByRole('button', { name: 'Log in' }).click();
await page.waitForURL('**/account', { timeout: 8000 });
check('Customer login with next=/admin -> /account', path(page) === '/account', path(page));
check(
  'Open-redirect blocked: next=//evil.example',
  await (async () => {
    await page.request.post(BASE + '/api/v1/auth/logout');
    await page.goto(BASE + '/login?next=%2F%2Fevil.example', { waitUntil: 'networkidle' });
    await page.getByLabel('Email').fill(email);
    await page.locator('input[name="password"]').fill('Chemicals2026');
    await page.getByRole('button', { name: 'Log in' }).click();
    await page.waitForURL('**/account', { timeout: 8000 });
    return new URL(page.url()).origin === BASE;
  })(),
);

// 11. Session revoked while on page (refresh cookie removed + expired access) -> back to login
await ctx.clearCookies();
await ctx.addCookies([
  {
    name: 'bh_access',
    value: expired,
    domain: 'localhost',
    path: '/api',
    httpOnly: true,
    sameSite: 'Lax',
  },
]);
await page.goto(BASE + '/account', { waitUntil: 'networkidle' });
check(
  'Expired + no refresh token -> /login?next=/account',
  path(page) === '/login?next=%2Faccount',
  path(page),
);
await ctx.close();

// 12. Admin login on mobile, drawer + sidebar user card + logout from sidebar
const actx = await browser.newContext({
  viewport: { width: 360, height: 780 },
  reducedMotion: 'reduce',
});
const ap = await actx.newPage();
ap.on('pageerror', (e) => pageErrors.push(e.message));
await ap.goto(BASE + '/admin/products', { waitUntil: 'networkidle' });
check(
  'Anonymous /admin/products -> login with next',
  path(ap) === '/login?next=%2Fadmin%2Fproducts',
  path(ap),
);
await ap.getByLabel('Email').fill(ADMIN.email);
await ap.locator('input[name="password"]').fill(ADMIN.password);
await ap.getByRole('button', { name: 'Log in' }).click();
await ap.waitForURL('**/admin/products', { timeout: 8000 });
check('Admin login -> returns to /admin/products', path(ap) === '/admin/products', path(ap));

// Session lost while a page is open (cookies gone, e.g. the server's login secret changed):
// the next request must send the admin to log in again, not show a confusing error.
await ap.getByText('No products yet').waitFor(); // the list has loaded with the session
check('Admin product list loads after login', true);
await actx.clearCookies();
await ap.getByRole('link', { name: 'Add product' }).first().click(); // loads form options
await ap.waitForURL('**/login?next=%2Fadmin%2Fproducts%2Fnew', { timeout: 8000 });
check(
  'Session lost -> "please log in again" and back to login',
  (await toastText(ap)).includes('Your session has ended. Please log in again.'),
  await toastText(ap),
);
await ap.getByLabel('Email').fill(ADMIN.email);
await ap.locator('input[name="password"]').fill(ADMIN.password);
await ap.getByRole('button', { name: 'Log in' }).click();
await ap.waitForURL('**/admin/products/new', { timeout: 8000 });
check('Log in again -> back where they were', path(ap) === '/admin/products/new', path(ap));

// The bag is shown to an admin too, and explains that ordering needs a customer account
await ap.goto(BASE + '/products', { waitUntil: 'networkidle' });
await ap.getByRole('banner').getByRole('button', { name: 'Your cart' }).click();
check(
  'Admin sees the bag; it explains customers order',
  (await toastText(ap)).includes('You are logged in as admin'),
  await toastText(ap),
);
await ap.goto(BASE + '/admin/products', { waitUntil: 'networkidle' });

await ap.getByRole('button', { name: 'Open admin menu' }).click();
const drawer = ap.getByRole('dialog', { name: 'Admin menu' });
check('Drawer shows admin user card', await drawer.getByText(ADMIN.email).isVisible());
await ap.screenshot({ path: `${OUT}/admin-drawer-360.png` });
await drawer.getByRole('button', { name: 'Log out' }).click();
await ap.waitForURL('**/home', { timeout: 8000 }); // "/" opens the home page (D-073)
await ap.getByText('You have been logged out.').waitFor({ timeout: 8000 });
check(
  'Sidebar log out -> home, logged out',
  (await ap.getByRole('button', { name: 'Open menu' }).isVisible()) &&
    !(await (await ap.request.get(BASE + '/api/v1/auth/me')).json()).data.user,
);
await actx.close();

await browser.close();
finish(results, pageErrors);
