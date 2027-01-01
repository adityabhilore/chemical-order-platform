// Integration tests for /api/v1/auth and the admin guard, against a real PostgreSQL
// test database. Run: npm test -w server
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashToken } from '../src/lib/tokens.js';
import { createUser, parseCookies, resetDatabase } from './helpers.js';

const app = createApp();
const ORIGIN = 'http://localhost:5173';

const customer = {
  name: 'Asha Rao',
  companyName: 'Rao Chemicals Pvt Ltd',
  email: 'Asha.Rao@Example.com',
  phone: '+91 98765 43210',
  gstin: '27aapfu0939f1zv',
  password: 'StrongPass123',
};

const post = (agent, path, body) => agent.post(`/api/v1${path}`).set('Origin', ORIGIN).send(body);

async function loggedInAgent(credentials) {
  const agent = request.agent(app);
  const res = await post(agent, '/auth/login', credentials);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return { agent, cookies: parseCookies(res) };
}

beforeEach(resetDatabase);
after(() => prisma.$disconnect());

describe('POST /auth/register', () => {
  test('creates a CUSTOMER with a company profile and logs them in', async () => {
    const res = await post(request(app), '/auth/register', customer);
    assert.equal(res.status, 201);

    const { user } = res.body.data;
    assert.equal(user.email, 'asha.rao@example.com', 'email stored lower-case');
    assert.equal(user.phone, '9876543210', 'phone normalised');
    assert.equal(user.role, 'CUSTOMER');
    assert.deepEqual(user.company, { name: 'Rao Chemicals Pvt Ltd', gstin: '27AAPFU0939F1ZV' });
    assert.equal(JSON.stringify(res.body).includes('passwordHash'), false, 'no hash leaked');

    const stored = await prisma.user.findUnique({ where: { email: 'asha.rao@example.com' } });
    assert.match(stored.passwordHash, /^\$2b\$12\$/, 'bcrypt hash, cost 12');
    assert.notEqual(stored.passwordHash, customer.password);
  });

  test('sets httpOnly cookies with the right scope', async () => {
    const cookies = parseCookies(await post(request(app), '/auth/register', customer));
    const access = cookies.bh_access.attributes;
    const refresh = cookies.bh_refresh.attributes;
    assert.ok(access.includes('httponly') && access.includes('path=/api'));
    assert.ok(access.includes('samesite=lax'));
    assert.ok(refresh.includes('httponly') && refresh.includes('path=/api/v1/auth'));
    assert.ok(refresh.includes('samesite=strict'));
    const stored = await prisma.refreshToken.findFirst();
    assert.equal(stored.tokenHash, hashToken(cookies.bh_refresh.value), 'only the hash is stored');
  });

  test('cannot be used to create an ADMIN', async () => {
    const res = await post(request(app), '/auth/register', { ...customer, role: 'ADMIN' });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'CUSTOMER');
  });

  test('refuses a duplicate email, whatever the letter case', async () => {
    await post(request(app), '/auth/register', customer);
    const res = await post(request(app), '/auth/register', {
      ...customer,
      email: 'ASHA.RAO@example.COM',
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'EMAIL_TAKEN');
  });

  test('returns field-level validation errors', async () => {
    const res = await post(request(app), '/auth/register', {
      name: 'A',
      email: 'not-an-email',
      phone: '12345',
      password: 'short',
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    const fields = res.body.error.details.map((d) => d.field);
    for (const field of ['name', 'companyName', 'email', 'phone', 'password']) {
      assert.ok(fields.includes(field), `missing error for ${field}`);
    }
    assert.equal(await prisma.user.count(), 0);
  });
});

describe('POST /auth/login', () => {
  test('wrong password and unknown email give the SAME answer', async () => {
    await createUser({ email: 'buyer@example.com', password: 'RightPass123', role: 'CUSTOMER' });
    const wrong = await post(request(app), '/auth/login', {
      email: 'buyer@example.com',
      password: 'WrongPass123',
    });
    const unknown = await post(request(app), '/auth/login', {
      email: 'nobody@example.com',
      password: 'WrongPass123',
    });
    for (const res of [wrong, unknown]) {
      assert.equal(res.status, 401);
      assert.equal(res.body.error.code, 'INVALID_CREDENTIALS');
      assert.equal(res.body.error.message, 'Invalid email or password.');
    }
  });

  test('logs in (email in any case) and records lastLoginAt', async () => {
    await createUser({ email: 'buyer@example.com', password: 'RightPass123', role: 'CUSTOMER' });
    const res = await post(request(app), '/auth/login', {
      email: '  BUYER@example.com ',
      password: 'RightPass123',
    });
    assert.equal(res.status, 200);
    assert.ok(parseCookies(res).bh_access && parseCookies(res).bh_refresh);
    const user = await prisma.user.findUnique({ where: { email: 'buyer@example.com' } });
    assert.ok(user.lastLoginAt instanceof Date);
  });

  test('refuses a disabled account', async () => {
    await createUser({ email: 'off@example.com', password: 'RightPass123', isActive: false });
    const res = await post(request(app), '/auth/login', {
      email: 'off@example.com',
      password: 'RightPass123',
    });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'ACCOUNT_DISABLED');
  });
});

describe('GET /auth/me', () => {
  test('returns null for visitors (no error)', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user, null);
  });

  test('returns the logged-in user', async () => {
    await createUser({ email: 'admin@example.com', password: 'AdminPass123' });
    const { agent } = await loggedInAgent({ email: 'admin@example.com', password: 'AdminPass123' });
    const res = await agent.get('/api/v1/auth/me');
    assert.equal(res.body.data.user.email, 'admin@example.com');
    assert.equal(res.body.data.user.role, 'ADMIN');
  });

  test('says TOKEN_EXPIRED for an expired access token', async () => {
    const user = await createUser();
    const expired = jwt.sign({ role: 'ADMIN' }, process.env.JWT_ACCESS_SECRET, {
      subject: user.id,
      issuer: 'bhilore-api',
      audience: 'bhilore-web',
      expiresIn: -10,
    });
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', `bh_access=${expired}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'TOKEN_EXPIRED');
  });

  test('ignores a forged token (wrong secret)', async () => {
    const user = await createUser();
    const forged = jwt.sign({ role: 'ADMIN' }, 'attacker-secret-attacker-secret-1234', {
      subject: user.id,
      issuer: 'bhilore-api',
      audience: 'bhilore-web',
    });
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', `bh_access=${forged}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user, null);
  });

  test('a user disabled AFTER logging in is blocked immediately', async () => {
    const user = await createUser({ email: 'later@example.com', password: 'AdminPass123' });
    const { agent } = await loggedInAgent({ email: 'later@example.com', password: 'AdminPass123' });
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    const res = await agent.get('/api/v1/auth/me');
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'ACCOUNT_DISABLED');
  });
});

describe('POST /auth/refresh (rotation)', () => {
  test('issues a new refresh token and retires the old one', async () => {
    await createUser();
    const { agent, cookies } = await loggedInAgent({
      email: 'admin@example.com',
      password: 'AdminPass123',
    });
    const first = cookies.bh_refresh.value;

    const res = await post(agent, '/auth/refresh');
    assert.equal(res.status, 200);
    const second = parseCookies(res).bh_refresh.value;
    assert.notEqual(second, first);

    const old = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(first) } });
    assert.ok(old.revokedAt, 'old token revoked');
  });

  test('two tabs refreshing at once: the loser gets REFRESH_CONFLICT, not a logout', async () => {
    await createUser();
    const { agent, cookies } = await loggedInAgent({
      email: 'admin@example.com',
      password: 'AdminPass123',
    });
    await post(agent, '/auth/refresh');
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `bh_refresh=${cookies.bh_refresh.value}`);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'REFRESH_CONFLICT');
    assert.equal(await prisma.refreshToken.count({ where: { revokedAt: null } }), 1);
  });

  test('reusing a stolen old token later revokes the whole session', async () => {
    await createUser();
    const { agent, cookies } = await loggedInAgent({
      email: 'admin@example.com',
      password: 'AdminPass123',
    });
    const stolen = cookies.bh_refresh.value;
    const rotated = parseCookies(await post(agent, '/auth/refresh')).bh_refresh.value;

    // Pretend the rotation happened 5 minutes ago (outside the 30-second grace window)
    await prisma.refreshToken.update({
      where: { tokenHash: hashToken(stolen) },
      data: { revokedAt: new Date(Date.now() - 5 * 60_000) },
    });

    const attack = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `bh_refresh=${stolen}`);
    assert.equal(attack.status, 401);
    assert.equal(attack.body.error.code, 'SESSION_REVOKED');

    const victim = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `bh_refresh=${rotated}`);
    assert.equal(victim.status, 401, 'the newer token died with its family');
    assert.equal(victim.body.error.code, 'SESSION_REVOKED', 'no "tab race" grace after theft');
    assert.equal(await prisma.refreshToken.count({ where: { revokedAt: null } }), 0);
  });

  test('without a refresh cookie: 401 NO_SESSION', async () => {
    const res = await post(request(app), '/auth/refresh');
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'NO_SESSION');
  });
});

describe('POST /auth/change-password (D-076)', () => {
  const account = { email: 'user@example.com', password: 'AdminPass123' };
  const NEW_PASSWORD = 'BrandNewPass9';
  const login = (password) => post(request(app), '/auth/login', { email: account.email, password });
  const change = (agent, currentPassword, newPassword) =>
    post(agent, '/auth/change-password', { currentPassword, newPassword });

  for (const role of ['CUSTOMER', 'ADMIN']) {
    test(`${role}: this device stays logged in, other devices and reset links stop working`, async () => {
      const user = await createUser({ ...account, role });
      await prisma.userToken.create({
        data: {
          userId: user.id,
          type: 'PASSWORD_RESET',
          tokenHash: hashToken('old-link'),
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
      const here = await loggedInAgent(account);
      const other = await loggedInAgent(account);

      const res = await change(here.agent, account.password, NEW_PASSWORD);
      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.equal((await post(here.agent, '/auth/refresh')).status, 200);
      assert.equal((await post(other.agent, '/auth/refresh')).status, 401);
      assert.equal(await prisma.userToken.count({ where: { usedAt: null } }), 0);
      assert.equal((await login(account.password)).status, 401);
      assert.equal((await login(NEW_PASSWORD)).status, 200);
    });
  }

  test('wrong current, same or weak new password: refused, nothing changes', async () => {
    await createUser(account);
    const { agent } = await loggedInAgent(account);
    for (const [current, next, field] of [
      ['WrongPass123', NEW_PASSWORD, 'currentPassword'],
      [account.password, account.password, 'newPassword'],
      [account.password, 'short', 'newPassword'],
    ]) {
      const res = await change(agent, current, next);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.details[0].field, field);
    }
    assert.equal((await post(agent, '/auth/refresh')).status, 200);
    assert.equal((await login(account.password)).status, 200);
  });

  test('two changes at the same moment: only one wins', async () => {
    await createUser(account);
    const { agent } = await loggedInAgent(account);
    const answers = await Promise.all([
      change(agent, account.password, 'FirstNewPass1'),
      change(agent, account.password, 'SecondNewPass2'),
    ]);
    assert.deepEqual(answers.map((res) => res.status).sort(), [200, 400]);
  });

  test('visitors: 401', async () => {
    assert.equal((await change(request(app), account.password, NEW_PASSWORD)).status, 401);
  });
});

describe('POST /auth/logout', () => {
  test('clears cookies and kills the refresh token', async () => {
    await createUser();
    const { agent, cookies } = await loggedInAgent({
      email: 'admin@example.com',
      password: 'AdminPass123',
    });
    const res = await post(agent, '/auth/logout');
    assert.equal(res.status, 204);
    const cleared = parseCookies(res);
    assert.ok(cleared.bh_access.attributes.some((a) => a.startsWith('expires=thu, 01 jan 1970')));

    const again = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `bh_refresh=${cookies.bh_refresh.value}`);
    assert.equal(
      again.status,
      401,
      'a logged-out token can never be refreshed, not even seconds later',
    );
    assert.equal(again.body.error.code, 'SESSION_REVOKED');
    const me = await agent.get('/api/v1/auth/me');
    assert.equal(me.body.data.user, null);
  });
});

describe('Admin guard (/api/v1/admin/*)', () => {
  test('visitor 401, customer 403, admin 200', async () => {
    const visitor = await request(app).get('/api/v1/admin/session');
    assert.equal(visitor.status, 401);

    await createUser({ email: 'buyer@example.com', password: 'BuyerPass123', role: 'CUSTOMER' });
    const { agent: buyer } = await loggedInAgent({
      email: 'buyer@example.com',
      password: 'BuyerPass123',
    });
    const forbidden = await buyer.get('/api/v1/admin/session');
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.error.code, 'FORBIDDEN');

    await createUser();
    const { agent: admin } = await loggedInAgent({
      email: 'admin@example.com',
      password: 'AdminPass123',
    });
    const ok = await admin.get('/api/v1/admin/session');
    assert.equal(ok.status, 200);
  });
});

describe('Cross-site request protection', () => {
  test('a write from another website is refused; Postman-style (no Origin) is allowed', async () => {
    const evil = await request(app)
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@b.co', password: 'x' });
    assert.equal(evil.status, 403);
    assert.equal(evil.body.error.code, 'BAD_ORIGIN');

    const noOrigin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.co', password: 'x' });
    assert.equal(noOrigin.status, 401);
  });
});
