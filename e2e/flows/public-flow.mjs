// Phase 5 browser flow: public catalogue, used like a real visitor (Edge, production build).
import { ADMIN, BASE, finish, launchBrowser, shotsDir } from '../lib/config.mjs';

const OUT = shotsDir('public-flow');
const results = [];
const check = (name, ok, extra = '') =>
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` (${extra})` : ''}`);
const SECRETS = ['SECRET', 'OTHER_COMPANY', 'OUR_COMPANY', '987.65', 'Partner', 'Our company'];
const noSecrets = async (page) => {
  const text = await page.locator('body').innerText();
  return SECRETS.filter((s) => text.includes(s));
};

const browser = await launchBrowser();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
page.on(
  'console',
  (m) => m.type() === 'error' && !/status of 404/.test(m.text()) && errors.push(m.text()),
);
const cards = () => page.locator('main article');
const waitCards = async (n) =>
  page
    .waitForFunction(
      (n) =>
        document.querySelectorAll('main article').length === n &&
        !document.querySelector('main ul[aria-busy="true"]'),
      n,
      { timeout: 5000 },
    )
    .then(
      () => true,
      () => false,
    );

// ---- Opening the website shows the home page (D-073) -----------------------------
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
check(
  'open website -> home page',
  new URL(page.url()).pathname === '/home' &&
    (await page.getByRole('heading', { level: 1 }).isVisible()),
  page.url(),
);
const mainNav = await page
  .getByRole('navigation', { name: 'Main' })
  .first()
  .getByRole('link')
  .allTextContents();
check(
  'navbar starts Home, Products',
  mainNav[0]?.trim() === 'Home' && mainNav[1]?.trim() === 'Products',
  mainNav.join(' | '),
);
check(
  'visitor sees the bag',
  await page.getByRole('banner').getByRole('link', { name: 'Your cart' }).first().isVisible(),
);

// ---- Home (the business page), reached from another page with the menu --------------
await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
await page
  .getByRole('navigation', { name: 'Main' })
  .first()
  .getByRole('link', { name: 'Home' })
  .click();
await page.waitForURL('**/home');
// The sections load after the page opens: wait for them before looking
await page.getByRole('heading', { name: 'Browse by category' }).waitFor({ timeout: 8000 });
await page.getByRole('heading', { name: 'Featured products' }).waitFor({ timeout: 8000 });
await page.waitForLoadState('networkidle');
check(
  'home: categories section',
  await page.getByRole('heading', { name: 'Browse by category' }).isVisible(),
);
check(
  'home: category with count',
  await page.getByRole('link', { name: /Solvents\s+2 products/ }).isVisible(),
);
check('home: empty category hidden', !(await page.getByText('Empty category').isVisible()));
check(
  'home: featured section',
  await page.getByRole('heading', { name: 'Featured products' }).isVisible(),
);
check(
  'home: featured card = Acetone only',
  (await cards().count()) === 1 && (await cards().first().innerText()).includes('Acetone'),
);
await page.screenshot({ path: `${OUT}/home-1280.png`, fullPage: true });
await page.getByRole('link', { name: /Solvents\s+2 products/ }).click();
await page.waitForURL(/category=solvents/);
check('home: category link filters list', await waitCards(2));

// ---- Catalogue list -------------------------------------------------------
await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
check('list: h1', (await page.locator('h1').innerText()) === 'All products');
check('list: 3 visible products (draft hidden)', await waitCards(3), String(await cards().count()));
check('list: draft not shown', !(await page.getByText('Methanol draft').isVisible()));
check('list: count text', await page.getByText('3 products').isVisible());
const leaks = await noSecrets(page);
check('list: no private data on page', leaks.length === 0, leaks.join(','));
const acetone = cards().filter({ hasText: 'Acetone' });
check('list: price from', (await acetone.innerText()).includes('From ₹1,500.00'));
check(
  'list: quote-only card',
  (await cards().filter({ hasText: 'Toluene' }).innerText()).includes('Request a Quote'),
);
check('list: in stock badge', (await acetone.innerText()).includes('In stock'));
await page.screenshot({ path: `${OUT}/list-1280.png`, fullPage: true });

await page.getByRole('searchbox', { name: 'Search products' }).fill('67-64-1');
await page.getByRole('button', { name: 'Search', exact: true }).click();
await page.waitForURL(/q=67-64-1/);
check('search: by CAS', await waitCards(1));
check(
  'few products: one result fills the row (D-075)',
  await cards()
    .first()
    .evaluate((card) => card.clientWidth > card.closest('section').clientWidth * 0.95),
);
await page.screenshot({ path: `${OUT}/list-one-1280.png` });
check(
  'search: chip',
  await page.getByRole('button', { name: 'Remove filter: Search: 67-64-1' }).isVisible(),
);
await page.getByRole('searchbox', { name: 'Search products' }).fill('propanone');
await page.getByRole('searchbox', { name: 'Search products' }).press('Enter');
await page.waitForURL(/q=propanone/);
check('search: by synonym', await waitCards(1));
await page.getByRole('button', { name: 'Remove filter: Search: propanone' }).click();
check('search: chip removed -> all', await waitCards(3));

await page
  .locator('aside')
  .getByRole('radio', { name: /^Solvents/ })
  .check();
await page.waitForURL(/category=solvents/);
check('filter: category', await waitCards(2));
check('filter: h1 is category', (await page.locator('h1').innerText()) === 'Solvents');
check(
  'filter: category description',
  await page.getByText('Organic solvents for laboratories').isVisible(),
);
check(
  'category description: formatting shown (bold, list, centred), script removed',
  (await page.locator('.rich-text strong', { hasText: 'laboratories' }).isVisible()) &&
    (await page.locator('.rich-text li', { hasText: 'High purity' }).isVisible()) &&
    (await page
      .locator('.rich-text p')
      .first()
      .evaluate((p) => getComputedStyle(p).textAlign)) === 'center' &&
    !(await page.evaluate(() => window.hacked)),
);
await page.locator('aside').getByRole('radio', { name: 'Request a Quote' }).check();
await page.waitForURL(/price=quote/);
check('filter: price quote (combined)', await waitCards(2)); // Acetone has a quote-only drum too
await page.locator('aside').getByRole('radio', { name: 'Price shown' }).check();
check('filter: price shown', await waitCards(1));
await page.locator('aside').getByRole('radio', { name: 'AR' }).check();
check('filter: grade', await waitCards(1));
check(
  'filter: chips (3)',
  (await page.locator('ul[aria-label="Active filters"] li').count()) === 4,
);
await page.screenshot({ path: `${OUT}/list-filtered-1280.png` });
await page.reload({ waitUntil: 'networkidle' });
check(
  'filter: kept after reload (URL)',
  (await waitCards(1)) &&
    (await page.locator('aside').getByRole('radio', { name: 'AR' }).isChecked()),
);
await page.getByRole('button', { name: 'Clear all' }).first().click();
check('filter: clear all', await waitCards(3));

await page.getByRole('combobox', { name: 'Sort by', exact: true }).selectOption('name-desc');
await page.waitForURL(/sort=name-desc/);
await page.waitForTimeout(300);
check('sort: Z-A', (await cards().first().innerText()).includes('Toluene'));

await page.goto(BASE + '/products?q=zzzz-nothing', { waitUntil: 'networkidle' });
check('empty: no products found', await page.getByText('No products found').isVisible());
// "Ask us for this product" (D-076)
await page.getByRole('button', { name: 'Ask us for this product' }).click();
const ask = page.getByRole('dialog', { name: 'Ask us for this product' });
check(
  'empty: ask dialog has the searched words',
  (await ask.getByLabel('Message').inputValue()).includes('"zzzz-nothing"'),
);
await ask.getByLabel('Your name').fill('Ravi Kumar');
await ask.getByLabel('Email').fill('ravi.ask@example.com');
await page.screenshot({ path: `${OUT}/ask-product-1280.png` });
await ask.getByRole('button', { name: 'Send message' }).click();
await ask.getByText('Thank you, we received your message').waitFor();
check('empty: request for a product sent', true);
await page.keyboard.press('Escape');
await ask.waitFor({ state: 'hidden' });
await page.getByRole('button', { name: 'Clear all filters' }).click();
check('empty: clear goes back', await waitCards(3));

// ---- Product page -----------------------------------------------------------
await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
await acetone.getByRole('link', { name: 'Acetone' }).click();
await page.waitForURL(/\/products\/acetone$/);
await page.locator('h1').waitFor();
check('detail: h1', (await page.locator('h1').innerText()) === 'Acetone');
check('detail: title', (await page.title()).startsWith('Acetone'));
check(
  'detail: breadcrumb category link',
  await page
    .getByRole('navigation', { name: /breadcrumb/i })
    .getByRole('link', { name: 'Solvents' })
    .isVisible(),
);
check('detail: CAS', await page.getByText('67-64-1').first().isVisible());
check(
  'detail: manufacturer + country',
  await page.getByText('Test Manufacturer Pvt Ltd, India').isVisible(),
);
check(
  'detail: synonyms',
  await page.getByText('Also known as: Propanone, Dimethyl ketone').isVisible(),
);
const rows = page.locator('#packs tbody tr');
check('detail: 2 variants', (await rows.count()) === 2);
check('detail: confirmed price', (await rows.nth(0).innerText()).includes('₹1,500.00'));
check('detail: pack label', (await rows.nth(0).innerText()).includes('2.5 L Glass bottle'));
check(
  'detail: min order + step',
  (await rows.nth(0).innerText()).includes('2 packs') &&
    (await rows.nth(0).innerText()).includes('in steps of 2'),
);
check('detail: quote variant', (await rows.nth(1).innerText()).includes('Request a Quote'));
// Price box at the top of the page (D-074)
const buyBox = page.getByRole('region', { name: 'Price and order' });
check(
  'price box: first pack chosen, with price and minimum order',
  (await buyBox.getByRole('radio', { name: /2\.5 L Glass bottle/ }).isChecked()) &&
    (await buyBox.innerText()).includes('Minimum order: 2 packs, in steps of 2') &&
    (await buyBox.innerText()).includes('₹1,500.00\n') &&
    (await buyBox.getByRole('link', { name: 'Log in to order' }).isVisible()),
);
await buyBox.getByText('200 L HDPE drum').click();
check(
  'price box: other pack -> Request a Quote, its own minimum',
  (await buyBox.getByRole('radio', { name: /200 L HDPE drum/ }).isChecked()) &&
    (await buyBox.innerText()).includes('Request a Quote') &&
    !(await buyBox.innerText()).includes('excluding taxes'),
);
check('detail: no-docs message', await page.getByText('No documents online yet').isVisible());
check('detail: description line breaks kept', await page.getByText('Line two.').isVisible());
const leaks2 = await noSecrets(page);
check('detail: no private data on page', leaks2.length === 0, leaks2.join(','));
check(
  'detail: visitors see "Log in to order" (Phase 6), no add button',
  (await page.getByRole('link', { name: 'Log in to order' }).count()) > 0 &&
    (await page.getByRole('button', { name: /^Add/ }).count()) === 0,
);
await page.screenshot({ path: `${OUT}/detail-1280.png`, fullPage: true });
await page.getByRole('heading', { name: 'More in Solvents' }).scrollIntoViewIfNeeded();
await page.getByRole('link', { name: 'Toluene' }).click();
await page.waitForURL(/\/products\/toluene$/);
check(
  'detail: related -> other product',
  await page
    .locator('h1', { hasText: 'Toluene' })
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    ),
);
check('detail: scrolled to top', (await page.evaluate(() => window.scrollY)) === 0);

// ---- Search in the header, from any page (D-074) ------------------------------
await page.goto(BASE + '/contact', { waitUntil: 'networkidle' });
const banner = page.getByRole('banner');
await banner.getByRole('button', { name: 'Search products' }).click();
const headerBox = banner.getByRole('searchbox', { name: 'Search the catalogue' });
check(
  'header search: opens with the cursor in the box',
  await headerBox.evaluate((input) => input === document.activeElement),
);
await page.keyboard.press('Escape');
check(
  'header search: Esc closes it, focus back on the button',
  (await headerBox.count()) === 0 &&
    (await banner
      .getByRole('button', { name: 'Search products' })
      .evaluate((button) => button === document.activeElement)),
);
await banner.getByRole('button', { name: 'Search products' }).click();
await headerBox.fill('108-88-3');
await headerBox.press('Enter');
await page.waitForURL(/\/products\?q=108-88-3$/);
check(
  'header search: finds by CAS number and closes',
  (await waitCards(1)) &&
    (await cards().first().innerText()).includes('Toluene') &&
    (await headerBox.count()) === 0,
);

await page.goto(BASE + '/products/methanol-draft', { waitUntil: 'networkidle' });
check(
  'detail: draft -> not available',
  await page.getByRole('heading', { name: 'This product is not available' }).isVisible(),
);
await page.goto(BASE + '/products/no-such-thing', { waitUntil: 'networkidle' });
check(
  'detail: unknown -> not available',
  await page.getByRole('heading', { name: 'This product is not available' }).isVisible(),
);
await page.getByRole('link', { name: 'Browse all products' }).click();
check('detail: 404 back to list', await waitCards(3));

// ---- Small laptop: the page links are in the header, not behind the menu button (D-075) --
await page.setViewportSize({ width: 1024, height: 768 });
check(
  '1024 px: page links visible, no menu button, brand name complete',
  (await page.getByRole('banner').getByRole('link', { name: 'Contact' }).isVisible()) &&
    !(await page.getByRole('button', { name: 'Open menu' }).isVisible()) &&
    (await page
      .getByRole('banner')
      .locator('.brand-wordmark')
      .first()
      .evaluate((name) => name.scrollWidth <= name.clientWidth)),
);
await page.screenshot({ path: `${OUT}/list-1024.png` });

// ---- Phone: filter drawer ----------------------------------------------------
await page.setViewportSize({ width: 360, height: 780 });
await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
check('phone: side panel hidden', !(await page.locator('aside').isVisible()));
const firstCardTop = (await cards().first().boundingBox()).y;
check('phone: products start in the top half', firstCardTop < 390, `${firstCardTop}px`);
await page.screenshot({ path: `${OUT}/list-top-360.png` });
await page.getByRole('button', { name: /^Filters/ }).click();
const drawer = page.locator('dialog[open]');
await drawer.waitFor();
await drawer.getByRole('radio', { name: /^Solvents/ }).check();
await page.waitForURL(/category=solvents/);
check(
  'phone: drawer button shows count',
  await drawer
    .getByRole('button', { name: 'Show 2 products' })
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    ),
);
await page.screenshot({ path: `${OUT}/list-drawer-360.png` });
await drawer.getByRole('button', { name: 'Show 2 products' }).click();
check('phone: drawer closed', (await page.locator('dialog[open]').count()) === 0);
check('phone: filtered list', await waitCards(2));
check(
  'phone: no sideways scroll',
  (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) === 0,
);
await page.screenshot({ path: `${OUT}/list-360.png`, fullPage: true });
await page.goto(BASE + '/products/acetone', { waitUntil: 'networkidle' });
check(
  'phone detail: packs as 2 cards, table hidden',
  (await page.locator('#packs ul > li').count()) === 2 &&
    !(await page.locator('#packs table').isVisible()) &&
    (await page.locator('#packs ul > li').first().innerText()).includes('₹1,500.00'),
);
check(
  'phone detail: no sideways scroll',
  (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) === 0,
);
await page.screenshot({ path: `${OUT}/detail-360.png`, fullPage: true });
const orderBar = page.getByRole('region', { name: 'Quick order' });
const barShown = (state) =>
  orderBar.waitFor({ state, timeout: 3000 }).then(
    () => true,
    () => false,
  );
await page.getByRole('heading', { name: 'Description' }).scrollIntoViewIfNeeded();
check(
  'phone detail: order bar when the button is off the screen',
  (await barShown('visible')) &&
    (await orderBar.getByRole('link', { name: 'Log in to order' }).isVisible()),
);
await page.screenshot({ path: `${OUT}/detail-bar-360.png` });
await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
check(
  'phone detail: order bar stops above the footer',
  await page.evaluate(
    () =>
      document.querySelector('[data-order-bar]').getBoundingClientRect().bottom <=
      document.querySelector('footer').getBoundingClientRect().top + 1,
  ),
);
await page
  .getByRole('region', { name: 'Price and order' })
  .getByRole('link', { name: 'Log in to order' })
  .scrollIntoViewIfNeeded();
check('phone detail: order bar gone when the button is visible', await barShown('hidden'));

// Home on a phone: an uploaded photo is shown (it was desktop-only before D-074)
await page.route('**/api/v1/site', async (route) => {
  const response = await route.fetch();
  const body = await response.json();
  body.data.settings.heroImageUrl = '/favicon.svg';
  body.data.settings.heroImageAlt = 'Test hero photo';
  await route.fulfill({ response, json: body });
});
await page.goto(BASE + '/home', { waitUntil: 'networkidle' });
check(
  'phone home: hero photo visible',
  await page.getByRole('img', { name: 'Test hero photo' }).isVisible(),
);
check(
  'phone home: no sideways scroll',
  (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) === 0,
);
await page.screenshot({ path: `${OUT}/home-360.png`, fullPage: true });
await page.unroute('**/api/v1/site');

// ---- Admin: "View on website" --------------------------------------------------
await page.setViewportSize({ width: 1280, height: 900 });
await ctx.request.post(`${BASE}/api/v1/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
const list = (await (await ctx.request.get(`${BASE}/api/v1/admin/products?search=Acetone`)).json())
  .data.items;
const acetoneId = list.find((p) => p.name === 'Acetone').id;
await page.goto(`${BASE}/admin/products/${acetoneId}`, { waitUntil: 'networkidle' });
const view = page.getByRole('link', { name: /View on website/ });
check(
  'admin: view on website link',
  (await view.getAttribute('href')) === '/products/acetone' &&
    (await view.getAttribute('target')) === '_blank',
);
await page.screenshot({ path: `${OUT}/admin-product-1280.png` });

await browser.close();
finish(results, errors);
