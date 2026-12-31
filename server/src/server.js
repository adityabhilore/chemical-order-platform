// Entry point: starts the HTTP server and shuts it down cleanly.
import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`✅ API running on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
  if (env.SERVE_WEBSITE) {
    console.log(`✅ Website served from ${env.WEBSITE_DIR} on http://localhost:${env.PORT}`);
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `❌ Port ${env.PORT} is already in use. Stop the other process or change PORT in .env.`,
    );
  } else {
    console.error('❌ Server failed to start:', error);
  }
  process.exit(1);
});

// Graceful shutdown: stop accepting requests, finish open ones, close DB connections.
let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal} received. Shutting down...`);

  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });

  // Force-exit if something hangs
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});
