// "Show on home page" for categories (owner request, 20-12-2026): the admin chooses which
// main categories appear as tiles in "Browse by category". The product filters still list
// every published category.
import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { loginAs, resetDatabase, seedCatalogue } from './helpers.js';

const app = createApp();
const API = '/api/v1';
let admin;
let world;

beforeEach(async () => {
  await resetDatabase();
  world = await seedCatalogue();
  ({ agent: admin } = await loginAs(app));
});
after(() => prisma.$disconnect());

const solventsOnWebsite = async () =>
  (await request(app).get(`${API}/catalogue/filters`)).body.data.categories.find(
    (category) => category.slug === 'solvents',
  );

test('new categories are shown on the home page unless the admin unticks it', async () => {
  const created = await admin.post(`${API}/admin/categories`).send({ name: 'Acids' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.data.item.showOnHome, true);
  assert.equal((await solventsOnWebsite()).showOnHome, true);
});

test('unticking hides the tile flag but keeps the category in the product filters', async () => {
  const res = await admin
    .patch(`${API}/admin/categories/${world.category.id}`)
    .send({ name: 'Solvents', showOnHome: false });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.item.showOnHome, false);

  const solvents = await solventsOnWebsite();
  assert.ok(solvents, 'still listed for the filters');
  assert.equal(solvents.showOnHome, false);

  // Ticking it again brings it back
  await admin
    .patch(`${API}/admin/categories/${world.category.id}`)
    .send({ name: 'Solvents', showOnHome: true });
  assert.equal((await solventsOnWebsite()).showOnHome, true);
});
