// HTTP layer for /api/v1/orders: the customer's own order requests.
import * as service from './orders.service.js';

const send = (res, data, status = 200) => res.status(status).json({ success: true, data });

export async function placeOrder(req, res) {
  send(res, { order: await service.placeOrder(req.user, req.body) }, 201);
}

export async function listOrders(req, res) {
  send(res, await service.listOrders(req.user.id, service.orderListQuerySchema.parse(req.query)));
}

export async function getOrder(req, res) {
  send(res, { order: await service.getOrder(req.user.id, req.params.orderNumber) });
}

export async function reorder(req, res) {
  send(res, await service.reorder(req.user.id, req.params.orderNumber));
}

export async function cancelOrder(req, res) {
  send(res, {
    order: await service.cancelOrder(req.user.id, req.params.orderNumber, req.body.reason),
  });
}
