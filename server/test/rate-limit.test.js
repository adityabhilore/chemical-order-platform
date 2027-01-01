// Rate limits (own file = own process = fresh counters), with the PRODUCTION defaults.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import request from 'supertest';

// Must be set before the app (and its env config) is loaded, hence the dynamic imports
process.env.RATE_LIMIT_LOGIN_MAX = '10';
process.env.RATE_LIMIT_REGISTER_MAX = '5';
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/lib/prisma.js');
const { createUser, resetDatabase } = await import('./helpers.js');

const app = createApp();

before(async () => {
  await resetDatabase();
  await createUser({ email: 'buyer@example.com', password: 'RightPass123', role: 'CUSTOMER' });
});
after(() => prisma.$disconnect());

test('after 10 failed logins, even the right password is refused for a while', async () => {
  const good = { email: 'buyer@example.com', password: 'RightPass123' };
  assert.equal((await request(app).post('/api/v1/auth/login').send(good)).status, 200);

  for (let attempt = 1; attempt <= 10; attempt++) {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'buyer@example.com', password: `Wrong${attempt}` });
    assert.equal(res.status, 401, `attempt ${attempt}`);
  }
  const blocked = await request(app).post('/api/v1/auth/login').send(good);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, 'RATE_LIMITED');
});

test('guessing the current password of an open session stops after 10 tries (D-076)', async () => {
  // Logging in is blocked by the test above, so the session is made another way
  const user = await prisma.user.findUnique({ where: { email: 'buyer@example.com' } });
  const { signAccessToken } = await import('../src/lib/tokens.js');
  const { ACCESS_COOKIE } = await import('../src/lib/authCookies.js');
  const change = (currentPassword) =>
    request(app)
      .post('/api/v1/auth/change-password')
      .set('Cookie', `${ACCESS_COOKIE}=${signAccessToken(user)}`)
      .send({ currentPassword, newPassword: 'BrandNewPass9' });
  for (let attempt = 1; attempt <= 10; attempt++) {
    assert.equal((await change(`Wrong${attempt}`)).status, 400, `attempt ${attempt}`);
  }
  assert.equal((await change('RightPass123')).status, 429);
});

test('only 5 sign-ups per hour from one network', async () => {
  const signUp = (n) =>
    request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Test Buyer',
        companyName: 'Test Co',
        email: `buyer${n}@example.com`,
        phone: '9876543210',
        password: 'StrongPass123',
      });
  for (let n = 1; n <= 5; n++) assert.equal((await signUp(n)).status, 201, `sign-up ${n}`);
  const sixth = await signUp(6);
  assert.equal(sixth.status, 429);
});
