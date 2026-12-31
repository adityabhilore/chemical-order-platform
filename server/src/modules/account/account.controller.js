// HTTP layer for /api/v1/account: the logged-in customer's details and address book.
import { toPublicUser } from '../auth/auth.serializers.js';
import * as service from './account.service.js';

const send = (res, data, status = 200) => res.status(status).json({ success: true, data });

export async function updateProfile(req, res) {
  send(res, { user: toPublicUser(await service.updateProfile(req.user.id, req.body)) });
}

export async function listAddresses(req, res) {
  send(res, { items: await service.listAddresses(req.user.id) });
}

export async function createAddress(req, res) {
  send(res, { address: await service.createAddress(req.user.id, req.body) }, 201);
}

export async function updateAddress(req, res) {
  send(res, { address: await service.updateAddress(req.user.id, req.params.id, req.body) });
}

export async function makeDefaultAddress(req, res) {
  send(res, { address: await service.makeDefaultAddress(req.user.id, req.params.id) });
}

export async function deleteAddress(req, res) {
  await service.deleteAddress(req.user.id, req.params.id);
  send(res, { deleted: true });
}
