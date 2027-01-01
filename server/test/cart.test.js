// Integration tests: the saved cart (/api/v1/cart), Phase 6.
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { loginAs, loginCustomer, ORIGIN, resetDatabase, seedCatalogue } from './helpers.js';

const app = createApp();
const API = '/api/v1/cart';
const PRIVATE = [
  'sourceType',
  'OTHER_COMPANY',
  'seller',
  'Secret Seller',
  'internalNotes',
  'SECRET-NOTE',
];

let catalogue;
let agent;

beforeEach(async () => {
  await resetDatabase();
  catalogue = await seedCatalogue();
  ({ agent } = await loginCustomer(app));
});
after(() => prisma.$disconnect());

const add = (variantId, quantity) =>
  agent.post(`${API}/items`).set('Origin', ORIGIN).send({ variantId, quantity });

describe('access', () => {
  test('visitors 401, admins 403', async () => {
    assert.equal((await request(app).get(API)).status, 401);
    const admin = await loginAs(app);
    assert.equal((await admin.agent.get(API)).status, 403);
  });
});

describe('adding and changing', () => {
  test('an empty cart', async () => {
    const res = await agent.get(API);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.cart.items, []);
    assert.equal(res.body.data.cart.summary.canCheckout, false);
  });

  test('add a priced and a quote-only pack: totals come from the server', async () => {
    await add(catalogue.priced.id, 4);
    const res = await add(catalogue.quote.id, 1);
    assert.equal(res.status, 200);
    const { items, summary } = res.body.data.cart;
    assert.equal(items.length, 2);
    const priced = items.find((line) => line.variantId === catalogue.priced.id);
    assert.equal(priced.variant.price, '1500.00');
    assert.equal(priced.lineTotal, '6000.00');
    assert.equal(priced.product.name, 'Acetone');
    const quote = items.find((line) => line.variantId === catalogue.quote.id);
    assert.equal(quote.variant.price, null);
    assert.equal(quote.lineTotal, null);
    assert.deepEqual(summary, {
      lineCount: 2,
      packCount: 5,
      subtotal: '6000.00',
      hasUnpricedItems: true,
      problems: 0,
      canCheckout: true,
    });
    const body = JSON.stringify(res.body);
    for (const secret of PRIVATE)
      assert.ok(!body.includes(secret), `cart must not contain "${secret}"`);
  });

  test('adding the same pack again adds to the quantity', async () => {
    await add(catalogue.priced.id, 2);
    const res = await add(catalogue.priced.id, 4);
    assert.equal(res.body.data.cart.items[0].quantity, 6);
  });

  test('minimum order and step rules', async () => {
    const below = await add(catalogue.priced.id, 1);
    assert.equal(below.status, 400);
    assert.equal(below.body.error.details[0].message, 'Minimum order is 2 packs');
    const step = await add(catalogue.priced.id, 3);
    assert.equal(step.body.error.details[0].message, 'Order in steps of 2 packs');
    await add(catalogue.priced.id, 2);
    const merged = await add(catalogue.priced.id, 1);
    assert.match(merged.body.error.details[0].message, /you already have 2 in your cart/);
  });

  test('inactive packs, draft products and unknown ids cannot be added', async () => {
    for (const id of [
      catalogue.hidden.id,
      catalogue.draft.id,
      '0190d6a0-0000-7000-8000-000000000000',
    ]) {
      const res = await add(id, 1);
      assert.equal(res.status, 404, id);
    }
    assert.equal((await add('not-a-uuid', 1)).status, 400);
  });

  test('set quantity and remove', async () => {
    await add(catalogue.priced.id, 2);
    const set = await agent
      .patch(`${API}/items/${catalogue.priced.id}`)
      .set('Origin', ORIGIN)
      .send({ quantity: 10 });
    assert.equal(set.body.data.cart.items[0].quantity, 10);
    const bad = await agent
      .patch(`${API}/items/${catalogue.priced.id}`)
      .set('Origin', ORIGIN)
      .send({ quantity: 0 });
    assert.equal(bad.status, 400);
    const removed = await agent.delete(`${API}/items/${catalogue.priced.id}`).set('Origin', ORIGIN);
    assert.equal(removed.body.data.cart.items.length, 0);
  });
});

describe('out of stock (D-076)', () => {
  const setAvailability = (variantId, availability) =>
    prisma.productVariant.update({ where: { id: variantId }, data: { availability } });

  test('cannot be added', async () => {
    await setAvailability(catalogue.priced.id, 'OUT_OF_STOCK');
    const res = await add(catalogue.priced.id, 2);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'OUT_OF_STOCK');
    assert.equal(await prisma.cartItem.count(), 0);
  });

  test('already in the cart: marked, not counted, blocks checkout until back in stock', async () => {
    await add(catalogue.priced.id, 2);
    await setAvailability(catalogue.priced.id, 'OUT_OF_STOCK');
    const { items, summary } = (await agent.get(API)).body.data.cart;
    assert.equal(items[0].problem.code, 'OUT_OF_STOCK');
    assert.equal(summary.subtotal, '0.00');
    assert.equal(summary.canCheckout, false);
    const change = await agent
      .patch(`${API}/items/${catalogue.priced.id}`)
      .set('Origin', ORIGIN)
      .send({ quantity: 4 });
    assert.equal(change.status, 409);
    await setAvailability(catalogue.priced.id, 'IN_STOCK');
    assert.equal((await agent.get(API)).body.data.cart.summary.canCheckout, true);
  });
});

describe('when the catalogue changes', () => {
  test('a pack switched off stays in the cart, marked, and blocks checkout', async () => {
    await add(catalogue.priced.id, 2);
    await prisma.productVariant.update({
      where: { id: catalogue.priced.id },
      data: { isActive: false },
    });
    const { items, summary } = (await agent.get(API)).body.data.cart;
    assert.equal(items[0].problem.code, 'UNAVAILABLE');
    assert.equal(items[0].lineTotal, null);
    assert.equal(summary.subtotal, '0.00');
    assert.equal(summary.canCheckout, false);
  });

  test('a new minimum order is shown as a quantity problem', async () => {
    await add(catalogue.priced.id, 2);
    await prisma.productVariant.update({
      where: { id: catalogue.priced.id },
      data: { minOrderQty: 4 },
    });
    const { items } = (await agent.get(API)).body.data.cart;
    assert.deepEqual(items[0].problem, { code: 'QUANTITY', message: 'Minimum order is 4 packs' });
  });

  test('a new price is used straight away', async () => {
    await add(catalogue.priced.id, 2);
    await prisma.productVariant.update({
      where: { id: catalogue.priced.id },
      data: { price: '1750.50' },
    });
    const { items, summary } = (await agent.get(API)).body.data.cart;
    assert.equal(items[0].lineTotal, '3501.00');
    assert.equal(summary.subtotal, '3501.00');
  });
});
