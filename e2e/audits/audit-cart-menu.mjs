// axe + sideways-scroll + header-fit audit for the cart panel and the policy menu links,
// as a visitor and as a customer with a cart, at 320 / 360 / 768 / 1024 / 1280. Test data only.
import {
  API,
  BASE,
  axeSource,
  finishAudit,
  launchAuditBrowser,
  shotsDir,
  AUDIT_WIDTHS,
  AXE_TAGS,
} from '../lib/config.mjs';
const OUT = shotsDir('audit-cart-menu');
const browser = await launchAuditBrowser();
const ok = async (res) => {
  if (!res.ok()) throw new Error(`${res.url()} ${res.status()} ${await res.text()}`);
  return (await res.json()).data;
};

const setup = await browser.newContext();
const email = `bag.${Date.now()}@example.com`;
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
const { product } = await ok(await setup.request.get(`${API}/catalogue/products/acetone`));
const [priced, quote] = product.variants;
await ok(
  await setup.request.post(`${API}/cart/items`, { data: { variantId: priced.id, quantity: 4 } }),
);
await ok(
  await setup.request.post(`${API}/cart/items`, { data: { variantId: quote.id, quantity: 1 } }),
);
const customer = await setup.storageState();
await setup.close();

const issues = [];
async function audit(p, label) {
  await p.addScriptTag({ content: axeSource });
  const v = await p.evaluate(
    async (tags) =>
      (
        await axe.run(document, {
          runOnly: tags,
        })
      ).violations.map((x) => `${x.id}(${x.nodes.length})`),
    AXE_TAGS,
  );
  const sideways = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (v.length) issues.push(`${label}: axe ${v.join(', ')}`);
  if (sideways) issues.push(`${label}: sideways scroll`);
}

for (const w of AUDIT_WIDTHS) {
  for (const who of ['visitor', 'customer']) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: 900 },
      reducedMotion: 'reduce',
      ...(who === 'customer' ? { storageState: customer } : {}),
    });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/products/acetone`, { waitUntil: 'networkidle' });
    // Header must fit on one line: nothing in it may be clipped or wrap.
    const fit = await p.evaluate(() => {
      const bar = document.querySelector('header > div');
      return bar.scrollWidth <= bar.clientWidth + 1 && bar.getBoundingClientRect().height <= 73;
    });
    if (!fit) issues.push(`${w} ${who}: header does not fit`);
    await audit(p, `${w} ${who} product`);
    await p.screenshot({
      path: `${OUT}/header-${who}-${w}.png`,
      clip: { x: 0, y: 0, width: w, height: 140 },
    });
    if (who === 'customer') {
      await p
        .locator('header')
        .getByRole('button', { name: /^Cart, / })
        .filter({ visible: true })
        .first()
        .click();
      const panel = p.getByRole('dialog', { name: 'Your cart' });
      await panel.getByText('Subtotal of priced items').waitFor();
      await audit(p, `${w} customer panel`);
      await p.screenshot({ path: `${OUT}/panel-${w}.png` });
    }
    await ctx.close();
  }
}
await browser.close();
finishAudit(issues, issues.length);
