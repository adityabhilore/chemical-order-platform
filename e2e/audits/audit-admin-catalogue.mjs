// axe (WCAG 2.1 AA + best practice) + sideways-scroll audit of the Phase 4 admin screens.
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
const OUT = shotsDir('audit-admin-catalogue');
const browser = await launchAuditBrowser();
const ctxA = await browser.newContext();
await ctxA.request.post(`${BASE}/api/v1/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
const productId = (await (await ctxA.request.get(`${BASE}/api/v1/admin/products`)).json()).data
  .items[0].id;
await ctxA.close();

const PAGES = [
  ['/admin/products'],
  ['/admin/products/new'],
  [`/admin/products/${productId}`],
  [
    `/admin/products/${productId}`,
    'variant-dialog',
    async (p) =>
      p
        .getByRole('button', { name: /^Edit variant/ })
        .first()
        .click(),
  ],
  [
    `/admin/products/${productId}`,
    'offer-dialog',
    async (p) =>
      p
        .getByRole('button', { name: /^Add offer/ })
        .first()
        .click(),
  ],
  [
    `/admin/products/${productId}`,
    'doc-dialog',
    async (p) => p.getByRole('button', { name: 'Upload PDF' }).click(),
  ],
  ['/admin/categories'],
  [
    '/admin/categories',
    'edit-dialog',
    async (p) => p.getByRole('button', { name: 'Edit Acids' }).click(),
  ],
  ['/admin/brands'],
  ['/admin/manufacturers'],
  ['/admin/grades'],
  ['/admin/suppliers'],
  [
    '/admin/suppliers',
    'add-dialog',
    async (p) => p.getByRole('button', { name: 'Add supplier' }).first().click(),
  ],
  ['/admin/sellers'],
  ['/admin/products/00000000-0000-7000-8000-000000000000', 'not-found'],
];
const SHOT = new Set(['/admin/products', '/admin/categories', '/admin/suppliers']);
const lines = [];
const errors = [];
let issues = 0;
for (const width of AUDIT_WIDTHS) {
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
  });
  await ctx.request.post(`${BASE}/api/v1/auth/login`, {
    data: { email: ADMIN.email, password: ADMIN.password },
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
  for (const [path, label, action] of PAGES) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor();
    if (action) {
      await action(page);
      await page.locator('dialog[open]').waitFor();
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
      `${String(width).padStart(4)}px ${(path.replace(productId, ':id') + (label ? ` [${label}]` : '')).padEnd(46)} overflowX=${overflow} h1=${h1} axe=${v.length ? '\n      ' + v.join('\n      ') : 'clean'}`,
    );
    if (
      (SHOT.has(path) && !label && (width === 360 || width === 1280)) ||
      (label === 'variant-dialog' && width === 360)
    ) {
      await page.screenshot({
        path: `${OUT}/${path.replace(/\//g, '_').replace(productId, 'id')}${label ? '-' + label : ''}-${width}.png`,
        fullPage: !label,
      });
    }
  }
  if (width === 360) {
    await page.goto(`${BASE}/admin/products/${productId}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${OUT}/product-edit-360.png`, fullPage: true });
  }
  await ctx.close();
}
await browser.close();
finishAudit(lines, issues, errors);
