// Integration tests: customer profile and address book (/api/v1/account), Phase 6.
import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { loginAs, loginCustomer, ORIGIN, resetDatabase } from './helpers.js';

const app = createApp();
const API = '/api/v1/account';

const NEW_ADDRESS = {
  label: 'Factory',
  contactName: 'Store Manager',
  phone: '+91 91234 56789',
  line1: 'Gat No. 45, Chakan',
  line2: '',
  city: 'Pune',
  state: 'Maharashtra',
  pincode: '410501',
};

beforeEach(resetDatabase);
after(() => prisma.$disconnect());

describe('access', () => {
  test('visitors get 401 and admins get 403', async () => {
    const visitor = await request(app).get(`${API}/addresses`);
    assert.equal(visitor.status, 401);
    const { agent } = await loginAs(app);
    const admin = await agent.get(`${API}/addresses`);
    assert.equal(admin.status, 403);
  });
});

describe('profile', () => {
  test('updates name, mobile, company and GSTIN (email stays)', async () => {
    const { agent } = await loginCustomer(app);
    const res = await agent.patch(`${API}/profile`).set('Origin', ORIGIN).send({
      name: 'Riya Shah',
      phone: '098765 43211',
      companyName: 'Shah Chemicals',
      gstin: '',
      email: 'hacker@example.com',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.name, 'Riya Shah');
    assert.equal(res.body.data.user.phone, '9876543211');
    assert.deepEqual(res.body.data.user.company, { name: 'Shah Chemicals', gstin: null });
    assert.equal(res.body.data.user.email, 'buyer@example.com');
  });

  test('invalid values are reported per field', async () => {
    const { agent } = await loginCustomer(app);
    const res = await agent
      .patch(`${API}/profile`)
      .set('Origin', ORIGIN)
      .send({ name: '', phone: '123', companyName: 'X', gstin: 'BAD' });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['companyName', 'gstin', 'name', 'phone']);
  });
});

describe('address book', () => {
  test('add, edit, make default, delete; one default at a time', async () => {
    const { agent, address: first } = await loginCustomer(app);

    const created = await agent.post(`${API}/addresses`).set('Origin', ORIGIN).send(NEW_ADDRESS);
    assert.equal(created.status, 201);
    const second = created.body.data.address;
    assert.equal(second.isDefault, false, 'the first saved address stays default');
    assert.equal(second.phone, '9123456789');
    assert.equal(second.line2, null);

    const made = await agent.post(`${API}/addresses/${second.id}/default`).set('Origin', ORIGIN);
    assert.equal(made.status, 200);
    let list = (await agent.get(`${API}/addresses`)).body.data.items;
    assert.deepEqual(
      list.map((a) => [a.id, a.isDefault]),
      [
        [second.id, true],
        [first.id, false],
      ],
    );

    const edited = await agent
      .patch(`${API}/addresses/${second.id}`)
      .set('Origin', ORIGIN)
      .send({ ...NEW_ADDRESS, city: 'Chakan', isDefault: false });
    assert.equal(edited.body.data.address.city, 'Chakan');
    assert.equal(edited.body.data.address.isDefault, true, 'editing never removes the default');

    // Deleting the default makes the remaining one default
    const deleted = await agent.delete(`${API}/addresses/${second.id}`).set('Origin', ORIGIN);
    assert.equal(deleted.status, 200);
    list = (await agent.get(`${API}/addresses`)).body.data.items;
    assert.deepEqual(
      list.map((a) => [a.id, a.isDefault]),
      [[first.id, true]],
    );
  });

  test('the very first address becomes the default', async () => {
    const { agent, user } = await loginCustomer(app);
    await prisma.address.deleteMany({ where: { userId: user.id } });
    const res = await agent.post(`${API}/addresses`).set('Origin', ORIGIN).send(NEW_ADDRESS);
    assert.equal(res.body.data.address.isDefault, true);
  });

  test('validation: PIN code, state, required fields', async () => {
    const { agent } = await loginCustomer(app);
    const res = await agent
      .post(`${API}/addresses`)
      .set('Origin', ORIGIN)
      .send({ ...NEW_ADDRESS, pincode: '012345', state: 'Atlantis', line1: ' ', contactName: '' });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['contactName', 'line1', 'pincode', 'state']);
  });

  test("a customer can never see or change another customer's address", async () => {
    const { address: theirs } = await loginCustomer(app, { email: 'other@example.com' });
    const { agent } = await loginCustomer(app);
    const list = (await agent.get(`${API}/addresses`)).body.data.items;
    assert.ok(!list.some((a) => a.id === theirs.id));
    const edit = await agent
      .patch(`${API}/addresses/${theirs.id}`)
      .set('Origin', ORIGIN)
      .send(NEW_ADDRESS);
    assert.equal(edit.status, 404);
    const del = await agent.delete(`${API}/addresses/${theirs.id}`).set('Origin', ORIGIN);
    assert.equal(del.status, 404);
    assert.ok(await prisma.address.findUnique({ where: { id: theirs.id } }));
  });

  test('at most 20 addresses', async () => {
    const { agent, user } = await loginCustomer(app);
    await prisma.address.createMany({
      data: Array.from({ length: 19 }, () => ({
        userId: user.id,
        contactName: 'X',
        phone: '9876543210',
        line1: 'Y',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
      })),
    });
    const res = await agent.post(`${API}/addresses`).set('Origin', ORIGIN).send(NEW_ADDRESS);
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'LIMIT_REACHED');
  });

  test('the database allows only one default address per customer', async () => {
    const { user } = await loginCustomer(app);
    await assert.rejects(
      prisma.address.create({
        data: {
          userId: user.id,
          contactName: 'X',
          phone: '9876543210',
          line1: 'Y',
          city: 'Pune',
          state: 'Maharashtra',
          pincode: '411001',
          isDefault: true,
        },
      }),
    );
  });
});
