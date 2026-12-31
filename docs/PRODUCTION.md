# Running Bhilore in production

How to run the shop as it will run for customers: one Node server that serves the website
and the API (decision D-068). This guide covers the app only. Where it runs (AWS) is Phase
10 and is decided with the owner first.

## What production needs

| Need                   | Why                                                                              |
| ---------------------- | -------------------------------------------------------------------------------- |
| Node.js 22.22 or newer | Runs the server (22.22+ has the latest security fixes)                           |
| PostgreSQL 16 or newer | The database (developed on 18)                                                   |
| HTTPS in front         | Login cookies are HTTPS-only in production; a load balancer or proxy provides it |
| A Cloudinary account   | Product photos, brand logos and SDS/TDS/COA PDFs                                 |
| An SMTP mailbox        | Order, enquiry, verification and password emails (Gmail app password works)      |

## Steps

```bash
# 1. Install exactly the locked package versions (the build tools are needed for step 3).
#    Stop every running server first (including `npm run dev`): npm ci deletes
#    node_modules, and on Windows a running server keeps files locked, so it stops halfway.
npm ci

# 2. Settings: create server/.env from server/.env.example (checklist below)
#    and client/.env from client/.env.example

# 3. Build the website (client/dist). Re-run after changing client/.env.
npm run build

# 4. Create or update the database tables (safe to run on every release)
npm run db:deploy

# 5. First time only: create the admin account
#    (SEED_ADMIN_EMAIL, SEED_ADMIN_NAME, SEED_ADMIN_PASSWORD in server/.env)
npm run db:seed
#    then remove SEED_ADMIN_PASSWORD from server/.env

# 6. Start
npm start
```

On start the server checks every setting. If one is missing or unsafe it does **not**
start and prints which setting is wrong (for example a short `JWT_ACCESS_SECRET`,
`COOKIE_SECURE=false`, or a missing website build).

To stop: send SIGTERM or press Ctrl+C. The server finishes open requests, closes the
database connections and exits.

## Settings checklist (`server/.env`)

| Setting                                                                        | Production value                                                       |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `NODE_ENV`                                                                     | `production` (turns on HTTPS-only cookies, website serving, listing)   |
| `PORT`                                                                         | the port the load balancer sends to, e.g. `5000`                       |
| `CLIENT_URL`                                                                   | the shop address, e.g. `https://www.example.com` (no trailing `/`)     |
| `SITE_URL`                                                                     | same as `CLIENT_URL` (used in email links, sitemap, link previews)     |
| `DATABASE_URL`                                                                 | the production database; never the development one                     |
| `JWT_ACCESS_SECRET`                                                            | a NEW random secret, 48+ characters (command in `.env.example`)        |
| `COOKIE_SECURE`                                                                | leave empty (true in production; false is refused)                     |
| `TRUST_PROXY`                                                                  | `1` behind one load balancer; `0` if nothing is in front               |
| `CLOUDINARY_CLOUD_NAME`, `_API_KEY`, `_API_SECRET`                             | from the Cloudinary console; all three                                 |
| `CLOUDINARY_FOLDER`                                                            | e.g. `bhilore` (keeps production files apart from `bhilore-dev`)       |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | the mailbox that sends emails; all together                            |
| `ADMIN_NOTIFY_EMAIL`                                                           | who gets "new order request" emails (comma-separated)                  |
| `SERVE_WEBSITE`, `WEBSITE_DIR`                                                 | leave empty (serves `client/dist`)                                     |
| `SEARCH_ENGINES`                                                               | leave empty (`allow`); `block` for a test copy that must stay unlisted |
| `RATE_LIMIT_*`                                                                 | leave the defaults                                                     |
| `SEED_ADMIN_*`                                                                 | only for step 5, then remove the password                              |

`client/.env` (read at **build** time, so rebuild after a change):

| Setting                | Production value                               |
| ---------------------- | ---------------------------------------------- |
| `VITE_SITE_NAME`       | the brand name (shown until the admin sets it) |
| `VITE_API_BASE_URL`    | `/api/v1` (same server)                        |
| `VITE_WHATSAPP_NUMBER` | optional fallback; the admin setting wins      |

Never commit either `.env` file. Each environment (development, test copy, production) has
its own secrets.

## After starting: checks

| Check            | How                                      | Expected                                 |
| ---------------- | ---------------------------------------- | ---------------------------------------- |
| Health           | open `/api/v1/health`                    | `"status":"ok"`, `"database":"up"` (200) |
| Website          | open `/`                                 | the home page                            |
| Link preview     | paste a product link in WhatsApp         | product name, description and photo      |
| Sitemap / robots | open `/sitemap.xml` and `/robots.txt`    | public pages only; private ones blocked  |
| Admin            | log in at `/login` with the seeded admin | dashboard                                |
| Uploads          | add a product photo in the admin         | photo shows on the product page          |
| Email            | place a test order request               | email arrives at `ADMIN_NOTIFY_EMAIL`    |

The load balancer's health check should call `/api/v1/health`: it answers 503 when the
database cannot be reached.

## What the server already does for production

- Security headers (Helmet) with a content security policy: only our own scripts; images
  from our server and Cloudinary only
- Gzip compression of pages, scripts and JSON
- Built files (`/assets/…`) cached by browsers for a year (their names change on every
  build); pages are always re-checked so a new release shows at once
- Request limits per visitor address (`RATE_LIMIT_*`); short error messages (no internal
  details) to visitors; full errors in the server log
- Per-page titles, descriptions and link previews; sitemap and robots.txt

## Known limits

- Request limits are counted in the server's memory: with more than one server they count
  per server, and they reset on restart. Fine for one server; a shared store is a Phase 10
  decision if the shop runs on several servers.
- Passwords are limited to 72 bytes (a bcrypt limit; the forms say so).
