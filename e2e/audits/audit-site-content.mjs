// axe (WCAG 2.1 AA + best practice) + sideways-scroll audit of the Phase 8 pages
// at 320 / 360 / 768 / 1024 / 1280. Needs an order request in the test DB (the runner runs admin-orders-flow first).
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
const OUT = shotsDir('audit-site-content');
const browser = await launchAuditBrowser();

const login = await browser.newContext();
await login.request.post(`${BASE}/api/v1/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
const enq = await (await login.request.get(`${BASE}/api/v1/admin/enquiries?pageSize=1`)).json();
const posts = await (await login.request.get(`${BASE}/api/v1/admin/blog?pageSize=1`)).json();
const prods = await (
  await login.request.get(`${BASE}/api/v1/catalogue/products?pageSize=1`)
).json();
const E = enq.data.items[0].id;
const P = posts.data.items[0];
const PR = prods.data.items[0].slug;
const state = await login.storageState();
await login.close();
const open = (name) => async (p) => {
  await p.getByRole('button', { name }).first().click();
  await p.locator('dialog[open]').waitFor();
};
const PAGES = [
  ['/home'],
  ['/blog'],
  [`/blog/${P.slug}`],
  ['/blog?tag=nothing'],
  ['/contact'],
  [
    '/contact',
    'contact-errors',
    async (p) => {
      await p.getByRole('button', { name: 'Send message' }).click();
      await p.waitForTimeout(200);
    },
  ],
  ['/about'],
  ['/terms'],
  [`/products/${PR}`],
  [`/products/${PR}`, 'product-enquiry', open('Ask about this product')],
  ['/login'],
  ['/admin'],
  ['/admin/site'],
  ['/admin/pages'],
  ['/admin/pages/about'],
  [
    '/admin/pages/about',
    'page-link-box',
    async (p) => {
      await p.getByRole('textbox', { name: /^Page text/ }).click();
      await p.getByRole('button', { name: 'Link', exact: true }).click();
      await p.getByRole('group', { name: 'Link' }).waitFor();
    },
  ],
  ['/privacy-policy'],
  ['/admin/blog'],
  [`/admin/blog/${P.id}`],
  ['/admin/blog/new'],
  ['/admin/enquiries'],
  [`/admin/enquiries/${E}`],
  ['/admin/notifications'],
];
const lines = [];
const errors = [];
let issues = 0;
for (const width of AUDIT_WIDTHS) {
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
    storageState: state,
  });
  for (const [path, label, action] of PAGES) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${width} ${path} ${e.message}`));
    page.on(
      'console',
      (m) =>
        m.type() === 'error' &&
        !/status of (404)/.test(m.text()) &&
        errors.push(`${width} ${path} ${m.text()}`),
    );
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor({ state: 'attached' });
    if (action) {
      await action(page);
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
    issues += v.length + (overflow > 0 ? 1 : 0) + (h1 === 1 ? 0 : 1);
    lines.push(
      `${String(width).padStart(4)}px ${(path + (label ? ` [${label}]` : '')).padEnd(48)} overflowX=${overflow} h1=${h1} axe=${v.length ? '\n      ' + v.join('\n      ') : 'clean'}`,
    );
    if (width === 360 || width === 1280)
      await page.screenshot({
        path: `${OUT}/audit-${(label ?? path).replace(/[^a-z0-9]+/gi, '_')}-${width}.png`,
        fullPage: !label,
      });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
finishAudit(lines, issues, errors);
