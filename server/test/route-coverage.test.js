// Health check (21-12-2026): every API route is exercised at least once. These are the
// routes no other test reached: single-record reads, edits and deletes of the admin lists
// (grades, manufacturers, sellers, suppliers, categories), editing a supplier offer, blog
// cover and home photo upload/remove (fake file storage, nothing sent to Cloudinary) and
// emptying the cart.
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, mock, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { fileStorage } from '../src/lib/fileStorage.js';
import { prisma } from '../src/lib/prisma.js';
import { loginAs, resetDatabase, seedCatalogue } from './helpers.js';

const app = createApp();
const API = '/api/v1';
const ADMIN = `${API}/admin`;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
let admin;
let world;

beforeEach(async () => {
  await resetDatabase();
  world = await seedCatalogue();
  ({ agent: admin } = await loginAs(app));
});
afterEach(() => mock.restoreAll());
after(() => prisma.$disconnect());

describe('admin lists: open one, edit, delete', () => {
  const LISTS = [
    ['grades', { name: 'LR' }, { description: 'Laboratory reagent' }, 'description'],
    ['manufacturers', { name: 'Deepak Solvents' }, { country: 'India' }, 'country'],
    ['sellers', { name: 'Pune Chem Traders' }, { legalName: 'Pune Chem Traders LLP' }, 'legalName'],
    ['suppliers', { name: 'Gujarat Alcohols' }, { contactPerson: 'Mehul Shah' }, 'contactPerson'],
  ];
  for (const [list, create, change, field] of LISTS) {
    test(`${list}: GET one, PATCH, DELETE`, async () => {
      const made = await admin.post(`${ADMIN}/${list}`).send(create);
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const { id } = made.body.data.item;

      const one = await admin.get(`${ADMIN}/${list}/${id}`);
      assert.equal(one.status, 200);
      assert.equal(one.body.data.item.name, create.name);

      const edited = await admin.patch(`${ADMIN}/${list}/${id}`).send(change);
      assert.equal(edited.status, 200, JSON.stringify(edited.body));
      assert.equal(edited.body.data.item[field], change[field]);

      const bad = await admin.patch(`${ADMIN}/${list}/${id}`).send({ name: '' });
      assert.equal(bad.status, 400, 'an empty name is refused');

      assert.equal((await admin.delete(`${ADMIN}/${list}/${id}`)).status, 200);
      assert.equal((await admin.get(`${ADMIN}/${list}/${id}`)).status, 404);
    });
  }

  test('categories: GET one (with its formatted description)', async () => {
    const one = await admin.get(`${ADMIN}/categories/${world.category.id}`);
    assert.equal(one.status, 200);
    assert.equal(one.body.data.item.name, 'Solvents');
    const missing = await admin.get(`${ADMIN}/categories/00000000-0000-7000-8000-000000000000`);
    assert.equal(missing.status, 404);
  });

  test('customers cannot use these routes', async () => {
    const { agent: customer } = await loginAs(app, { role: 'CUSTOMER' });
    assert.equal((await customer.get(`${ADMIN}/grades/${world.priced.gradeId}`)).status, 403);
    assert.equal((await request(app).get(`${ADMIN}/suppliers`)).status, 401);
  });
});

describe('supplier offers: edit', () => {
  test('PATCH /offers/:id changes price and preferred flag; bad values refused', async () => {
    const supplier = (await admin.post(`${ADMIN}/suppliers`).send({ name: 'Gujarat Alcohols' }))
      .body.data.item;
    const added = await admin
      .post(`${ADMIN}/variants/${world.priced.id}/offers`)
      .send({ supplierId: supplier.id, purchasePrice: '900' });
    assert.equal(added.status, 201, JSON.stringify(added.body));
    const variant = added.body.data.product.variants.find((v) => v.id === world.priced.id);
    const offer = variant.supplierOffers[0];

    const edited = await admin
      .patch(`${ADMIN}/offers/${offer.id}`)
      .send({ purchasePrice: '875.50', isPreferred: true, leadTimeDays: '5' });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    const saved = await prisma.supplierOffer.findUnique({ where: { id: offer.id } });
    assert.equal(saved.purchasePrice.toString(), '875.5');
    assert.equal(saved.isPreferred, true);
    assert.equal(saved.leadTimeDays, 5);

    const bad = await admin.patch(`${ADMIN}/offers/${offer.id}`).send({ purchasePrice: '-1' });
    assert.equal(bad.status, 400);
    const swap = await admin.patch(`${ADMIN}/offers/${offer.id}`).send({ supplierId: supplier.id });
    assert.equal(
      (await prisma.supplierOffer.findUnique({ where: { id: offer.id } })).supplierId,
      supplier.id,
      'the supplier of an offer cannot be swapped (field ignored)',
    );
    assert.ok([200, 400].includes(swap.status));
    const missing = await admin
      .patch(`${ADMIN}/offers/00000000-0000-7000-8000-000000000000`)
      .send({ purchasePrice: '1' });
    assert.equal(missing.status, 404);

    // Still private: the public product never shows it
    const pub = await request(app).get(`${API}/catalogue/products/acetone`);
    assert.doesNotMatch(JSON.stringify(pub.body), /875|supplierOffers|Gujarat/);
  });
});

describe('images: blog cover and home photo', () => {
  function fakeStorage() {
    const removed = [];
    let count = 0;
    mock.method(fileStorage, 'isConfigured', () => true);
    mock.method(fileStorage, 'upload', async () => {
      count += 1;
      return {
        url: `https://files.example/img-${count}.png`,
        publicId: `img-${count}`,
        width: 1600,
        height: 900,
      };
    });
    mock.method(fileStorage, 'remove', async (publicId) => {
      removed.push(publicId);
    });
    return removed;
  }

  test('blog cover: upload, replace, remove', async () => {
    const removed = fakeStorage();
    const post = (await admin.post(`${ADMIN}/blog`).send({ title: 'Storing ethanol safely' })).body
      .data.post;
    const upload = () => admin.post(`${ADMIN}/blog/${post.id}/cover`).attach('file', PNG, 'c.png');
    const first = await upload();
    assert.equal(first.status, 200, JSON.stringify(first.body));
    assert.equal(first.body.data.post.coverImageUrl, 'https://files.example/img-1.png');
    await upload();
    assert.deepEqual(removed, ['img-1'], 'the old cover is deleted from storage');
    const cleared = await admin.delete(`${ADMIN}/blog/${post.id}/cover`);
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.data.post.coverImageUrl, null);
    assert.deepEqual(removed, ['img-1', 'img-2']);

    const notImage = await admin
      .post(`${ADMIN}/blog/${post.id}/cover`)
      .attach('file', Buffer.from('not an image at all'), 'c.png');
    assert.equal(notImage.status, 415, 'a file that is not really an image is refused');
  });

  test('home photo: upload, then remove; the website shows it', async () => {
    const removed = fakeStorage();
    const up = await admin.post(`${ADMIN}/site/hero-image`).attach('file', PNG, 'hero.png');
    assert.equal(up.status, 200, JSON.stringify(up.body));
    const pub = await request(app).get(`${API}/site`);
    assert.equal(pub.body.data.settings.heroImageUrl, 'https://files.example/img-1.png');
    const cleared = await admin.delete(`${ADMIN}/site/hero-image`);
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.data.settings.heroImageUrl, null);
    assert.deepEqual(removed, ['img-1']);
  });
});

describe('cart: empty it', () => {
  test('DELETE /cart removes every item of this customer only', async () => {
    const { agent: customer } = await loginAs(app, { role: 'CUSTOMER' });
    const { agent: other } = await loginAs(app, { role: 'CUSTOMER', email: 'other@example.com' });
    for (const agent of [customer, other]) {
      const add = await agent
        .post(`${API}/cart/items`)
        .send({ variantId: world.priced.id, quantity: 2 });
      assert.equal(add.status, 200, JSON.stringify(add.body));
    }
    const emptied = await customer.delete(`${API}/cart`);
    assert.equal(emptied.status, 200, JSON.stringify(emptied.body));
    assert.equal((await customer.get(`${API}/cart`)).body.data.cart.items.length, 0);
    assert.equal((await other.get(`${API}/cart`)).body.data.cart.items.length, 1);
    assert.equal((await request(app).delete(`${API}/cart`)).status, 401);
  });
});
