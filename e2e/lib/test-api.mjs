// A private copy of the API for the browser tests, on its own port, using the TEST
// database (bhilore_test, emptied on start), never bhilore_dev. Started by run-all.mjs
// with the working folder = server/ (so it reads server/.env for the database password).
//
// Safety: no real email is ever sent (emails are written to e2e/.output/outbox.json so
// tests can open the links), and no file is ever sent to Cloudinary (uploads answer
// "not set up"). Rate limits are raised: long test runs make thousands of requests from
// one address; the limits themselves are covered by server/test/rate-limit.test.js.
import { mkdirSync, writeFileSync } from 'node:fs';
import { ADMIN, OUTBOX_FILE, OUTPUT_DIR, WEB_PORT } from './config.mjs';

const SERVER = new URL('../../server/', import.meta.url);
await import(new URL('test/setup-env.js', SERVER));

// Production mode, as customers will get it: HTTPS-only cookies (browsers accept them on
// http://localhost), short error messages, production logging
process.env.NODE_ENV = 'production';
process.env.COOKIE_SECURE = 'true';
process.env.TRUST_PROXY = '0'; // nothing in front of it
process.env.PORT = String(WEB_PORT);
process.env.CLIENT_URL = `http://localhost:${WEB_PORT}`;
// Serve the built website from client/dist, as in production (D-068)
process.env.SERVE_WEBSITE = 'true';
process.env.WEBSITE_DIR = decodeURIComponent(new URL('../client/dist', SERVER).pathname).replace(
  /^\/([A-Za-z]:)/,
  '$1',
);
for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
  process.env[key] = ''; // blank = not set (dotenv never overrides a variable that exists)
}
for (const key of [
  'RATE_LIMIT_API_MAX',
  'RATE_LIMIT_LOGIN_MAX',
  'RATE_LIMIT_REGISTER_MAX',
  'RATE_LIMIT_EMAIL_MAX',
  'RATE_LIMIT_ENQUIRY_MAX',
  'RATE_LIMIT_ORDER_MAX',
  'RATE_LIMIT_LINK_MAX',
  'RATE_LIMIT_REFRESH_MAX',
]) {
  process.env[key] = '100000';
}

// ---- Fake mailbox ----------------------------------------------------------------------
mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(OUTBOX_FILE, '[]');
const outbox = [];
const { mailer } = await import(new URL('src/lib/mailer.js', SERVER));
mailer.isConfigured = () => true;
// Test hook: order emails to an address containing "bounce" fail the first time, so the
// admin flow can test "send again" in the notification log.
const bouncedOnce = new Set();
mailer.send = async (message) => {
  const key = message.to + message.subject;
  if (
    message.to.includes('bounce') &&
    message.subject.includes('order request') &&
    !bouncedOnce.has(key)
  ) {
    bouncedOnce.add(key);
    throw new Error('Mailbox unavailable (test bounce)');
  }
  outbox.push({
    to: message.to,
    subject: message.subject,
    text: message.text,
    at: new Date().toISOString(),
  });
  writeFileSync(OUTBOX_FILE, JSON.stringify(outbox, null, 2));
  return { messageId: `outbox-${outbox.length}` };
};

// ---- Empty test database + the admin account ----------------------------------------------
const { resetDatabase, createUser } = await import(new URL('test/helpers.js', SERVER));
await resetDatabase();
await createUser({ ...ADMIN, role: 'ADMIN', name: 'Asha Admin' });
console.log(`test database emptied; ${ADMIN.email} created`);

await import(new URL('src/server.js', SERVER));
