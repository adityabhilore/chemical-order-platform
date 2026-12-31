// Runs once before the tests: creates the bhilore_test database if needed and applies
// all migrations to it (the same command production uses: prisma migrate deploy).
import './setup-env.js';
import { execSync } from 'node:child_process';
import pg from 'pg';

const testUrl = new URL(process.env.DATABASE_URL);
const maintenanceUrl = new URL(testUrl);
maintenanceUrl.pathname = '/postgres';
maintenanceUrl.search = '';

const client = new pg.Client({ connectionString: maintenanceUrl.toString() });
await client.connect();
const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
  'bhilore_test',
]);
if (rowCount === 0) {
  await client.query('CREATE DATABASE bhilore_test');
  console.log('Created database bhilore_test');
}
await client.end();

execSync('npx prisma migrate deploy', { stdio: ['ignore', 'ignore', 'inherit'], env: process.env });
console.log('Test database ready (bhilore_test, all migrations applied)');
