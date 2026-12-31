import { getHealthStatus } from './health.service.js';

// GET /api/v1/health
// 200 when everything is fine, 503 when the database is unreachable
// (load balancers on AWS use this code to decide if the server is healthy).
export async function healthCheck(_req, res) {
  const health = await getHealthStatus();
  res.status(health.database === 'up' ? 200 : 503).json({ success: true, data: health });
}
