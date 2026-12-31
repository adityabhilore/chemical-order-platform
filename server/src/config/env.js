// Loads and validates environment variables once, at startup.
// If something required is missing or wrong, the server refuses to start
// and prints exactly which variable is the problem (fail fast, not fail later).
import 'dotenv/config';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** The built website, client/dist, relative to this file (server/src/config). */
const DEFAULT_WEBSITE_DIR = fileURLToPath(new URL('../../../client/dist', import.meta.url));

const blankToUndefined = (value) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalSecret = z.preprocess(blankToUndefined, z.string().trim().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z
    .string()
    .min(1, 'CLIENT_URL is required (frontend origin for CORS)')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url('Each CLIENT_URL entry must be a full URL, e.g. http://localhost:5173'))),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine((value) => /^postgres(ql)?:\/\//.test(value), {
      message: 'DATABASE_URL must start with postgresql://',
    }),

  // --- Auth (Phase 3) ---
  JWT_ACCESS_SECRET: z
    .string({ error: 'JWT_ACCESS_SECRET is required (see server/.env.example)' })
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters (see server/.env.example)'),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  // Secure cookies are sent over HTTPS only. Defaults to true in production.
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  COOKIE_DOMAIN: z.string().trim().min(1).optional(),
  // How many proxies / load balancers sit in front of this server (AWS load balancer = 1).
  // Used to find each visitor's real address for the rate limits. 0 = none (the server
  // faces the internet directly): then a visitor cannot fake an address to dodge limits.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),

  // --- Rate limits (per IP) ---
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().min(1).default(10), // failed logins / 15 min
  RATE_LIMIT_REGISTER_MAX: z.coerce.number().int().min(1).default(5), // sign-ups / hour
  RATE_LIMIT_EMAIL_MAX: z.coerce.number().int().min(1).default(5), // "send me an email" / 15 min
  RATE_LIMIT_ENQUIRY_MAX: z.coerce.number().int().min(1).default(10), // contact forms / hour
  RATE_LIMIT_ORDER_MAX: z.coerce.number().int().min(1).default(30), // order requests / hour
  RATE_LIMIT_LINK_MAX: z.coerce.number().int().min(1).default(30), // email links opened / 15 min
  RATE_LIMIT_REFRESH_MAX: z.coerce.number().int().min(1).default(100), // session refreshes / 15 min
  RATE_LIMIT_API_MAX: z.coerce.number().int().min(1).default(1000), // all API calls / 15 min

  // --- Cloudinary file storage (Phase 4). Optional: without it, uploads answer 503. ---
  // A blank value (KEY=) counts as "not set"
  CLOUDINARY_CLOUD_NAME: optionalSecret,
  CLOUDINARY_API_KEY: optionalSecret,
  CLOUDINARY_API_SECRET: optionalSecret,
  // Top folder in Cloudinary, one per environment, e.g. bhilore-dev / bhilore-prod
  CLOUDINARY_FOLDER: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/, 'Use letters, numbers, - and _ only')
    .default('bhilore-dev'),

  // --- Email (Phase 6). Optional: without SMTP the app works, emails are logged as FAILED ---
  SMTP_HOST: optionalSecret,
  SMTP_PORT: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(65535).default(587)),
  // true for port 465 (Gmail: smtp.gmail.com, 465, true)
  SMTP_SECURE: z.preprocess(
    blankToUndefined,
    z
      .enum(['true', 'false'], { error: 'SMTP_SECURE must be true or false' })
      .default('false')
      .transform((value) => value === 'true'),
  ),
  SMTP_USER: optionalSecret,
  SMTP_PASS: optionalSecret,
  MAIL_FROM: optionalSecret,
  // Who receives "new order request" emails. Comma-separated for more than one.
  ADMIN_NOTIFY_EMAIL: z.preprocess(
    (value) => (typeof value === 'string' ? value : ''),
    z
      .string()
      .transform((value) =>
        value
          .split(',')
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean),
      )
      .pipe(z.array(z.email('Each ADMIN_NOTIFY_EMAIL entry must be an email address'))),
  ),
  // --- Website (decision D-068) ---
  // Serve the built website (client/dist) from this server, with link previews, sitemap
  // and robots.txt. Defaults to true in production, false in development (Vite serves it).
  SERVE_WEBSITE: z
    .enum(['true', 'false'], { error: 'SERVE_WEBSITE must be true or false' })
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  WEBSITE_DIR: z.preprocess(blankToUndefined, z.string().optional()),
  // allow = search engines may list the site. Defaults to allow in production and block
  // elsewhere, so a test copy of the shop never appears in Google.
  SEARCH_ENGINES: z
    .enum(['allow', 'block'], { error: 'SEARCH_ENGINES must be allow or block' })
    .optional(),
  // Website address used in email links. Defaults to the first CLIENT_URL entry.
  SITE_URL: z.preprocess(
    blankToUndefined,
    z.url('SITE_URL must be a full URL, e.g. https://www.example.com').optional(),
  ),
});

const CLOUDINARY_KEYS = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
const SMTP_KEYS = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'];

const parsed = envSchema
  .transform((data) => ({
    ...data,
    COOKIE_SECURE: data.COOKIE_SECURE ?? data.NODE_ENV === 'production',
    SERVE_WEBSITE: data.SERVE_WEBSITE ?? data.NODE_ENV === 'production',
    WEBSITE_DIR: data.WEBSITE_DIR ?? DEFAULT_WEBSITE_DIR,
    SEARCH_ENGINES: data.SEARCH_ENGINES ?? (data.NODE_ENV === 'production' ? 'allow' : 'block'),
  }))
  .refine((data) => !data.SERVE_WEBSITE || existsSync(`${data.WEBSITE_DIR}/index.html`), {
    path: ['WEBSITE_DIR'],
    message:
      'The built website was not found (index.html missing). Run "npm run build" first, or set WEBSITE_DIR / SERVE_WEBSITE=false',
  })
  .refine((data) => data.NODE_ENV !== 'production' || data.COOKIE_SECURE, {
    path: ['COOKIE_SECURE'],
    message: 'COOKIE_SECURE cannot be false in production (cookies must be HTTPS-only)',
  })
  .refine(
    (data) => {
      const set = CLOUDINARY_KEYS.filter((key) => data[key]).length;
      return set === 0 || set === CLOUDINARY_KEYS.length;
    },
    {
      path: ['CLOUDINARY_CLOUD_NAME'],
      message: 'Set all three CLOUDINARY_* keys, or none of them',
    },
  )
  .refine(
    (data) => {
      const set = SMTP_KEYS.filter((key) => data[key]).length;
      return set === 0 || set === SMTP_KEYS.length;
    },
    {
      path: ['SMTP_HOST'],
      message: 'Set SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM together, or none of them',
    },
  )
  .safeParse(process.env);

if (!parsed.success) {
  console.error('\n❌ Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.') || '(root)'}: ${issue.message}`);
  }
  console.error('\nCheck server/.env against server/.env.example.\n');
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isDevelopment: parsed.data.NODE_ENV === 'development',
  isFileStorageConfigured: CLOUDINARY_KEYS.every((key) => Boolean(parsed.data[key])),
  isEmailConfigured: SMTP_KEYS.every((key) => Boolean(parsed.data[key])),
  siteUrl: (parsed.data.SITE_URL ?? parsed.data.CLIENT_URL[0]).replace(/\/+$/, ''),
});
