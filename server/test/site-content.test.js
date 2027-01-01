// Integration tests, Phase 8: site settings + information pages (D-062, D-063),
// blog (D-064) and enquiries (D-065). Public answers must never contain private fields.
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, mock, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { fileStorage } from '../src/lib/fileStorage.js';
import { prisma } from '../src/lib/prisma.js';
import { fakeMailer, loginAs, ORIGIN, resetDatabase, seedCatalogue } from './helpers.js';

const app = createApp();
const API = '/api/v1';
const ADMIN = `${API}/admin`;

let admin;
let mail;

const adminGet = (path) => admin.agent.get(`${ADMIN}${path}`);
const adminSend = (method, path, body) =>
  admin.agent[method](`${ADMIN}${path}`).set('Origin', ORIGIN).send(body);
const publicGet = (path) => request(app).get(`${API}${path}`);
const publicPost = (path, body) =>
  request(app).post(`${API}${path}`).set('Origin', ORIGIN).send(body);

beforeEach(async () => {
  await resetDatabase();
  mail = fakeMailer();
  admin = await loginAs(app);
});

afterEach(async () => {
  await mail.settled();
  mail.restore();
  mock.restoreAll();
});
after(() => prisma.$disconnect());

describe('access', () => {
  test('admin content routes need an ADMIN login', async () => {
    for (const path of ['/site', '/site/pages', '/blog', '/enquiries']) {
      assert.equal((await request(app).get(`${ADMIN}${path}`)).status, 401, path);
    }
    const customer = await loginAs(app, { role: 'CUSTOMER' });
    assert.equal((await customer.agent.get(`${ADMIN}/site`)).status, 403);
  });
});

describe('site settings', () => {
  test('rows are re-created when missing; public answer has no private fields', async () => {
    // resetDatabase emptied the tables: the service must still answer
    const res = await publicGet('/site');
    assert.equal(res.status, 200);
    const { settings, pages } = res.body.data;
    assert.equal(settings.brandName, 'Bhilore');
    assert.deepEqual(pages, []); // nothing published yet
    for (const key of ['id', 'logoPublicId', 'heroImagePublicId', 'updatedById', 'updatedBy']) {
      assert.equal(key in settings, false, key);
    }
    assert.equal(await prisma.contentPage.count(), 5);
  });

  test('admin saves settings; values are cleaned; public sees them', async () => {
    const res = await adminSend('patch', '/site', {
      brandName: '  Aroma House ',
      whatsappNumber: '+91 98765 43210',
      phone: '98765 43210',
      email: 'Sales@Example.COM',
      state: 'Maharashtra',
      pincode: '411001',
      instagramUrl: 'https://instagram.com/aromahouse',
      highlights: [{ icon: 'lab', title: 'Lab tested', text: 'Every batch is checked.' }],
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { settings } = res.body.data;
    assert.equal(settings.brandName, 'Aroma House');
    assert.equal(settings.whatsappNumber, '919876543210');
    assert.equal(settings.email, 'sales@example.com');
    assert.equal(settings.updatedBy.id, admin.user.id);

    const site = (await publicGet('/site')).body.data.settings;
    assert.equal(site.brandName, 'Aroma House');
    assert.equal(site.highlights[0].icon, 'lab');
  });

  test('invalid settings answer 400 with field messages', async () => {
    const res = await adminSend('patch', '/site', {
      brandName: '',
      pincode: '012345',
      whatsappNumber: '12',
      highlights: [{ icon: 'rocket', title: '', text: 'x' }],
    });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field);
    for (const field of [
      'brandName',
      'pincode',
      'whatsappNumber',
      'highlights.0.icon',
      'highlights.0.title',
    ]) {
      assert.ok(fields.includes(field), `${field} in ${fields}`);
    }
  });

  test('image upload answers 503 when file storage is not set up', async () => {
    mock.method(fileStorage, 'isConfigured', () => false);
    mock.method(fileStorage, 'upload', async () => {
      throw new Error('must not upload');
    });
    const res = await admin.agent
      .post(`${ADMIN}/site/logo`)
      .set('Origin', ORIGIN)
      .attach('file', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'logo.png');
    assert.equal(res.status, 503);
  });

  test('logo upload stores the file and replaces the old one', async () => {
    const removed = [];
    let count = 0;
    mock.method(fileStorage, 'upload', async () => {
      count += 1;
      return {
        url: `https://files.example/logo-${count}.png`,
        publicId: `site/logo-${count}`,
        width: 200,
        height: 80,
      };
    });
    mock.method(fileStorage, 'remove', async (publicId) => {
      removed.push(publicId);
    });
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const upload = () =>
      admin.agent.post(`${ADMIN}/site/logo`).set('Origin', ORIGIN).attach('file', png, 'logo.png');
    assert.equal((await upload()).status, 200);
    const second = await upload();
    assert.equal(second.body.data.settings.logoUrl, 'https://files.example/logo-2.png');
    assert.deepEqual(removed, ['site/logo-1']);
    assert.equal(
      (await publicGet('/site')).body.data.settings.logoUrl,
      'https://files.example/logo-2.png',
    );
    const cleared = await adminSend('delete', '/site/logo');
    assert.equal(cleared.body.data.settings.logoUrl, null);
    assert.deepEqual(removed, ['site/logo-1', 'site/logo-2']);
  });

  test('emails use the brand name from the settings', async () => {
    await adminSend('patch', '/site', { brandName: 'Aroma House' });
    await publicPost('/enquiries', {
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      message: 'Please share your price list for aroma chemicals.',
    });
    await mail.settled();
    const toSender = mail.sent.find((m) => m.to === 'ravi@example.com');
    assert.ok(toSender.html.includes('Aroma House'));
    assert.ok(!toSender.html.includes('Bhilore'));
  });
});

describe('information pages', () => {
  test('draft pages are hidden; a published page is public and listed', async () => {
    assert.equal((await publicGet('/site/pages/privacy-policy')).status, 404);
    assert.equal((await publicGet('/site/pages/unknown-page')).status, 404);

    const empty = await adminSend('patch', '/site/pages/PRIVACY', { isPublished: true });
    assert.equal(empty.status, 400); // nothing written yet
    assert.equal(empty.body.error.details[0].field, 'content');

    const saved = await adminSend('patch', '/site/pages/PRIVACY', {
      title: 'Privacy policy',
      content: '## What we collect\nYour name and email.',
      isPublished: true,
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));

    const page = await publicGet('/site/pages/privacy-policy');
    assert.equal(page.status, 200);
    assert.equal(page.body.data.page.title, 'Privacy policy');
    const { pages } = (await publicGet('/site')).body.data;
    assert.deepEqual(
      pages.map((p) => p.slug),
      ['privacy-policy'],
    );

    const list = (await adminGet('/site/pages')).body.data.pages;
    assert.equal(list.length, 5);
    assert.equal(list[0].key, 'ABOUT');
    assert.equal((await adminGet('/site/pages/NOPE')).status, 404);
  });

  test('"Last updated" moves only when the page text changes', async () => {
    const text = '## Returns\nUnopened packs within 7 days.';
    const first = await adminSend('patch', '/site/pages/RETURNS', {
      title: 'Return & Refund Policy',
      content: text,
      isPublished: true,
    });
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const stamp = first.body.data.page.contentUpdatedAt;
    assert.ok(stamp);

    const pause = () => new Promise((resolve) => setTimeout(resolve, 20));
    await pause();
    // Same text, new title, unpublish and publish again: the date stays.
    await adminSend('patch', '/site/pages/RETURNS', {
      title: 'Returns',
      content: text,
      isPublished: false,
    });
    await adminSend('patch', '/site/pages/RETURNS', {
      title: 'Returns',
      content: text,
      isPublished: true,
    });
    const page = (await publicGet('/site/pages/returns-policy')).body.data.page;
    assert.equal(page.contentUpdatedAt, stamp);
    assert.equal(page.updatedAt, undefined); // only the text date is public

    await pause();
    const edited = await adminSend('patch', '/site/pages/RETURNS', {
      title: 'Returns',
      content: `${text}\nOpened packs cannot be returned.`,
      isPublished: true,
    });
    assert.ok(edited.body.data.page.contentUpdatedAt > stamp);
  });
});

describe('blog', () => {
  const post = {
    title: 'How to store aroma chemicals',
    excerpt: 'Keep them cool and dark.',
    content: '## Storage\nKeep containers closed.',
    tags: 'Storage, Safety, storage',
  };

  test('draft → publish keeps the first publish date; public sees only published', async () => {
    const created = await adminSend('post', '/blog', post);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const { id, slug, tags } = created.body.data.post;
    assert.equal(slug, 'how-to-store-aroma-chemicals');
    assert.deepEqual(tags, ['storage', 'safety']);

    assert.equal((await publicGet(`/blog/${slug}`)).status, 404);
    assert.equal((await publicGet('/blog')).body.data.total, 0);

    const published = await adminSend('patch', `/blog/${id}/status`, { status: 'PUBLISHED' });
    const firstDate = published.body.data.post.publishedAt;
    assert.ok(firstDate);
    await adminSend('patch', `/blog/${id}/status`, { status: 'DRAFT' });
    const again = await adminSend('patch', `/blog/${id}/status`, { status: 'PUBLISHED' });
    assert.equal(again.body.data.post.publishedAt, firstDate);

    const page = await publicGet(`/blog/${slug}`);
    assert.equal(page.status, 200);
    assert.equal(page.body.data.post.title, post.title);
    assert.equal('coverImagePublicId' in page.body.data.post, false);
    assert.equal('authorId' in page.body.data.post, false);
    assert.equal((await publicGet('/blog?tag=safety')).body.data.total, 1);
    assert.equal((await publicGet('/blog?tag=other')).body.data.total, 0);
  });

  test('cannot publish an empty post; duplicate slug answers 409', async () => {
    const empty = await adminSend('post', '/blog', { title: 'Coming soon' });
    const res = await adminSend('patch', `/blog/${empty.body.data.post.id}/status`, {
      status: 'PUBLISHED',
    });
    assert.equal(res.status, 400);

    await adminSend('post', '/blog', { ...post, slug: 'storage-guide' });
    const dup = await adminSend('post', '/blog', { ...post, slug: 'storage-guide' });
    assert.equal(dup.status, 409);
    // Without a slug, a unique one is made from the title
    const auto = await adminSend('post', '/blog', post);
    const auto2 = await adminSend('post', '/blog', post);
    assert.equal(auto2.body.data.post.slug, `${auto.body.data.post.slug}-2`);
  });

  test('renaming keeps the web address; delete removes the post', async () => {
    const { id, slug } = (await adminSend('post', '/blog', post)).body.data.post;
    const renamed = await adminSend('patch', `/blog/${id}`, { title: 'A new title' });
    assert.equal(renamed.body.data.post.slug, slug);
    assert.equal((await adminSend('delete', `/blog/${id}`)).status, 200);
    assert.equal((await adminGet(`/blog/${id}`)).status, 404);
  });
});

describe('enquiries', () => {
  const enquiry = {
    name: 'Ravi Kumar',
    companyName: 'Kumar Perfumes',
    email: 'Ravi@Example.com',
    phone: '98765 43210',
    message: 'Please share the price for 25 kg of this product.',
  };

  test('saved first, then team + sender emails; product name is a snapshot', async () => {
    const catalogue = await seedCatalogue();
    const res = await publicPost('/enquiries', { ...enquiry, productId: catalogue.acetone.id });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.deepEqual(res.body.data, { received: true, emailCopy: true });

    const saved = await prisma.enquiry.findFirst();
    assert.equal(saved.email, 'ravi@example.com');
    assert.equal(saved.productName, 'Acetone');
    assert.equal(saved.status, 'NEW');

    await mail.settled();
    assert.deepEqual(mail.sent.map((m) => m.to).sort(), ['ravi@example.com', 'team@example.com']);
    const team = mail.sent.find((m) => m.to === 'team@example.com');
    assert.equal(team.replyTo, 'ravi@example.com');
    assert.ok(team.subject.includes('Acetone'));
  });

  test('draft or unknown product is refused; short message is refused', async () => {
    const catalogue = await seedCatalogue();
    const draft = await publicPost('/enquiries', {
      ...enquiry,
      productId: catalogue.draft.productId,
    });
    assert.equal(draft.status, 400);
    assert.equal(draft.body.error.details[0].field, 'productId');
    const short = await publicPost('/enquiries', { ...enquiry, message: 'hi' });
    assert.equal(short.status, 400);
    assert.equal(await prisma.enquiry.count(), 0);
  });

  test('the hidden trap field: answer looks fine, nothing is saved or sent', async () => {
    const res = await publicPost('/enquiries', { ...enquiry, website: 'http://spam.example' });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.data, { received: true, emailCopy: true }); // same as a real one
    await mail.settled();
    assert.equal(await prisma.enquiry.count(), 0);
    assert.equal(mail.sent.length, 0);
  });

  test('without SMTP the answer does not promise a copy by email (D-076)', async () => {
    mail.restore();
    const res = await publicPost('/enquiries', enquiry);
    assert.deepEqual(res.body.data, { received: true, emailCopy: false });
    assert.equal(await prisma.enquiry.count(), 1);
    await mail.settled();
    mail = fakeMailer();
  });

  test('email failure: the enquiry still exists and the team email can be retried', async () => {
    mail.restore();
    mail = fakeMailer({ fail: true });
    await publicPost('/enquiries', enquiry);
    await mail.settled();
    assert.equal(await prisma.enquiry.count(), 1);

    const failed = (await adminGet('/notifications?status=FAILED&type=ENQUIRY_ADMIN')).body.data
      .items;
    assert.equal(failed.length, 1);
    assert.equal(failed[0].canRetry, true);
    assert.equal(failed[0].enquiry.name, 'Ravi Kumar');

    mail.restore();
    mail = fakeMailer();
    const retry = await adminSend('post', `/notifications/${failed[0].id}/retry`);
    assert.equal(retry.status, 200, JSON.stringify(retry.body));
    assert.equal(retry.body.data.sent, true);
  });

  test('admin list, detail, status and private notes', async () => {
    await publicPost('/enquiries', enquiry);
    await publicPost('/enquiries', { ...enquiry, name: 'Asha Patil', email: 'asha@example.com' });
    await mail.settled();

    const list = (await adminGet('/enquiries?q=asha')).body.data;
    assert.equal(list.total, 1);
    assert.equal(list.counts.NEW, 2);
    const { id } = list.items[0];

    const updated = await adminSend('patch', `/enquiries/${id}`, {
      status: 'IN_PROGRESS',
      internalNotes: 'Called back, sending quote',
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.enquiry.status, 'IN_PROGRESS');
    assert.equal(updated.body.data.enquiry.notifications.length, 2);

    assert.equal((await adminGet('/enquiries?status=IN_PROGRESS')).body.data.total, 1);
    assert.equal((await adminGet('/dashboard')).body.data.enquiries.new, 1);
    assert.equal((await adminSend('patch', `/enquiries/${id}`, { status: 'DONE' })).status, 400);
    assert.equal((await adminGet('/enquiries/not-a-uuid')).status, 404);
  });
});
