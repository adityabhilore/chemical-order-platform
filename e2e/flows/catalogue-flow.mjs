// Phase 4 browser flow: admin catalogue, driven like a real admin (Edge, production build).
import { createRequire } from 'node:module';
import { ADMIN, BASE, finish, launchBrowser, shotsDir } from '../lib/config.mjs';

const jwt = createRequire(new URL('../../server/package.json', import.meta.url))('jsonwebtoken');
const TEST_SECRET = 'test-only-secret-that-is-long-enough-0123456789'; // server/test/setup-env.js

const OUT = shotsDir('catalogue-flow');
const results = [];
const check = (name, ok, extra = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` (${extra})` : ''}`);
};

const browser = await launchBrowser();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
});
const login = await ctx.request.post(`${BASE}/api/v1/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
check('admin login', login.status() === 200);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
page.on(
  'console',
  (m) =>
    m.type() === 'error' && !/status of (400|401|409|503)/.test(m.text()) && errors.push(m.text()),
); // expected refusals are tested above

const dialog = () => page.locator('dialog[open]');
// Waits (up to 5 s) instead of looking once: the page may still be loading or animating.
const visible = (locator, timeout = 5000) =>
  locator
    .first()
    .waitFor({ timeout })
    .then(
      () => true,
      () => false,
    );
/** Clicks an "Add …" button and waits until its dialog is open before anything is typed. */
const openDialog = async (name) => {
  await page.getByRole('button', { name }).first().click();
  await dialog().getByRole('textbox').first().waitFor();
};
const toast = (text) =>
  page
    .getByText(text, { exact: false })
    .first()
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
const saveDialog = (label) => dialog().getByRole('button', { name: label, exact: true }).click();

// ---- Categories -------------------------------------------------------
await page.goto(`${BASE}/admin/categories`, { waitUntil: 'networkidle' });
check('categories: empty state', await visible(page.getByText('No categories yet')));
await openDialog('Add category');
await saveDialog('Add category');
check(
  'categories: name required inline',
  await visible(dialog().getByText('Enter the category name')),
);
check(
  'categories: form = name, description, parent, publication status (no image, slug, sort)',
  (await dialog().getByLabel('Category name').isVisible()) &&
    (await dialog()
      .getByRole('textbox', { name: /Category description/ })
      .isVisible()) &&
    (await dialog().getByLabel('Parent category').isVisible()) &&
    (await dialog().getByLabel('Publication status').inputValue()) === 'true' &&
    (await dialog()
      .getByLabel(/Web address|Sort order/)
      .count()) === 0,
);
await dialog().getByLabel('Category name').fill('Acids');
// Word-style editor: type, make a word bold, add a bullet list, centre a line
const editorBox = dialog().getByRole('textbox', { name: /Category description/ });
await editorBox.click();
await page.keyboard.type('Strong ');
await dialog().getByRole('button', { name: 'Bold (Ctrl+B)' }).click();
await page.keyboard.type('mineral');
await dialog().getByRole('button', { name: 'Bold (Ctrl+B)' }).click();
await page.keyboard.type(' acids.');
await dialog().getByRole('button', { name: 'Align center' }).click();
await page.keyboard.press('Enter');
await dialog().getByRole('button', { name: 'Bullet list' }).click();
await page.keyboard.type('Hydrochloric acid');
await dialog().getByLabel('Text size').selectOption({ label: 'Large' });
await page.keyboard.type(' 35%');
// Font colour + highlight from the palettes (Esc closes only the palette).
// After picking a colour the text box gets the focus back a moment later; wait for it.
const backInText = () =>
  page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'textbox');
await dialog().getByRole('button', { name: 'Font colour' }).click();
await page.keyboard.press('Escape');
check(
  'editor: Esc closes the colour palette, not the dialog',
  (await dialog().isVisible()) &&
    (await dialog().getByRole('group', { name: 'Font colour' }).count()) === 0,
);
await dialog().getByRole('button', { name: 'Font colour' }).click();
await dialog()
  .getByRole('group', { name: 'Font colour' })
  .getByRole('button', { name: 'Red' })
  .click();
await backInText();
await page.keyboard.type(' danger');
await dialog().getByRole('button', { name: 'Highlight colour' }).click();
await dialog()
  .getByRole('group', { name: 'Highlight colour' })
  .getByRole('button', { name: 'Yellow' })
  .click();
await backInText();
await page.keyboard.type(' note');
check(
  'editor: bold button shows its state',
  (await dialog().getByRole('button', { name: 'Bold (Ctrl+B)' }).getAttribute('aria-pressed')) ===
    'false',
);
await saveDialog('Add category');
check('categories: added toast', await toast('Category added'));
await page.getByRole('cell', { name: /Acids/ }).first().waitFor();
check(
  'categories: row with web address made from the name',
  await visible(page.getByText('/products?category=acids')),
);
check(
  'categories: "Home page" column says Shown for a new main category',
  await visible(page.getByRole('row', { name: /Acids/ }).first().getByText('Shown')),
);
check(
  'categories: shown as Published',
  await visible(page.getByRole('row', { name: /Acids/ }).first().getByText('Published')),
);

await openDialog('Add category');
await dialog().getByLabel('Category name').fill('Mineral acids');
await dialog().getByLabel('Parent category').selectOption({ label: 'Acids' });
await saveDialog('Add category');
check('categories: sub-category added', await toast('Category added'));
await page
  .getByRole('cell', { name: /^Mineral acids/ })
  .first()
  .waitFor();

await openDialog('Add category');
await dialog().getByLabel('Category name').fill('acids');
await saveDialog('Add category');
check(
  'categories: duplicate name shown on field',
  await dialog()
    .getByText('A category with this name already exists at this level')
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    ),
);
await dialog().getByRole('button', { name: 'Cancel' }).click();

// An unpublished category
await openDialog('Add category');
await dialog().getByLabel('Category name').fill('Coming soon');
await dialog().getByLabel('Publication status').selectOption({ label: 'Unpublished' });
await saveDialog('Add category');
check(
  'categories: unpublished category shown as Unpublished',
  await visible(page.getByRole('row', { name: /Coming soon/ }).getByText('Unpublished')),
);

// edit -> the formatted description comes back as it was saved; no image panel
await page.getByRole('button', { name: 'Edit Acids' }).click();
const savedText = dialog().getByRole('textbox', { name: /Category description/ });
await savedText.locator('strong').first().waitFor();
check(
  'categories: edit dialog filled',
  (await dialog().getByLabel('Category name').inputValue()) === 'Acids',
);
check(
  'categories: description kept bold, list, size and centring',
  (await savedText.locator('strong').innerText()) === 'mineral' &&
    (await savedText.locator('ul li').innerText()).includes('Hydrochloric acid') &&
    (await savedText.locator('span[style*="font-size"]').first().innerText()).includes('35%') &&
    (await savedText.locator('p').first().getAttribute('style'))?.includes('center') &&
    (
      await savedText.locator('span[style*="color: rgb(185, 28, 28)"]').first().innerText()
    ).includes('danger') &&
    (await savedText.locator('span[style*="background-color"]').first().innerText()).includes(
      'note',
    ),
  await savedText.innerHTML(),
);
check('categories: no image panel', (await dialog().getByText('Category image').count()) === 0);
check(
  'categories: "Show on home page" ticked',
  await dialog()
    .getByRole('checkbox', { name: /Show on home page/ })
    .isChecked(),
);
await dialog()
  .getByRole('checkbox', { name: /Show on home page/ })
  .uncheck();
await saveDialog('Save changes');
check('categories: home-page choice saved', await toast('Changes saved'));
check(
  'categories: "Home page" column says Hidden after unticking',
  await visible(
    page
      .getByRole('row', { name: /^Acids/ })
      .first()
      .getByText('Hidden'),
  ),
);
await page.getByRole('button', { name: 'Edit Acids' }).click();
await page.screenshot({ path: `${OUT}/category-edit-1280.png` });
await dialog().getByRole('button', { name: 'Cancel' }).click();

// ---- Grades & supplier & seller -----------------------------------------
await page.goto(`${BASE}/admin/grades`, { waitUntil: 'networkidle' });
await openDialog('Add grade');
await dialog().getByLabel('Name').fill('LR');
await dialog().getByLabel('Description').fill('Laboratory Reagent');
await saveDialog('Add grade');
check('grades: added', await toast('Grade added'));

await page.goto(`${BASE}/admin/suppliers`, { waitUntil: 'networkidle' });
check('suppliers: private notice', await visible(page.getByText('Private information')));
await openDialog('Add supplier');
await dialog().getByLabel('Supplier name').fill('Shree Chem Traders');
await dialog().getByLabel('GSTIN').fill('123');
await saveDialog('Add supplier');
check(
  'suppliers: bad GSTIN inline',
  await visible(dialog().getByText('Enter a valid 15-character GSTIN')),
);
await dialog().getByLabel('GSTIN').fill('27aapfu0939f1zv');
await dialog().getByLabel('Phone').fill('+91 98765 43210');
await saveDialog('Add supplier');
check('suppliers: added', await toast('Supplier added'));

// ---- Product create -------------------------------------------------------
await page.goto(`${BASE}/admin/products`, { waitUntil: 'networkidle' });
check('products: empty state', await visible(page.getByText('No products yet')));
await page.getByRole('link', { name: 'Add product' }).first().click();
await page.getByRole('button', { name: 'Save draft' }).waitFor();
await page.getByRole('button', { name: 'Save draft' }).click();
check('product: required errors', await visible(page.getByText('Enter the product name')));
check(
  'product: source required',
  await visible(page.getByText('Choose where this product comes from')),
);
await page.getByLabel('Product name').fill('Hydrochloric Acid');
await page.getByLabel('Category').selectOption({ label: '— Mineral acids' });
await page.getByLabel('Source').selectOption('OTHER_COMPANY');
await page.getByLabel('CAS number').fill('7647-01-0');
await page.getByLabel('Other names (synonyms)').fill('Muriatic acid\nHydrogen chloride solution');
await page.getByRole('button', { name: 'Save draft' }).click();
await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}$/, { timeout: 8000 }).catch(async () => {
  await page.screenshot({ path: `${OUT}/DEBUG-create.png`, fullPage: true });
  const texts = await page.locator('[role=alert], [role=status], .text-danger-700').allInnerTexts();
  console.log('DEBUG create failed. Messages:', JSON.stringify(texts));
  results.push('FAIL  product: could not be created (see DEBUG-create.png)');
  finish(results, errors);
  process.exit(1);
});
check('product: created, on edit page', true);
check('product: draft toast', await toast('Product saved as a draft'));
await page.getByRole('heading', { level: 1, name: 'Hydrochloric Acid' }).waitFor();
check('product: publish blocked + reason', await visible(page.getByText('Before you can publish')));
check(
  'product: publish disabled',
  await page.getByRole('button', { name: 'Publish' }).isDisabled(),
);
check(
  'product: saved synonyms',
  (await page.getByLabel('Other names (synonyms)').inputValue()) ===
    'Muriatic acid\nHydrogen chloride solution',
);
check(
  'product: saved category shown',
  (await page.getByLabel('Category').locator('option:checked').textContent()) === '— Mineral acids',
);

// ---- Variant ----------------------------------------------------------------
await page.getByRole('button', { name: 'Add variant' }).first().click();
await dialog().getByLabel('Grade').selectOption({ label: 'LR' });
await dialog().getByLabel('Pack size').fill('2.5');
await dialog().getByLabel('Unit').selectOption('L');
await dialog().getByRole('combobox', { name: 'Price', exact: true }).selectOption('CONFIRMED');
await saveDialog('Add variant');
check(
  'variant: confirmed needs price',
  await visible(dialog().getByText('Enter the confirmed price')),
);
await dialog().getByLabel('Price per pack (₹)').fill('850');
await dialog().getByLabel('Minimum order (packs)').fill('3');
await dialog().getByLabel('Quantity step (packs)').fill('2');
await saveDialog('Add variant');
check(
  'variant: MOQ multiple of step',
  await visible(dialog().getByText('Minimum order must be a multiple')),
);
await dialog().getByLabel('Minimum order (packs)').fill('4');
await saveDialog('Add variant');
check('variant: added', await toast('Variant added'));
check(
  'variant: auto SKU',
  await page.getByRole('heading', { name: 'HYDROCHLORIC-ACID-LR-2.5L' }).isVisible(),
);
check('variant: price shown in INR', await visible(page.getByText('₹850.00')));

// ---- Supplier offer -------------------------------------------------------
await page.getByRole('button', { name: /Add offer/ }).click();
await dialog()
  .getByRole('combobox', { name: 'Supplier', exact: true })
  .selectOption({ label: 'Shree Chem Traders' });
await dialog().getByLabel('Purchase price per pack (₹)').fill('700');
await dialog().getByLabel('Lead time (days)').fill('5');
await dialog().getByLabel('Preferred supplier for this variant').check();
await saveDialog('Add offer');
check('offer: added', await toast('Supplier offer added'));
check('offer: shown with preferred', await visible(page.getByText('Buy at ₹700.00')));

// ---- Specifications ----------------------------------------------------------
await page.getByRole('button', { name: 'Add row' }).click();
await page.getByLabel('Property, row 1').fill('Assay');
await page.getByLabel('Value, row 1').fill('35.0 - 37.0');
await page.getByLabel('Unit, row 1').fill('%');
await page.getByRole('button', { name: 'Save specifications' }).click();
check('specs: saved', await toast('Specifications saved'));

// ---- Upload without storage -------------------------------------------------
await page.getByRole('button', { name: 'Upload image' }).click();
await dialog()
  .getByLabel('Image file')
  .setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(32),
    ]),
  });
await dialog().getByLabel('Image description (alt text)').fill('Bottle of hydrochloric acid');
await saveDialog('Upload');
check(
  'upload: clear message when storage not set up',
  await toast('file storage is not set up yet'),
);
check('upload: dialog stays open', await dialog().isVisible());

// Upload after the 15-minute login has expired: the app must renew the login and send the
// file again (here the retry reaches the "storage not set up" answer, not "session expired")
const adminId = (await login.json()).data.user.id;
const expiredToken = jwt.sign({ role: 'ADMIN' }, TEST_SECRET, {
  subject: adminId,
  issuer: 'bhilore-api',
  audience: 'bhilore-web',
  algorithm: 'HS256',
  expiresIn: -60,
});
await ctx.addCookies([
  { name: 'bh_access', value: expiredToken, domain: 'localhost', path: '/api', httpOnly: true },
]);
const uploadAnswers = [];
const onAnswer = (r) =>
  /\/images$|\/auth\/refresh$/.test(r.url()) &&
  uploadAnswers.push(`${r.url().endsWith('refresh') ? 'refresh' : 'upload'} ${r.status()}`);
page.on('response', onAnswer);
const retried = page.waitForResponse((r) => r.url().endsWith('/images') && r.status() === 503);
await saveDialog('Upload');
await retried;
page.off('response', onAnswer);
check(
  'upload after login expired: renewed and sent again',
  uploadAnswers.join(', ') === 'upload 401, refresh 200, upload 503',
  uploadAnswers.join(', '),
);
await dialog().getByRole('button', { name: 'Cancel' }).click();

// ---- Publish ---------------------------------------------------------------
await page.getByRole('button', { name: 'Publish' }).click();
check('publish: toast', await toast('Product published'));
await page.locator('h1').waitFor();
check('publish: badge', await page.getByText('Published', { exact: true }).first().isVisible());
await page.screenshot({ path: `${OUT}/product-edit-1280.png`, fullPage: true });

// last active variant protection, seen in the confirm dialog
await page.getByRole('button', { name: /Delete variant/ }).click();
await dialog().getByRole('button', { name: 'Delete' }).click();
check(
  'variant: last active of published refused (inside dialog)',
  (await dialog()
    .getByText('needs at least one active variant')
    .isVisible({ timeout: 4000 })
    .catch(() => false)) ||
    (await dialog()
      .getByText('at least one active variant')
      .waitFor({ timeout: 4000 })
      .then(
        () => true,
        () => false,
      )),
);
await dialog().getByRole('button', { name: 'Cancel' }).click();

// ---- Category in use cannot be deleted -------------------------------------
await page.goto(`${BASE}/admin/categories`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Delete Mineral acids' }).click();
await dialog().getByRole('button', { name: 'Delete' }).click();
check(
  'category in use: refused with unpublish advice',
  await dialog()
    .getByText('Unpublish it instead')
    .waitFor({ timeout: 4000 })
    .then(
      () => true,
      () => false,
    ),
);
await dialog().getByRole('button', { name: 'Cancel' }).click();

// ---- Product list -----------------------------------------------------------
await page.goto(`${BASE}/admin/products`, { waitUntil: 'networkidle' });
check(
  'list: product row',
  await page.getByRole('link', { name: 'Hydrochloric Acid', exact: true }).isVisible(),
);
check(
  'list: Edit button opens the same edit page as the name',
  (await page.getByRole('link', { name: 'Edit Hydrochloric Acid' }).getAttribute('href')) ===
    (await page.getByRole('link', { name: 'Hydrochloric Acid', exact: true }).getAttribute('href')),
);
check('list: price', await visible(page.getByText('₹850.00')));
check(
  'list: partner badge',
  await page
    .getByRole('cell', { name: /Partner/ })
    .first()
    .isVisible(),
);
await page.getByLabel('Search').fill('7647');
await page.waitForTimeout(600);
await page.waitForLoadState('networkidle');
check(
  'list: search by CAS',
  await page.getByRole('link', { name: 'Hydrochloric Acid', exact: true }).isVisible(),
);
await page.getByLabel('Search').fill('zzz-none');
await page.waitForTimeout(600);
await page.waitForLoadState('networkidle');
check('list: no match state', await visible(page.getByText('No products match')));
await page.screenshot({ path: `${OUT}/products-empty-search-1280.png` });

// ---- Keyboard: Esc closes a dialog, focus returns ---------------------------
await page.goto(`${BASE}/admin/brands`, { waitUntil: 'networkidle' });
const addBrand = page.getByRole('button', { name: 'Add brand' }).first();
await addBrand.focus();
await page.keyboard.press('Enter');
await dialog().waitFor();
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check('dialog: Esc closes', !(await dialog().isVisible()));
check('dialog: focus returns', await addBrand.evaluate((el) => el === document.activeElement));

await browser.close();
finish(results, errors);
