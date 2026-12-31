// HTTP layer for /api/v1/admin/dashboard.
import * as service from './dashboard.service.js';

export async function getDashboard(_req, res) {
  res.json({ success: true, data: await service.getDashboard() });
}
