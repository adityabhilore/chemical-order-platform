// One shared Prisma client for the whole app.
// Prisma 7 talks to PostgreSQL through the official `pg` driver adapter.
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({
  adapter,
  // Query errors are thrown to our code and logged once by the error handler,
  // so Prisma itself only logs warnings (avoids every error appearing twice).
  log: ['warn'],
});
