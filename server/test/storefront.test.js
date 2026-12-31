// Integration tests: PUBLIC catalogue (/api/v1/catalogue). Most important: nothing
// private ever appears in a public answer (business rule 3). Run: npm test -w server
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { resetDatabase } from './helpers.js';

const app = createApp();
const API = '/api/v1/catalogue';
const get = (path) => request(app).get(`${API}${path}`);

// Values that must NEVER be visible publicly
const SECRETS = [
  'sourceType',
  'OUR_COMPANY',
  'OTHER_COMPANY',
  'seller',
  'Secret Seller Pvt Ltd',
  'internalNotes',
  'SECRET-NOTE',
  'supplierOffers',
  'Secret Supplier',
  'purchasePrice',
  '777.77',
  'SECRET-OFFER-NOTE',
  'Internal COA',
  'HIDDEN-SKU',
  'publicId',
  'status',
  'DRAFT-ONLY-PRODUCT',
];

let ids;

async function seed() {
  const acids = await prisma.category.create({ data: { name: 'Acids', slug: 'acids' } });
  const mineral = await prisma.category.create({
    data: { name: 'Mineral acids', slug: 'mineral-acids', parentId: acids.id },
  });
  const closed = await prisma.category.create({
    data: { name: 'Closed', slug: 'closed', isActive: false },
  });
  const lr = await prisma.grade.create({ data: { name: 'LR', slug: 'lr' } });
  const ar = await prisma.grade.create({ data: { name: 'AR', slug: 'ar' } });
  const brand = await prisma.brand.create({ data: { name: 'PureChem', slug: 'purechem' } });
  const seller = await prisma.seller.create({ data: { name: 'Secret Seller Pvt Ltd' } });
  const supplier = await prisma.supplier.create({ data: { name: 'Secret Supplier' } });
  const maker = await prisma.manufacturer.create({
    data: { name: 'Maker Ltd', slug: 'maker-ltd', country: 'India' },
  });

  const hcl = await prisma.product.create({
    data: {
      name: 'Hydrochloric Acid',
      slug: 'hydrochloric-acid',
      categoryId: mineral.id,
      brandId: brand.id,
      manufacturerId: maker.id,
      sellerId: seller.id,
      sourceType: 'OTHER_COMPANY',
      status: 'PUBLISHED',
      publishedAt: new Date('2026-01-01'),
      isFeatured: true,
      casNumber: '7647-01-0',
      synonyms: ['Muriatic acid'],
      internalNotes: 'SECRET-NOTE',
      specifications: { create: [{ label: 'Assay', value: '35', unit: '%', sortOrder: 0 }] },
      documents: {
        create: [
          {
            type: 'SDS',
            title: 'Safety Data Sheet',
            url: 'https://x/sds.pdf',
            publicId: 'p1',
            fileName: 'sds.pdf',
          },
          {
            type: 'COA',
            title: 'Internal COA',
            url: 'https://x/coa.pdf',
            publicId: 'p2',
            fileName: 'coa.pdf',
            isPublic: false,
          },
        ],
      },
      variants: {
        create: [
          {
            sku: 'HCL-LR-2.5L',
            gradeId: lr.id,
            packSize: '2.5',
            packUnit: 'L',
            priceStatus: 'CONFIRMED',
            price: '850',
            availability: 'IN_STOCK',
          },
          {
            sku: 'HCL-AR-500ML',
            gradeId: ar.id,
            packSize: '0.5',
            packUnit: 'L',
            priceStatus: 'ON_REQUEST',
          },
          {
            sku: 'HIDDEN-SKU',
            gradeId: lr.id,
            packSize: '25',
            packUnit: 'L',
            priceStatus: 'CONFIRMED',
            price: '5000',
            isActive: false,
          },
        ],
      },
    },
    include: { variants: true },
  });
  await prisma.supplierOffer.create({
    data: {
      variantId: hcl.variants[0].id,
      supplierId: supplier.id,
      purchasePrice: '777.77',
      notes: 'SECRET-OFFER-NOTE',
    },
  });

  const published = (name, slug, categoryId, extra = {}) =>
    prisma.product.create({
      data: {
        name,
        slug,
        categoryId,
        sourceType: 'OUR_COMPANY',
        status: 'PUBLISHED',
        publishedAt: new Date('2026-06-01'),
        variants: {
          create: [
            {
              sku: `${slug}-1`.toUpperCase(),
              packSize: '1',
              packUnit: 'KG',
              priceStatus: 'CONFIRMED',
              price: '100',
            },
          ],
        },
        ...extra,
      },
    });
  await published('Acetic Acid', 'acetic-acid', acids.id);
  await published('Hidden By Category', 'hidden-by-category', closed.id);
  await prisma.product.create({
    data: {
      name: 'DRAFT-ONLY-PRODUCT',
      slug: 'draft-only',
      categoryId: acids.id,
      sourceType: 'OUR_COMPANY',
    },
  });
  await prisma.product.create({
    data: {
      name: 'No Active Variant',
      slug: 'no-active-variant',
      categoryId: acids.id,
      sourceType: 'OUR_COMPANY',
      status: 'PUBLISHED',
      variants: { create: [{ sku: 'OFF-1', packSize: '1', packUnit: 'KG', isActive: false }] },
    },
  });
  ids = { acids, mineral, hcl };
}

beforeEach(async () => {
  await resetDatabase();
  await seed();
});
after(() => prisma.$disconnect());

function assertNoSecrets(body, where) {
  const text = JSON.stringify(body);
  for (const secret of SECRETS) {
    assert.equal(text.includes(secret), false, `${where} must not contain "${secret}"`);
  }
}

describe('public catalogue: privacy (rule 3)', () => {
  test('no private field or value in any public answer, without logging in', async () => {
    const list = await get('/products');
    const detail = await get('/products/hydrochloric-acid');
    const filters = await get('/filters');
    const search = await get('/products?q=acid');
    for (const [name, res] of Object.entries({ list, detail, filters, search })) {
      assert.equal(res.status, 200, name);
      assertNoSecrets(res.body, name);
    }
  });

  test('a "Request a Quote" variant never carries a price', async () => {
    const { product } = (await get('/products/hydrochloric-acid')).body.data;
    const quote = product.variants.find((variant) => variant.sku === 'HCL-AR-500ML');
    assert.equal(quote.price, null);
    assert.equal(product.variants.length, 2, 'inactive variant hidden');
    assert.deepEqual(
      product.documents.map((doc) => doc.title),
      ['Safety Data Sheet'],
      'Admin-only document hidden',
    );
  });
});

describe('public catalogue: what is visible', () => {
  test('lists only published products in active categories with an active variant', async () => {
    const res = await get('/products');
    assert.deepEqual(
      res.body.data.items.map((item) => item.name),
      ['Acetic Acid', 'Hydrochloric Acid'],
    );
    assert.equal(res.body.data.total, 2);
  });

  test('hidden products answer 404 on their page', async () => {
    for (const slug of [
      'draft-only',
      'hidden-by-category',
      'no-active-variant',
      'nope',
      'BAD SLUG',
    ]) {
      const res = await get(`/products/${encodeURIComponent(slug)}`);
      assert.equal(res.status, 404, slug);
    }
  });

  test('an inactive parent category hides its sub-category products', async () => {
    await prisma.category.update({ where: { id: ids.acids.id }, data: { isActive: false } });
    const res = await get('/products');
    assert.equal(res.body.data.total, 0);
    assert.equal((await get('/products/hydrochloric-acid')).status, 404);
  });

  test('product card summary', async () => {
    const card = (await get('/products?q=hydrochloric')).body.data.items[0];
    assert.equal(card.priceFrom, '850.00');
    assert.equal(card.hasQuoteOnlyVariants, true);
    assert.equal(card.variantCount, 2);
    assert.deepEqual(card.grades.sort(), ['AR', 'LR']);
    assert.equal(card.inStock, true);
    assert.deepEqual(card.category, { name: 'Mineral acids', slug: 'mineral-acids' });
  });

  test('product page: details, manufacturer, specifications, related', async () => {
    const { product, related } = (await get('/products/hydrochloric-acid')).body.data;
    assert.equal(product.casNumber, '7647-01-0');
    assert.deepEqual(product.manufacturer, { name: 'Maker Ltd', country: 'India' });
    assert.deepEqual(product.category.parent, { name: 'Acids', slug: 'acids' });
    assert.equal(product.specifications[0].label, 'Assay');
    assert.deepEqual(related, [], 'no other product in Mineral acids');
  });
});

describe('public catalogue: search and filters', () => {
  test('search by name, CAS, synonym (any case, partial) and SKU', async () => {
    const names = async (q) =>
      (await get(`/products?q=${encodeURIComponent(q)}`)).body.data.items.map((i) => i.name);
    assert.deepEqual(await names('7647-01'), ['Hydrochloric Acid']);
    assert.deepEqual(await names('muriatic'), ['Hydrochloric Acid']);
    assert.deepEqual(await names('hcl-lr'), ['Hydrochloric Acid']);
    assert.deepEqual(await names('hidden-sku'), [], 'inactive variant SKU not searchable');
    assert.deepEqual(await names('100%_'), []);
  });

  test('filters: category (with sub-categories), brand, grade, price type, featured', async () => {
    const total = async (query) => (await get(`/products?${query}`)).body.data.total;
    assert.equal(await total('category=acids'), 2);
    assert.equal(await total('category=mineral-acids'), 1);
    assert.equal(await total('brand=purechem'), 1);
    assert.equal(await total('grade=ar'), 1);
    assert.equal(await total('price=quote'), 1);
    assert.equal(await total('price=shown'), 2);
    assert.equal(await total('featured=true'), 1);
    assert.equal(await total('availability=IN_STOCK'), 1);
    assert.equal((await get('/products?sort=newest')).body.data.items[0].name, 'Acetic Acid');
    assert.equal((await get('/products?pageSize=500')).status, 400);
  });

  test('filter choices only lead to products', async () => {
    const { categories, brands, grades } = (await get('/filters')).body.data;
    assert.deepEqual(
      categories.map((c) => [c.name, c.productCount]),
      [['Acids', 2]],
    );
    assert.deepEqual(
      categories[0].children.map((c) => [c.name, c.productCount]),
      [['Mineral acids', 1]],
    );
    assert.deepEqual(brands, [{ name: 'PureChem', slug: 'purechem', productCount: 1 }]);
    assert.deepEqual(grades.map((g) => g.slug).sort(), ['ar', 'lr']);
  });
});
