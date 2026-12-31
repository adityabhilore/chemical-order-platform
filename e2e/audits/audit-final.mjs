// Phase 9.6: final accessibility + responsive pass. Covers what the other audits do not:
//  A. pages no other audit opens (register, "page not found" pages, unknown admin page)
//     and open menus (website menu drawer, admin menu drawer, account menu), at every
//     width in AUDIT_WIDTHS (320 = WCAG 1.4.10 reflow), with WCAG 2.2 rules (e.g. target size);
//  B. keyboard use: skip link, a visible focus ring on everything Tab reaches, drawers
//     that take focus, close with Esc and give focus back;
//  C. WCAG 1.4.12 text spacing: wider letter, word and line spacing must not cut or
//     push content sideways.
// Test data only (the runner resets and seeds the test database first).
import {
  ADMIN,
  API,
  AUDIT_WIDTHS,
  AXE_TAGS,
  BASE,
  axeSource,
  finishAudit,
  launchAuditBrowser,
  shotsDir,
} from '../lib/config.mjs';

const OUT = shotsDir('audit-final');
const browser = await launchAuditBrowser();
const lines = [];
const errors = [];
let issues = 0;
const problem = (text) => {
  issues += 1;
  lines.push(`  PROBLEM ${text}`);
};

// ---- Logins --------------------------------------------------------------------------------
async function loginState(email, password, register) {
  const ctx = await browser.newContext();
  if (register) {
    const res = await ctx.request.post(`${API}/auth/register`, { data: register });
    if (!res.ok()) throw new Error(`register ${res.status()} ${await res.text()}`);
  } else {
    const res = await ctx.request.post(`${API}/auth/login`, { data: { email, password } });
    if (!res.ok()) throw new Error(`login ${res.status()} ${await res.text()}`);
  }
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}
const admin = await loginState(ADMIN.email, ADMIN.password);
const customer = await loginState(null, null, {
  name: 'Meera Kulkarni',
  email: `final.${Date.now()}@example.com`,
  phone: '9876505678',
  companyName: 'Kulkarni Aromatics',
  password: 'AuditPass2026',
  confirmPassword: 'AuditPass2026',
});
const STATES = { guest: undefined, admin, customer };

async function newPage(width, who) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    reducedMotion: 'reduce',
    ...(STATES[who] ? { storageState: STATES[who] } : {}),
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${width} ${who} ${e.message}`));
  page.on(
    'console',
    (m) =>
      m.type() === 'error' &&
      !/status of (401|404)/.test(m.text()) &&
      errors.push(`${width} ${who} ${m.text()}`),
  );
  return page;
}

async function axe(page) {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(
    async (tags) =>
      (await window.axe.run(document, { runOnly: tags })).violations.map(
        (x) =>
          `${x.impact} ${x.id} (${x.nodes.length}): ${x.nodes
            .slice(0, 3)
            .map((n) => n.target.join(' '))
            .join(' | ')}`,
      ),
    AXE_TAGS,
  );
}

const sideways = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

// ---- A. Pages and open menus at every width --------------------------------------------------
const openButton = (name) => async (page) => {
  const button = page.getByRole('button', { name, exact: true }).filter({ visible: true });
  if (!(await button.count())) return false; // not shown at this width (menu is inline)
  await button.first().click();
  await page.locator('dialog[open]').waitFor();
  return true;
};
const openAccountMenu = async (page) => {
  await page.locator('header button[aria-expanded]').filter({ visible: true }).last().click();
  await page.locator('header [aria-expanded="true"]').waitFor();
  return true;
};
const PAGES = [
  ['guest', '/register'],
  ['guest', '/no-such-page'],
  ['guest', '/returns-policy'],
  ['guest', '/products', 'website-menu', openButton('Open menu')],
  ['customer', '/products', 'account-menu', openAccountMenu],
  ['customer', '/account/orders'],
  ['customer', '/cart'],
  ['admin', '/admin/no-such-page'],
  ['admin', '/admin/pages/no-such-page'],
  ['admin', '/admin/blog/00000000-0000-7000-8000-000000000000'],
  ['admin', '/admin/enquiries/00000000-0000-7000-8000-000000000000'],
  ['admin', '/admin/customers/00000000-0000-7000-8000-000000000000'],
  ['admin', '/admin', 'admin-menu', openButton('Open admin menu')],
  ['admin', '/admin', 'admin-account-menu', openAccountMenu],
];

for (const width of AUDIT_WIDTHS) {
  for (const [who, path, label, action] of PAGES) {
    const page = await newPage(width, who);
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor({ state: 'attached' });
    if (action && !(await action(page))) {
      await page.context().close();
      continue; // e.g. no drawer button on wide screens
    }
    await page.waitForTimeout(200);
    const overflow = await sideways(page);
    const h1 = await page.locator('h1').count();
    const v = await axe(page);
    issues += v.length + (overflow > 0 ? 1 : 0) + (h1 === 1 ? 0 : 1);
    lines.push(
      `${String(width).padStart(4)}px ${who.padEnd(8)} ${(path + (label ? ` [${label}]` : '')).padEnd(42)} overflowX=${overflow} h1=${h1} axe=${v.length ? '\n      ' + v.join('\n      ') : 'clean'}`,
    );
    if (width === 320)
      await page.screenshot({
        path: `${OUT}/${(label ?? path).replace(/[^a-z0-9]+/gi, '_')}-${who}-320.png`,
      });
    await page.context().close();
  }
}

// ---- B. Keyboard -----------------------------------------------------------------------------
lines.push('\nKeyboard:');

/**
 * Tabs through the page and returns every reached element whose focus cannot be seen:
 * nothing about the element, its ::after outline or its 3 nearest boxes (rings drawn on
 * a wrapper with focus-within) looks different from when it is not focused.
 */
async function focusWithoutRing(page, presses) {
  // Fades (transitions) would hide the change for a moment: switch them off for the check
  await page.addStyleTag({ content: '*, *::after { transition: none !important; }' });
  const missing = [];
  for (let i = 0; i < presses; i += 1) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const look = () => {
        const parts = [];
        let node = el;
        for (let depth = 0; node && depth < 4; depth += 1, node = node.parentElement) {
          const s = getComputedStyle(node);
          const after = getComputedStyle(node, '::after');
          parts.push(
            s.outlineStyle,
            s.outlineWidth,
            s.outlineColor,
            s.boxShadow,
            s.borderColor,
            s.backgroundColor,
            s.textDecorationLine,
            after.boxShadow,
            after.outlineStyle,
          );
        }
        return parts.join('|');
      };
      const focused = look();
      el.blur();
      const unfocused = look();
      el.focus(); // keep the Tab order
      const name = (el.getAttribute('aria-label') || el.textContent || el.tagName)
        .trim()
        .slice(0, 40);
      return {
        ring: focused !== unfocused,
        name: `${el.tagName.toLowerCase()} "${name}"`,
        debug: focused === unfocused ? focused.slice(0, 600) : '',
      };
    });
    if (info && !info.ring) {
      missing.push(info.name);
      if (process.env.DEBUG_FOCUS) console.log('DEBUG', info.name, info.debug);
    }
  }
  return [...new Set(missing)];
}

for (const [who, path] of [
  ['guest', '/products'],
  ['guest', '/home'],
  ['customer', '/cart'],
  ['admin', '/admin'],
  ['admin', '/admin/pages/about'],
]) {
  for (const width of [360, 1280]) {
    const page = await newPage(width, who);
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    // Skip link: the first Tab shows it, Enter moves to the main content
    await page.keyboard.press('Tab');
    const skip = await page.evaluate(() => {
      const el = document.activeElement;
      const box = el?.getBoundingClientRect();
      return {
        text: el?.textContent?.trim(),
        shown: Boolean(box && box.width > 1 && box.height > 1 && box.top >= 0),
      };
    });
    if (skip.text !== 'Skip to main content' || !skip.shown)
      problem(`${width} ${who} ${path}: first Tab is not a visible "Skip to main content"`);
    await page.keyboard.press('Enter');
    const inMain = await page.evaluate(() =>
      Boolean(document.activeElement?.closest('#main-content, main')),
    );
    if (!inMain) problem(`${width} ${who} ${path}: skip link does not move to the main content`);

    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    const missing = await focusWithoutRing(page, 30);
    if (missing.length)
      problem(`${width} ${who} ${path}: no visible focus on ${missing.join(', ')}`);
    else lines.push(`  ${width} ${who} ${path}: skip link OK, focus ring on 30 Tab stops`);
    await page.context().close();
  }
}

// Drawers: open from the keyboard, focus inside, Esc closes, focus back on the button
for (const [who, path, name] of [
  ['guest', '/products', 'Open menu'],
  ['admin', '/admin', 'Open admin menu'],
]) {
  const page = await newPage(360, who);
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const button = page.getByRole('button', { name, exact: true });
  await button.focus();
  await page.keyboard.press('Enter');
  await page.locator('dialog[open]').waitFor();
  const inside = await page.evaluate(() =>
    Boolean(document.activeElement?.closest('dialog[open]')),
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const closed = (await page.locator('dialog[open]').count()) === 0;
  const back = await button.evaluate((el) => el === document.activeElement);
  if (!inside || !closed || !back)
    problem(
      `360 ${who} "${name}": focus inside=${inside}, Esc closes=${closed}, focus back=${back}`,
    );
  else lines.push(`  360 ${who} "${name}": focus moves in, Esc closes, focus returns`);
  await page.context().close();
}

// ---- C. Text spacing (WCAG 1.4.12) -------------------------------------------------------------
lines.push('\nText spacing (line 1.5, paragraphs 2em, letters 0.12em, words 0.16em):');
const SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
  word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }`;
for (const [who, path] of [
  ['guest', '/products'],
  ['guest', '/home'],
  ['guest', '/products/acetone'],
  ['customer', '/cart'],
  ['customer', '/account/orders'],
  ['customer', '/account/addresses'],
  ['admin', '/admin/orders'],
  ['admin', '/admin/products/new'],
  ['admin', '/admin/site'],
  ['admin', '/admin/pages/about'],
  ['admin', '/admin/blog/new'],
]) {
  for (const width of [320, 1280]) {
    const page = await newPage(width, who);
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: SPACING });
    await page.waitForTimeout(150);
    const overflow = await sideways(page);
    if (overflow > 0) {
      const culprits = await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.width && box.right > window.innerWidth + 0.5 && !el.closest('.sr-only');
          })
          .filter(
            (el) =>
              ![...el.children].some(
                (c) => c.getBoundingClientRect().right > window.innerWidth + 0.5,
              ),
          )
          .slice(0, 4)
          .map(
            (el) =>
              `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 3).join('.')} "${el.textContent.trim().slice(0, 30)}"`,
          ),
      );
      problem(
        `${width} ${who} ${path}: ${overflow}px sideways scroll with wider text spacing: ${culprits.join(' ; ')}`,
      );
      await page.screenshot({
        path: `${OUT}/spacing-${path.replace(/[^a-z0-9]+/gi, '_')}-${width}.png`,
        fullPage: true,
      });
    } else lines.push(`  ${width} ${who} ${path}: fits`);
    await page.context().close();
  }
}

await browser.close();
finishAudit(lines, issues, errors);
