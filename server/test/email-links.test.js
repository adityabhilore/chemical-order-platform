// Integration tests: confirm email (D-053) and reset password (D-054), Phase 6.
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { fakeMailer, loginCustomer, ORIGIN, resetDatabase } from './helpers.js';

const app = createApp();
const AUTH = '/api/v1/auth';
const tokenFrom = (link) => new URL(link).searchParams.get('token');

const NEW_CUSTOMER = {
  name: 'Asha Kulkarni',
  companyName: 'Kulkarni Labs',
  email: 'asha@example.com',
  phone: '9876543210',
  password: 'StrongPass123',
};

let mail;
beforeEach(async () => {
  await resetDatabase();
  mail = fakeMailer();
});
afterEach(() => mail.restore());
after(() => prisma.$disconnect());

describe('confirm email', () => {
  test('registering sends a link; opening it confirms the email', async () => {
    const agent = request.agent(app);
    const reg = await agent.post(`${AUTH}/register`).set('Origin', ORIGIN).send(NEW_CUSTOMER);
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.user.emailVerified, false);

    await mail.settled();
    const link = mail.linkIn('asha@example.com', 'Confirm your email');
    assert.match(link, /^http:\/\/localhost:5173\/verify-email\?token=[\w-]{40,}$/);

    // The secret itself is never stored, only its hash
    const stored = await prisma.userToken.findFirst();
    assert.notEqual(stored.tokenHash, tokenFrom(link));

    const verify = await request(app)
      .post(`${AUTH}/verify-email`)
      .set('Origin', ORIGIN)
      .send({ token: tokenFrom(link) });
    assert.equal(verify.status, 200);
    assert.equal(verify.body.data.alreadyVerified, false);
    assert.equal((await agent.get(`${AUTH}/me`)).body.data.user.emailVerified, true);

    // Clicking the same link again is not an error for the customer
    const again = await request(app)
      .post(`${AUTH}/verify-email`)
      .set('Origin', ORIGIN)
      .send({ token: tokenFrom(link) });
    assert.equal(again.status, 200);
    assert.equal(again.body.data.alreadyVerified, true);
  });

  test('wrong and expired links are refused with a clear message', async () => {
    const wrong = await request(app)
      .post(`${AUTH}/verify-email`)
      .set('Origin', ORIGIN)
      .send({ token: 'x'.repeat(64) });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.body.error.code, 'LINK_INVALID');

    const { agent } = await loginCustomer(app, { verified: false });
    await agent.post(`${AUTH}/resend-verification`).set('Origin', ORIGIN);
    await mail.settled();
    const link = mail.linkIn('buyer@example.com', 'Confirm your email');
    await prisma.userToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await request(app)
      .post(`${AUTH}/verify-email`)
      .set('Origin', ORIGIN)
      .send({ token: tokenFrom(link) });
    assert.equal(expired.body.error.code, 'LINK_EXPIRED');
  });

  test('resend: only when not confirmed, at most once a minute; a new link replaces the old', async () => {
    const { agent } = await loginCustomer(app, { verified: false });
    const first = await agent.post(`${AUTH}/resend-verification`).set('Origin', ORIGIN);
    assert.equal(first.status, 200);
    await mail.settled();
    const oldLink = mail.linkIn('buyer@example.com', 'Confirm your email');

    const tooSoon = await agent.post(`${AUTH}/resend-verification`).set('Origin', ORIGIN);
    assert.equal(tooSoon.status, 429);

    await prisma.userToken.updateMany({ data: { createdAt: new Date(Date.now() - 120_000) } });
    await agent.post(`${AUTH}/resend-verification`).set('Origin', ORIGIN);
    await mail.settled();
    const newLink = mail.linkIn('buyer@example.com', 'Confirm your email');
    assert.notEqual(newLink, oldLink);
    const old = await request(app)
      .post(`${AUTH}/verify-email`)
      .set('Origin', ORIGIN)
      .send({ token: tokenFrom(oldLink) });
    assert.equal(old.body.error.code, 'LINK_INVALID');

    const verified = await loginCustomer(app, { email: 'ok@example.com' });
    const already = await verified.agent.post(`${AUTH}/resend-verification`).set('Origin', ORIGIN);
    assert.equal(already.status, 409);
    assert.equal(
      (await request(app).post(`${AUTH}/resend-verification`).set('Origin', ORIGIN)).status,
      401,
    );
  });
});

describe('confirm email when sending fails (D-076)', () => {
  test('asking for a new link answers 503 instead of "sent"', async () => {
    const { agent } = await loginCustomer(app, { verified: false });
    mail.restore();
    mail = fakeMailer({ fail: true });
    const res = await agent.post(`${AUTH}/resend-verification`).set('Origin', ORIGIN);
    assert.equal(res.status, 503);
    assert.equal(res.body.error.code, 'EMAIL_UNAVAILABLE');
    assert.equal((await prisma.notificationLog.findFirst()).status, 'FAILED');
  });
});

describe('reset password', () => {
  test('same answer for known and unknown emails; email only to the real account', async () => {
    await loginCustomer(app);
    const known = await request(app)
      .post(`${AUTH}/forgot-password`)
      .set('Origin', ORIGIN)
      .send({ email: 'BUYER@example.com' });
    const unknown = await request(app)
      .post(`${AUTH}/forgot-password`)
      .set('Origin', ORIGIN)
      .send({ email: 'nobody@example.com' });
    assert.equal(known.status, 200);
    assert.deepEqual(known.body, unknown.body);
    await mail.settled();
    assert.equal(mail.sent.length, 1);
    assert.equal(mail.sent[0].to, 'buyer@example.com');
  });

  test('the link sets a new password, logs out everywhere, and works only once', async () => {
    const { agent } = await loginCustomer(app, { verified: false });
    await request(app)
      .post(`${AUTH}/forgot-password`)
      .set('Origin', ORIGIN)
      .send({ email: 'buyer@example.com' });
    await mail.settled();
    const token = tokenFrom(mail.linkIn('buyer@example.com', 'Reset your'));

    const weak = await request(app)
      .post(`${AUTH}/reset-password`)
      .set('Origin', ORIGIN)
      .send({ token, password: 'short' });
    assert.equal(weak.status, 400);

    const reset = await request(app)
      .post(`${AUTH}/reset-password`)
      .set('Origin', ORIGIN)
      .send({ token, password: 'BrandNewPass9' });
    assert.equal(reset.status, 200);

    // Old session can no longer refresh
    assert.equal((await agent.post(`${AUTH}/refresh`).set('Origin', ORIGIN)).status, 401);
    // Old password refused, new one works; the email counts as confirmed now
    const oldLogin = await request(app)
      .post(`${AUTH}/login`)
      .set('Origin', ORIGIN)
      .send({ email: 'buyer@example.com', password: 'AdminPass123' });
    assert.equal(oldLogin.status, 401);
    const newLogin = await request(app)
      .post(`${AUTH}/login`)
      .set('Origin', ORIGIN)
      .send({ email: 'buyer@example.com', password: 'BrandNewPass9' });
    assert.equal(newLogin.status, 200);
    assert.equal(newLogin.body.data.user.emailVerified, true);

    const reuse = await request(app)
      .post(`${AUTH}/reset-password`)
      .set('Origin', ORIGIN)
      .send({ token, password: 'AnotherPass99' });
    assert.equal(reuse.body.error.code, 'LINK_USED');
  });

  test('a reset link expires after 30 minutes', async () => {
    await loginCustomer(app);
    await request(app)
      .post(`${AUTH}/forgot-password`)
      .set('Origin', ORIGIN)
      .send({ email: 'buyer@example.com' });
    await mail.settled();
    const token = tokenFrom(mail.linkIn('buyer@example.com', 'Reset your'));
    const stored = await prisma.userToken.findFirst({ where: { type: 'PASSWORD_RESET' } });
    const minutes = (stored.expiresAt - stored.createdAt) / 60000;
    assert.ok(minutes > 29.9 && minutes < 30.1, `lifetime ${minutes} min`);
    await prisma.userToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await request(app)
      .post(`${AUTH}/reset-password`)
      .set('Origin', ORIGIN)
      .send({ token, password: 'BrandNewPass9' });
    assert.equal(res.body.error.code, 'LINK_EXPIRED');
  });

  test('without SMTP everyone is told that no email can be sent (D-076); logged as FAILED', async () => {
    mail.restore();
    await loginCustomer(app);
    const forgot = (email) =>
      request(app).post(`${AUTH}/forgot-password`).set('Origin', ORIGIN).send({ email });
    const known = await forgot('buyer@example.com');
    const unknown = await forgot('nobody@example.com');
    assert.equal(known.status, 503);
    assert.equal(known.body.error.code, 'EMAIL_UNAVAILABLE');
    assert.deepEqual(known.body, unknown.body); // never tells which emails have an account
    const { whenIdle } = await import('../src/modules/notifications/notifications.service.js');
    await whenIdle();
    const log = await prisma.notificationLog.findFirst();
    assert.equal(log.status, 'FAILED');
    assert.match(log.lastError, /Email is not set up/);
    mail = fakeMailer();
  });
});
