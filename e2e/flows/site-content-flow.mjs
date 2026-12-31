// Phase 8 browser flow: Admin > Site content (brand, contact, home page, cards), Pages & policies,
// blog (write, publish, public pages), enquiries (Contact page + product page), dashboard tile.
// Test data only. Needs a published product (the runner runs catalogue-flow and the seed first).
import { ADMIN, API, BASE, finish, launchBrowser, outbox, shotsDir } from '../lib/config.mjs';

const OUT = shotsDir('site-content-flow');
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
const BRAND = 'Aroma House';

const browser = await launchBrowser();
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
  (m) =>
    m.type() === 'error' && !/status of (400|404|409|503)/.test(m.text()) && errors.push(m.text()),
);
const toast = (text) => visible(page.getByRole('status').filter({ hasText: text }), 6000);

// ---- Home page before any settings ----------------------------------------------------------
await page.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
check(
  'home: default hero title (true text)',
  await visible(page.getByRole('heading', { level: 1, name: /Fragrance and aroma chemicals/ })),
);
check(
  'home: fallback brand in header',
  await visible(page.getByRole('banner').getByRole('link', { name: /Bhilore home/ })),
);
check(
  'home: no top bar when nothing is set',
  (await page.getByText('Holiday notice').count()) === 0,
);
check(
  'home: "Ordering made simple" until cards exist',
  await visible(page.getByRole('heading', { name: 'Ordering made simple' })),
);
check(
  'home: no blog teaser when nothing published',
  (await page.getByRole('heading', { name: 'Guides and updates' }).count()) === 0,
);
await page.screenshot({ path: `${OUT}/home-default-1280.png`, fullPage: true });

// ---- Admin > Site content -------------------------------------------------------------------
await page.goto(`${BASE}/admin/site`, { waitUntil: 'networkidle' });
check(
  'site: heading',
  await visible(page.getByRole('heading', { name: 'Site content', level: 1 })),
);
check(
  'site: sidebar link, no "Soon"',
  (await page.getByRole('navigation').first().getByText('Soon').count()) === 0,
);
const field = (name) => page.getByRole('textbox', { name: new RegExp(`^${name}`) });
await field('Brand name').fill('');
await field('PIN code').fill('012345');
await field('WhatsApp number').fill('12');
await field('Instagram').fill('instagram.com/x');
await page.getByRole('button', { name: 'Save', exact: true }).click();
check(
  'site: inline errors (brand, PIN, WhatsApp, link)',
  (await visible(page.getByText('Enter the brand name'))) &&
    (await visible(page.getByText('Enter a valid 6-digit PIN code'))) &&
    (await visible(page.getByText(/Digits with the country code/))) &&
    (await visible(page.getByText(/Enter a full web address/))),
);
await field('Brand name').fill(BRAND);
await field('Tagline').fill('Aroma chemicals and fragrance ingredients');
await field('Phone').fill('+91 98765 43210');
await field('WhatsApp number').fill('+91 98765 43210');
await field('Email').fill('Sales@AromaHouse.example');
await field('Address').fill('Shop 4, Market Yard');
await field('City').fill('Pune');
await page.getByRole('combobox', { name: /^State/ }).selectOption('Maharashtra');
await field('PIN code').fill('411037');
await field('Opening hours').fill('Monday to Saturday, 10 am to 7 pm');
await field('Instagram').fill('https://instagram.com/aromahouse.example');
await field('Announcement bar').fill('Holiday notice: closed on 25 December');
await field('Hero title').fill('Fragrance ingredients for perfumers and manufacturers');
for (const [i, [title, text]] of [
  ['Batch-wise COA', 'Every batch ships with its certificate of analysis.'],
  ['Pan-India delivery', 'We ship to any city in India.'],
  ['Small and bulk packs', 'From 1 kg samples to 200 kg drums.'],
].entries()) {
  await page.getByRole('button', { name: 'Add a card' }).click();
  await page
    .getByRole('textbox', { name: /^Title/ })
    .nth(i)
    .fill(title);
  await page.getByRole('textbox', { name: /^Text/ }).nth(i).fill(text);
}
await page.getByRole('combobox', { name: /^Icon/ }).nth(1).selectOption('delivery');
await page.getByRole('button', { name: 'Move card 3 up' }).click();
check(
  'site: cards reorder',
  (await page
    .getByRole('textbox', { name: /^Title/ })
    .nth(1)
    .inputValue()) === 'Small and bulk packs',
);
await page.getByRole('button', { name: 'Save', exact: true }).click();
check('site: saved toast', await toast('Site content saved'));
check(
  'site: email cleaned to lower case',
  (await field('Email').inputValue()) === 'sales@aromahouse.example',
);
check(
  'site: WhatsApp cleaned to digits',
  (await field('WhatsApp number').inputValue()) === '919876543210',
);
check(
  'site: header updates straight away (admin brand)',
  await visible(page.getByRole('link', { name: new RegExp(`${BRAND}.*Admin`) })),
);
check(
  'site: logo upload says file storage not set up',
  await (async () => {
    await page
      .locator('input[type=file]')
      .first()
      .setInputFiles({
        name: 'logo.png',
        mimeType: 'image/png',
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
      });
    await page.getByRole('button', { name: 'Upload' }).first().click();
    return visible(page.getByText(/not set up|File storage/i));
  })(),
);
await page.screenshot({ path: `${OUT}/admin-site-1280.png`, fullPage: true });

// ---- Information pages: Admin > Pages & policies (D-072) --------------------------------------
await page.getByRole('link', { name: 'Open pages & policies' }).click();
await page.waitForURL(/\/admin\/pages$/);
check(
  'pages: menu item "Pages & policies" marked current',
  (await page
    .getByRole('navigation', { name: /admin/i })
    .getByRole('link', { name: 'Pages & policies' })
    .getAttribute('aria-current')) === 'page',
);
await page.getByRole('link', { name: 'Edit About us' }).waitFor();
check(
  'pages: list shows all 5 pages, unpublished',
  (await page.getByRole('link', { name: /^Edit / }).count()) === 5 &&
    (await page.getByText('Unpublished', { exact: true }).count()) === 5,
);
await page.screenshot({ path: `${OUT}/admin-pages-1280.png`, fullPage: true });
await page.getByRole('link', { name: 'Edit About us' }).click();
await page.waitForURL(/\/admin\/pages\/about$/);
const status = page.getByRole('combobox', { name: /^Publication status/ });
await status.selectOption('true');
await page.getByRole('button', { name: 'Save page' }).click();
check(
  'pages: cannot publish an empty page',
  await visible(page.getByText('Write the page text before publishing it')),
);

// Write the page in the Word-style editor, like the owner would
const editor = page.getByRole('textbox', { name: /^Page text/ });
const keys = page.keyboard;
await editor.click();
await page.getByRole('combobox', { name: 'Paragraph style' }).selectOption('2');
await keys.type('Who we are');
await keys.press('Enter');
await keys.type('We supply ');
await keys.press('Control+B');
await keys.type('aroma chemicals');
await keys.press('Control+B');
await keys.type(' to perfumers.');
await keys.press('Enter');
await page.getByRole('button', { name: 'Bullet list' }).click();
await keys.type('Small packs');
await keys.press('Enter');
await keys.type('Bulk drums');
await keys.press('Enter');
await keys.press('Enter'); // leaves the list
await keys.type('<script>alert(1)</script>');
await keys.press('Enter');
await keys.type('Read our privacy policy');
for (let i = 0; i < 'privacy policy'.length; i += 1) await keys.press('Shift+ArrowLeft');
const linkBox = page.getByRole('group', { name: 'Link' });
await page.getByRole('button', { name: 'Link', exact: true }).click();
await linkBox.getByRole('textbox', { name: 'Link address' }).fill('javascript:alert(1)');
await keys.press('Enter');
check(
  'pages: a javascript: link is refused in the editor',
  await visible(linkBox.getByText(/Enter a web address, an email, a phone number/)),
);
await linkBox.getByRole('textbox', { name: 'Link address' }).fill('/privacy-policy');
await keys.press('Enter');
check('pages: link box closes after Apply', (await linkBox.count()) === 0);
await keys.press('End');
await keys.type(' or visit example');
for (let i = 0; i < 'example'.length; i += 1) await keys.press('Shift+ArrowLeft');
await page.getByRole('button', { name: 'Link', exact: true }).click();
await linkBox.getByRole('textbox', { name: 'Link address' }).fill('example.com');
await linkBox.getByRole('button', { name: 'Apply' }).click();
check(
  'pages: editor shows heading, bold, list and links',
  (await editor.locator('h2', { hasText: 'Who we are' }).count()) === 1 &&
    (await editor.locator('strong', { hasText: 'aroma chemicals' }).count()) === 1 &&
    (await editor.locator('li').count()) === 2 &&
    (await editor.locator('a[href="/privacy-policy"]').count()) === 1 &&
    (await editor.locator('a[href="https://example.com"]').count()) === 1,
);
check('pages: unsaved changes shown', await visible(page.getByText('You have unsaved changes.')));
await page.screenshot({ path: `${OUT}/admin-page-edit-1280.png`, fullPage: true });
await page.getByRole('button', { name: 'Save page' }).click();
check('pages: saved toast', await toast('saved and shown on the website'));
check('pages: all changes saved', await visible(page.getByText('All changes saved.')));
check(
  'pages: details show "Published" and a website link',
  (await visible(page.locator('span', { hasText: /^Published$/ }))) &&
    (await page.getByRole('link', { name: /View on the website/ }).getAttribute('href')) ===
      '/about',
);
await page.getByRole('main').getByRole('link', { name: 'Pages & policies' }).click();
await page.waitForURL(/\/admin\/pages$/);
await page.getByRole('link', { name: 'Edit About us' }).waitFor();
check(
  'pages: list shows About us published',
  (await page.getByText('Unpublished', { exact: true }).count()) === 4,
);
await page.getByRole('link', { name: 'Edit Privacy Policy' }).click();
await page.waitForURL(/\/admin\/pages\/privacy-policy$/);
await editor.click();
await page.getByRole('combobox', { name: 'Paragraph style' }).selectOption('2');
await keys.type('What we collect');
await keys.press('Enter');
await keys.type('Your name, email and phone, only to reply to you.');
await status.selectOption('true');
await page.getByRole('button', { name: 'Save page' }).click();
await toast('saved and shown');

// An unknown page address shows a friendly message
await page.goto(`${BASE}/admin/pages/nope`, { waitUntil: 'networkidle' });
check(
  'pages: unknown page shows "not found"',
  await visible(page.getByRole('heading', { name: 'This page was not found' })),
);

// ---- Storefront shows the settings ---------------------------------------------------------
const shop = await ctx.newPage();
shop.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
await shop.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
check(
  'home: brand in header',
  await visible(shop.getByRole('banner').getByRole('link', { name: `${BRAND} home` })),
);
check(
  'home: browser tab title uses brand',
  (await shop.title()).endsWith(`· ${BRAND}`),
  await shop.title(),
);
check(
  'home: announcement top bar',
  await visible(shop.getByText('Holiday notice: closed on 25 December')),
);
check(
  'top bar: announcement only, no phone or email (they are in the footer)',
  (await shop.getByRole('complementary', { name: 'Notice' }).locator('a').count()) === 0,
);
check(
  'home: hero title from settings',
  await visible(
    shop.getByRole('heading', {
      level: 1,
      name: 'Fragrance ingredients for perfumers and manufacturers',
    }),
  ),
);
check(
  'home: WhatsApp button uses settings number',
  (
    await shop
      .getByRole('link', { name: /Chat on WhatsApp/ })
      .first()
      .getAttribute('href')
  ).startsWith('https://wa.me/919876543210'),
);
check(
  'home: "Why choose us" cards in saved order',
  (await visible(shop.getByRole('heading', { name: 'Why businesses choose us' }))) &&
    (
      await shop
        .locator('#highlights-title ~ ul h3, section[aria-labelledby=highlights-title] h3')
        .allInnerTexts()
    ).join('|') === 'Batch-wise COA|Small and bulk packs|Pan-India delivery',
);
check(
  'home: About us in main menu',
  await visible(
    shop.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About us' }),
  ),
);
const footer = shop.getByRole('contentinfo');
check(
  'footer: address, phone, email, hours',
  (await visible(footer.getByText('Shop 4, Market Yard, Pune, Maharashtra 411037'))) &&
    (await visible(footer.getByText('+91 98765 43210'))) &&
    (await visible(footer.getByText('sales@aromahouse.example'))) &&
    (await visible(footer.getByText(/Monday to Saturday/))),
);
check(
  'footer: phone link is clean',
  (await footer.getByRole('link', { name: /98765 43210/ }).getAttribute('href')) ===
    'tel:+919876543210',
);
check(
  'footer: privacy policy link (published)',
  await visible(footer.getByRole('link', { name: 'Privacy Policy' })),
);
check(
  'footer: unpublished policy hidden',
  (await footer.getByRole('link', { name: 'Terms and conditions' }).count()) === 0,
);
check(
  'footer: Instagram link',
  (await footer.getByRole('link', { name: /Instagram/ }).getAttribute('href')) ===
    'https://instagram.com/aromahouse.example',
);
await shop.screenshot({ path: `${OUT}/home-1280.png`, fullPage: true });

// ---- Policies in the main menu + "Last updated" -------------------------------------------------
const mainNav = shop.getByRole('navigation', { name: 'Main' });
check(
  'menu: order Home..Return & Refund Policy',
  (await mainNav.getByRole('link').allInnerTexts()).join('|') ===
    'Home|Products|Blog|About us|Contact|Privacy Policy|Return & Refund Policy',
  (await mainNav.getByRole('link').allInnerTexts()).join('|'),
);
await mainNav.getByRole('link', { name: 'Privacy Policy' }).click();
await shop.waitForURL(/\/privacy-policy$/);
check(
  'privacy: heading',
  await visible(shop.getByRole('heading', { level: 1, name: 'Privacy Policy' })),
);
const today = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
}).format(new Date());
const stamp = shop.locator('main time');
check(
  'privacy: "Last updated" at the top with today',
  (await visible(shop.getByText('Last updated:'))) && (await stamp.innerText()) === today,
  `${await stamp.innerText()} vs ${today}`,
);
check(
  'privacy: menu link marked current',
  (await mainNav.getByRole('link', { name: 'Privacy Policy' }).getAttribute('aria-current')) ===
    'page',
);
await shop.screenshot({ path: `${OUT}/privacy-1280.png` });
await mainNav.getByRole('link', { name: 'Return & Refund Policy' }).click();
await shop.waitForURL(/\/returns-policy$/);
check(
  'returns: unpublished shows "not available yet"',
  await visible(shop.getByRole('heading', { level: 1, name: 'This page is not available yet' })),
);

await shop
  .getByRole('navigation', { name: 'Main' })
  .getByRole('link', { name: 'About us' })
  .click();
await shop.waitForURL(/\/about$/);
check(
  'about: page with heading from formatting',
  (await visible(shop.getByRole('heading', { name: 'Who we are' }))) &&
    (await visible(shop.locator('main li', { hasText: 'Bulk drums' }))),
);
check(
  'about: <script> shown as text, never run',
  await visible(shop.getByText('<script>alert(1)</script>')),
);
check(
  'about: bold text kept',
  await visible(shop.locator('main strong', { hasText: 'aroma chemicals' })),
);
const outside = shop.getByRole('main').getByRole('link', { name: 'example', exact: true });
check(
  'about: outside link opens in a new tab, safely',
  (await outside.getAttribute('href')) === 'https://example.com' &&
    (await outside.getAttribute('target')) === '_blank' &&
    /noopener/.test(await outside.getAttribute('rel')),
);
const inside = shop.getByRole('main').getByRole('link', { name: 'privacy policy', exact: true });
check(
  'about: internal link stays in the same tab',
  (await inside.getAttribute('href')) === '/privacy-policy' &&
    (await inside.getAttribute('target')) === null,
);
await shop.evaluate(() => {
  window.__sameApp = true;
});
await inside.click();
await shop.waitForURL(/\/privacy-policy$/);
check(
  'about: internal link opens without reloading the website',
  (await shop.evaluate(() => window.__sameApp === true)) &&
    (await visible(shop.getByRole('heading', { name: 'What we collect' }))),
);
await shop.goto(`${BASE}/terms`, { waitUntil: 'networkidle' });
check(
  'terms (not published): friendly "not available"',
  await visible(shop.getByRole('heading', { name: 'This page is not available yet' })),
);

// ---- Blog -----------------------------------------------------------------------------------
await page.goto(`${BASE}/admin/blog`, { waitUntil: 'networkidle' });
check(
  'blog admin: empty state',
  await visible(page.getByRole('heading', { name: 'No posts yet' })),
);
await page.getByRole('link', { name: 'New post' }).first().click();
await page.waitForURL(/\/admin\/blog\/new$/);
await page.getByRole('button', { name: 'Save draft' }).click();
check('blog: title required', await visible(page.getByText('Enter the title')));
await page.getByRole('textbox', { name: /^Title/ }).fill('How to store aroma chemicals');
await page
  .getByRole('textbox', { name: /^Summary/ })
  .fill('Keep them cool, dark and tightly closed.');
await page.getByRole('textbox', { name: /^Tags/ }).fill('Storage, Safety');
await page.getByRole('button', { name: 'Save draft' }).click();
await page.waitForURL(/\/admin\/blog\/[0-9a-f-]{36}$/);
check('blog: draft saved, edit page opened', await toast('Draft saved'));
check(
  'blog: publish disabled without text',
  await page.getByRole('button', { name: 'Publish' }).isDisabled(),
);
await page
  .getByRole('textbox', { name: /^Article text/ })
  .fill('## Temperature\nStore below **25 °C**.\n\n1. Close the cap\n2. Label the date');
await page.getByRole('button', { name: 'Save', exact: true }).click();
await toast('Post saved');
await page.getByRole('button', { name: 'Publish' }).click();
check('blog: published toast', await toast('Published'));
check('blog: status badge Published', await visible(page.getByText('Published', { exact: true })));
await page.screenshot({ path: `${OUT}/admin-blog-edit-1280.png`, fullPage: true });

await shop.goto(`${BASE}/blog`, { waitUntil: 'networkidle' });
check(
  'blog: public list shows the post',
  await visible(shop.getByRole('link', { name: 'How to store aroma chemicals' })),
);
await shop.screenshot({ path: `${OUT}/blog-1280.png`, fullPage: true });
await shop.getByRole('link', { name: 'How to store aroma chemicals' }).click();
await shop.waitForURL(/\/blog\/how-to-store-aroma-chemicals$/);
check(
  'blog: article heading + numbered list',
  (await visible(shop.getByRole('heading', { level: 1, name: 'How to store aroma chemicals' }))) &&
    (await shop.locator('article ol.list-decimal li').count()) === 2,
);
await shop.screenshot({ path: `${OUT}/blog-post-1280.png`, fullPage: true });
await shop.getByRole('link', { name: '#safety' }).click();
check(
  'blog: tag filter',
  (await visible(shop.getByText('Showing articles tagged'))) &&
    (await visible(shop.getByRole('link', { name: 'How to store aroma chemicals' }))),
);
await shop.goto(`${BASE}/home`, { waitUntil: 'networkidle' });
check(
  'home: blog teaser appears',
  await visible(shop.getByRole('heading', { name: 'Guides and updates' })),
);
await shop.goto(`${BASE}/blog/no-such-post`, { waitUntil: 'networkidle' });
check(
  'blog: missing article message',
  await visible(shop.getByRole('heading', { name: 'This article is not available' })),
);

// ---- Enquiries: Contact page (logged out) ---------------------------------------------------
const guest = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
});
const g = await guest.newPage();
g.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
await g.goto(`${BASE}/contact`, { waitUntil: 'networkidle' });
check(
  'contact: details from settings',
  (await visible(g.getByText('Shop 4, Market Yard, Pune, Maharashtra 411037'))) &&
    (await visible(g.getByRole('link', { name: /Chat with us on WhatsApp/ }))),
);
await g.getByRole('button', { name: 'Send message' }).click();
check(
  'contact: inline errors',
  (await visible(g.getByText('Write your message'))) &&
    (await g.locator('[aria-invalid=true]').count()) >= 2,
);
await g.getByRole('textbox', { name: /^Your name/ }).fill('Meera Joshi');
await g.getByRole('textbox', { name: /^Company/ }).fill('Joshi Perfumers');
await g.getByRole('textbox', { name: /^Email/ }).fill('meera@example.com');
await g.getByRole('textbox', { name: /^Mobile number/ }).fill('98220 11223');
await g
  .getByRole('textbox', { name: /^Message/ })
  .fill('Do you have linalool in 25 kg drums? Delivery to Nashik.');
check(
  'contact: trap field not reachable',
  (await g.getByRole('textbox', { name: /Leave this empty/ }).count()) === 0,
);
await g.getByRole('button', { name: 'Send message' }).click();
check(
  'contact: thank-you message',
  await visible(g.getByText('Thank you, we received your message')),
);
await g.screenshot({ path: `${OUT}/contact-sent-1280.png`, fullPage: true });
await wait(800);
const mails = outbox().filter((m) => /enquiry/i.test(m.subject));
check(
  'contact: team + sender emails',
  mails.some((m) => m.to === 'team@example.com' && m.subject.includes('Meera Joshi')) &&
    mails.some((m) => m.to === 'meera@example.com'),
);
check(
  'contact: emails use brand name',
  mails.some((m) => m.text.includes(BRAND)),
);

// Product page enquiry
const { items } = (await (await guest.request.get(`${API}/catalogue/products?pageSize=1`)).json())
  .data;
const product = items[0];
await g.goto(`${BASE}/products/${product.slug}`, { waitUntil: 'networkidle' });
check(
  'product: WhatsApp link mentions product',
  decodeURIComponent(
    await g.getByRole('link', { name: /Ask on WhatsApp/ }).getAttribute('href'),
  ).includes(product.name),
);
await g.getByRole('button', { name: 'Ask about this product' }).click();
const pd = g.locator('dialog[open]');
check('product: dialog shows product name', await visible(pd.getByText(`About: ${product.name}`)));
await pd.getByRole('textbox', { name: /^Your name/ }).fill('Imran Shaikh');
await pd.getByRole('textbox', { name: /^Email/ }).fill('imran@example.com');
await pd.getByRole('button', { name: 'Send message' }).click();
check('product: enquiry sent', await visible(pd.getByText('Thank you, we received your message')));
await g.screenshot({ path: `${OUT}/product-enquiry-1280.png` });

// ---- Admin: enquiries + dashboard -----------------------------------------------------------
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
check(
  'dashboard: new enquiries tile = 2',
  /New enquiries\s*2\b/.test(
    (await page.getByRole('link', { name: /New enquiries/ }).innerText()).replace(/\n/g, ' '),
  ),
);
await page.getByRole('link', { name: /New enquiries/ }).click();
await page.waitForURL(/\/admin\/enquiries\?status=NEW/);
await visible(page.getByRole('link', { name: 'Meera Joshi' }));
await visible(page.getByRole('link', { name: 'Imran Shaikh' }));
check(
  'enquiries: list filtered to New',
  (await page.getByRole('combobox', { name: 'Status' }).inputValue()) === 'NEW' &&
    (await page.locator('tbody tr').count()) === 2,
);
check(
  'enquiries: product enquiry labelled',
  await visible(page.getByText(`About ${product.name}`)),
);
await page.getByRole('searchbox', { name: 'Search' }).fill('joshi');
await wait(700);
check('enquiries: search by company', (await page.locator('tbody tr').count()) === 1);
await page.screenshot({ path: `${OUT}/admin-enquiries-1280.png`, fullPage: true });
await page.getByRole('link', { name: 'Meera Joshi' }).click();
await page.waitForURL(/\/admin\/enquiries\/[0-9a-f-]{36}$/);
check('enquiry: message shown', await visible(page.getByText(/linalool in 25 kg drums/)));
check('enquiry: 2 emails sent', (await page.getByText('Sent', { exact: true }).count()) === 2);
check(
  'enquiry: reply by email link',
  (await page.getByRole('link', { name: 'Reply by email' }).getAttribute('href')).startsWith(
    'mailto:meera@example.com',
  ),
);
await page.getByRole('combobox', { name: /^Status/ }).selectOption('IN_PROGRESS');
await page
  .getByRole('textbox', { name: /^Team notes/ })
  .fill('Called back, sending quote for 25 kg.');
await page.getByRole('button', { name: 'Save', exact: true }).click();
check('enquiry: saved', await toast('Enquiry saved'));
check(
  'enquiry: badge In progress',
  await visible(page.getByRole('heading', { level: 1 }).getByText('In progress')),
);
await page.screenshot({ path: `${OUT}/admin-enquiry-1280.png`, fullPage: true });
await page.goto(`${BASE}/admin/notifications?type=ENQUIRY_ADMIN`, { waitUntil: 'networkidle' });
check(
  'notifications: enquiry email linked',
  await visible(page.getByRole('link', { name: 'Enquiry from Meera Joshi' })),
);

// Privacy: public API never returns team notes
const pub = await (await guest.request.get(`${API}/site`)).text();
check('privacy: public site answer has no file ids / editor', !/PublicId|updatedBy/.test(pub));

// Unpublish blog → gone from public
await page.goto(`${BASE}/admin/blog`, { waitUntil: 'networkidle' });
await page.getByRole('link', { name: 'How to store aroma chemicals' }).click();
await page.getByRole('button', { name: 'Move to drafts' }).click();
await toast('Moved to drafts');
check(
  'blog: draft hidden from public',
  (await (await guest.request.get(`${API}/blog/how-to-store-aroma-chemicals`)).status()) === 404,
);
await page.getByRole('button', { name: 'Publish' }).click();
await toast('Published');

await browser.close();
finish(results, errors);
