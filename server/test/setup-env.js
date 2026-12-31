// Loaded before every test file (node --import). Points the app at a SEPARATE test
// database so tests never touch bhilore_dev, and fixes test-only settings.
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be set in server/.env (tests derive the test DB from it)');
}

const testUrl = new URL(process.env.DATABASE_URL);
testUrl.pathname = '/bhilore_test';

process.env.DATABASE_URL = testUrl.toString();
process.env.NODE_ENV = 'test';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'test-only-secret-that-is-long-enough-0123456789';
process.env.COOKIE_SECURE = 'false';
// Generous limits for normal tests; rate-limit.test.js sets the real defaults itself
process.env.RATE_LIMIT_LOGIN_MAX ??= '1000';
process.env.RATE_LIMIT_REGISTER_MAX ??= '1000';
// Tests never upload real files: these fake keys make storage "configured", and each
// test replaces fileStorage.upload/remove with fakes (see test/catalogue-media.test.js).
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
process.env.CLOUDINARY_API_KEY = 'test-key';
process.env.CLOUDINARY_API_SECRET = 'test-secret';
process.env.CLOUDINARY_FOLDER = 'bhilore-test';
// Tests NEVER send real email, even when server/.env has Gmail settings: SMTP is blanked
// here (blank = not set), and tests that need "sent" emails use fakeMailer() in helpers.js.
for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM', 'SITE_URL']) {
  process.env[key] = '';
}
process.env.ADMIN_NOTIFY_EMAIL = 'team@example.com';
process.env.RATE_LIMIT_EMAIL_MAX ??= '1000';
process.env.RATE_LIMIT_ENQUIRY_MAX ??= '1000';
// Website tests check what production does: public pages listable, private ones not
process.env.SEARCH_ENGINES ??= 'allow';
process.env.SERVE_WEBSITE = 'false'; // tests that need the website pass their own folder
