# Bhilore: B2B Chemical Marketplace

Business customers browse one combined chemical catalogue and submit **order requests**. The team follows up, and admins manage everything from one Admin Panel.

- Scope, stack and business rules: [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md)
- Why things are built the way they are: [docs/DECISIONS.md](docs/DECISIONS.md)
- Database design: [docs/DATABASE.md](docs/DATABASE.md)
- Design system: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- Progress: [docs/CHECKLIST.md](docs/CHECKLIST.md)

## Structure

```
bhiloreWeb/
├─ shared/                 validation rules used by BOTH client and server (@bhilore/shared)
├─ client/                 React + Vite + Tailwind (the website and admin panel)
│  └─ src/
│     ├─ components/ui/    design system (buttons, fields, tables, dialogs…)
│     ├─ components/layout/ header, footer, sidebar, drawer
│     ├─ components/admin/ admin building blocks (list toolbar, form dialog, thumbnails)
│     ├─ auth/             who is logged in, page guards, log out
│     ├─ layouts/          PublicLayout, AuthLayout, AdminLayout
│     ├─ pages/            one file per page (dev/ pages are development-only)
│     ├─ config/           site name, navigation menus
│     ├─ hooks/            useApiQuery (load data), useDebouncedValue (search boxes)
│     ├─ lib/              apiClient, Indian formatting, form + Cloudinary helpers
│     ├─ index.css         design tokens
│     └─ router.jsx        all routes
├─ server/                 Node.js + Express REST API
│  ├─ test/                automated API tests (use the separate bhilore_test database)
│  ├─ prisma/              database schema and migrations
│  ├─ prisma.config.js     Prisma CLI config
│  └─ src/
│     ├─ config/env.js     reads and validates .env
│     ├─ lib/              database client, file storage (Cloudinary), slugs, paging
│     ├─ middleware/       auth + roles, rate limits, origin check, validation, uploads, errors
│     ├─ modules/<name>/   one folder per feature: routes, controller, service, schemas
│     ├─ routes/index.js   plugs every module into /api/v1
│     ├─ app.js            builds the Express app
│     └─ server.js         starts it
├─ e2e/                    browser tests (real Edge/Chrome): flows/, audits/, run-all.mjs
└─ docs/
```

## Requirements

- Node.js 22 or newer (`node -v`)
- PostgreSQL 16 or newer, running locally

## Local setup

```bash
# 1. Install everything (client + server) from the repo root
npm install

# 2. Create your env files from the examples
#    (already done on the original dev machine)
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**3. Create the database and set the password.**
Open `server/.env` and replace `YOUR_PASSWORD` in `DATABASE_URL` with your PostgreSQL password.
Check the port too (5432 is the default; the original dev machine uses 5433). Then create the database:

```powershell
# Windows PowerShell, PostgreSQL 18 (adjust the path/port for your install).
# It asks for the postgres password.
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -p 5433 -c "CREATE DATABASE bhilore_dev;"
```

(Alternatively create `bhilore_dev` in pgAdmin. `npm run db:migrate -w server` also creates it if it is missing.)

**3a. Set the login secret.** In `server/.env`, set `JWT_ACCESS_SECRET` to a long random value (at least 32 characters). Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

**3b. (Optional) Turn on file uploads.** Create a free Cloudinary account, then put its three keys in `server/.env`: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (Cloudinary → Settings → API Keys). Without them everything works except uploads, which show "file storage is not set up yet". Never paste the keys into chat or commit them.

**3c. (Optional) Turn on emails (Gmail for testing).** Order request emails, email confirmation and password reset use SMTP:

1. In your Google account turn on **2-Step Verification**.
2. Open https://myaccount.google.com/apppasswords, create an app password named "Bhilore" and copy the 16 letters.
3. In `server/.env` set:
   `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=<your gmail>`, `SMTP_PASS=<16 letters, no spaces>`, `MAIL_FROM="Bhilore <your gmail>"`, and `ADMIN_NOTIFY_EMAIL=<who receives new order requests>`.
4. Restart `npm run dev`.

Without these settings everything still works: order requests are saved, and each email is printed in the API terminal instead (copy the link from there to confirm an email or reset a password). Never paste the app password into chat or commit it.

**3d. Brand name, WhatsApp and contact details.** Since Phase 8 these are set in the Admin Panel: **Admin → Site content** (brand name, logo, phone, WhatsApp, email, address, opening hours, social links, home page text and photo, policies). `VITE_SITE_NAME` and `VITE_WHATSAPP_NUMBER` in `client/.env` are only used until those settings exist.

**3e. Create the tables and the first admin**

```bash
npm run db:migrate -w server   # creates all tables (and regenerates the Prisma client)
# set SEED_ADMIN_EMAIL, SEED_ADMIN_NAME, SEED_ADMIN_PASSWORD in server/.env, then:
npm run db:seed -w server      # creates the first admin user, then remove SEED_ADMIN_PASSWORD
```

**4. Start both apps**

```bash
npm run dev
```

- Website: http://localhost:5173
- API: http://localhost:5000/api/v1

**5. Check it works.**

- http://localhost:5173: the website (home page shows categories and featured products once some are published)
- http://localhost:5173/products: the public catalogue (only Published products); http://localhost:5173/products/<slug>: a product page
- http://localhost:5173/register: create a customer account; http://localhost:5173/account: your account (details, latest order requests)
- http://localhost:5173/cart and http://localhost:5173/checkout: cart and "Send order request" (customer login; email must be confirmed)
- http://localhost:5173/account/orders: your order requests (open one to see the status, cancel while Pending, WhatsApp); http://localhost:5173/account/addresses: address book
- http://localhost:5173/forgot-password: password reset by email
- http://localhost:5173/contact: Contact page with the enquiry form; http://localhost:5173/blog: published articles; http://localhost:5173/about (and /privacy-policy, /returns-policy, /terms, /shipping-policy) once published
- http://localhost:5173/admin: the Admin Panel dashboard (log in with the seeded admin; customers see "No access")
- http://localhost:5173/admin/orders: order requests (edit prices, change status, team notes); http://localhost:5173/admin/customers: customers (block / unblock); http://localhost:5173/admin/notifications: email log (send failed emails again)
- http://localhost:5173/admin/site: Site content (brand, contact, home page, policies); http://localhost:5173/admin/blog: blog; http://localhost:5173/admin/enquiries: messages from the website
- http://localhost:5173/admin/products: the catalogue (also Categories, Brands, Manufacturers, Grades, Suppliers, Sellers in the sidebar)
- http://localhost:5173/dev/status: should show **API → PostgreSQL: Connected** (development only)
- http://localhost:5173/dev/ui: every design-system component (development only)

## Scripts (run from the repo root)

| Command                                     | What it does                                                     |
| ------------------------------------------- | ---------------------------------------------------------------- |
| `npm run dev`                               | Starts API and website together                                  |
| `npm run dev:server` / `npm run dev:client` | Starts only one of them                                          |
| `npm run build`                             | Production build of the website into `client/dist`               |
| `npm start`                                 | Production: one server for website + API (after `npm run build`) |
| `npm run share`                             | Shares the project on a public link with ngrok (see below)       |
| `npm run db:deploy`                         | Production: applies database migrations                          |
| `npm run lint`                              | Lints the frontend                                               |
| `npm run format`                            | Formats all code with Prettier                                   |
| `npm run db:migrate -w server`              | Creates/applies database migrations                              |
| `npm run db:seed -w server`                 | Creates the first admin user                                     |
| `npm run db:studio -w server`               | Opens Prisma Studio to browse the database                       |
| `npm test -w server`                        | Runs the API tests (creates `bhilore_test` itself)               |
| `npm run test:e2e`                          | Runs every browser test (see "Browser tests")                    |

## Share with a client (ngrok)

`npm run share` gives a public `https://` link that opens the whole project (website and Admin
Panel) on any computer or phone.

One time only: sign up at https://dashboard.ngrok.com, copy your token from "Your Authtoken",
then run `ngrok config add-authtoken YOUR_TOKEN`.

```bash
npm run share                # build the website, then share it
npm run share -- --no-build  # reuse the last build
```

- The link works while the terminal stays open and the computer is awake. Ctrl+C stops it.
- On the free ngrok plan visitors first see an ngrok notice: they click **Visit Site**.
- It uses the database in `server/.env`: what the client adds or changes is real there.
- It runs in production mode on port 5050, so `npm run dev` can stay on. Code changes show
  after you run it again.
- Without SMTP no email is sent, so confirm-email and password-reset links do not arrive.

## Production

See [docs/PRODUCTION.md](docs/PRODUCTION.md): steps, settings checklist and checks after
starting. In production one Node server serves the website and the API (decision D-068).

## Browser tests

The `e2e/` folder drives a real browser (Microsoft Edge by default, nothing to download)
through the built website, like a customer and an admin would, and checks every page for
accessibility (axe, WCAG 2.1 AA) and sideways scrolling at 360 / 768 / 1024 / 1280 px.

```bash
npm run test:e2e                       # build the website, then run everything (~10 min)
cd e2e && node run-all.mjs orders site # only some groups: auth, catalogue, orders, admin, site
cd e2e && node run-all.mjs --no-build  # reuse the last build
E2E_BROWSER=chrome npm run test:e2e    # use Google Chrome instead of Edge
```

- It starts its **own** test server on port 5174 and stops it at the end. It runs in
  **production mode** (`NODE_ENV=production`, HTTPS-only cookies): one Node server serves
  both the built website and the API, as for customers. Your `npm run dev` servers
  (5000 / 5173) are never touched; if 5174 is busy it stops and says so.
- It uses the **test database** (`bhilore_test`), emptied before each group. Your
  development data is never touched.
- **No real email** is sent (emails go to `e2e/.output/outbox.json`) and **nothing is
  uploaded** to Cloudinary.
- Results: one line per suite and a total; full logs in `e2e/.output/logs/`, screenshots
  in `e2e/.output/shots/` (both ignored by git).

## Rules

- Never commit `.env` files. Only `.env.example` files are committed.
- All configuration comes from environment variables: no hardcoded URLs or secrets.
