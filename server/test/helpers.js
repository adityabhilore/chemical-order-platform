import { mailer } from '../src/lib/mailer.js';
import { prisma } from '../src/lib/prisma.js';
import { whenIdle } from '../src/modules/notifications/notifications.service.js';
import { hashPassword } from '../src/utils/password.js';

/** Empties every table (keeps the structure) so each test starts from zero. */
export async function resetDatabase() {
  await whenIdle(); // let emails from the previous test finish first
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map(({ tablename }) => `"public"."${tablename}"`).join(', ');
  if (list) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export async function createUser({
  email = 'admin@example.com',
  password = 'AdminPass123',
  role = 'ADMIN',
  isActive = true,
  name = 'Test User',
} = {}) {
  return prisma.user.create({
    data: { email, name, role, isActive, passwordHash: await hashPassword(password) },
  });
}

/** Parses Set-Cookie headers into { name: { value, attributes[] } }. */
export function parseCookies(response) {
  const raw = response.headers['set-cookie'] ?? [];
  return Object.fromEntries(
    raw.map((cookie) => {
      const [pair, ...attributes] = cookie.split(';').map((part) => part.trim());
      const separator = pair.indexOf('=');
      return [
        pair.slice(0, separator),
        {
          value: pair.slice(separator + 1),
          attributes: attributes.map((attribute) => attribute.toLowerCase()),
        },
      ];
    }),
  );
}

export const ORIGIN = 'http://localhost:5173';

/** A supertest agent logged in as a fresh ADMIN (creates the user). */
export async function loginAs(app, { role = 'ADMIN', email } = {}) {
  const { default: request } = await import('supertest');
  const userEmail = email ?? (role === 'ADMIN' ? 'admin@example.com' : 'customer@example.com');
  const user = await createUser({ email: userEmail, role });
  const agent = request.agent(app);
  const res = await agent
    .post('/api/v1/auth/login')
    .set('Origin', ORIGIN)
    .send({ email: userEmail, password: 'AdminPass123' });
  if (res.status !== 200) throw new Error(`login failed: ${JSON.stringify(res.body)}`);
  return { agent, user };
}

/** Creates an order request containing one line of the given variant (Phase 6 will do this for real). */
export async function createOrderWith(variantId) {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true },
  });
  const customer = await createUser({ email: `buyer-${Date.now()}@example.com`, role: 'CUSTOMER' });
  return prisma.order.create({
    data: {
      orderNumber: `ORQ-TEST-${Date.now()}`,
      userId: customer.id,
      contactName: 'Buyer',
      companyName: 'Buyer Co',
      email: customer.email,
      phone: '9876543210',
      addressLine1: 'Plot 1',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      subtotal: '0',
      hasUnpricedItems: true,
      items: {
        create: {
          productId: variant.productId,
          variantId: variant.id,
          productName: variant.product.name,
          productSlug: variant.product.slug,
          variantSku: variant.sku,
          packSize: variant.packSize,
          packUnit: variant.packUnit,
          quantity: 1,
          priceStatus: 'ON_REQUEST',
          sourceType: variant.product.sourceType,
        },
      },
    },
  });
}

/**
 * Replaces the real mailer with a fake that records emails (nothing leaves the machine).
 *   const mail = fakeMailer();          // every send succeeds
 *   const mail = fakeMailer({ fail: true }); // every send throws (SMTP down)
 *   await mail.settled(); mail.sent -> [{ to, subject, text, html }]
 *   mail.restore();
 */
export function fakeMailer({ fail = false } = {}) {
  const original = { send: mailer.send, isConfigured: mailer.isConfigured };
  const sent = [];
  mailer.isConfigured = () => true;
  mailer.send = async (message) => {
    if (fail) throw new Error('SMTP connection refused (fake)');
    sent.push(message);
    return { messageId: `fake-${sent.length}` };
  };
  return {
    sent,
    settled: whenIdle,
    /** The link (https://…) inside the last email to `to` whose subject contains `subject`. */
    linkIn(to, subject) {
      const email = sent.findLast((m) => m.to === to && m.subject.includes(subject));
      return email?.text.match(/https?:\/\/\S+/)?.[0] ?? null;
    },
    restore() {
      Object.assign(mailer, original);
    },
  };
}

/**
 * A logged-in CUSTOMER with company details, a confirmed email (unless verified: false)
 * and one saved address. Returns { agent, user, address }.
 */
export async function loginCustomer(app, { email = 'buyer@example.com', verified = true } = {}) {
  const { default: request } = await import('supertest');
  const user = await prisma.user.create({
    data: {
      email,
      name: 'Riya Buyer',
      phone: '9876543210',
      role: 'CUSTOMER',
      passwordHash: await hashPassword('AdminPass123'),
      emailVerifiedAt: verified ? new Date() : null,
      customerProfile: { create: { companyName: 'Buyer Industries', gstin: '27AAPFU0939F1ZV' } },
      addresses: {
        create: {
          contactName: 'Riya Buyer',
          phone: '9876543210',
          line1: 'Plot 12, MIDC',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411019',
          isDefault: true,
        },
      },
    },
    include: { addresses: true },
  });
  const agent = request.agent(app);
  const res = await agent
    .post('/api/v1/auth/login')
    .set('Origin', ORIGIN)
    .send({ email, password: 'AdminPass123' });
  if (res.status !== 200) throw new Error(`login failed: ${JSON.stringify(res.body)}`);
  return { agent, user, address: user.addresses[0] };
}

/**
 * A small published catalogue for cart/order tests. Returns the variants by name:
 *   priced   ₹1500 per pack, minimum 2, steps of 2   (Acetone 2.5 L, OTHER_COMPANY, seller)
 *   quote    "Request a Quote"                        (Acetone 200 L drum)
 *   hidden   inactive pack                            (cannot be ordered)
 *   draft    pack of an unpublished product           (cannot be ordered)
 */
export async function seedCatalogue() {
  const category = await prisma.category.create({ data: { name: 'Solvents', slug: 'solvents' } });
  const grade = await prisma.grade.create({ data: { name: 'AR', slug: 'ar' } });
  const brand = await prisma.brand.create({ data: { name: 'PureChem', slug: 'purechem' } });
  const seller = await prisma.seller.create({ data: { name: 'Secret Seller Pvt Ltd' } });
  const acetone = await prisma.product.create({
    data: {
      name: 'Acetone',
      slug: 'acetone',
      categoryId: category.id,
      brandId: brand.id,
      sellerId: seller.id,
      sourceType: 'OTHER_COMPANY',
      status: 'PUBLISHED',
      casNumber: '67-64-1',
      internalNotes: 'SECRET-NOTE',
      variants: {
        create: [
          {
            sku: 'ACE-AR-2.5L',
            gradeId: grade.id,
            packSize: '2.5',
            packUnit: 'L',
            priceStatus: 'CONFIRMED',
            price: '1500',
            minOrderQty: 2,
            orderQtyStep: 2,
            availability: 'IN_STOCK',
          },
          {
            sku: 'ACE-200L',
            packSize: '200',
            packUnit: 'L',
            packagingType: 'HDPE drum',
            priceStatus: 'ON_REQUEST',
          },
          {
            sku: 'ACE-OLD',
            packSize: '1',
            packUnit: 'L',
            priceStatus: 'CONFIRMED',
            price: '100',
            isActive: false,
          },
        ],
      },
    },
    include: { variants: true },
  });
  const draft = await prisma.product.create({
    data: {
      name: 'Draft Solvent',
      slug: 'draft-solvent',
      categoryId: category.id,
      sourceType: 'OUR_COMPANY',
      variants: { create: { sku: 'DRAFT-1L', packSize: '1', packUnit: 'L' } },
    },
    include: { variants: true },
  });
  const bySku = Object.fromEntries(acetone.variants.map((variant) => [variant.sku, variant]));
  return {
    category,
    acetone,
    seller,
    priced: bySku['ACE-AR-2.5L'],
    quote: bySku['ACE-200L'],
    hidden: bySku['ACE-OLD'],
    draft: draft.variants[0],
  };
}
