// axe (WCAG 2.1 AA + best practice) + sideways-scroll audit of the Phase 6 pages
// (cart, checkout, account area, order request, address book, password + email links)
// at 320 / 360 / 768 / 1024 / 1280.
import {
  API,
  BASE,
  axeSource,
  finishAudit,
  launchAuditBrowser,
  outbox,
  shotsDir,
  AUDIT_WIDTHS,
  AXE_TAGS,
} from '../lib/config.mjs';
const OUT = shotsDir('audit-cart-account');
const browser = await launchAuditBrowser();

// ---- One customer with a confirmed email, an address, an order request and a cart ----
const setup = await browser.newContext();
const email = `audit.${Date.now()}@example.com`;
const ok = async (res) => {
  if (!res.ok()) throw new Error(`${res.url()} ${res.status()} ${await res.text()}`);
  return (await res.json()).data;
};
await ok(
  await setup.request.post(`${API}/auth/register`, {
    data: {
      name: 'Anil Deshmukh',
      email,
      phone: '9876501234',
      companyName: 'Deshmukh Coatings LLP',
      password: 'AuditPass2026',
      confirmPassword: 'AuditPass2026',
    },
  }),
);
await new Promise((r) => setTimeout(r, 500));
const verifyUrl = outbox()
  .findLast((m) => m.to === email && m.subject.startsWith('Confirm'))
  ?.text.match(/https?:\/\/\S+/)[0];
await ok(
  await setup.request.post(`${API}/auth/verify-email`, {
    data: { token: new URL(verifyUrl).searchParams.get('token') },
  }),
);
await ok(
  await setup.request.post(`${API}/account/addresses`, {
    data: {
      label: 'Plant',
      contactName: 'Anil Deshmukh',
      phone: '9876501234',
      line1: 'Gat No. 112, Chakan Industrial Area',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '410501',
    },
  }),
);
const addresses = await ok(await setup.request.get(`${API}/account/addresses`));
const { product } = await ok(await setup.request.get(`${API}/catalogue/products/acetone`));
const [priced, quote] = product.variants;
await ok(
  await setup.request.post(`${API}/cart/items`, { data: { variantId: priced.id, quantity: 2 } }),
);
await ok(
  await setup.request.post(`${API}/cart/items`, { data: { variantId: quote.id, quantity: 1 } }),
);
const order = await ok(
  await setup.request.post(`${API}/orders`, {
    data: {
      addressId: (addresses.items ?? addresses.addresses ?? addresses)[0].id,
      customerNote: 'Need the COA.',
    },
  }),
);
await ok(
  await setup.request.post(`${API}/cart/items`, { data: { variantId: priced.id, quantity: 4 } }),
);
await ok(
  await setup.request.post(`${API}/cart/items`, { data: { variantId: quote.id, quantity: 2 } }),
);
const customerState = await setup.storageState();
await setup.close();
const orderPath = `/account/orders/${(order.order ?? order).orderNumber}`;

const dialogOpen = (name) => async (p) => {
  await p.getByRole('button', { name }).first().click();
  await p.locator('dialog[open]').waitFor();
};
const PAGES = [
  ['/cart'],
  ['/checkout'],
  ['/account'],
  ['/account/orders'],
  ['/account/orders?status=DELIVERED'],
  [orderPath],
  [orderPath, 'cancel-modal', dialogOpen('Cancel request')],
  ['/account/addresses'],
  ['/account/addresses', 'address-modal', dialogOpen('Add an address')],
  ['/account', 'profile-modal', dialogOpen('Edit')],
  ['/products/acetone'],
  ['/forgot-password', null, null, 'guest'],
  ['/reset-password?token=bad', null, null, 'guest'],
  ['/verify-email?token=bad', null, null, 'guest'],
];
const lines = [];
const errors = [];
let issues = 0;
for (const width of AUDIT_WIDTHS) {
  const contexts = {
    customer: await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
      storageState: customerState,
    }),
    guest: await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' }),
  };
  for (const [path, label, action, who = 'customer'] of PAGES) {
    const page = await contexts[who].newPage();
    page.on('pageerror', (e) => errors.push(`${width} ${path} ${e.message}`));
    page.on(
      'console',
      (m) =>
        m.type() === 'error' &&
        !/status of (400|404)/.test(m.text()) &&
        errors.push(`${width} ${path} ${m.text()}`),
    );
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor({ state: 'attached' });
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
    issues += v.length + (overflow > 0 ? 1 : 0) + (h1 === 1 ? 0 : 1);
    lines.push(
      `${String(width).padStart(4)}px ${(path + (label ? ` [${label}]` : '')).padEnd(52)} overflowX=${overflow} h1=${h1} axe=${v.length ? '\n      ' + v.join('\n      ') : 'clean'}`,
    );
    if (width === 360 || width === 768) {
      await page.screenshot({
        path: `${OUT}/audit${path.replace(/[/?=]/g, '_')}${label ? '-' + label : ''}-${width}.png`,
        fullPage: !label,
      });
    }
    await page.close();
  }
  await contexts.customer.close();
  await contexts.guest.close();
}
await browser.close();
finishAudit(lines, issues, errors);
