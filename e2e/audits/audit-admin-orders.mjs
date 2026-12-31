// axe (WCAG 2.1 AA + best practice) + sideways-scroll audit of the Phase 7 admin pages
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
const OUT = shotsDir('audit-admin-orders');
const browser = await launchAuditBrowser();

const login = await browser.newContext();
await login.request.post(`${BASE}/api/v1/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
const orders = await (await login.request.get(`${BASE}/api/v1/admin/orders?pageSize=1`)).json();
const customers = await (
  await login.request.get(`${BASE}/api/v1/admin/customers?pageSize=1`)
).json();
const N = orders.data.items[0].orderNumber;
const C = customers.data.items[0].id;
const state = await login.storageState();
await login.close();

const open = (name) => async (p) => {
  await p.getByRole('button', { name }).first().click();
  await p.locator('dialog[open]').waitFor();
};
const PAGES = [
  ['/admin'],
  ['/admin/orders'],
  ['/admin/orders?q=zzzz-nothing'],
  [`/admin/orders/${N}`],
  [`/admin/orders/${N}`, 'status-modal', open('Change status')],
  [`/admin/orders/${N}`, 'prices-modal', open('Edit prices')],
  ['/admin/orders/ORQ-2026-999999'],
  ['/admin/customers'],
  [`/admin/customers/${C}`],
  [`/admin/customers/${C}`, 'block-confirm', open(/Block account|Unblock account/)],
  ['/admin/notifications'],
  ['/admin/notifications?status=FAILED'],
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
    if (label && (width === 360 || width === 1280))
      await page.screenshot({ path: `${OUT}/audit-${label}-${width}.png` });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
finishAudit(lines, issues, errors);
