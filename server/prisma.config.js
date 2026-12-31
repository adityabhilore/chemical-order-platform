// Prisma CLI configuration (Prisma 7+).
// The CLI does not read .env by itself, so we load it here.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Run by `prisma db seed` (npm run db:seed) and after `prisma migrate reset`
    seed: 'node prisma/seed.js',
  },
  datasource: {
    // Empty fallback lets `prisma generate` run without a database (e.g. in CI).
    url: process.env.DATABASE_URL ?? '',
  },
});
