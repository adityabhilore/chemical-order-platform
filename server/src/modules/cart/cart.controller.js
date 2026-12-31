// HTTP layer for /api/v1/cart. Every answer is the whole, freshly calculated cart.
import * as service from './cart.service.js';

const send = (res, cart) => res.json({ success: true, data: { cart } });

export async function getCart(req, res) {
  send(res, await service.getCart(req.user.id));
}

export async function addItem(req, res) {
  send(res, await service.addItem(req.user.id, req.body));
}

export async function setQuantity(req, res) {
  send(res, await service.setQuantity(req.user.id, req.params.variantId, req.body.quantity));
}

export async function removeItem(req, res) {
  send(res, await service.removeItem(req.user.id, req.params.variantId));
}

export async function clearCart(req, res) {
  send(res, await service.clearCart(req.user.id));
}
