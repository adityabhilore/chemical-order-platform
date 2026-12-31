// Integration tests: Admin Panel order requests, customers, notification log and
// dashboard (/api/v1/admin/...), Phase 7. Decisions D-057 to D-061.
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import {
  fakeMailer,
  loginAs,
  loginCustomer,
  ORIGIN,
  resetDatabase,
  seedCatalogue,
} from './helpers.js';

const app = createApp();
const ADMIN = '/api/v1/admin';

let catalogue;
let customer;
let admin;
let mail;
let order; // the customer's order request: 4 × ₹1500 + 1 drum on quote

async function placeOrder(agent = customer.agent, addressId = customer.address.id) {
  await agent
    .post('/api/v1/cart/items')
    .set('Origin', ORIGIN)
    .send({ variantId: catalogue.priced.id, quantity: 4 });
  await agent
    .post('/api/v1/cart/items')
    .set('Origin', ORIGIN)
    .send({ variantId: catalogue.quote.id, quantity: 1 });
  const res = await agent.post('/api/v1/orders').set('Origin', ORIGIN).send({ addressId });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.order;
}

const adminGet = (path) => admin.agent.get(`${ADMIN}${path}`);
const adminSend = (method, path, body) =>
  admin.agent[method](`${ADMIN}${path}`).set('Origin', ORIGIN).send(body);

beforeEach(async () => {
  await resetDatabase();
  mail = fakeMailer();
  catalogue = await seedCatalogue();
  customer = await loginCustomer(app);
  admin = await loginAs(app);
  order = await placeOrder();
  await mail.settled();
});
afterEach(() => mail.restore());
after(() => prisma.$disconnect());

describe('access', () => {
  test('visitors get 401 and customers 403 on every admin area', async () => {
    for (const path of ['/orders', '/customers', '/notifications', '/dashboard']) {
      assert.equal((await request(app).get(`${ADMIN}${path}`)).status, 401, path);
      assert.equal((await customer.agent.get(`${ADMIN}${path}`)).status, 403, path);
    }
  });
});

describe('order request list and detail', () => {
  test('lists requests with search and filters', async () => {
    const list = await adminGet('/orders');
    assert.equal(list.status, 200);
    assert.equal(list.body.data.total, 1);
    const [row] = list.body.data.items;
    assert.equal(row.orderNumber, order.orderNumber);
    assert.equal(row.companyName, 'Buyer Industries');
    assert.equal(row.itemCount, 2);
    assert.equal(row.hasUnpricedItems, true);

    for (const q of ['buyer ind', order.orderNumber.slice(-6), 'acetone', '98765']) {
      assert.equal((await adminGet(`/orders?q=${encodeURIComponent(q)}`)).body.data.total, 1, q);
    }
    assert.equal((await adminGet('/orders?q=nothing-like-this')).body.data.total, 0);
    assert.equal((await adminGet('/orders?status=PENDING')).body.data.total, 1);
    assert.equal((await adminGet('/orders?status=CONFIRMED')).body.data.total, 0);
    assert.equal((await adminGet('/orders?pricing=needs-price')).body.data.total, 1);
    assert.equal((await adminGet(`/orders?customerId=${customer.user.id}`)).body.data.total, 1);
    assert.equal((await adminGet('/orders?status=WRONG')).status, 400);
  });

  test('detail shows private fields to the admin only', async () => {
    const res = await adminGet(`/orders/${order.orderNumber}`);
    assert.equal(res.status, 200);
    const detail = res.body.data.order;
    const priced = detail.items.find((item) => item.variantSku === 'ACE-AR-2.5L');
    assert.equal(priced.sourceType, 'OTHER_COMPANY');
    assert.equal(priced.seller.name, 'Secret Seller Pvt Ltd');
    assert.equal(detail.user.email, 'buyer@example.com');
    assert.equal(detail.statusHistory[0].toStatus, 'PENDING');
    assert.equal(detail.notifications.length, 2); // customer + team emails
    assert.equal((await adminGet('/orders/ORQ-2026-999999')).status, 404);
    assert.equal((await adminGet('/orders/not-a-number')).status, 404);
  });
});

describe('changing the status (any status, D-057)', () => {
  test('changes, logs who did it, and sends NO email to the customer', async () => {
    const res = await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'SHIPPED',
      expectedStatus: 'PENDING',
      note: 'Skipped ahead: partner shipped directly',
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const detail = res.body.data.order;
    assert.equal(detail.status, 'SHIPPED');
    const last = detail.statusHistory.at(-1);
    assert.equal(last.fromStatus, 'PENDING');
    assert.equal(last.toStatus, 'SHIPPED');
    assert.equal(last.changedBy.id, admin.user.id);
    assert.equal(last.note, 'Skipped ahead: partner shipped directly');

    // Going back is allowed too (free choice)
    const back = await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'CONFIRMED',
      expectedStatus: 'SHIPPED',
    });
    assert.equal(back.body.data.order.status, 'CONFIRMED');

    await mail.settled();
    assert.equal(await prisma.notificationLog.count(), 2, 'no new emails');

    const mine = await customer.agent.get(`/api/v1/orders/${order.orderNumber}`);
    assert.equal(mine.body.data.order.status, 'CONFIRMED');
    assert.equal(mine.body.data.order.canCancel, false);
  });

  test('refuses a stale change instead of overwriting someone else', async () => {
    await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'CONFIRMED',
      expectedStatus: 'PENDING',
    });
    const stale = await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'CANCELLED',
      expectedStatus: 'PENDING',
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, 'ORDER_STATUS_CHANGED');
    assert.match(stale.body.error.message, /now Confirmed/);
  });

  test('same status or unknown status is a validation error', async () => {
    const same = await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'PENDING',
      expectedStatus: 'PENDING',
    });
    assert.equal(same.status, 400);
    assert.equal(same.body.error.details[0].field, 'status');
    const wrong = await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'SUCCESS',
      expectedStatus: 'PENDING',
    });
    assert.equal(wrong.status, 400);
  });

  test('a cancel reason is shown to the customer and cleared when re-opened', async () => {
    await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'CANCELLED',
      expectedStatus: 'PENDING',
      cancelReason: 'Product discontinued by the manufacturer',
      note: 'Internal: partner stopped production',
    });
    let mine = (await customer.agent.get(`/api/v1/orders/${order.orderNumber}`)).body.data.order;
    assert.equal(mine.status, 'CANCELLED');
    assert.equal(mine.cancelReason, 'Product discontinued by the manufacturer');
    assert.ok(!JSON.stringify(mine).includes('partner stopped'), 'admin note stays private');

    await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'PENDING',
      expectedStatus: 'CANCELLED',
    });
    mine = (await customer.agent.get(`/api/v1/orders/${order.orderNumber}`)).body.data.order;
    assert.equal(mine.cancelReason, null);
    assert.equal(mine.canCancel, true);
  });
});

describe('prices (D-058)', () => {
  const lineOf = (detail, sku) => detail.items.find((item) => item.variantSku === sku);

  test('admin prices a quote line: server recalculates and logs it, customer sees it', async () => {
    const before = (await adminGet(`/orders/${order.orderNumber}`)).body.data.order;
    const quote = lineOf(before, 'ACE-200L');
    const priced = lineOf(before, 'ACE-AR-2.5L');
    const res = await adminSend('patch', `/orders/${order.orderNumber}/prices`, {
      items: [
        { id: quote.id, unitPrice: '18500.50' },
        { id: priced.id, unitPrice: '1500' }, // unchanged: not logged
      ],
      subtotal: '1', // ignored (rule 6)
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.changed, 1);
    const after = res.body.data.order;
    assert.equal(after.subtotal, '24500.5');
    assert.equal(after.hasUnpricedItems, false);
    assert.equal(lineOf(after, 'ACE-200L').priceStatus, 'CONFIRMED');
    assert.equal(lineOf(after, 'ACE-200L').lineTotal, '18500.5');
    assert.equal(after.priceChanges.length, 1);
    assert.equal(after.priceChanges[0].oldUnitPrice, null);
    assert.equal(after.priceChanges[0].newUnitPrice, '18500.5');
    assert.equal(after.priceChanges[0].changedBy.id, admin.user.id);

    const mine = (await customer.agent.get(`/api/v1/orders/${order.orderNumber}`)).body.data.order;
    assert.equal(mine.subtotal, '24500.5');
    assert.equal(mine.hasUnpricedItems, false);
    assert.ok(!('priceChanges' in mine));

    // Back to "Request a Quote"
    const cleared = await adminSend('patch', `/orders/${order.orderNumber}/prices`, {
      items: [{ id: quote.id, unitPrice: '' }],
    });
    assert.equal(cleared.body.data.changed, 1);
    assert.equal(cleared.body.data.order.subtotal, '6000');
    assert.equal(cleared.body.data.order.hasUnpricedItems, true);
    assert.equal(lineOf(cleared.body.data.order, 'ACE-200L').priceStatus, 'ON_REQUEST');
  });

  test('rejects zero, bad amounts, unknown and repeated lines', async () => {
    const detail = (await adminGet(`/orders/${order.orderNumber}`)).body.data.order;
    const quote = lineOf(detail, 'ACE-200L');
    const zero = await adminSend('patch', `/orders/${order.orderNumber}/prices`, {
      items: [{ id: quote.id, unitPrice: '0' }],
    });
    assert.equal(zero.status, 400);
    assert.equal(zero.body.error.details[0].field, 'items.0.unitPrice');
    const text = await adminSend('patch', `/orders/${order.orderNumber}/prices`, {
      items: [{ id: quote.id, unitPrice: '12.345' }],
    });
    assert.equal(text.status, 400);
    const unknown = await adminSend('patch', `/orders/${order.orderNumber}/prices`, {
      items: [{ id: catalogue.priced.id, unitPrice: '10' }],
    });
    assert.equal(unknown.status, 400);
    const twice = await adminSend('patch', `/orders/${order.orderNumber}/prices`, {
      items: [
        { id: quote.id, unitPrice: '10' },
        { id: quote.id, unitPrice: '20' },
      ],
    });
    assert.equal(twice.status, 400);
    assert.equal(await prisma.orderPriceChange.count(), 0);
  });

  test('a cancelled request cannot be re-priced', async () => {
    await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'CANCELLED',
      expectedStatus: 'PENDING',
    });
    const detail = (await adminGet(`/orders/${order.orderNumber}`)).body.data.order;
    const res = await adminSend('patch', `/orders/${order.orderNumber}/prices`, {
      items: [{ id: lineOf(detail, 'ACE-200L').id, unitPrice: '100' }],
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'ORDER_CANCELLED');
  });
});

describe('internal notes', () => {
  test('saved for the team, never shown to the customer', async () => {
    const res = await adminSend('patch', `/orders/${order.orderNumber}/notes`, {
      internalNotes: 'TEAM-ONLY: call partner for drum price',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.order.internalNotes, 'TEAM-ONLY: call partner for drum price');
    const mine = await customer.agent.get(`/api/v1/orders/${order.orderNumber}`);
    assert.ok(!JSON.stringify(mine.body).includes('TEAM-ONLY'));
    const blank = await adminSend('patch', `/orders/${order.orderNumber}/notes`, {
      internalNotes: '  ',
    });
    assert.equal(blank.body.data.order.internalNotes, null);
  });
});

describe('customers (D-059)', () => {
  test('lists and searches customers only, with order counts', async () => {
    const list = await adminGet('/customers');
    assert.equal(list.status, 200);
    assert.equal(list.body.data.total, 1, 'admins are not listed');
    const [row] = list.body.data.items;
    assert.equal(row.email, 'buyer@example.com');
    assert.equal(row.customerProfile.companyName, 'Buyer Industries');
    assert.equal(row.orderCount, 1);
    assert.ok(row.lastOrderAt);
    assert.ok(!JSON.stringify(list.body).includes('passwordHash'));
    for (const q of ['buyer ind', 'riya', '27AAPFU', '98765']) {
      assert.equal((await adminGet(`/customers?q=${encodeURIComponent(q)}`)).body.data.total, 1, q);
    }
    assert.equal((await adminGet('/customers?status=inactive')).body.data.total, 0);
  });

  test('detail has the address book and orders by status; admins are not customers', async () => {
    const res = await adminGet(`/customers/${customer.user.id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.customer.addresses.length, 1);
    assert.deepEqual(res.body.data.customer.ordersByStatus, { PENDING: 1 });
    assert.equal((await adminGet(`/customers/${admin.user.id}`)).status, 404);
    assert.equal((await adminGet('/customers/not-an-id')).status, 404);
  });

  test('blocking logs the customer out at once; unblocking lets them log in again', async () => {
    const blocked = await adminSend('patch', `/customers/${customer.user.id}/status`, {
      isActive: false,
    });
    assert.equal(blocked.status, 200);
    assert.equal(blocked.body.data.customer.isActive, false);

    const now = await customer.agent.get('/api/v1/orders');
    assert.equal(now.status, 403);
    assert.equal(now.body.error.code, 'ACCOUNT_DISABLED');
    const refreshed = await customer.agent.post('/api/v1/auth/refresh').set('Origin', ORIGIN);
    assert.notEqual(refreshed.status, 200);
    assert.equal(
      await prisma.refreshToken.count({ where: { userId: customer.user.id, revokedAt: null } }),
      0,
    );

    await adminSend('patch', `/customers/${customer.user.id}/status`, { isActive: true });
    const again = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'buyer@example.com', password: 'AdminPass123' });
    assert.equal(again.status, 200);
    assert.equal(
      (await adminSend('patch', `/customers/${admin.user.id}/status`, { isActive: false })).status,
      404,
    );
  });
});

describe('notification log (D-060)', () => {
  test('lists emails with counts, and re-sends a failed order email', async () => {
    mail.restore();
    mail = fakeMailer({ fail: true });
    const second = await placeOrder();
    await mail.settled();

    const list = await adminGet('/notifications?status=FAILED');
    assert.equal(list.status, 200);
    assert.equal(list.body.data.counts.FAILED, 2);
    const failed = list.body.data.items.find((row) => row.type === 'ORDER_REQUEST_CUSTOMER');
    assert.equal(failed.order.orderNumber, second.orderNumber);
    assert.equal(failed.canRetry, true);
    assert.match(failed.lastError, /SMTP connection refused/);

    mail.restore();
    mail = fakeMailer();
    const retry = await adminSend('post', `/notifications/${failed.id}/retry`);
    assert.equal(retry.status, 200, JSON.stringify(retry.body));
    assert.equal(retry.body.data.sent, true);
    assert.equal(retry.body.data.notification.status, 'SENT');
    assert.equal(retry.body.data.notification.attempts, 2);
    assert.equal(retry.body.data.notification.canRetry, false);
    assert.ok(mail.sent.some((m) => m.subject.includes(second.orderNumber)));

    const again = await adminSend('post', `/notifications/${failed.id}/retry`);
    assert.equal(again.status, 409);
    assert.equal((await adminGet(`/notifications?q=${second.orderNumber}`)).body.data.total, 2);
  });

  test('account emails cannot be re-sent from the log', async () => {
    mail.restore();
    mail = fakeMailer({ fail: true });
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .set('Origin', ORIGIN)
      .send({ email: 'buyer@example.com' });
    await mail.settled();
    const list = await adminGet('/notifications?type=ACCOUNT_PASSWORD_RESET');
    const [row] = list.body.data.items;
    assert.equal(row.status, 'FAILED');
    assert.equal(row.canRetry, false);
    const res = await adminSend('post', `/notifications/${row.id}/retry`);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'NOT_RETRYABLE');
  });
});

describe('dashboard (D-061)', () => {
  test('numbers come from the database', async () => {
    const res = await adminGet('/dashboard');
    assert.equal(res.status, 200);
    const data = res.body.data;
    assert.equal(data.orders.total, 1);
    assert.equal(data.orders.pending, 1);
    assert.equal(data.orders.needsPrice, 1);
    assert.equal(data.orders.last30Days, 1);
    assert.equal(data.orders.pricedValueLast30Days, '6000');
    assert.equal(data.customers.total, 1);
    assert.equal(data.customers.newLast30Days, 1);
    assert.equal(data.products.PUBLISHED, 1);
    assert.equal(data.products.DRAFT, 1);
    assert.equal(data.failedEmails, 0);
    assert.equal(data.ordersPerDay.length, 30);
    assert.equal(data.ordersPerDay.at(-1).count, 1, 'today (IST) has the request');
    assert.equal(
      data.ordersPerDay.reduce((sum, day) => sum + day.count, 0),
      1,
    );
    assert.equal(data.recentPending[0].orderNumber, order.orderNumber);
    assert.equal(data.recentPending[0].itemCount, 2);
    assert.equal(data.topProducts[0].name, 'Acetone');
    assert.equal(data.topProducts[0].requests, 1);
    assert.equal(data.topProducts[0].packs, 5);

    // Cancelled requests leave the value and the top products
    await adminSend('post', `/orders/${order.orderNumber}/status`, {
      status: 'CANCELLED',
      expectedStatus: 'PENDING',
    });
    const after = (await adminGet('/dashboard')).body.data;
    assert.equal(after.orders.pending, 0);
    assert.equal(after.orders.needsPrice, 0);
    assert.equal(after.orders.pricedValueLast30Days, '0');
    assert.equal(after.topProducts.length, 0);
    assert.equal(after.orders.byStatus.CANCELLED, 1);
  });
});
