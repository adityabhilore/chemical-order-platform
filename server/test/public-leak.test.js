// Phase 9 audit: business rule 3 across the WHOLE API, not module by module.
//
// 1. Fill every private field in the database with a unique "ZZLEAK" marker: suppliers,
//    sellers, purchase prices, internal notes, admin status notes, price changes, file ids,
//    draft pages and posts, enquiries, the admin's own details, another customer's data.
// 2. Call every endpoint a VISITOR or a CUSTOMER can reach (reads and the answers to writes)
//    and read the emails a customer receives.
// 3. Fail if any marker value or any private field NAME appears anywhere.
// Plus: every /admin path refuses visitors (401) and customers (403), and one customer can
// never read or change another customer's orders or addresses.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import {
  ORIGIN,
  fakeMailer,
  loginAs,
  loginCustomer,
  resetDatabase,
  seedCatalogue,
} from './helpers.js';

const app = createApp();
const API = '/api/v1';
const M = (name) => `ZZLEAK-${name}`; // marker text: never expected outside admin answers

/** Field names that must never appear in a visitor's or customer's answer. */
const PRIVATE_KEYS = new Set([
  'sourceType',
  'seller',
  'sellerId',
  'supplier',
  'supplierId',
  'supplierOffers',
  'purchasePrice',
  'internalNotes',
  'passwordHash',
  'tokenHash',
  'publicId',
  'imagePublicId',
  'logoPublicId',
  'heroImagePublicId',
  'coverImagePublicId',
  'updatedBy',
  'updatedById',
  'changedBy',
  'changedById',
  'priceChanges',
  'isPublic',
  'lastError',
  'author',
  'authorId',
]);
/** Private values that are not "ZZLEAK" text (numbers and enum values). */
const PRIVATE_VALUES = ['OTHER_COMPANY', 'OUR_COMPANY', '777.77', '4321.5'];

let mail;
let world;
const collected = []; // { label, body } of every visitor/customer answer

const visitor = () => request(app);
const send = (agent, method, path, body) => {
  const req = agent[method](`${API}${path}`).set('Origin', ORIGIN);
  return body === undefined ? req : req.send(body);
};
async function capture(label, responsePromise) {
  const res = await responsePromise;
  collected.push({ label, body: res.body });
  return res;
}

function findPrivateKeys(value, path = '', found = []) {
  if (Array.isArray(value))
    value.forEach((item, i) => findPrivateKeys(item, `${path}[${i}]`, found));
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (PRIVATE_KEYS.has(key)) found.push(`${path}.${key}`);
      findPrivateKeys(child, `${path}.${key}`, found);
    }
  }
  return found;
}

/** Every marker except the ones that belong to `ownMarkers` (a customer sees their own data). */
function leaksIn(text, ownMarkers = []) {
  const markers = text.match(/ZZLEAK-[A-Z0-9-]+/g) ?? [];
  const foreign = markers.filter((marker) => !ownMarkers.some((own) => marker.startsWith(own)));
  const values = PRIVATE_VALUES.filter((value) => text.includes(value));
  return [...new Set([...foreign, ...values])];
}

async function seedWorld() {
  const catalogue = await seedCatalogue();
  const { acetone, priced, quote, seller, category } = catalogue;

  // Catalogue: private partners, prices, notes, files
  await prisma.seller.update({
    where: { id: seller.id },
    data: {
      legalName: M('SELLER-LEGAL'),
      gstin: M('SELLER-GSTIN'),
      email: 'zzleak-seller@example.com',
      notes: M('SELLER-NOTES'),
    },
  });
  const supplier = await prisma.supplier.create({
    data: {
      name: M('SUPPLIER-NAME'),
      contactPerson: M('SUPPLIER-CONTACT'),
      email: 'zzleak-supplier@example.com',
      phone: '9000000001',
      gstin: M('SUPPLIER-GSTIN'),
      notes: M('SUPPLIER-AGREEMENT'),
    },
  });
  await prisma.supplierOffer.create({
    data: {
      variantId: priced.id,
      supplierId: supplier.id,
      purchasePrice: '777.77',
      supplierProductCode: M('SUPPLIER-CODE'),
      notes: M('OFFER-NOTES'),
    },
  });
  await prisma.product.update({
    where: { id: acetone.id },
    data: {
      internalNotes: M('PRODUCT-NOTES'),
      images: {
        create: {
          url: 'https://img.example/a.jpg',
          publicId: M('IMAGE-FILEID'),
          altText: 'Acetone',
        },
      },
      documents: {
        create: [
          {
            type: 'SDS',
            title: 'Safety Data Sheet',
            url: 'https://files.example/sds.pdf',
            publicId: M('SDS-FILEID'),
            fileName: 'sds.pdf',
          },
          {
            type: 'COA',
            title: M('PRIVATE-DOC-TITLE'),
            url: 'https://files.example/zzleak-private-doc.pdf',
            publicId: M('PRIVATE-DOC-FILEID'),
            fileName: 'zzleak-private.pdf',
            isPublic: false,
          },
        ],
      },
    },
  });
  await prisma.category.update({
    where: { id: category.id },
    data: { imageUrl: 'https://img.example/c.jpg', imagePublicId: M('CATEGORY-FILEID') },
  });
  await prisma.brand.updateMany({ data: { logoPublicId: M('BRAND-FILEID') } });

  // The admin: their own name and email are private (the blog shows no author)
  const { agent: admin, user: adminUser } = await loginAs(app, {
    email: 'zzleak-admin@example.com',
  });
  await prisma.user.update({ where: { id: adminUser.id }, data: { name: M('ADMIN-NAME') } });

  // Site content: file ids, the editor, a draft page
  assert.equal(
    (await send(admin, 'patch', '/admin/site', { brandName: 'Aroma House' })).status,
    200,
  );
  await prisma.siteSettings.update({
    where: { id: 1 },
    data: { logoUrl: 'https://img.example/logo.png', logoPublicId: M('LOGO-FILEID') },
  });
  await send(admin, 'patch', '/admin/site/pages/PRIVACY', {
    title: 'Privacy Policy',
    content: '## What we collect\nYour name and email.',
    isPublished: true,
  });
  await send(admin, 'patch', '/admin/site/pages/TERMS', {
    title: 'Terms',
    content: M('DRAFT-PAGE-TEXT'),
    isPublished: false,
  });

  // Blog: one published post (cover file id is private), one draft
  const live = await send(admin, 'post', '/admin/blog', {
    title: 'Storing aroma chemicals',
    excerpt: 'Keep them cool.',
    content: '## Storage\nKeep containers closed.',
    tags: 'storage',
  });
  assert.equal(live.status, 201, JSON.stringify(live.body));
  await send(admin, 'patch', `/admin/blog/${live.body.data.post.id}/status`, {
    status: 'PUBLISHED',
  });
  await prisma.blogPost.update({
    where: { id: live.body.data.post.id },
    data: { coverImageUrl: 'https://img.example/b.jpg', coverImagePublicId: M('COVER-FILEID') },
  });
  await send(admin, 'post', '/admin/blog', {
    title: 'ZZLEAK-DRAFT-POST title',
    slug: 'zzleak-draft-post',
    content: M('DRAFT-POST-TEXT'),
  });

  // Customer B: their own order and address (customer A must never see them)
  const b = await loginCustomer(app, { email: 'zzleak-customer-b@example.com' });
  await prisma.address.update({
    where: { id: b.address.id },
    data: { line1: M('B-ADDRESS'), contactName: M('B-CONTACT') },
  });
  await prisma.customerProfile.update({
    where: { userId: b.user.id },
    data: { companyName: M('B-COMPANY') },
  });
  await send(b.agent, 'post', '/cart/items', { variantId: quote.id, quantity: 1 });
  const orderB = await send(b.agent, 'post', '/orders', {
    addressId: b.address.id,
    customerNote: M('B-NOTE'),
  });
  assert.equal(orderB.status, 201, JSON.stringify(orderB.body));

  // Customer A: the one we look through
  const a = await loginCustomer(app, { email: 'customer-a@example.com' });
  await send(a.agent, 'post', '/cart/items', { variantId: priced.id, quantity: 2 });
  await send(a.agent, 'post', '/cart/items', { variantId: quote.id, quantity: 1 });
  const orderA = await capture(
    'customer: place order',
    send(a.agent, 'post', '/orders', { addressId: a.address.id, customerNote: 'Need COA' }),
  );
  assert.equal(orderA.status, 201, JSON.stringify(orderA.body));

  // The team works on both orders: private notes, status notes, a price change
  const numbers = [orderA.body.data.order.orderNumber, orderB.body.data.order.orderNumber];
  for (const number of numbers) {
    await send(admin, 'patch', `/admin/orders/${number}/notes`, {
      internalNotes: M('ORDER-INTERNAL-NOTES'),
    });
    const status = await send(admin, 'post', `/admin/orders/${number}/status`, {
      status: 'CONFIRMED',
      expectedStatus: 'PENDING',
      note: M('STATUS-NOTE'),
    });
    assert.equal(status.status, 200, JSON.stringify(status.body));
  }
  const adminOrderA = await send(admin, 'get', `/admin/orders/${numbers[0]}`);
  const quoteLine = adminOrderA.body.data.order.items.find((item) => item.unitPrice == null);
  const prices = await send(admin, 'patch', `/admin/orders/${numbers[0]}/prices`, {
    items: [{ id: quoteLine.id, unitPrice: '4321.50' }],
  });
  assert.equal(prices.status, 200, JSON.stringify(prices.body));
  // The new price IS the customer's to see; only the old→new history is private.
  // Make the public price unique so the history check below means something:
  await prisma.orderPriceChange.updateMany({ data: { productName: M('PRICE-HISTORY') } });

  // An enquiry from someone else, with team notes, and a failed email with its error
  const enquiry = await visitor()
    .post(`${API}/enquiries`)
    .set('Origin', ORIGIN)
    .send({
      name: M('ENQUIRY-NAME'),
      email: 'zzleak-enquirer@example.com',
      message: `${M('ENQUIRY-MESSAGE')} please share prices`,
    });
  collected.push({ label: 'visitor: send enquiry', body: enquiry.body });
  const enquiryRow = await prisma.enquiry.findFirst();
  await send(admin, 'patch', `/admin/enquiries/${enquiryRow.id}`, {
    internalNotes: M('ENQUIRY-TEAM-NOTES'),
  });
  await prisma.notificationLog.updateMany({ data: { lastError: M('SMTP-ERROR') } });

  await mail.settled();
  return { a, b, admin, catalogue, numbers, addressB: b.address };
}

before(async () => {
  await resetDatabase();
  mail = fakeMailer();
  world = await seedWorld();
});
after(async () => {
  await mail.settled();
  mail.restore();
  await prisma.$disconnect();
});

describe('no private data in any visitor or customer answer (rule 3)', () => {
  test('visitor: every public page, filter and search', async () => {
    // [path, expected status]: a wrong status would mean the answer was never really checked
    const reads = [
      ['/health', 200],
      ['/site', 200],
      ['/site/pages/privacy-policy', 200],
      ['/site/pages/terms', 404], // draft: must answer 404 without the text
      ['/blog', 200],
      ['/blog?tag=storage', 200],
      ['/blog/storing-aroma-chemicals', 200],
      ['/blog/zzleak-draft-post', 404],
      ['/catalogue/filters', 200],
      ['/catalogue/products', 200],
      ['/catalogue/products?category=solvents&brand=purechem&grade=ar', 200],
      ['/catalogue/products?availability=IN_STOCK&featured=true&sort=newest', 200],
      ['/catalogue/products?price=shown&sort=name-desc', 200],
      ['/catalogue/products?price=quote', 200],
      ['/catalogue/products?q=acetone', 200],
      ['/catalogue/products/acetone', 200],
      ['/catalogue/products/draft-solvent', 404],
      ['/auth/me', 200], // answers { user: null } for visitors
      ['/cart', 401],
      ['/orders', 401],
    ];
    for (const [path, status] of reads) {
      const res = await capture(`visitor GET ${path}`, visitor().get(`${API}${path}`));
      assert.equal(res.status, status, `GET ${path}: ${JSON.stringify(res.body).slice(0, 200)}`);
    }
    const product = collected.find((c) => c.label === 'visitor GET /catalogue/products/acetone');
    assert.ok(product.body.data.product.variants.length >= 2, 'the product answer has its packs');

    const draft = collected.find((c) => c.label === 'visitor GET /site/pages/terms');
    assert.equal(draft.body.success, false);

    // Searching for private words finds nothing (no side channel through search)
    for (const word of [
      'ZZLEAK',
      'SUPPLIER',
      'Secret Seller',
      'SECRET',
      '777.77',
      'OTHER_COMPANY',
    ]) {
      const res = await capture(
        `visitor search "${word}"`,
        visitor().get(`${API}/catalogue/products`).query({ q: word }),
      );
      assert.equal(res.status, 200);
      assert.equal(res.body.data.total, 0, `search "${word}" must find nothing`);
    }

    for (const { label, body } of collected.filter((c) => c.label.startsWith('visitor'))) {
      const text = JSON.stringify(body);
      assert.deepEqual(leaksIn(text), [], `${label} leaks a private value`);
      assert.deepEqual(findPrivateKeys(body), [], `${label} has a private field`);
    }
  });

  test('customer: account, cart, orders and the answers to their own actions', async () => {
    const { a, numbers, catalogue } = world;
    const [mine] = numbers;
    for (const path of ['/auth/me', '/account/addresses', '/cart', '/orders', `/orders/${mine}`]) {
      const res = await capture(`customer GET ${path}`, send(a.agent, 'get', path));
      assert.equal(res.status, 200, `GET ${path}`);
    }
    await capture(
      'customer: add to cart',
      send(a.agent, 'post', '/cart/items', { variantId: catalogue.priced.id, quantity: 2 }),
    );
    await capture(
      'customer: change quantity',
      send(a.agent, 'patch', `/cart/items/${catalogue.priced.id}`, { quantity: 4 }),
    );
    await capture(
      'customer: add address',
      send(a.agent, 'post', '/account/addresses', {
        contactName: 'Riya Buyer',
        phone: '9876543210',
        line1: 'Unit 4, MIDC',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411019',
      }),
    );
    await capture(
      'customer: login',
      a.agent
        .post(`${API}/auth/login`)
        .set('Origin', ORIGIN)
        .send({ email: 'customer-a@example.com', password: 'AdminPass123' }),
    );

    const order = collected.find((c) => c.label === `customer GET /orders/${mine}`).body.data.order;
    assert.ok(
      order.items.some((item) => Number(item.unitPrice) === 4321.5),
      'new price is shown',
    );

    for (const { label, body } of collected.filter((c) => c.label.startsWith('customer'))) {
      const text = JSON.stringify(body).replace(/"4321\.50?"/g, '"PRICE"'); // their own price
      assert.deepEqual(leaksIn(text), [], `${label} leaks a private value`);
      assert.deepEqual(findPrivateKeys(body), [], `${label} has a private field`);
    }
  });

  test('emails to customers and to the enquiry sender carry nothing private', async () => {
    await mail.settled();
    const outside = mail.sent.filter((m) =>
      [
        'customer-a@example.com',
        'zzleak-customer-b@example.com',
        'zzleak-enquirer@example.com',
      ].includes(m.to),
    );
    assert.ok(outside.length >= 3, `expected customer emails, got ${outside.length}`);
    for (const email of outside) {
      // Each person may see their own details, never anyone else's or anything internal.
      const own =
        {
          'zzleak-customer-b@example.com': ['ZZLEAK-B-'],
          'zzleak-enquirer@example.com': ['ZZLEAK-ENQUIRY-NAME', 'ZZLEAK-ENQUIRY-MESSAGE'],
        }[email.to] ?? [];
      const text = `${email.subject}\n${email.text}\n${email.html}`;
      assert.deepEqual(leaksIn(text, own), [], `email "${email.subject}" to ${email.to}`);
    }
  });
});

describe('the Admin area is closed to visitors and customers', () => {
  const id = '0190f3c4-0000-7000-8000-000000000000';
  const PATHS = [
    '/admin/session',
    '/admin/dashboard',
    '/admin/products',
    `/admin/products/${id}`,
    `/admin/products/${id}/status`,
    `/admin/products/${id}/variants`,
    `/admin/variants/${id}`,
    `/admin/offers/${id}`,
    `/admin/images/${id}`,
    `/admin/documents/${id}`,
    '/admin/categories',
    '/admin/brands',
    '/admin/manufacturers',
    '/admin/suppliers',
    `/admin/suppliers/${id}`,
    '/admin/sellers',
    '/admin/grades',
    '/admin/options',
    '/admin/orders',
    '/admin/orders/ORQ-2026-000001',
    '/admin/orders/ORQ-2026-000001/status',
    '/admin/orders/ORQ-2026-000001/prices',
    '/admin/orders/ORQ-2026-000001/notes',
    '/admin/customers',
    `/admin/customers/${id}/status`,
    '/admin/notifications',
    `/admin/notifications/${id}/retry`,
    '/admin/site',
    '/admin/site/logo',
    '/admin/site/hero-image',
    '/admin/site/pages',
    '/admin/site/pages/PRIVACY',
    '/admin/blog',
    `/admin/blog/${id}/status`,
    `/admin/blog/${id}/cover`,
    '/admin/enquiries',
    `/admin/enquiries/${id}`,
    '/admin/a-page-that-does-not-exist',
  ];
  const METHODS = ['get', 'post', 'patch', 'put', 'delete'];

  test('visitor: 401 on every method of every admin path', async () => {
    for (const path of PATHS) {
      for (const method of METHODS) {
        const res = await send(visitor(), method, path, {});
        assert.equal(res.status, 401, `${method.toUpperCase()} ${path}`);
        assert.equal(res.body.error.code, 'UNAUTHENTICATED', `${method.toUpperCase()} ${path}`);
        assert.equal(res.body.data, undefined);
      }
    }
  });

  test('customer: 403 on every method of every admin path, and nothing changes', async () => {
    const before = await prisma.supplier.count();
    for (const path of PATHS) {
      for (const method of METHODS) {
        const res = await send(world.a.agent, method, path, {});
        assert.equal(res.status, 403, `${method.toUpperCase()} ${path}`);
        assert.equal(res.body.error.code, 'FORBIDDEN', `${method.toUpperCase()} ${path}`);
      }
    }
    assert.equal(await prisma.supplier.count(), before);
  });
});

describe("one customer cannot reach another customer's data", () => {
  test('orders and addresses of customer B answer 404 to customer A and stay unchanged', async () => {
    const { a, numbers, addressB } = world;
    const other = numbers[1];
    const attempts = [
      ['get', `/orders/${other}`],
      ['post', `/orders/${other}/cancel`, { reason: 'test' }],
      [
        'patch',
        `/account/addresses/${addressB.id}`,
        {
          contactName: 'Taken Over',
          phone: '9876543210',
          line1: 'Somewhere else',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001',
        },
      ],
      ['post', `/account/addresses/${addressB.id}/default`],
      ['delete', `/account/addresses/${addressB.id}`],
    ];
    for (const [method, path, body] of attempts) {
      const res = await send(a.agent, method, path, body);
      assert.equal(res.status, 404, `${method.toUpperCase()} ${path}`);
      assert.deepEqual(leaksIn(JSON.stringify(res.body)), []);
    }
    const order = await prisma.order.findUnique({ where: { orderNumber: other } });
    assert.equal(order.status, 'CONFIRMED');
    const address = await prisma.address.findUnique({ where: { id: addressB.id } });
    assert.equal(address.line1, M('B-ADDRESS'));
    assert.equal(address.city, 'Pune');

    // A's own order list holds only A's order
    const list = await send(a.agent, 'get', '/orders');
    assert.deepEqual(
      list.body.data.items.map((o) => o.orderNumber),
      [numbers[0]],
    );
  });
});
