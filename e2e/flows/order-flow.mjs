// Phase 6 browser flow: a new customer registers, fills the cart, adds an address,
// confirms the email, sends an order request, cancels it, manages addresses and the
// profile, and resets the password. Emails are read from outbox.json (never sent).
import { ADMIN, BASE, finish, launchBrowser, outbox, shotsDir } from '../lib/config.mjs';

const OUT = shotsDir('order-flow');
const EMAIL = `meera.${Date.now()}@example.com`;
const linkIn = (to, subject) => {
  const mail = outbox().findLast((m) => m.to === to && m.subject.includes(subject));
  return mail?.text.match(/https?:\/\/\S+/)?.[0] ?? null;
};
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

const browser = await launchBrowser();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
});
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
page.on(
  'console',
  (m) =>
    m.type() === 'error' && !/status of (400|401|404|409)/.test(m.text()) && errors.push(m.text()),
);
const dialog = () => page.locator('dialog[open]');
const cartBadge = () =>
  page
    .locator('header')
    .getByRole('button', { name: /^Cart, / })
    .first();
const panel = () => page.getByRole('dialog', { name: 'Your cart' });

// ---- Visitor -> register, back to the product ------------------------------------------
await page.goto(`${BASE}/products/acetone`, { waitUntil: 'networkidle' });
check(
  'visitor: "Log in to order" instead of add',
  await visible(page.getByRole('link', { name: 'Log in to order' })),
);
await page.getByRole('link', { name: 'Log in to order' }).first().click();
await page.waitForURL(/\/login\?next=%2Fproducts%2Facetone/);
await page.getByRole('link', { name: 'Create a business account' }).click();
await page.getByLabel('Full name').fill('Meera Patil');
await page.getByLabel('Work email').fill(EMAIL);
await page.getByLabel('Mobile number').fill('9822012345');
await page.getByLabel('Company name').fill('Patil Agro Chem');
await page.getByLabel(/^Password/).fill('MeeraPass2026');
await page.getByLabel('Confirm password').fill('MeeraPass2026');
await page.getByRole('button', { name: /Create account/ }).click();
await page.waitForURL(/\/products\/acetone$/, { timeout: 10000 });
check('register: back on the product page', true);
check(
  'register: toast asks to confirm email',
  await visible(page.getByText('Please confirm your email')),
);
check('register: confirmation email in outbox', Boolean(linkIn(EMAIL, 'Confirm your email')));

// ---- Add to cart ---------------------------------------------------------------------------
const row = page.locator('#packs table tbody tr').filter({ hasText: '2.5 L Glass bottle' });
const qty = row.getByRole('spinbutton');
check('add: quantity starts at the minimum (2)', (await qty.inputValue()) === '2');
await qty.fill('3');
await row.getByRole('button', { name: /^Add/ }).click();
check('add: step rule shown inline', await visible(row.getByText('Order in steps of 2 packs')));
await row.getByRole('button', { name: /One step more/ }).click();
check('add: + goes to the next step (4)', (await qty.inputValue()) === '4');
await row.getByRole('button', { name: /^Add/ }).click();
check('add: toast', await visible(page.getByText(/Added 4 × 2.5 L Glass bottle of Acetone/)));
check('add: cart panel opens', await visible(panel()));
check('panel: line with packs × price', await visible(panel().getByText(/4 packs × ₹/)));
check('panel: checkout button', await visible(panel().getByRole('link', { name: 'Checkout' })));
await panel().getByRole('button', { name: 'Keep shopping' }).click();
await panel().waitFor({ state: 'hidden' });
check('panel: keep shopping closes it', true);
check('add: "in your cart" hint', await visible(row.getByText('4 in your cart')));
check(
  'header: cart badge 1 item',
  (await cartBadge().getAttribute('aria-label')) === 'Cart, 1 item',
);
const drum = page.locator('#packs table tbody tr').filter({ hasText: '200 L HDPE drum' });
// The second pack is added from the price box at the top (D-074)
const buyBox = page.getByRole('region', { name: 'Price and order' });
check('price box: "in your cart" hint', await visible(buyBox.getByText('4 in your cart')));
await buyBox.scrollIntoViewIfNeeded();
await page.screenshot({ path: `${OUT}/product-1280.png` });
await buyBox.getByText('200 L HDPE drum').click();
check(
  'price box: another pack starts with its own minimum (1)',
  (await buyBox.getByRole('spinbutton').inputValue()) === '1',
);
await buyBox.getByRole('button', { name: /^Add to cart/ }).click();
check('price box: adds to the cart', await visible(buyBox.getByText('1 in your cart')));
check(
  'messages: never more than 2 at once (D-075)',
  (await page.getByRole('button', { name: 'Dismiss notification', includeHidden: true }).count()) <=
    2,
);
await visible(drum.getByText('1 in your cart'));
check('panel: 2 lines after second add', (await panel().locator('li article').count()) === 2);
check(
  'panel: quote line says Request a Quote',
  await visible(panel().getByText('Request a Quote')),
);
check('panel: subtotal from server', await visible(panel().getByText('₹6,000.00')));
await page.keyboard.press('Escape');
await panel().waitFor({ state: 'hidden' });
check('panel: Esc closes it', true);
check(
  'header: cart badge 2 items',
  (await cartBadge().getAttribute('aria-label')) === 'Cart, 2 items',
);

// ---- Cart ------------------------------------------------------------------------------------
await cartBadge().click();
await panel().getByRole('link', { name: 'View cart' }).click();
await page.waitForURL(/\/cart$/);
check(
  'panel: closes after following a link',
  await panel()
    .waitFor({ state: 'hidden', timeout: 3000 })
    .then(
      () => true,
      () => false,
    ),
);
await page.getByRole('heading', { name: 'Your cart', level: 1 }).waitFor();
check('cart: 2 lines', (await page.locator('main article').count()) === 2);
check('cart: subtotal from server', await visible(page.getByText('₹6,000.00')));
check('cart: quote note', await visible(page.getByText(/our team will send their price/)));
check('cart: confirm-email notice', await visible(page.getByText('Please confirm your email.')));
const line = page.locator('main article').filter({ hasText: '2.5 L' });
await line.getByRole('button', { name: /One step more/ }).click();
check(
  'cart: quantity saved, total updated',
  await visible(page.getByText('₹9,000.00')),
  'after + to 6',
);
await page.screenshot({ path: `${OUT}/cart-1280.png`, fullPage: true });

// ---- Checkout: address ------------------------------------------------------------------------
await page.getByRole('link', { name: 'Continue to checkout' }).click();
await page.waitForURL(/\/checkout$/);
check('checkout: no address yet', await visible(page.getByText('No saved address yet')));
check(
  'checkout: send disabled (email not confirmed)',
  await page.getByRole('button', { name: 'Send order request' }).isDisabled(),
);
await page.getByRole('button', { name: 'Add an address' }).click();
await dialog().getByRole('button', { name: 'Add address' }).click();
check(
  'address: required errors',
  (await visible(dialog().getByText('Enter the 6-digit PIN code'))) &&
    (await visible(dialog().getByText('Choose a state'))),
);
await dialog().getByLabel('Contact name').fill('Meera Patil');
await dialog().getByLabel('Mobile number').fill('9822012345');
await dialog().getByLabel('Building, plot or street').fill('Plot B-7, MIDC Ambad');
await dialog().getByLabel('City or town').fill('Nashik');
await dialog().getByLabel('PIN code').fill('422010');
await dialog().getByRole('combobox', { name: 'State', exact: true }).selectOption('Maharashtra');
await dialog().getByLabel('Name for this address').fill('Factory');
await dialog().getByRole('button', { name: 'Add address' }).click();
check(
  'address: added + selected',
  (await visible(page.getByText('Address added'))) &&
    (await page.getByRole('radio', { name: /Factory/ }).isChecked()),
);

// ---- Confirm email (link from the outbox) -------------------------------------------------------
await page.goto(linkIn(EMAIL, 'Confirm your email').replace('http://localhost:5173', BASE), {
  waitUntil: 'networkidle',
});
check(
  'verify: confirmed page',
  await visible(page.getByRole('heading', { name: 'Your email is confirmed' })),
);
await page.goto(`${BASE}/checkout`, { waitUntil: 'networkidle' });
check('checkout: notice gone', !(await page.getByText('Please confirm your email.').isVisible()));
check(
  'checkout: send enabled',
  await page.getByRole('button', { name: 'Send order request' }).isEnabled(),
);
await page.getByLabel(/Note to our team/).fill('Please send the COA with the goods.');
await page.screenshot({ path: `${OUT}/checkout-1280.png`, fullPage: true });

// ---- Send ---------------------------------------------------------------------------------------
// Slow connection: the order page's code arrives after the emptied cart. The customer must
// still reach the order page, not the empty cart.
await page.route(/OrderDetailPage.*\.js/, async (route) => {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await route.continue();
});
await page.getByRole('button', { name: 'Send order request' }).click();
await page.waitForURL(/\/account\/orders\/ORQ-\d{4}-\d{6}$/, { timeout: 10000 });
await page.unroute(/OrderDetailPage.*\.js/);
const orderNumber = page.url().split('/').pop();
check('placed: success message', await visible(page.getByText('Your order request was sent')));
check(
  'placed: says the copy was emailed',
  await visible(page.getByText(`We emailed a copy to ${EMAIL}.`), 8000),
);
check('placed: pending', await visible(page.locator('h1').getByText('Pending')));
const steps = page.getByRole('list', { name: 'Progress' }).getByRole('listitem');
check(
  'placed: only the reached step has a tick, the others a number',
  (await steps.locator('svg').count()) === 1 &&
    (await steps.nth(0).locator('svg').count()) === 1 &&
    (await steps.nth(1).innerText()).startsWith('2'),
);
await page.screenshot({ path: `${OUT}/order-placed-1280.png` });
check('placed: subtotal ₹9,000.00', await visible(page.getByText('₹9,000.00')));
check('placed: quote line', await visible(page.getByText('Request a Quote')));
check('placed: note shown', await visible(page.getByText('Please send the COA with the goods.')));
const wa = await page.getByRole('link', { name: /Ask on WhatsApp/ }).getAttribute('href');
check(
  'placed: WhatsApp link with order number',
  wa?.startsWith('https://wa.me/919999999999?text=') &&
    decodeURIComponent(wa).includes(orderNumber),
);
check(
  'placed: cart emptied (badge)',
  (await cartBadge().getAttribute('aria-label')) === 'Cart, 0 items',
);
const mails = outbox().filter((m) => m.subject.includes(orderNumber));
check(
  'emails: customer + team',
  mails.some((m) => m.to === EMAIL) && mails.some((m) => m.to === 'team@example.com'),
);
check(
  'emails: "not a confirmed order" wording',
  mails.find((m) => m.to === EMAIL)?.text.includes('This is not a confirmed order yet'),
);
await page.screenshot({ path: `${OUT}/order-placed-1280.png`, fullPage: true });

// ---- Lists ----------------------------------------------------------------------------------------
await page.goto(`${BASE}/account`, { waitUntil: 'networkidle' });
check(
  'account: latest requests shows it',
  await visible(page.getByRole('link', { name: orderNumber })),
);
check(
  'account: email confirmed badge',
  await visible(page.getByText('Confirmed', { exact: true })),
);
await page
  .getByRole('navigation', { name: 'My account' })
  .getByRole('link', { name: 'Order requests' })
  .click();
await page.waitForURL(/\/account\/orders$/);
check('orders: listed', await visible(page.getByText(orderNumber)));
await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('DELIVERED');
check(
  'orders: status filter empty state',
  await visible(page.getByText('No order requests with this status')),
);
await page.getByRole('button', { name: 'Show all requests' }).click();
await page.getByRole('link', { name: new RegExp(orderNumber) }).click();

// ---- Cancel ---------------------------------------------------------------------------------------
await page.getByRole('button', { name: 'Cancel request' }).click();
await dialog()
  .getByLabel(/Reason/)
  .fill('Ordered the wrong grade');
await dialog().getByRole('button', { name: 'Cancel request' }).click();
check(
  'cancel: toast + status',
  (await visible(page.getByText('Your order request was cancelled'))) &&
    (await visible(page.locator('h1').getByText('Cancelled'))),
);
check('cancel: reason shown', await visible(page.getByText('Ordered the wrong grade')));
check(
  'cancel: button gone',
  (await page.getByRole('button', { name: 'Cancel request' }).count()) === 0,
);
await new Promise((r) => setTimeout(r, 300));
check(
  'cancel: team email',
  outbox().some((m) => m.subject === `Cancelled: order request ${orderNumber}`),
);

// ---- Order again, out of stock (D-076) -----------------------------------------------------------------
const api = `${BASE}/api/v1`;
const adminApi = await browser.newContext({ extraHTTPHeaders: { origin: BASE } });
await adminApi.request.post(`${api}/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
const acetoneId = (
  await (await adminApi.request.get(`${api}/admin/products?q=Acetone`)).json()
).data.items.find((item) => item.name === 'Acetone').id;
const drumPack = (
  await (await adminApi.request.get(`${api}/admin/products/${acetoneId}`)).json()
).data.product.variants.find((variant) => Number(variant.packSize) === 200);
const setDrum = async (availability) =>
  check(
    `setup: drum is ${availability}`,
    (
      await adminApi.request.patch(`${api}/admin/variants/${drumPack.id}`, {
        data: { availability },
      })
    ).ok(),
  );

await page.getByRole('button', { name: 'Order again' }).click();
check(
  'order again: cart panel opens with both items',
  await visible(panel().getByText('(2 items)')),
);
check('order again: same quantities', await visible(panel().getByText('₹9,000.00')));
await panel().getByRole('button', { name: 'Keep shopping' }).click();
await panel().waitFor({ state: 'hidden' });

await setDrum('OUT_OF_STOCK');
await page.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
const drumLine = page.locator('main article').filter({ hasText: '200 L' });
check(
  'out of stock: cart line marked, no quantity box, checkout blocked',
  (await visible(drumLine.getByText(/This pack is out of stock/))) &&
    (await drumLine.getByRole('spinbutton').count()) === 0 &&
    (await page.getByRole('button', { name: 'Continue to checkout' }).isDisabled()),
);
await page.screenshot({ path: `${OUT}/cart-out-of-stock-1280.png`, fullPage: true });
await drumLine.getByRole('button', { name: /^Remove/ }).click();
await dialog().getByRole('button', { name: 'Remove' }).click();
check(
  'out of stock: after removing it, checkout works',
  await visible(page.getByRole('link', { name: 'Continue to checkout' })),
);
await page.goto(`${BASE}/account/orders/${orderNumber}`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Order again' }).click();
check(
  'order again: says which item was left out',
  (await visible(page.getByText('Some items are in your cart, others could not be added'))) &&
    (await visible(page.getByText('Acetone, 200 L HDPE drum: out of stock'))),
);
await page.screenshot({ path: `${OUT}/order-again-1280.png` });
await page.goto(`${BASE}/products/acetone`, { waitUntil: 'networkidle' });
await buyBox.getByText('200 L HDPE drum').click();
check(
  'out of stock: product page explains, no order button',
  (await visible(buyBox.getByText(/out of stock and cannot be ordered now/))) &&
    (await buyBox.getByRole('button', { name: /^Add to cart/ }).count()) === 0 &&
    (await visible(drum.getByText('Cannot be ordered now'))),
);
await page.screenshot({ path: `${OUT}/product-out-of-stock-1280.png` });
await setDrum('ON_REQUEST');
await adminApi.close();
// The phone part below starts with an empty cart
await page.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
await page
  .locator('main article')
  .getByRole('button', { name: /^Remove/ })
  .click();
await dialog().getByRole('button', { name: 'Remove' }).click();
check('order again: cart emptied', await visible(page.getByText('Your cart is empty')));

// ---- Address book ----------------------------------------------------------------------------------
await page.goto(`${BASE}/account/addresses`, { waitUntil: 'networkidle' });
check(
  'addresses: factory is default',
  await visible(page.locator('main li').filter({ hasText: 'Factory' }).getByText('Default')),
);
await page.getByRole('button', { name: 'Add an address' }).click();
await dialog().getByLabel('Contact name').fill('Accounts Desk');
await dialog().getByLabel('Mobile number').fill('9822099999');
await dialog().getByLabel('Building, plot or street').fill('Office 401, College Road');
await dialog().getByLabel('City or town').fill('Nashik');
await dialog().getByLabel('PIN code').fill('422005');
await dialog().getByRole('combobox', { name: 'State', exact: true }).selectOption('Maharashtra');
await dialog().getByLabel('Name for this address').fill('Head office');
await dialog().getByRole('button', { name: 'Add address' }).click();
await visible(page.getByText('Address added'));
await page.getByRole('button', { name: /Make default: Head office/ }).click();
check(
  'addresses: make default',
  await visible(page.locator('main li').filter({ hasText: 'Head office' }).getByText('Default')),
);
await page.getByRole('button', { name: /Delete Head office/ }).click();
await dialog().getByRole('button', { name: 'Delete address' }).click();
check(
  'addresses: deleted, factory default again',
  (await visible(page.getByText('Address deleted'))) &&
    (await visible(page.locator('main li').filter({ hasText: 'Factory' }).getByText('Default'))),
);

// ---- Profile -----------------------------------------------------------------------------------------
await page.goto(`${BASE}/account`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Edit' }).click();
await dialog().getByLabel('GSTIN').fill('BAD');
await dialog().getByRole('button', { name: 'Save details' }).click();
check(
  'profile: GSTIN error inline',
  await visible(dialog().getByText('Enter a valid 15-character GSTIN')),
);
await dialog().getByLabel('GSTIN').fill('27AAPFU0939F1ZV');
await dialog().getByLabel('Company name').fill('Patil Agro Chemicals');
await dialog().getByRole('button', { name: 'Save details' }).click();
check(
  'profile: saved',
  (await visible(page.getByText('Your details are saved'))) &&
    (await visible(page.getByText('Patil Agro Chemicals'))),
);

// ---- Change password (D-076) -----------------------------------------------------------------------------
await page.getByRole('button', { name: 'Change password' }).click();
await dialog().getByLabel('Current password').fill('NotMyPassword1');
await dialog().getByLabel('New password', { exact: false }).first().fill('MeeraChanged2026');
await dialog().getByLabel('Confirm new password').fill('MeeraChanged2026');
await page.screenshot({ path: `${OUT}/change-password-1280.png` });
await dialog().getByRole('button', { name: 'Change password' }).click();
check(
  'password: wrong current password shown at the field',
  await visible(dialog().getByText('This is not your current password')),
);
await dialog().getByLabel('Current password').fill('MeeraPass2026');
await dialog().getByRole('button', { name: 'Change password' }).click();
check('password: changed', await visible(page.getByText('Your password is changed.')));
await page.reload({ waitUntil: 'networkidle' });
check(
  'password: still logged in on this device',
  await visible(page.getByRole('button', { name: 'Change password' })),
);

// ---- Forgot / reset password ------------------------------------------------------------------------------
await page.getByRole('main').getByRole('button', { name: 'Log out' }).click();
await page.getByRole('banner').getByRole('link', { name: 'Log in' }).first().waitFor();
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByRole('link', { name: 'Forgot password?' }).click();
// The login page also has an Email box: wait until the reset page is really shown
await page.getByRole('heading', { name: 'Forgot your password?' }).waitFor();
await page.getByLabel('Email').fill(EMAIL);
const forgotResponse = page.waitForResponse((r) => r.url().includes('/auth/forgot-password'));
await page.getByRole('button', { name: 'Send reset link' }).click();
check(
  'forgot: request accepted',
  (await forgotResponse).status() === 200,
  String((await forgotResponse).status()),
);
check(
  'forgot: check-your-email message',
  await visible(page.getByRole('heading', { name: 'Check your email' })),
);
let reset = null;
for (let i = 0; i < 25 && !reset; i++) {
  await new Promise((r) => setTimeout(r, 200));
  reset = linkIn(EMAIL, 'Reset your');
}
check('forgot: reset email in outbox', Boolean(reset));
await page.goto(reset.replace('http://localhost:5173', BASE), { waitUntil: 'networkidle' });
await page.getByLabel(/^New password/).fill('short');
await page.getByRole('button', { name: 'Save new password' }).click();
check('reset: weak password inline', await visible(page.getByText('Use at least 10 characters')));
await page.getByLabel(/^New password/).fill('MeeraNewPass2027');
await page.getByLabel('Confirm new password').fill('MeeraNewPass2027');
await page.getByRole('button', { name: 'Save new password' }).click();
await page.waitForURL(/\/login$/);
check('reset: back to login with toast', await visible(page.getByText('Password changed')));
await page.getByLabel('Email').fill(EMAIL);
await page.getByLabel(/^Password/).fill('MeeraNewPass2027');
await page.getByRole('button', { name: 'Log in' }).click();
await page.waitForURL(/\/account$/);
check('reset: login with new password', true);
await page.goto(reset.replace('http://localhost:5173', BASE), { waitUntil: 'networkidle' });
await page.getByLabel(/^New password/).fill('AnotherPass2028');
await page.getByLabel('Confirm new password').fill('AnotherPass2028');
await page.getByRole('button', { name: 'Save new password' }).click();
check('reset: link works only once', await visible(page.getByText('This link was already used')));

// ---- Phone ---------------------------------------------------------------------------------------------------
await page.setViewportSize({ width: 360, height: 780 });
await page.goto(`${BASE}/products/acetone`, { waitUntil: 'networkidle' });
const card = page.locator('#packs ul > li').filter({ hasText: '2.5 L' });
await card.getByRole('button', { name: /^Add/ }).click();
check('phone: add from pack card', await visible(card.getByText('2 in your cart')));
const noScroll = async () =>
  (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) === 0;
check('phone: product page no sideways scroll', await noScroll());
// Order bar: adds the pack chosen in the price box (D-075)
await panel().getByRole('button', { name: 'Keep shopping' }).click();
await panel().waitFor({ state: 'hidden' });
const orderBar = page.getByRole('region', { name: 'Quick order' });
await page.getByRole('heading', { name: 'Description' }).scrollIntoViewIfNeeded();
check(
  'phone: order bar shows pack, price and quantity',
  (await visible(orderBar.getByRole('button', { name: /^Add 2 to cart/ }))) &&
    (await orderBar.innerText()).includes('2.5 L Glass bottle') &&
    (await orderBar.innerText()).includes('₹1,500.00 per pack'),
);
check(
  'phone: messages appear above the order bar',
  await page.evaluate(() => {
    const barTop = document.querySelector('[data-order-bar]').getBoundingClientRect().top;
    return [...document.querySelectorAll('[data-toasts] > *')].every(
      (toast) => toast.getBoundingClientRect().bottom <= barTop,
    );
  }),
);
await page.screenshot({ path: `${OUT}/product-bar-360.png` });
await orderBar.getByRole('button', { name: /^Add 2 to cart/ }).click();
check(
  'phone: order bar adds to the cart',
  (await visible(panel())) && (await visible(card.getByText('4 in your cart'))),
);
await page.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
check('phone: cart no sideways scroll', await noScroll());
await page.screenshot({ path: `${OUT}/cart-360.png`, fullPage: true });
await page.goto(`${BASE}/checkout`, { waitUntil: 'networkidle' });
check('phone: checkout no sideways scroll', await noScroll());
await page.screenshot({ path: `${OUT}/checkout-360.png`, fullPage: true });
await page.goto(`${BASE}/account/orders/${orderNumber}`, { waitUntil: 'networkidle' });
check('phone: order page no sideways scroll', await noScroll());
await page.screenshot({ path: `${OUT}/order-360.png`, fullPage: true });

// ---- Admin has no cart -----------------------------------------------------------------------------------------
const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await adminCtx.request.post(`${BASE}/api/v1/auth/login`, {
  data: { email: ADMIN.email, password: ADMIN.password },
});
const adminPage = await adminCtx.newPage();
await adminPage.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
check(
  'admin: cart page explains customer-only',
  await visible(adminPage.getByRole('heading', { name: 'This page is for customer accounts' })),
);
await adminPage.goto(`${BASE}/products/acetone`, { waitUntil: 'networkidle' });
check(
  'admin: product page says ordering is for customers',
  await visible(adminPage.locator('#packs table').getByText('Ordering is for customer accounts')),
);

await browser.close();
finish(results, errors);
