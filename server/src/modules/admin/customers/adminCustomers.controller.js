// HTTP layer for /api/v1/admin/customers.
import * as service from './adminCustomers.service.js';

const send = (res, data) => res.json({ success: true, data });

export async function listCustomers(req, res) {
  send(res, await service.listCustomers(service.customerListQuerySchema.parse(req.query)));
}

export async function getCustomer(req, res) {
  send(res, { customer: await service.getCustomer(req.params.id) });
}

export async function setAccess(req, res) {
  send(res, { customer: await service.setAccess(req.params.id, req.body) });
}
