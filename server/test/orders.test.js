// Integration tests: sending and viewing order requests (/api/v1/orders), Phase 6.
// Business rules checked here: 5 (save first, then notify), 6 (snapshot + server totals),
// 7 (statuses), 3 (nothing private in customer answers).
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { fakeMailer, loginCustomer, ORIGIN, resetDatabase, seedCatalogue } from './helpers.js';

const app = createApp();
const API = '/api/v1/orders';
const PRIVATE = [
  'sourceType',
  'OTHER_COMPANY',
  'seller',
  'Secret Seller',
  'internalNotes',
  'SECRET-NOTE',
  'productId',
  'variantId',
  'userId',
];

let catalogue;
let customer;
let mail;

async function fillCart(agent = customer.agent) {
  await agent
    .post('/api/v1/cart/items')
    .set('Origin', ORIGIN)
    .send({ variantId: catalogue.priced.id, quantity: 4 });
  await agent
    .post('/api/v1/cart/items')
    .set('Origin', ORIGIN)
    .send({ variantId: catalogue.quote.id, quantity: 1 });
}

const place = (body, agent = customer.agent) => agent.post(API).set('Origin', ORIGIN).send(body);

beforeEach(async () => {
  await resetDatabase();
  mail = fakeMailer();
  catalogue = await seedCatalogue();
  customer = await loginCustomer(app);
});
afterEach(() => mail.restore());
after(() => prisma.$disconnect());

describe('sending an order request', () => {
  test('saves a snapshot with server-side totals, empties the cart, emails customer and team', async () => {
    await fillCart();
    const res = await place({
      addressId: customer.address.id,
      customerNote: 'Please call before delivery',
      subtotal: '1.00', // ignored: totals are never taken from the browser (rule 6)
      status: 'DELIVERED',
    });
    assert.equal(res.status, 201);
    const { order } = res.body.data;
    assert.match(order.orderNumber, /^ORQ-\d{4}-000001$/);
    assert.equal(order.status, 'PENDING');
    assert.equal(order.subtotal, '6000');
    assert.equal(order.hasUnpricedItems, true);
    assert.equal(order.companyName, 'Buyer Industries');
    assert.equal(order.gstin, '27AAPFU0939F1ZV');
    assert.equal(order.address.city, 'Pune');
    assert.equal(order.customerNote, 'Please call before delivery');
    assert.equal(order.canCancel, true);
    assert.deepEqual(
      order.history.map((h) => h.status),
      ['PENDING'],
    );
    assert.equal(order.items.length, 2);
    const priced = order.items.find((item) => item.variantSku === 'ACE-AR-2.5L');
    assert.equal(priced.unitPrice, '1500');
    assert.equal(priced.lineTotal, '6000');
    assert.equal(priced.gradeName, 'AR');
    assert.equal(priced.brandName, 'PureChem');
    const quote = order.items.find((item) => item.variantSku === 'ACE-200L');
    assert.equal(quote.priceStatus, 'ON_REQUEST');
    assert.equal(quote.unitPrice, null);

    const body = JSON.stringify(res.body);
    for (const secret of PRIVATE)
      assert.ok(!body.includes(secret), `order must not contain "${secret}"`);

    // Private snapshot is kept in the database for the team
    const saved = await prisma.orderItem.findFirst({ where: { variantSku: 'ACE-AR-2.5L' } });
    assert.equal(saved.sourceType, 'OTHER_COMPANY');
    assert.equal(saved.sellerId, catalogue.seller.id);

    const cart = await customer.agent.get('/api/v1/cart');
    assert.equal(cart.body.data.cart.items.length, 0);

    await mail.settled();
    const reread = await customer.agent.get(`${API}/${order.orderNumber}`);
    assert.equal(reread.body.data.order.confirmationEmail, 'SENT');
    const logs = await prisma.notificationLog.findMany({ orderBy: { createdAt: 'asc' } });
    assert.deepEqual(logs.map((log) => [log.type, log.recipient, log.status]).sort(), [
      ['ORDER_REQUEST_ADMIN', 'team@example.com', 'SENT'],
      ['ORDER_REQUEST_CUSTOMER', 'buyer@example.com', 'SENT'],
    ]);
    const toCustomer = mail.sent.find((m) => m.to === 'buyer@example.com');
    assert.match(toCustomer.subject, /We received your order request ORQ-/);
    assert.match(toCustomer.text, /This is not a confirmed order yet/);
    assert.match(toCustomer.text, /₹6,000\.00/);
    assert.ok(!toCustomer.text.includes('Partner') && !toCustomer.html.includes('Secret Seller'));
    const toTeam = mail.sent.find((m) => m.to === 'team@example.com');
    assert.match(toTeam.text, /Company: Buyer Industries/);
    assert.match(toTeam.text, /Please call before delivery/);
    assert.equal(toTeam.replyTo, 'buyer@example.com');
  });

  test('when email fails, the order still exists and the failure is logged (rule 5)', async () => {
    mail.restore();
    mail = fakeMailer({ fail: true });
    await fillCart();
    const res = await place({ addressId: customer.address.id });
    assert.equal(res.status, 201);
    await mail.settled();
    assert.equal(await prisma.order.count(), 1);
    const logs = await prisma.notificationLog.findMany();
    assert.equal(logs.length, 2);
    for (const log of logs) {
      assert.equal(log.status, 'FAILED');
      assert.equal(log.attempts, 1);
      assert.match(log.lastError, /SMTP connection refused/);
    }
    // The customer is not told that a copy was sent (D-076)
    const { orderNumber } = res.body.data.order;
    const order = (await customer.agent.get(`${API}/${orderNumber}`)).body.data.order;
    assert.equal(order.confirmationEmail, 'FAILED');
  });

  test('order numbers go up one by one, and a double click makes only one order', async () => {
    await fillCart();
    const [a, b] = await Promise.all([
      place({ addressId: customer.address.id }),
      place({ addressId: customer.address.id }),
    ]);
    assert.deepEqual([a.status, b.status].sort(), [201, 400]);
    assert.equal([a, b].find((r) => r.status === 400).body.error.code, 'CART_EMPTY');
    await fillCart();
    const next = await place({ addressId: customer.address.id });
    assert.match(next.body.data.order.orderNumber, /-000002$/);
  });

  test('an unconfirmed email is refused', async () => {
    const unverified = await loginCustomer(app, { email: 'new@example.com', verified: false });
    await fillCart(unverified.agent);
    const res = await place({ addressId: unverified.address.id }, unverified.agent);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'EMAIL_NOT_VERIFIED');
    assert.equal(await prisma.order.count(), 0);
  });

  test('empty cart, unknown address and changed cart are refused', async () => {
    assert.equal((await place({ addressId: customer.address.id })).body.error.code, 'CART_EMPTY');
    await fillCart();
    const other = await loginCustomer(app, { email: 'other@example.com' });
    const wrongAddress = await place({ addressId: other.address.id });
    assert.equal(wrongAddress.status, 400);
    assert.equal(wrongAddress.body.error.details[0].field, 'addressId');

    await prisma.product.update({ where: { id: catalogue.acetone.id }, data: { status: 'DRAFT' } });
    const changed = await place({ addressId: customer.address.id });
    assert.equal(changed.status, 409);
    assert.equal(changed.body.error.code, 'CART_CHANGED');
    assert.equal(await prisma.order.count(), 0);
    assert.equal((await customer.agent.get('/api/v1/cart')).body.data.cart.items.length, 2);
  });

  test('a pack that went out of stock stops the request (D-076)', async () => {
    await fillCart();
    await prisma.productVariant.update({
      where: { id: catalogue.priced.id },
      data: { availability: 'OUT_OF_STOCK' },
    });
    const res = await place({ addressId: customer.address.id });
    assert.equal(res.status, 409);
    assert.match(res.body.error.details[0].message, /Acetone: .*out of stock/);
    assert.equal(await prisma.order.count(), 0);
  });

  test('a later catalogue change never alters the saved order (snapshot)', async () => {
    await fillCart();
    const { orderNumber } = (await place({ addressId: customer.address.id })).body.data.order;
    await prisma.productVariant.update({
      where: { id: catalogue.priced.id },
      data: { price: '9999' },
    });
    await prisma.product.update({ where: { id: catalogue.acetone.id }, data: { name: 'Renamed' } });
    await prisma.address.update({ where: { id: customer.address.id }, data: { city: 'Mumbai' } });
    const order = (await customer.agent.get(`${API}/${orderNumber}`)).body.data.order;
    assert.equal(order.items.find((i) => i.variantSku === 'ACE-AR-2.5L').unitPrice, '1500');
    assert.equal(order.items[0].productName, 'Acetone');
    assert.equal(order.address.city, 'Pune');
  });
});

describe('order again (D-076)', () => {
  const reorder = (orderNumber, agent = customer.agent) =>
    agent.post(`${API}/${orderNumber}/reorder`).set('Origin', ORIGIN);
  const change = (variantId, data) =>
    prisma.productVariant.update({ where: { id: variantId }, data });
  const quantities = (cart) =>
    Object.fromEntries(cart.items.map((line) => [line.variantId, line.quantity]));
  let orderNumber;

  beforeEach(async () => {
    await fillCart();
    orderNumber = (await place({ addressId: customer.address.id })).body.data.order.orderNumber;
  });

  test("fills the cart at today's price; a second click changes nothing; no order is sent", async () => {
    await change(catalogue.priced.id, { price: '1600' });
    const res = await reorder(orderNumber);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { cart, added, adjusted, skipped } = res.body.data;
    assert.deepEqual([added, adjusted, skipped], [2, 0, []]);
    assert.deepEqual(quantities(cart), { [catalogue.priced.id]: 4, [catalogue.quote.id]: 1 });
    assert.equal(cart.summary.subtotal, '6400.00');
    const again = await Promise.all([reorder(orderNumber), reorder(orderNumber)]);
    for (const { body } of again) assert.deepEqual(quantities(body.data.cart), quantities(cart));
    assert.equal(await prisma.order.count(), 1);
    const body = JSON.stringify(res.body);
    for (const secret of PRIVATE.filter((name) => name !== 'variantId'))
      assert.ok(!body.includes(secret), `answer must not contain "${secret}"`);
  });

  test('packs that cannot be ordered are skipped with the reason', async () => {
    await change(catalogue.priced.id, { availability: 'OUT_OF_STOCK' });
    await change(catalogue.quote.id, { isActive: false });
    const { added, skipped, cart } = (await reorder(orderNumber)).body.data;
    assert.equal(added, 0);
    assert.deepEqual(skipped.map((item) => `${item.name}: ${item.reason}`).sort(), [
      'Acetone, 2.5 L: out of stock',
      'Acetone, 200 L HDPE drum: no longer available',
    ]);
    assert.equal(cart.items.length, 0);
  });

  test('a new minimum raises the quantity; a larger quantity in the cart is kept', async () => {
    await change(catalogue.priced.id, { minOrderQty: 5, orderQtyStep: 3 });
    const first = (await reorder(orderNumber)).body.data;
    assert.equal(quantities(first.cart)[catalogue.priced.id], 6);
    assert.equal(first.adjusted, 1);
    await customer.agent
      .patch(`/api/v1/cart/items/${catalogue.priced.id}`)
      .set('Origin', ORIGIN)
      .send({ quantity: 30 });
    const second = (await reorder(orderNumber)).body.data;
    assert.equal(quantities(second.cart)[catalogue.priced.id], 30);
    assert.equal(second.adjusted, 0);
  });

  test("another customer's order answers 404 and their cart stays empty", async () => {
    const other = await loginCustomer(app, { email: 'other@example.com' });
    assert.equal((await reorder(orderNumber, other.agent)).status, 404);
    assert.equal(await prisma.cartItem.count(), 0);
  });
});

describe('viewing and cancelling', () => {
  test("lists only the customer's own orders; another customer's answers 404", async () => {
    await fillCart();
    const { orderNumber } = (await place({ addressId: customer.address.id })).body.data.order;
    const list = await customer.agent.get(API);
    assert.equal(list.body.data.total, 1);
    assert.deepEqual(list.body.data.items[0].productNames, ['Acetone', 'Acetone']);
    assert.equal(list.body.data.items[0].itemCount, 2);

    const other = await loginCustomer(app, { email: 'other@example.com' });
    assert.equal((await other.agent.get(API)).body.data.total, 0);
    assert.equal((await other.agent.get(`${API}/${orderNumber}`)).status, 404);
    assert.equal(
      (await other.agent.post(`${API}/${orderNumber}/cancel`).set('Origin', ORIGIN).send({}))
        .status,
      404,
    );
    assert.equal((await customer.agent.get(`${API}/not-a-number`)).status, 404);
  });

  test('cancel while pending, with history and a team email; not after confirmation', async () => {
    await fillCart();
    const { orderNumber } = (await place({ addressId: customer.address.id })).body.data.order;
    const res = await customer.agent
      .post(`${API}/${orderNumber}/cancel`)
      .set('Origin', ORIGIN)
      .send({ reason: 'Ordered by mistake' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.order.status, 'CANCELLED');
    assert.equal(res.body.data.order.cancelReason, 'Ordered by mistake');
    assert.equal(res.body.data.order.canCancel, false);
    assert.deepEqual(
      res.body.data.order.history.map((h) => h.status),
      ['PENDING', 'CANCELLED'],
    );
    await mail.settled();
    assert.ok(
      mail.sent.some(
        (m) => m.subject.startsWith('Cancelled:') && m.text.includes('Ordered by mistake'),
      ),
    );

    const again = await customer.agent
      .post(`${API}/${orderNumber}/cancel`)
      .set('Origin', ORIGIN)
      .send({});
    assert.equal(again.status, 409);

    await fillCart();
    const second = (await place({ addressId: customer.address.id })).body.data.order.orderNumber;
    await prisma.order.update({ where: { orderNumber: second }, data: { status: 'CONFIRMED' } });
    const confirmed = await customer.agent
      .post(`${API}/${second}/cancel`)
      .set('Origin', ORIGIN)
      .send({});
    assert.equal(confirmed.status, 409);
    assert.equal(confirmed.body.error.code, 'ORDER_NOT_CANCELLABLE');
  });
});
