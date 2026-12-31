// Integration tests: uploads (product images, documents, category image) with a FAKE
// file storage, so no real file ever goes to Cloudinary. Run: npm test -w server
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, mock, test } from 'node:test';
import { createApp } from '../src/app.js';
import { fileStorage } from '../src/lib/fileStorage.js';
import { prisma } from '../src/lib/prisma.js';
import { loginAs, resetDatabase } from './helpers.js';

const app = createApp();
const API = '/api/v1/admin';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64),
]);
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(64)]);
const TEXT = Buffer.from('just some text pretending to be an image');

let admin;
let product;
let uploads;
let removed;

beforeEach(async () => {
  await resetDatabase();
  ({ agent: admin } = await loginAs(app));
  const category = (await admin.post(`${API}/categories`).send({ name: 'Acids' })).body.data.item;
  product = (
    await admin
      .post(`${API}/products`)
      .send({ name: 'Sulphuric Acid', categoryId: category.id, sourceType: 'OTHER_COMPANY' })
  ).body.data.product;

  uploads = [];
  removed = [];
  mock.method(fileStorage, 'upload', async (buffer, options) => {
    uploads.push(options);
    const n = uploads.length;
    return {
      url: `https://res.cloudinary.com/test-cloud/${options.kind}/upload/v1/file-${n}`,
      publicId: `bhilore-test/${options.folder}/file-${n}`,
      width: options.kind === 'image' ? 800 : null,
      height: options.kind === 'image' ? 600 : null,
      bytes: buffer.length,
    };
  });
  mock.method(fileStorage, 'remove', async (publicId, kind) => {
    removed.push([publicId, kind]);
  });
});
afterEach(() => mock.restoreAll());
after(() => prisma.$disconnect());

const uploadImage = (buffer, name = 'photo.png', altText = 'Bottle of sulphuric acid') => {
  const req = admin.post(`${API}/products/${product.id}/images`);
  if (altText !== null) req.field('altText', altText);
  return buffer ? req.attach('file', buffer, name) : req;
};

describe('file checks', () => {
  test('answers 503 when file storage is not set up', async () => {
    mock.method(fileStorage, 'isConfigured', () => false);
    const res = await uploadImage(PNG);
    assert.equal(res.status, 503);
    assert.equal(res.body.error.code, 'FILE_STORAGE_NOT_CONFIGURED');
    assert.equal(uploads.length, 0);
  });

  test('refuses a file whose content is not an image, whatever its name', async () => {
    const res = await uploadImage(TEXT, 'fake.jpg');
    assert.equal(res.status, 415);
    assert.equal(res.body.error.details[0].field, 'file');
    assert.equal(uploads.length, 0);
  });

  test('refuses an image over 5 MB and a PDF over 10 MB', async () => {
    const bigImage = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    assert.equal((await uploadImage(bigImage)).status, 413);

    const bigPdf = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)]);
    const res = await admin
      .post(`${API}/products/${product.id}/documents`)
      .field('type', 'SDS')
      .field('title', 'SDS')
      .attach('file', bigPdf, 'big.pdf');
    assert.equal(res.status, 413);
    assert.equal(uploads.length, 0);
  });

  test('needs a file and alt text; nothing is stored when they are missing', async () => {
    const noFile = await uploadImage(null);
    assert.equal(noFile.status, 400);
    assert.equal(noFile.body.error.code, 'FILE_REQUIRED');

    const noAlt = await uploadImage(PNG, 'photo.png', null);
    assert.equal(noAlt.status, 400);
    assert.equal(noAlt.body.error.details[0].field, 'altText');
    assert.equal(uploads.length, 0);
  });

  test('a storage failure answers 502 and saves nothing', async () => {
    mock.method(fileStorage, 'upload', async () => {
      throw new Error('Cloudinary is down');
    });
    const original = console.error;
    console.error = () => {}; // keep the expected error out of the test output
    try {
      const res = await uploadImage(PNG);
      assert.equal(res.status, 502);
    } finally {
      console.error = original;
    }
    assert.equal(await prisma.productImage.count(), 0);
  });
});

describe('product images', () => {
  test('upload, edit alt text, reorder and delete', async () => {
    const first = await uploadImage(PNG);
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.deepEqual(uploads[0], { kind: 'image', folder: 'products' });
    await uploadImage(PNG, 'two.png', 'Label close-up');

    let images = (await admin.get(`${API}/products/${product.id}`)).body.data.product.images;
    assert.deepEqual(
      images.map((image) => [image.altText, image.sortOrder, image.width]),
      [
        ['Bottle of sulphuric acid', 0, 800],
        ['Label close-up', 1, 800],
      ],
    );

    const edited = await admin
      .patch(`${API}/images/${images[0].id}`)
      .send({ altText: 'Front of bottle' });
    assert.equal(edited.body.data.product.images[0].altText, 'Front of bottle');

    const reordered = await admin
      .put(`${API}/products/${product.id}/images/order`)
      .send({ ids: [images[1].id, images[0].id] });
    assert.equal(reordered.status, 200);
    assert.equal(reordered.body.data.product.images[0].altText, 'Label close-up');

    const stale = await admin
      .put(`${API}/products/${product.id}/images/order`)
      .send({ ids: [images[1].id] });
    assert.equal(stale.status, 400);

    const deleted = await admin.delete(`${API}/images/${images[0].id}`);
    assert.equal(deleted.status, 200);
    images = deleted.body.data.product.images;
    assert.equal(images.length, 1);
    assert.deepEqual(removed, [['bhilore-test/products/file-1', 'image']]);
  });
});

describe('product documents', () => {
  test('uploads a PDF with its type, title and visibility', async () => {
    const res = await admin
      .post(`${API}/products/${product.id}/documents`)
      .field('type', 'SDS')
      .field('title', 'Safety Data Sheet')
      .field('isPublic', 'false')
      .attach('file', PDF, 'H2SO4 SDS (rev 3).pdf');
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.deepEqual(uploads[0], { kind: 'document', folder: 'documents' });
    const [doc] = res.body.data.product.documents;
    assert.equal(doc.type, 'SDS');
    assert.equal(doc.isPublic, false);
    assert.equal(doc.fileName, 'H2SO4 SDS (rev 3).pdf');
    assert.equal(doc.fileSizeBytes, PDF.length);

    const image = await admin
      .post(`${API}/products/${product.id}/documents`)
      .field('type', 'TDS')
      .field('title', 'TDS')
      .attach('file', PNG, 'tds.pdf');
    assert.equal(image.status, 415, 'a PNG renamed to .pdf is refused');

    const edited = await admin.patch(`${API}/documents/${doc.id}`).send({ isPublic: true });
    assert.equal(edited.body.data.product.documents[0].isPublic, true);

    await admin.delete(`${API}/documents/${doc.id}`);
    assert.deepEqual(removed, [['bhilore-test/documents/file-1', 'document']]);
  });

  test('deleting a product also deletes its stored files', async () => {
    await uploadImage(PNG);
    await admin
      .post(`${API}/products/${product.id}/documents`)
      .field('type', 'TDS')
      .field('title', 'Technical Data Sheet')
      .attach('file', PDF, 'tds.pdf');
    const res = await admin.delete(`${API}/products/${product.id}`);
    assert.equal(res.status, 200);
    assert.deepEqual(removed.sort(), [
      ['bhilore-test/documents/file-2', 'document'],
      ['bhilore-test/products/file-1', 'image'],
    ]);
  });
});

describe('brand logo; categories have no image', () => {
  test('replacing the logo deletes the old file; removing clears it', async () => {
    const brand = (await admin.post(`${API}/brands`).send({ name: 'Logo Brand' })).body.data.item;
    const url = `${API}/brands/${brand.id}/logo`;

    const first = await admin.post(url).attach('file', PNG, 'a.png');
    assert.equal(first.status, 200, JSON.stringify(first.body));
    assert.equal(first.body.data.item.logoPublicId, 'bhilore-test/brands/file-1');

    await admin.post(url).attach('file', PNG, 'b.png');
    assert.deepEqual(removed, [['bhilore-test/brands/file-1', 'image']]);

    const cleared = await admin.delete(url);
    assert.equal(cleared.body.data.item.logoUrl, null);
    assert.equal(removed.length, 2);
  });

  test('a category image cannot be uploaded any more (owner decision)', async () => {
    const category = await prisma.category.findFirst();
    const res = await admin
      .post(`${API}/categories/${category.id}/image`)
      .attach('file', PNG, 'a.png');
    assert.equal(res.status, 404);
  });

  test('deleting a category removes an image left from before', async () => {
    const category = await prisma.category.create({
      data: { name: 'Old With Image', slug: 'old-with-image', imagePublicId: 'old/cat-photo' },
    });
    const res = await admin.delete(`${API}/categories/${category.id}`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual(removed, [['old/cat-photo', 'image']]);
  });
});
