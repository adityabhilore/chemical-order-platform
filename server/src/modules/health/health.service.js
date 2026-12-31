import { prisma } from '../../lib/prisma.js';

// Checks that the API process is alive and that PostgreSQL answers a trivial query.
export async function getHealthStatus() {
  const startedAt = Date.now();
  let database = 'up';
  let databaseLatencyMs = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseLatencyMs = Date.now() - startedAt;
  } catch (error) {
    database = 'down';
    // Prisma puts the useful part in `code` (e.g. ECONNREFUSED, P1000 = wrong password)
    console.error(
      `[health] Database check failed (${error?.code ?? 'UNKNOWN'}):`,
      error?.message?.trim() || error,
    );
  }

  return {
    status: database === 'up' ? 'ok' : 'degraded',
    database,
    databaseLatencyMs,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
