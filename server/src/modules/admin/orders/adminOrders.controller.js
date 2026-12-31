// HTTP layer for /api/v1/admin/orders.
import * as service from './adminOrders.service.js';

const send = (res, data) => res.json({ success: true, data });

export async function listOrders(req, res) {
  send(res, await service.listOrders(service.adminOrderListQuerySchema.parse(req.query)));
}

export async function getOrder(req, res) {
  send(res, { order: await service.getOrder(req.params.orderNumber) });
}

export async function changeStatus(req, res) {
  send(res, { order: await service.changeStatus(req.user.id, req.params.orderNumber, req.body) });
}

export async function updatePrices(req, res) {
  send(res, await service.updatePrices(req.user.id, req.params.orderNumber, req.body));
}

export async function updateNotes(req, res) {
  send(res, { order: await service.updateNotes(req.params.orderNumber, req.body) });
}
