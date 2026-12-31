// axe (WCAG 2.1 AA + best practice) + sideways-scroll audit: Phase 5 public pages and the
// restyled admin shell (light sidebar), at 320 / 360 / 768 / 1024 / 1280.
import {
  ADMIN,
  BASE,
  axeSource,
  finishAudit,
  launchAuditBrowser,
  shotsDir,
  AUDIT_WIDTHS,
  AXE_TAGS,
} from '../lib/config.mjs';
const OUT = shotsDir('audit-public-catalogue');
const browser = await launchAuditBrowser();

const PAGES = [
  ['/home'],
  ['/products'],
  ['/products?category=solvents&price=shown'],
  ['/products?q=zzzz'],
  [
    '/products',
    'filters-drawer',
    async (p, w) => {
      if (w < 1024) {
        await p.getByRole('button', { name: /^Filters/ }).click();
        await p.locator('dialog[open]').waitFor();
      }
    },
  ],
  ['/products/acetone'],
  ['/products/toluene'],
  ['/products/no-such-thing'],
  ['/admin/products', null, null, true],
  ['/admin/categories', null, null, true],
  ['/admin', null, null, true],
  ['/admin/orders', null, null, true],
  [
    '/admin/products',
    'menu-drawer',
    async (p, w) => {
      if (w < 1024) {
        await p
          .getByRole('button', { name: /open menu|menu/i })
          .first()
          .click();
        await p.locator('dialog[open]').waitFor();
      }
    },
    true,
  ],
];
const lines = [];
const errors = [];
let issues = 0;
for (const width of AUDIT_WIDTHS) {
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${width} ${page.url()} ${e.message}`));
  page.on(
    'console',
    (m) =>
      m.type() === 'error' &&
      !/status of 404/.test(m.text()) &&
      errors.push(`${width} ${page.url()} ${m.text()}`),
  );
  let loggedIn = false;
  for (const [path, label, action, admin] of PAGES) {
    if (admin && !loggedIn) {
      await ctx.request.post(`${BASE}/api/v1/auth/login`, {
        data: { email: ADMIN.email, password: ADMIN.password },
      });
      loggedIn = true;
    }
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor();
    if (action) {
      await action(page, width);
      await page.waitForTimeout(300);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    const h1 = await page.locator('h1').count();
    await page.addScriptTag({ content: axeSource });
    const v = await page.evaluate(
      async (tags) =>
        (
          await window.axe.run(document, {
            runOnly: tags,
          })
        ).violations.map(
          (x) =>
            `${x.impact} ${x.id} (${x.nodes.length}): ${x.nodes
              .slice(0, 3)
              .map((n) => n.target.join(' '))
              .join(' | ')}`,
        ),
      AXE_TAGS,
    );
    issues += v.length + (overflow > 0 ? 1 : 0);
    lines.push(
      `${String(width).padStart(4)}px ${(path + (label ? ` [${label}]` : '')).padEnd(46)} overflowX=${overflow} h1=${h1} axe=${v.length ? '\n      ' + v.join('\n      ') : 'clean'}`,
    );
    if (
      admin &&
      (width === 1280 || width === 360) &&
      (path === '/admin/products' || path === '/admin')
    ) {
      await page.screenshot({
        path: `${OUT}/admin${path.replace(/\//g, '_')}${label ? '-' + label : ''}-${width}.png`,
      });
    }
    if (
      !admin &&
      width === 768 &&
      (path === '/products' || path === '/products/acetone') &&
      !label
    ) {
      await page.screenshot({
        path: `${OUT}/public${path.replace(/\//g, '_')}-768.png`,
        fullPage: true,
      });
    }
  }
  await ctx.close();
}

// Filter change keeps the scroll position
const ctx = await browser.newContext({ viewport: { width: 1280, height: 700 } });
const page = await ctx.newPage();
await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
await page.evaluate(() => window.scrollTo(0, 250));
const before = await page.evaluate(() => window.scrollY);
await page.locator('aside').getByRole('radio', { name: 'In stock' }).check();
await page.waitForURL(/availability=IN_STOCK/);
await page.waitForTimeout(400);
const after = await page.evaluate(() => window.scrollY);
lines.push(
  `\nscroll kept on filter change: ${before === after ? 'PASS' : 'FAIL'} (${before} -> ${after})`,
);
if (before !== after) issues += 1;
await browser.close();
finishAudit(lines, issues, errors);
