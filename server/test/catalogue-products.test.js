// Integration tests: admin products, variants, supplier offers, specifications.
// Run: npm test -w server
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { createOrderWith, loginAs, resetDatabase } from './helpers.js';

const app = createApp();
const API = '/api/v1/admin';
let admin;
let category;
let grade;

beforeEach(async () => {
  await resetDatabase();
  ({ agent: admin } = await loginAs(app));
  category = (await admin.post(`${API}/categories`).send({ name: 'Bases' })).body.data.item;
  grade = (await admin.post(`${API}/grades`).send({ name: 'LR' })).body.data.item;
});
after(() => prisma.$disconnect());

async function newProduct(overrides = {}) {
  const res = await admin.post(`${API}/products`).send({
    name: 'Sodium Hydroxide',
    categoryId: category.id,
    sourceType: 'OUR_COMPANY',
    casNumber: '1310-73-2',
    ...overrides,
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.product;
}

async function addVariant(productId, overrides = {}) {
  const res = await admin.post(`${API}/products/${productId}/variants`).send({
    gradeId: grade.id,
    packSize: '25',
    packUnit: 'KG',
    priceStatus: 'ON_REQUEST',
    availability: 'IN_STOCK',
    ...overrides,
  });
  return res;
}

describe('products', () => {
  test('a new product starts as Draft with an automatic slug', async () => {
    const product = await newProduct({ synonyms: 'Caustic soda\nLye' });
    assert.equal(product.status, 'DRAFT');
    assert.equal(product.slug, 'sodium-hydroxide');
    assert.deepEqual(product.synonyms, ['Caustic soda', 'Lye']);
    assert.equal(product.category.name, 'Bases');
    assert.equal(product.sourceType, 'OUR_COMPANY');
    assert.deepEqual(product.variants, []);

    const second = await newProduct();
    assert.equal(second.slug, 'sodium-hydroxide-2');
  });

  test('refuses a wrong CAS number and a missing category', async () => {
    const res = await admin.post(`${API}/products`).send({
      name: 'Bad',
      sourceType: 'OUR_COMPANY',
      casNumber: '1310-73-3',
    });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((detail) => detail.field).sort();
    assert.deepEqual(fields, ['casNumber', 'categoryId']);
  });

  test('cannot publish without an active variant; publishing sets the date once', async () => {
    const product = await newProduct();
    const blocked = await admin
      .post(`${API}/products/${product.id}/status`)
      .send({ status: 'PUBLISHED' });
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.error.code, 'CANNOT_PUBLISH');

    const detail = (await admin.get(`${API}/products/${product.id}`)).body.data;
    assert.equal(detail.publishProblems.length, 1);

    await addVariant(product.id);
    const published = await admin
      .post(`${API}/products/${product.id}/status`)
      .send({ status: 'PUBLISHED' });
    assert.equal(published.status, 200);
    const firstDate = published.body.data.product.publishedAt;
    assert.ok(firstDate);

    await admin.post(`${API}/products/${product.id}/status`).send({ status: 'ARCHIVED' });
    const again = await admin
      .post(`${API}/products/${product.id}/status`)
      .send({ status: 'PUBLISHED' });
    assert.equal(again.body.data.product.publishedAt, firstDate);
  });

  test('edit keeps the slug unless asked; status cannot be set through edit', async () => {
    const product = await newProduct();
    const res = await admin
      .patch(`${API}/products/${product.id}`)
      .send({ name: 'Caustic Soda Flakes', status: 'PUBLISHED', internalNotes: 'Margin low' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.product.name, 'Caustic Soda Flakes');
    assert.equal(res.body.data.product.slug, 'sodium-hydroxide');
    assert.equal(res.body.data.product.status, 'DRAFT');
    assert.equal(res.body.data.product.internalNotes, 'Margin low');

    const reslug = await admin.patch(`${API}/products/${product.id}`).send({ slug: '' });
    assert.equal(reslug.body.data.product.slug, 'caustic-soda-flakes');
  });

  test('list: search by CAS / SKU, filter by status and by parent category', async () => {
    const sub = (
      await admin.post(`${API}/categories`).send({ name: 'Hydroxides', parentId: category.id })
    ).body.data.item;
    const a = await newProduct({ categoryId: sub.id });
    await addVariant(a.id, { priceStatus: 'CONFIRMED', price: '1250.50', sku: 'NAOH-25' });
    await addVariant(a.id, { packSize: '50', priceStatus: 'CONFIRMED', price: '2400' });
    await newProduct({ name: 'Potassium Hydroxide', casNumber: '1310-58-3' });

    const byCas = (await admin.get(`${API}/products?q=1310-73`)).body.data;
    assert.deepEqual(
      byCas.items.map((item) => item.name),
      ['Sodium Hydroxide'],
    );
    assert.equal(byCas.items[0].variantCount, 2);
    assert.equal(byCas.items[0].priceFrom, '1250.50');
    assert.equal(byCas.items[0].priceTo, '2400.00');

    const bySku = (await admin.get(`${API}/products?q=naoh-25`)).body.data;
    assert.equal(bySku.total, 1);

    const byParent = (await admin.get(`${API}/products?categoryId=${category.id}`)).body.data;
    assert.equal(byParent.total, 2, 'top-level category includes its sub-categories');

    const drafts = (await admin.get(`${API}/products?status=PUBLISHED`)).body.data;
    assert.equal(drafts.total, 0);
  });

  test('replaces specifications in the given order', async () => {
    const product = await newProduct();
    const url = `${API}/products/${product.id}/specifications`;
    await admin.put(url).send({ items: [{ label: 'Old', value: '1' }] });
    const res = await admin.put(url).send({
      items: [
        { label: 'Assay', value: '99.0', unit: '%' },
        { label: 'Appearance', value: 'White flakes' },
      ],
    });
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.specifications.map((spec) => [
        spec.label,
        spec.value,
        spec.unit,
        spec.sortOrder,
      ]),
      [
        ['Assay', '99.0', '%', 0],
        ['Appearance', 'White flakes', null, 1],
      ],
    );
  });

  test('delete: refused when ordered (archive instead), otherwise removes everything', async () => {
    const ordered = await newProduct();
    const variant = (await addVariant(ordered.id)).body.data.product.variants[0];
    await createOrderWith(variant.id);
    const refused = await admin.delete(`${API}/products/${ordered.id}`);
    assert.equal(refused.status, 409);
    assert.match(refused.body.error.message, /Archive it instead/);

    const unused = await newProduct({ name: 'Unused' });
    await addVariant(unused.id);
    await admin
      .put(`${API}/products/${unused.id}/specifications`)
      .send({ items: [{ label: 'A', value: 'B' }] });
    const res = await admin.delete(`${API}/products/${unused.id}`);
    assert.equal(res.status, 200);
    assert.equal(await prisma.product.count({ where: { id: unused.id } }), 0);
    assert.equal(await prisma.productVariant.count({ where: { productId: unused.id } }), 0);
    assert.equal(await prisma.productSpecification.count({ where: { productId: unused.id } }), 0);
  });
});

describe('variants', () => {
  test('SKU is made automatically and kept unique; a typed SKU must be free', async () => {
    const product = await newProduct();
    const first = await addVariant(product.id);
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.equal(first.body.data.product.variants[0].sku, 'SODIUM-HYDROXIDE-LR-25KG');

    const second = await addVariant(product.id);
    assert.equal(second.body.data.product.variants[1].sku, 'SODIUM-HYDROXIDE-LR-25KG-2');

    const typed = await addVariant(product.id, { sku: 'sodium-hydroxide-lr-25kg' });
    assert.equal(typed.status, 409);
    assert.equal(typed.body.error.details[0].field, 'sku');
  });

  test('price rules: confirmed needs a price; "Request a Quote" never keeps one', async () => {
    const product = await newProduct();
    const missing = await addVariant(product.id, { priceStatus: 'CONFIRMED' });
    assert.equal(missing.status, 400);
    assert.equal(missing.body.error.details[0].field, 'price');

    const quote = await addVariant(product.id, { priceStatus: 'ON_REQUEST', price: '999' });
    const variant = quote.body.data.product.variants[0];
    assert.equal(variant.price, null);

    const moq = await addVariant(product.id, { minOrderQty: '5', orderQtyStep: '2' });
    assert.equal(moq.status, 400);
    assert.equal(moq.body.error.details[0].field, 'minOrderQty');

    // Edit is checked on the final values (stored + changed)
    const noPrice = await admin
      .patch(`${API}/variants/${variant.id}`)
      .send({ priceStatus: 'CONFIRMED' });
    assert.equal(noPrice.status, 400);

    const priced = await admin
      .patch(`${API}/variants/${variant.id}`)
      .send({ priceStatus: 'CONFIRMED', price: '1500' });
    const pricedVariant = priced.body.data.product.variants[0];
    assert.equal(pricedVariant.price, '1500');
    assert.ok(pricedVariant.priceUpdatedAt);

    const back = await admin
      .patch(`${API}/variants/${variant.id}`)
      .send({ priceStatus: 'ON_REQUEST' });
    assert.equal(back.body.data.product.variants[0].price, null);
  });

  test('a published product keeps at least one active variant', async () => {
    const product = await newProduct();
    const variant = (await addVariant(product.id)).body.data.product.variants[0];
    await admin.post(`${API}/products/${product.id}/status`).send({ status: 'PUBLISHED' });

    const deactivate = await admin.patch(`${API}/variants/${variant.id}`).send({ isActive: false });
    assert.equal(deactivate.status, 409);
    assert.equal(deactivate.body.error.code, 'LAST_ACTIVE_VARIANT');
    assert.equal((await admin.delete(`${API}/variants/${variant.id}`)).status, 409);

    await addVariant(product.id, { packSize: '50' });
    assert.equal((await admin.delete(`${API}/variants/${variant.id}`)).status, 200);
  });

  test('an ordered variant cannot be deleted', async () => {
    const product = await newProduct();
    const variant = (await addVariant(product.id)).body.data.product.variants[0];
    await createOrderWith(variant.id);
    const res = await admin.delete(`${API}/variants/${variant.id}`);
    assert.equal(res.status, 409);
    assert.match(res.body.error.message, /Deactivate it instead/);
  });
});

describe('supplier offers (private)', () => {
  test('one offer per supplier per variant; only one preferred', async () => {
    const product = await newProduct();
    const variant = (await addVariant(product.id)).body.data.product.variants[0];
    const s1 = (await admin.post(`${API}/suppliers`).send({ name: 'Supplier One' })).body.data.item;
    const s2 = (await admin.post(`${API}/suppliers`).send({ name: 'Supplier Two' })).body.data.item;
    const url = `${API}/variants/${variant.id}/offers`;

    const first = await admin.post(url).send({
      supplierId: s1.id,
      purchasePrice: '900',
      leadTimeDays: '7',
      isPreferred: true,
      validUntil: '2027-03-31',
    });
    assert.equal(first.status, 201, JSON.stringify(first.body));
    const offer = first.body.data.product.variants[0].supplierOffers[0];
    assert.equal(offer.purchasePrice, '900');
    assert.equal(offer.supplier.name, 'Supplier One');
    assert.equal(offer.validUntil, '2027-03-31T00:00:00.000Z');

    const duplicate = await admin.post(url).send({ supplierId: s1.id });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.details[0].field, 'supplierId');

    await admin.post(url).send({ supplierId: s2.id, isPreferred: true });
    const offers = await prisma.supplierOffer.findMany({ where: { variantId: variant.id } });
    assert.deepEqual(offers.map((item) => [item.supplierId === s2.id, item.isPreferred]).sort(), [
      [false, false],
      [true, true],
    ]);

    const used = await admin.delete(`${API}/suppliers/${s1.id}`);
    assert.equal(used.status, 409, 'a supplier with offers cannot be deleted');

    const removed = await admin.delete(`${API}/offers/${offer.id}`);
    assert.equal(removed.status, 200);
    assert.equal(removed.body.data.product.variants[0].supplierOffers.length, 1);
  });
});
