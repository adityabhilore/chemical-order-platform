// Adds test catalogue rows through the Admin API of the TEST server (run-all.mjs runs it
// after catalogue-flow). With --whatsapp it also sets a WhatsApp number (order flow).
// Test data only: it lives in the throwaway test database, never in bhilore_dev.
import { ADMIN, API, BASE } from './config.mjs';

let cookie = '';
async function call(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', origin: BASE, cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const json = res.status === 204 ? {} : await res.json();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(json.error)}`);
  return json.data;
}

await call('POST', '/auth/login', ADMIN);
const solvents = (
  await call('POST', '/admin/categories', {
    name: 'Solvents',
    // Formatted text, as the admin editor sends it (the server cleans it)
    description:
      '<p style="text-align: center">Organic solvents for <strong>laboratories</strong> and industry.</p>' +
      '<ul><li>Fast drying</li><li>High purity</li></ul><script>window.hacked = true</script>',
  })
).item;
const empty = (await call('POST', '/admin/categories', { name: 'Empty category' })).item;
const maker = (
  await call('POST', '/admin/manufacturers', {
    name: 'Test Manufacturer Pvt Ltd',
    country: 'India',
  })
).item;
const brand = (await call('POST', '/admin/brands', { name: 'TestBrand', manufacturerId: maker.id }))
  .item;
const ar = (await call('POST', '/admin/grades', { name: 'AR', description: 'Analytical Reagent' }))
  .item;
const supplier = (await call('POST', '/admin/suppliers', { name: 'SECRET-SUPPLIER Traders' })).item;
const seller = (await call('POST', '/admin/sellers', { name: 'SECRET-SELLER Pvt Ltd' })).item;

async function product(body, variants, publish = true) {
  const { product: p } = await call('POST', '/admin/products', body);
  for (const v of variants) {
    const { product: after } = await call('POST', `/admin/products/${p.id}/variants`, v);
    const variant = after.variants.at(-1);
    await call('POST', `/admin/variants/${variant.id}/offers`, {
      supplierId: supplier.id,
      purchasePrice: '987.65',
      notes: 'SECRET-OFFER-NOTE',
    });
  }
  if (publish) await call('POST', `/admin/products/${p.id}/status`, { status: 'PUBLISHED' });
  return p;
}

const secrets = {
  sourceType: 'OTHER_COMPANY',
  sellerId: seller.id,
  internalNotes: 'SECRET-INTERNAL-NOTE',
};
await product(
  {
    name: 'Acetone',
    categoryId: solvents.id,
    brandId: brand.id,
    manufacturerId: maker.id,
    ...secrets,
    isFeatured: true,
    casNumber: '67-64-1',
    chemicalFormula: 'C3H6O',
    molecularWeight: '58.08 g/mol',
    synonyms: ['Propanone', 'Dimethyl ketone'],
    shortDescription: 'Test description for the browser test.',
    description: 'Line one of the test description.\nLine two.',
    applications: 'Test applications text.',
  },
  [
    {
      gradeId: ar.id,
      packSize: '2.5',
      packUnit: 'L',
      packagingType: 'Glass bottle',
      priceStatus: 'CONFIRMED',
      price: '1500',
      minOrderQty: 2,
      orderQtyStep: 2,
      availability: 'IN_STOCK',
    },
    {
      packSize: '200',
      packUnit: 'L',
      packagingType: 'HDPE drum',
      priceStatus: 'ON_REQUEST',
      minOrderQty: 1,
      orderQtyStep: 1,
      availability: 'ON_REQUEST',
    },
  ],
);
await product(
  { name: 'Toluene', categoryId: solvents.id, sourceType: 'OUR_COMPANY', casNumber: '108-88-3' },
  [
    {
      packSize: '25',
      packUnit: 'L',
      priceStatus: 'ON_REQUEST',
      minOrderQty: 1,
      orderQtyStep: 1,
      availability: 'ON_REQUEST',
    },
  ],
);
await product(
  { name: 'Methanol draft', categoryId: solvents.id, sourceType: 'OUR_COMPANY' },
  [
    {
      packSize: '1',
      packUnit: 'L',
      priceStatus: 'ON_REQUEST',
      minOrderQty: 1,
      orderQtyStep: 1,
      availability: 'IN_STOCK',
    },
  ],
  false,
);
// The order flow checks the WhatsApp button; the site-content flow starts from no settings.
if (process.argv.includes('--whatsapp')) {
  await call('PATCH', '/admin/site', { whatsappNumber: '919999999999' });
}
console.log('seeded', { solvents: solvents.slug, empty: empty.slug });
