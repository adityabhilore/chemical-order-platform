// Phase 7 browser flow: dashboard, order requests (prices, status, notes), customers
// (block / unblock), notification log (send a failed email again). Test data only.
import { ADMIN, API, BASE, finish, launchBrowser, outbox, shotsDir } from '../lib/config.mjs';

const OUT = shotsDir('admin-orders-flow');
const results = [];
const check = (name, ok, extra = '') =>
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` (${extra})` : ''}`);
const visible = (locator, timeout = 5000) =>
  locator
    .first()
    .waitFor({ timeout })
    .then(
      () => true,
      () => false,
    );
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await launchBrowser();

// ---- A customer (email bounces once for order emails) with a request: 4 × ₹1500 + 1 drum on quote
const custCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const email = `ravi.bounce.${Date.now()}@example.com`;
const ok = async (res) => {
  if (!res.ok()) throw new Error(`${res.url()} ${res.status()} ${await res.text()}`);
  return (await res.json()).data;
};
await ok(
  await custCtx.request.post(`${API}/auth/register`, {
    data: {
      name: 'Ravi Kulkarni',
      email,
      phone: '9890011223',
      companyName: 'Kulkarni Pharma Pvt Ltd',
      password: 'RaviPass2026',
      confirmPassword: 'RaviPass2026',
    },
  }),
);
await wait(500);
const verify = outbox()
  .findLast((m) => m.to === email && m.subject.startsWith('Confirm'))
  .text.match(/https?:\/\/\S+/)[0];
await ok(
  await custCtx.request.post(`${API}/auth/verify-email`, {
    data: { token: new URL(verify).searchParams.get('token') },
  }),
);
const { address } = await ok(
  await custCtx.request.post(`${API}/account/addresses`, {
    data: {
      label: 'Unit 2',
      contactName: 'Ravi Kulkarni',
      phone: '9890011223',
      line1: 'Plot 44, Waluj MIDC',
      city: 'Chhatrapati Sambhajinagar',
      state: 'Maharashtra',
      pincode: '431136',
    },
  }),
);
const { product } = await ok(await custCtx.request.get(`${API}/catalogue/products/acetone`));
const [priced, quote] = product.variants;
await ok(
  await custCtx.request.post(`${API}/cart/items`, { data: { variantId: priced.id, quantity: 4 } }),
);
await ok(
  await custCtx.request.post(`${API}/cart/items`, { data: { variantId: quote.id, quantity: 1 } }),
);
const { order } = await ok(
  await custCtx.request.post(`${API}/orders`, {
    data: { addressId: address.id, customerNote: 'Need COA with every batch.' },
  }),
);
const N = order.orderNumber;
await wait(800);

// ---- Admin --------------------------------------------------------------------------------
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
});
await ctx.request.post(`${API}/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
page.on(
  'console',
  (m) => m.type() === 'error' && !/status of (400|404|409)/.test(m.text()) && errors.push(m.text()),
);
const dialog = () => page.locator('dialog[open]');

// Dashboard
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
check(
  'dashboard: heading',
  await visible(page.getByRole('heading', { name: 'Dashboard', level: 1 })),
);
check(
  'dashboard: no "Soon" on phase 7 menu items',
  (await page.getByRole('navigation').first().getByText('Soon').count()) <= 2,
  'blog + enquiries only',
);
const pendingTile = page.getByRole('link', { name: /Pending requests/ });
check(
  'dashboard: pending tile counts from DB',
  /Pending requests\s*\d+/.test((await pendingTile.innerText()).replace(/\n/g, ' ')),
);
check(
  'dashboard: needs-prices tile',
  await visible(page.getByRole('link', { name: /Need prices/ })),
);
check(
  'dashboard: failed email tile shows 1+',
  !/Failed emails\s*0\b/.test(
    (await page.getByRole('link', { name: /Failed emails/ }).innerText()).replace(/\n/g, ' '),
  ),
);
check('dashboard: chart drawn', (await page.locator('.recharts-bar-rectangle').count()) > 0);
check(
  'dashboard: chart has a table for screen readers',
  (await page.locator('table.sr-only tbody tr').count()) === 30,
);
check(
  'dashboard: oldest pending lists the request',
  await visible(page.getByRole('link', { name: new RegExp(N) })),
);
check(
  'dashboard: top products Acetone',
  await visible(page.getByRole('link', { name: 'Acetone' })),
);
await page.screenshot({ path: `${OUT}/dashboard-1280.png`, fullPage: true });
await page.getByRole('link', { name: /Need prices/ }).click();
await page.waitForURL(/\/admin\/orders\?pricing=needs-price/);
check(
  'orders: filter from tile applied',
  (await page.getByRole('combobox', { name: 'Prices' }).inputValue()) === 'needs-price',
);

// List
await page.getByRole('searchbox', { name: 'Search' }).fill('kulkarni');
await wait(700);
check(
  'orders: search by company',
  (await visible(page.getByRole('link', { name: N }))) &&
    (await page.locator('tbody tr').count()) === 1,
);
await page.screenshot({ path: `${OUT}/orders-1280.png`, fullPage: true });
await page.getByRole('link', { name: N }).click();
await page.waitForURL(new RegExp(`/admin/orders/${N}$`));

// Detail
check(
  'detail: private source shown',
  await visible(page.getByText('Partner company').or(page.getByText('Other company'))),
);
check('detail: needs-price alert', await visible(page.getByText('Some lines need a price')));
check('detail: customer note', await visible(page.getByText('Need COA with every batch.')));
check(
  'detail: failed customer email listed',
  await visible(page.getByText('Mailbox unavailable (test bounce)')),
);

// Prices
await page.getByRole('button', { name: 'Edit prices' }).click();
const drumPrice = dialog().getByLabel(/Price per pack \(₹\) for Acetone, 200 L/);
await drumPrice.fill('0');
await dialog().getByRole('button', { name: 'Save prices' }).click();
check('prices: ₹0 refused inline', await visible(dialog().getByText(/Enter more than ₹0/)));
await drumPrice.fill('18500');
check('prices: live preview', await visible(dialog().getByText('₹24,500.00')));
await dialog().getByRole('button', { name: 'Save prices' }).click();
check('prices: saved toast', await visible(page.getByText('Prices saved: 1 line changed.')));
check(
  'prices: subtotal recalculated',
  await visible(page.locator('tfoot').getByText('₹24,500.00')),
);
check('prices: alert gone', !(await page.getByText('Some lines need a price').isVisible()));
check('prices: change logged', await visible(page.getByText('Request a Quote → ₹18,500.00')));

// Status
await page.getByRole('button', { name: 'Change status' }).click();
await dialog().getByRole('button', { name: 'Change status' }).click();
check('status: must choose', await visible(dialog().getByText('Choose the new status')));
await dialog()
  .getByRole('combobox', { name: /New status/ })
  .selectOption('CONFIRMED');
await dialog()
  .getByLabel(/Note for the team/)
  .fill('Partner confirmed stock');
await dialog().getByRole('button', { name: 'Change status' }).click();
check(
  'status: toast says no email',
  await visible(page.getByText('Status changed to Confirmed. The customer was not emailed.')),
);
check(
  'status: badge + history note',
  (await visible(page.locator('h1').getByText('Confirmed'))) &&
    (await visible(page.getByText('Partner confirmed stock'))),
);
await page.getByRole('button', { name: 'Change status' }).click();
await dialog()
  .getByRole('combobox', { name: /New status/ })
  .selectOption('CANCELLED');
check(
  'status: cancel reason field appears',
  await visible(dialog().getByLabel(/Reason shown to the customer/)),
);
await dialog()
  .getByLabel(/Reason shown to the customer/)
  .fill('Drum size not available this month');
await dialog().getByRole('button', { name: 'Change status' }).click();
check(
  'status: cancelled, prices locked',
  (await visible(
    page.getByText('Reason shown to the customer: Drum size not available this month'),
  )) && (await page.getByRole('button', { name: 'Edit prices' }).isDisabled()),
);
await page.getByRole('button', { name: 'Change status' }).click();
await dialog()
  .getByRole('combobox', { name: /New status/ })
  .selectOption('PROCESSING');
await dialog().getByRole('button', { name: 'Change status' }).click();
check(
  'status: free choice back to Processing',
  await visible(page.locator('h1').getByText('Processing')),
);

// Team notes
// The notes form reloads after a status change: type again until "Save notes" is enabled
const saveNotes = page.getByRole('button', { name: 'Save notes' });
for (let attempt = 0; attempt < 5 && !(await saveNotes.isEnabled()); attempt += 1) {
  await page.getByLabel('Notes', { exact: true }).fill('TEAM-ONLY: dispatch from Pune warehouse');
  await wait(300);
}
await saveNotes.click();
check('notes: saved', await visible(page.getByText('Team notes saved.')));

// Retry the failed customer email
await page
  .getByRole('button', { name: /Send again/ })
  .first()
  .click();
check('emails: sent again', await visible(page.getByText(`Email sent to ${email}.`)));
check(
  'order: every item column fits at 1280 px, "Line total" included',
  await page
    .getByRole('table', { name: 'Items in this request' })
    .evaluate((table) => table.parentElement.scrollWidth <= table.parentElement.clientWidth),
);
await page.screenshot({ path: `${OUT}/order-detail-1280.png`, fullPage: true });

// Customer sees prices and status, not the team notes
const custPage = await custCtx.newPage();
await custPage.goto(`${BASE}/account/orders/${N}`, { waitUntil: 'networkidle' });
check('customer: sees Processing', await visible(custPage.locator('h1').getByText('Processing')));
check('customer: sees the new total', await visible(custPage.getByText('₹24,500.00')));
check('customer: no quote line left', (await custPage.getByText('Request a Quote').count()) === 0);
check(
  'customer: team notes and history notes hidden',
  !(await custPage.content()).includes('TEAM-ONLY') &&
    !(await custPage.content()).includes('Partner confirmed'),
);

// Customers: search, detail, block, unblock
await page.goto(`${BASE}/admin/customers`, { waitUntil: 'networkidle' });
await page.getByRole('searchbox', { name: 'Search' }).fill('kulkarni');
await wait(700);
await page.getByRole('link', { name: 'Kulkarni Pharma Pvt Ltd' }).click();
check(
  'customer page: details',
  (await visible(page.getByText(email))) && (await visible(page.getByText('Plot 44, Waluj MIDC'))),
);
check(
  'customer page: latest requests',
  await visible(page.getByRole('link', { name: new RegExp(N) })),
);
await page.getByRole('button', { name: 'Block account' }).click();
await dialog().getByRole('button', { name: 'Block account' }).click();
check(
  'block: toast + badge',
  (await visible(page.getByText('Account blocked.'))) &&
    (await visible(page.locator('h1').getByText('Blocked'))),
);
await custPage.goto(`${BASE}/account/orders`, { waitUntil: 'networkidle' });
check('block: customer is shut out', !(await visible(custPage.getByText(N), 2500)));
await page.getByRole('button', { name: 'Unblock account' }).click();
await dialog().getByRole('button', { name: 'Unblock' }).click();
check(
  'unblock: active again',
  (await visible(page.getByText('Account unblocked.'))) &&
    (await visible(page.locator('h1').getByText('Active'))),
);
await page.screenshot({ path: `${OUT}/customer-1280.png`, fullPage: true });

// Notification log
await page.goto(`${BASE}/admin/notifications?status=FAILED`, { waitUntil: 'networkidle' });
check(
  'log: failed filter from URL',
  (await page.getByRole('combobox', { name: 'Result' }).inputValue()) === 'FAILED',
);
await page.goto(`${BASE}/admin/notifications?q=${N}`, { waitUntil: 'networkidle' });
check('log: search by request number', (await page.locator('tbody tr').count()) >= 2);
check(
  'log: resent email shows Sent, 2 attempts',
  await visible(page.locator('tbody tr').filter({ hasText: email }).getByText('2 attempts')),
);
await page.screenshot({ path: `${OUT}/notifications-1280.png`, fullPage: true });

// Phone
await page.setViewportSize({ width: 360, height: 780 });
for (const path of ['/admin', `/admin/orders/${N}`, '/admin/customers', '/admin/notifications']) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`phone: ${path} no sideways scroll`, overflow === 0, String(overflow));
}
await page.screenshot({ path: `${OUT}/order-detail-360.png`, fullPage: true });
await page.goto(`${BASE}/admin/products`, { waitUntil: 'networkidle' });
const statusFilter = page.getByRole('combobox', { name: 'Status' });
check('phone: product filters start closed', !(await statusFilter.isVisible()));
await page.getByRole('button', { name: 'Filters' }).click();
await statusFilter.selectOption({ index: 1 });
await page.getByRole('button', { name: 'Hide filters (1)' }).click();
check(
  'phone: Filters button hides them again and shows how many are on',
  !(await statusFilter.isVisible()) &&
    (await page.getByRole('button', { name: 'Filters (1)' }).isVisible()),
);
const productCards = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
check(
  'phone: products are cards, not a wide table (D-075)',
  (await productCards.count()) > 0 &&
    (await productCards.first().getByRole('link').isVisible()) &&
    !(await page.getByRole('table', { name: 'Products' }).isVisible()),
);
await page.getByRole('button', { name: 'Filters (1)' }).click();
await statusFilter.selectOption('');
await page.getByRole('button', { name: 'Hide filters' }).click();
await page.waitForLoadState('networkidle');
await page.screenshot({ path: `${OUT}/products-360.png`, fullPage: true });
await productCards.filter({ hasText: 'Acetone' }).click();
await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}$/);
check(
  'phone: tapping a card opens the product',
  await visible(page.getByRole('heading', { level: 1, name: 'Acetone' })),
);
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/dashboard-360.png`, fullPage: true });

await browser.close();
finish(results, errors);
