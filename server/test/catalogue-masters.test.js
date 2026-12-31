// Integration tests: admin masters (categories, brands, manufacturers, grades,
// suppliers, sellers). Run: npm test -w server
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { loginAs, resetDatabase } from './helpers.js';

const app = createApp();
const API = '/api/v1/admin';
let admin;

beforeEach(async () => {
  await resetDatabase();
  ({ agent: admin } = await loginAs(app));
});
after(() => prisma.$disconnect());

const create = (path, body) => admin.post(`${API}/${path}`).send(body);

describe('access', () => {
  test('anonymous gets 401 and customers get 403', async () => {
    assert.equal((await request(app).get(`${API}/brands`)).status, 401);
    const { agent: customer } = await loginAs(app, { role: 'CUSTOMER' });
    assert.equal((await customer.get(`${API}/brands`)).status, 403);
    assert.equal((await customer.post(`${API}/brands`).send({ name: 'X' })).status, 403);
  });

  test('a malformed or unknown id answers 404', async () => {
    assert.equal((await admin.get(`${API}/brands/not-an-id`)).status, 404);
    const res = await admin.get(`${API}/brands/0195b3a2-1c4e-7d3a-9f1e-123456789abc`);
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });
});

describe('create and edit', () => {
  test('creates a brand with a slug made from the name', async () => {
    const res = await create('brands', { name: '  Merck & Co ', description: '' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const { item } = res.body.data;
    assert.equal(item.name, 'Merck & Co');
    assert.equal(item.slug, 'merck-and-co');
    assert.equal(item.description, null);
    assert.equal(item.isActive, true);
    assert.equal(item._count.products, 0);
  });

  test('refuses the same name twice, ignoring capital letters', async () => {
    await create('grades', { name: 'AR' });
    const res = await create('grades', { name: 'ar' });
    assert.equal(res.status, 409);
    assert.deepEqual(res.body.error.details, [
      { field: 'name', message: 'A grade with this name already exists' },
    ]);
  });

  test('a typed slug must be free; an automatic slug gets a number', async () => {
    await create('categories', { name: 'Acids' });
    const auto = await create('categories', {
      name: 'Acids',
      parentId: (await create('categories', { name: 'Inorganic' })).body.data.item.id,
    });
    assert.equal(auto.body.data.item.slug, 'acids-2');
    const typed = await create('categories', { name: 'Bases', slug: 'acids' });
    assert.equal(typed.status, 409);
    assert.equal(typed.body.error.details[0].field, 'slug');
  });

  test('invalid input answers 400 with a message per field', async () => {
    const res = await create('suppliers', {
      name: '',
      email: 'not-an-email',
      gstin: '123',
      pincode: '!!',
    });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((detail) => detail.field).sort();
    assert.deepEqual(fields, ['email', 'gstin', 'name', 'pincode']);
  });

  test('edit changes only the fields sent; empty text clears a field', async () => {
    const { item } = (
      await create('manufacturers', {
        name: 'BASF',
        country: 'Germany',
        website: 'https://basf.com',
      })
    ).body.data;
    const res = await admin
      .patch(`${API}/manufacturers/${item.id}`)
      .send({ country: '', isActive: false });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.item.country, null);
    assert.equal(res.body.data.item.website, 'https://basf.com');
    assert.equal(res.body.data.item.isActive, false);
    assert.equal(res.body.data.item.slug, 'basf');
  });

  test('a new link must point to an active record', async () => {
    const maker = (await create('manufacturers', { name: 'Old Maker' })).body.data.item;
    await admin.patch(`${API}/manufacturers/${maker.id}`).send({ isActive: false });
    const res = await create('brands', { name: 'Brand X', manufacturerId: maker.id });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.details[0].field, 'manufacturerId');
  });

  test('supplier keeps private details for Admin', async () => {
    const res = await create('suppliers', {
      name: 'Shree Traders',
      contactPerson: 'R. Shah',
      phone: '+91 22 2345 6789',
      gstin: '27aapfu0939f1zv',
      city: 'Mumbai',
      notes: 'Pays in 30 days',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.item.gstin, '27AAPFU0939F1ZV');
    assert.equal(res.body.data.item.country, 'India');
    assert.equal(res.body.data.item.notes, 'Pays in 30 days');
  });
});

describe('category tree (two levels)', () => {
  test('enforces the tree rules', async () => {
    const top = (await create('categories', { name: 'Solvents' })).body.data.item;
    const sub = (await create('categories', { name: 'Alcohols', parentId: top.id })).body.data.item;
    assert.equal(sub.parent.name, 'Solvents');

    const third = await create('categories', { name: 'Methanol', parentId: sub.id });
    assert.equal(third.status, 400);
    assert.match(third.body.error.details[0].message, /Only two levels/);

    const self = await admin.patch(`${API}/categories/${top.id}`).send({ parentId: top.id });
    assert.equal(self.status, 400);

    const other = (await create('categories', { name: 'Acids' })).body.data.item;
    const parentWithChildren = await admin
      .patch(`${API}/categories/${top.id}`)
      .send({ parentId: other.id });
    assert.equal(parentWithChildren.status, 400);
    assert.match(parentWithChildren.body.error.details[0].message, /sub-categories/);
  });
});

describe('list', () => {
  test('searches, filters by active and pages', async () => {
    for (const name of ['Alpha', 'Beta', 'Gamma', 'Alphanate']) await create('brands', { name });
    const gamma = await prisma.brand.findFirst({ where: { name: 'Gamma' } });
    await admin.patch(`${API}/brands/${gamma.id}`).send({ isActive: false });

    const search = (await admin.get(`${API}/brands?q=alpha`)).body.data;
    assert.deepEqual(
      search.items.map((brand) => brand.name),
      ['Alpha', 'Alphanate'],
    );

    const inactive = (await admin.get(`${API}/brands?status=inactive`)).body.data;
    assert.deepEqual(
      inactive.items.map((brand) => brand.name),
      ['Gamma'],
    );

    const page2 = (await admin.get(`${API}/brands?page=2&pageSize=3`)).body.data;
    assert.equal(page2.total, 4);
    assert.equal(page2.totalPages, 2);
    assert.deepEqual(
      page2.items.map((brand) => brand.name),
      ['Gamma'],
    );

    assert.equal((await admin.get(`${API}/brands?pageSize=500`)).status, 400);
  });

  test('options returns every list for the product form', async () => {
    await create('categories', { name: 'Acids' });
    await create('grades', { name: 'LR' });
    const res = await admin.get(`${API}/options`);
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(res.body.data).sort(), [
      'brands',
      'categories',
      'grades',
      'manufacturers',
      'sellers',
      'suppliers',
    ]);
    assert.equal(res.body.data.categories[0].name, 'Acids');
    assert.equal(res.body.data.categories[0].parentId, null);
  });
});

describe('delete', () => {
  test('deletes an unused record', async () => {
    const { item } = (await create('sellers', { name: 'Unused Seller' })).body.data;
    const res = await admin.delete(`${API}/sellers/${item.id}`);
    assert.equal(res.status, 200);
    assert.equal(await prisma.seller.count(), 0);
  });

  test('refuses to delete a record in use and suggests deactivating', async () => {
    const category = (await create('categories', { name: 'Bases' })).body.data.item;
    const brand = (await create('brands', { name: 'Brand Y' })).body.data.item;
    await admin.post(`${API}/products`).send({
      name: 'Sodium hydroxide',
      categoryId: category.id,
      brandId: brand.id,
      sourceType: 'OUR_COMPANY',
    });

    const res = await admin.delete(`${API}/brands/${brand.id}`);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'IN_USE');
    assert.equal(
      res.body.error.message,
      'This brand is used by 1 product, so it cannot be deleted. Deactivate it instead.',
    );
    assert.equal(await prisma.brand.count(), 1);
  });
});
