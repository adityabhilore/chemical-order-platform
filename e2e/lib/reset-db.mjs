// Empties the TEST database (bhilore_test) and recreates the admin account and the site
// rows (settings + fixed information pages), while the test server keeps running. The
// server, in production mode, creates those rows once at its first request, so they are
// recreated here exactly as an empty database gets them. Run by run-all.mjs between test groups (working folder = server/).
import { ADMIN } from './config.mjs';

const SERVER = new URL('../../server/', import.meta.url);
await import(new URL('test/setup-env.js', SERVER));
const { resetDatabase, createUser } = await import(new URL('test/helpers.js', SERVER));
const { prisma } = await import(new URL('src/lib/prisma.js', SERVER));
const { ensureRows } = await import(new URL('src/modules/site/site.service.js', SERVER));
await resetDatabase();
await ensureRows();
await createUser({ ...ADMIN, role: 'ADMIN', name: 'Asha Admin' });
await prisma.$disconnect();
console.log('test database emptied');
