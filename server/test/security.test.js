// Phase 9 security checks that belong to the whole app rather than one module:
// response headers, cross-site writes, request size, broken input, and HTML typed by
// visitors never becoming live HTML in the team's emails.
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { ORIGIN, fakeMailer, resetDatabase } from './helpers.js';

const app = createApp();
const API = '/api/v1';

beforeEach(resetDatabase);
after(() => prisma.$disconnect());

describe('response headers', () => {
  test('security headers are set and the server software is not announced', async () => {
    const res = await request(app).get(`${API}/health`);
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['strict-transport-security']?.includes('max-age='));
    assert.ok(res.headers['content-security-policy']?.includes("default-src 'self'"));
    assert.equal(res.headers['x-frame-options'], 'SAMEORIGIN');
    assert.ok(res.headers['referrer-policy']);
  });

  test('only our own website may call the API with cookies (CORS)', async () => {
    const ours = await request(app).get(`${API}/health`).set('Origin', ORIGIN);
    assert.equal(ours.headers['access-control-allow-origin'], ORIGIN);
    assert.equal(ours.headers['access-control-allow-credentials'], 'true');
    const theirs = await request(app).get(`${API}/health`).set('Origin', 'https://evil.example');
    assert.equal(theirs.headers['access-control-allow-origin'], undefined);
  });
});

describe('cross-site writes (CSRF)', () => {
  test('a form on another website cannot send an enquiry, log in or register', async () => {
    for (const [path, body] of [
      ['/enquiries', { name: 'X', email: 'x@example.com', message: 'Hello from elsewhere' }],
      ['/auth/login', { email: 'x@example.com', password: 'whatever123' }],
      ['/auth/register', { name: 'X' }],
    ]) {
      const res = await request(app)
        .post(`${API}${path}`)
        .set('Origin', 'https://evil.example')
        .send(body);
      assert.equal(res.status, 403, path);
      assert.equal(res.body.error.code, 'BAD_ORIGIN', path);
    }
    // A look-alike address that only STARTS like ours is refused too
    const lookAlike = await request(app)
      .post(`${API}/enquiries`)
      .set('Origin', `${ORIGIN}.evil.example`)
      .send({});
    assert.equal(lookAlike.status, 403);
    assert.equal(await prisma.enquiry.count(), 0);
  });
});

describe('broken or oversized input', () => {
  test('a body over 1 MB is refused (413) and broken JSON gets a clear 400', async () => {
    const huge = await request(app)
      .post(`${API}/enquiries`)
      .set('Origin', ORIGIN)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ message: 'x'.repeat(1_100_000) }));
    assert.equal(huge.status, 413);
    assert.equal(huge.body.success, false);

    const broken = await request(app)
      .post(`${API}/enquiries`)
      .set('Origin', ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{"name": "unfinished');
    assert.equal(broken.status, 400);
    assert.equal(broken.body.error.code, 'INVALID_JSON');
    assert.equal(JSON.stringify(broken.body).includes('at '), false, 'no stack trace');
  });

  test('unknown API addresses answer a JSON 404', async () => {
    const res = await request(app).get(`${API}/no-such-thing`);
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  test('database-breaking text is stored as plain text (no SQL injection)', async () => {
    const res = await request(app)
      .get(`${API}/catalogue/products`)
      .query({ q: 'x\' OR 1=1; DROP TABLE "Product"; --' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.total, 0);
    assert.equal(await prisma.product.count(), 0); // table still there
  });
});

describe('HTML typed by a visitor stays text in the team email', () => {
  let mail;
  beforeEach(() => {
    mail = fakeMailer();
  });
  afterEach(async () => {
    await mail.settled();
    mail.restore();
  });

  test('tags in the name and message are escaped, never live', async () => {
    const res = await request(app).post(`${API}/enquiries`).set('Origin', ORIGIN).send({
      name: '<img src=x onerror=alert(1)>',
      email: 'visitor@example.com',
      message: 'Hello <script>alert("x")</script> <a href="https://evil.example">click</a>',
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    await mail.settled();
    assert.ok(mail.sent.length >= 1);
    for (const email of mail.sent) {
      assert.equal(email.html.includes('<script'), false, `${email.subject}: live <script>`);
      assert.equal(email.html.includes('<img src=x'), false, `${email.subject}: live <img>`);
      assert.equal(email.html.includes('href="https://evil.example"'), false, 'live link');
      assert.equal(/[\r\n]/.test(email.subject), false, 'one-line subject');
    }
    const team = mail.sent.find((m) => m.subject.startsWith('New enquiry'));
    assert.ok(team.html.includes('&lt;script&gt;'), 'shown as text');
  });
});
