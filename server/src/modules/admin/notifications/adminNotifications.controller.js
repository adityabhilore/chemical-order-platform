// HTTP layer for /api/v1/admin/notifications.
import * as service from './adminNotifications.service.js';

const send = (res, data) => res.json({ success: true, data });

export async function listNotifications(req, res) {
  send(res, await service.listNotifications(service.notificationListQuerySchema.parse(req.query)));
}

export async function retryNotification(req, res) {
  send(res, await service.retryNotification(req.params.id));
}
