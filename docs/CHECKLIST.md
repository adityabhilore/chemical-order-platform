# Project Checklist

Legend: ✅ done · 🚧 in progress · ⏳ pending · ⛔ blocked · 👀 waiting for owner approval

_Last updated: 18-12-2026 (Phase 8 approved; Phase 9 started)_

## Phase overview

| #   | Phase                                                                                                   | Status                           |
| --- | ------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 0   | Foundations (repo, tooling, Express + Vite skeletons, Prisma connection)                                | ✅ done (D-005–D-009 approved)   |
| 1   | Database design (full Prisma schema, ER diagram, first migration, admin seed)                           | ✅ approved 16-12-2026           |
| 2   | Design system + layouts (tokens, shared components, public/admin shells, routing)                       | ✅ approved; restyled in Phase 3 |
| 3   | Auth (register, login, logout, refresh, roles, guards, rate limits) + clean professional design (D-036) | ✅ approved 16-12-2026           |
| 4   | Admin catalogue (categories, brands, manufacturers, suppliers, sellers, products, variants, Cloudinary) | ✅ approved 16-12-2026           |
| 5   | Public catalogue (home, listing, search/filters, product detail, SDS/TDS, Request a Quote)              | ✅ approved 17-12-2026           |
| 6   | Cart + order requests (server-side snapshot/totals, save-then-notify, email, WhatsApp link, My Orders)  | ✅ approved 18-12-2026           |
| 7   | Admin orders + dashboard (status history, notes, Recharts dashboard, notification retry)                | ✅ approved 18-12-2026           |
| 8   | Blog + enquiries + storefront redesign (site content, contact, policies)                                | ✅ approved 18-12-2026           |
| 9   | Hardening (security, public API leak audit, tests, accessibility/responsive pass, deployment readiness) | 🚧 in progress                   |
| 10  | AWS deployment                                                                                          | ⏳ only when the owner says so   |

## Phase 0: Foundations

### Done

- ✅ One repo with npm workspaces `client/` and `server/` (D-004)
- ✅ Root tooling: `.gitignore` (blocks `.env`), `.editorconfig`, Prettier, `.nvmrc`, VS Code recommended extensions/settings
- ✅ Server: Express 5 with helmet, CORS (only `CLIENT_URL`), cookie-parser, JSON body limit, request logging
- ✅ Server: env validation at startup (clear message for each missing or invalid variable)
- ✅ Server: central error handler with one response shape, 404 handler, `AppError`, graceful shutdown
- ✅ Server: `GET /api/v1/health` (200 when the database is up, 503 when it is down)
- ✅ Prisma 7.10.1 configured with the PostgreSQL adapter (D-005, D-006)
- ✅ Client: Vite 8 + React 19 + Tailwind CSS 4, dev proxy `/api` → Express (D-008)
- ✅ Client: `apiClient` fetch wrapper (cookies, JSON, readable errors)
- ✅ Client: temporary "System status" developer page (replaced in Phase 2)
- ✅ All other fixed-stack libraries installed: React Router, React Hook Form, Zod, @hookform/resolvers, Recharts, lucide-react
- ✅ `.env.example` for server and client (future variables listed and commented)
- ✅ Docs: brief, decisions log, this checklist, README

- ✅ **Redesign v2 "Lab Noir" (D-035)**, after the owner said v1 still looked like a local website: dark cinematic home page (molecule network, shimmer headline, glowing `/` search, 3D app preview, ticker, spotlight bento, scroll-filled steps, atom CTA, giant-wordmark footer), floating glass header, periodic-tile logo, dark auth panel and admin sidebar, Geist + JetBrains Mono fonts, nicer "being built" pages

- ✅ **Final design "clean professional" (D-036)**, after the owner asked for "professional, not too complex": light pages, standard header, simple home page (hero + search, 3 steps, 6 features, CTA band), dark footer and admin sidebar, solid blue login panel; heavy effects removed

### Actually run (by Claude, 16-12-2026)

- ✅ **After the final design:** lint + design check + build clean. Accessibility/overflow audit (13 page/login combinations × 4 widths): **0 issues**, no console errors. Flow checks **37/37**. Screenshots reviewed at 1440 and 390 px; found and fixed: home cards relied on a scroll fade-in (removed, content is always visible)

- ✅ **After redesign v2:** lint + design check + build clean. Accessibility/overflow audit re-run (13 page/login combinations × 4 widths): first run found the logo's screen-reader name no longer matching its visible text, fixed, re-run **0 issues**, no console errors. Flow checks **37/37** again. Dark text colours checked by calculation (≥ 7.9:1). Screenshots reviewed at 1440 and 390 px; found and fixed: atom glow behind the CTA text, empty space in a card, preview table clipped on phones

- ✅ Server starts; `/api/v1/health` returns 503 with the exact database reason in the log
- ✅ Unknown route → 404 JSON; malformed JSON body → 400 `INVALID_JSON`
- ✅ CORS allows `http://localhost:5173`, sends no allow header for other origins
- ✅ Security headers present (helmet)
- ✅ Vite proxy forwards `/api/v1/health` to Express
- ✅ Client `lint` passes, `build` succeeds, Prettier check passes

### Owner steps

- ✅ Real PostgreSQL password set in `server/.env`, database `bhilore_dev` created
- ✅ Health check: HTTP 200, `database: up` (confirmed by owner and Claude, 16-12-2026)
- ✅ Decisions D-005 to D-009 approved by the owner (19-12-2026)
- ⏳ First Git commit / GitHub remote (only when the owner asks)

### Blocked / known issues

- ⚠️ `D:\nodejs\npm.cmd` is missing on the dev machine. Worked around with `node --run` (D-009). Reinstalling Node.js 22 LTS would restore it.
- ⚠️ `npm audit`: high-severity issue in `effect` (Prisma CLI dev dependency only, not in the running API). Waiting for a Prisma patch (D-005).

## Phase 1: Database design

### Done

- ✅ Full schema: 21 tables, 11 enums ([DATABASE.md](DATABASE.md), [schema.prisma](../server/prisma/schema.prisma))
- ✅ Brand, Manufacturer, Supplier and Seller are separate tables (rule 2); private fields mapped (DATABASE.md §4)
- ✅ Variants = grade + pack size, MOQ + step, manual availability, price status (D-011–D-014)
- ✅ Order request, snapshot order items, status history, notification log, order counter (rules 5–7)
- ✅ Refresh-token table ready for Auth (D-001)
- ✅ First migration `20261215192926_init_schema` with 14 database safety checks (D-016)
- ✅ Admin-only seed (`npm run db:seed -w server`), bcrypt helper reused in Phase 3
- ✅ `db:migrate` also regenerates the Prisma client (D-019)

### Actually run (by Claude, 16-12-2026)

- ✅ `prisma validate` + `prisma format`: schema valid
- ✅ Migration applied to `bhilore_dev`; `migrate status` up to date; drift diff is **empty** (Prisma leaves the checks alone)
- ✅ 13 constraint tests in rolled-back transactions: every invalid row refused by the intended check, every valid row accepted, database left empty
- ✅ Seed on a throwaway database (created and dropped): migrate deploy OK, missing/short values refused, admin created with lower-case email + bcrypt hash, second run changes nothing

### Pending (owner action)

- ⏳ Create your real admin: set `SEED_ADMIN_*` in `server/.env`, run `npm run db:seed -w server`, then remove `SEED_ADMIN_PASSWORD`
- ⏳ Answer open questions Q-1 (seller visibility) and Q-2 (billing address) in [DATABASE.md](DATABASE.md) §7
- ✅ Decisions D-015 to D-018 approved

### Blocked / known issues

- None new. Blog and enquiry tables are planned for Phase 8 (Q-3).

## Phase 2: Design system + layouts

### Done

- ✅ Tokens: navy + teal + neutrals + status colours, Inter (bundled), shadows, motion; default Tailwind palette removed (D-020, D-021)
- ✅ Components: Button/ButtonLink/IconButton, Text/TextArea/Select/Checkbox fields, Card, Badge, status badges, Price, DataTable, Pagination, Skeleton/LoadingRegion, EmptyState, ErrorState, Alert, Modal, confirm dialog (`useConfirm`), toasts (`useToast`), PageHeader, Breadcrumbs ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md))
- ✅ Indian formatting helpers: ₹ lakh grouping, DD/MM/YYYY, India time
- ✅ Public layout (sticky header, mobile drawer menu, footer, skip link) and Admin layout (navy sidebar, mobile drawer, top bar) (D-022, D-023)
- ✅ Router: home page, planned pages for later phases, 404, crash page, admin lazy-loaded, dev-only `/dev/ui` and `/dev/status` (D-026)
- ✅ Lint: oxlint + accessibility rules + design-system guard script (D-024)

### Actually run (by Claude, 16-12-2026, in Microsoft Edge via Playwright)

- ✅ `npm run lint`: 0 warnings; design check passed. `npm run build`: OK; dev pages and default palette absent from the build
- ✅ 9 pages × 4 widths (360/768/1024/1280): no sideways page scroll, one `<h1>` each, no console errors
- ✅ axe-core (WCAG 2.1 AA): first run found 4 issues (low-contrast step labels, heading order, logo name, missing h1 on the admin 404), all fixed; second run **0 issues** on all 36 page/width combinations, also with the menu and confirm dialog open
- ✅ 24/24 interaction tests: skip link, mobile menu (opens, focus inside, Esc closes, focus returns, links navigate), admin drawer, form inline errors + `aria-describedby` + focus on first error + MOQ message + disabled "Saving…" + success toast, confirm dialog (focus on Cancel, Esc cancels, failure shown inside), DataTable loading/empty/error, table scrolls inside its box at 360 px
- ✅ Screenshots reviewed: home (360 + 1280), admin (360 + 1280), mobile menu, form errors, confirm dialog

### Pending (owner action)

- ⏳ Review the look at http://localhost:5173 , http://localhost:5173/admin and http://localhost:5173/dev/ui
- ✅ Decisions D-024 to D-027 approved
- ⏳ Real logo file (when available) and final company name (`VITE_SITE_NAME`)

### Known issues

- ✅ ~~Admin routes are open until Phase 3 adds the ADMIN guard~~: fixed in Phase 3.
- ⚠️ React Router 8 asks for Node ≥ 22.22; the app works on 22.17, but updating Node is recommended (D-027).

## Phase 3: Auth + redesign (final: clean professional, D-036)

### Done

- ✅ **Server auth** (`server/src/modules/auth`): register (customer + company profile in one transaction), login, refresh with rotation and reuse detection, logout, `GET /auth/me`; `requireAuth` / `requireRole('ADMIN')`; `GET /admin/session` as the first protected admin route (D-001, D-030)
- ✅ **Protection:** rate limits for login/sign-up/refresh/API, cross-site write blocking (origin check), same answer and timing for wrong email or wrong password (D-031)
- ✅ **Shared validation** package `@bhilore/shared`, used by both browser and server (D-029, D-032)
- ✅ **Browser auth:** session check on load, silent refresh, "session ended" message, `useLogout`, guards for `/account`, `/admin/*`, `/login`, `/register`, safe `?next=` redirects (D-033, D-034)
- ✅ **New pages:** Log in, Create account (split screen with brand panel), My account (details, company, empty order list), "No access" (403)
- ✅ **Redesign (D-028):** new blue/teal tokens, glass header with account menu, light footer, new home page (search card, steps, 6 feature cards, call-to-action band, scroll animations), white admin sidebar with user card + log out, admin top-bar account menu; buttons, fields, cards, modal, toasts restyled
- ✅ Docs: DECISIONS.md D-028–D-034, DESIGN_SYSTEM.md (new palette + contrast table + new components), README

### Actually run (by Claude, 16-12-2026)

- ✅ Server tests `npm test -w server`: **22/22 pass** (separate `bhilore_test` database). Tests found one real bug, now fixed: after a stolen token was detected, the newest token wrongly got "just refreshed (409)" instead of "session revoked (401)" for 30 s
- ✅ Client `npm run lint` (oxlint + accessibility + design check): 0 warnings. `npm run build`: OK. Prettier: clean
- ✅ Browser tests in Microsoft Edge against the production build + a private test API (your dev database was **not** touched):
  - axe-core WCAG 2.1 AA + no sideways scroll: 13 page/login-state combinations × 4 widths (360/768/1024/1280). First run found 2 issues (account details list markup, missing `<main>` on the 403 page), both fixed, re-run: **0 issues**, no console errors
  - **37/37 flow checks**: redirect to login with `?next`, register validation (6 required fields, phone/GSTIN/password messages, show/hide password), +91/spaces/lower-case GSTIN normalised, duplicate email shown on the field, wrong password, customer can't enter admin (and admin file not downloaded), open-redirect blocked, expired token refreshed silently, revoked session → login, account menu (Esc, focus return), log out from header, account page and admin sidebar, admin login returns to the requested admin page
  - These tests caught 3 real bugs, all fixed: empty "Confirm password" not flagged; admin file downloaded for customers; logging out from an admin page bounced to the login page instead of home
- ✅ Screenshots reviewed: home (360 + 1280), login, register errors, account, admin (360 drawer + 1280), account menu

### Pending (owner action)

- ✅ Phase 3, the final look (D-036) and decisions D-028 to D-034 approved by the owner (16-12-2026)
- ⏳ Still open from earlier: decisions D-005 to D-009, questions Q-1 (show Seller publicly?) and Q-2 (separate billing address?) in DATABASE.md
- ⏳ Create your admin account if not done yet: `npm run db:seed -w server` (needs `SEED_ADMIN_*` and `JWT_ACCESS_SECRET` in `server/.env`)

### Known issues / deferred

- ⏳ "Forgot password" and email verification need SMTP → Phase 6 (D-032)
- ⏳ Editing profile/company details → Phase 6 (with My Orders)
- ⏳ Rate-limit counters live in memory: fine for one server; a shared store is needed if we run several servers (Phase 9/10)
- ⚠️ Node 22.17 is below React Router 8's declared minimum (22.22); works, but updating Node is recommended (D-027)

## Phase 4: Admin catalogue

### Done

- ✅ **Masters** (categories, brands, manufacturers, grades, suppliers, sellers): list with search, Active/Inactive filter and pages; add, edit, deactivate; delete only when unused (otherwise "used by 3 products… deactivate it instead") (D-043)
- ✅ Categories: two levels (category → sub-category) (D-040); category image and brand logo upload/replace/remove
- ✅ **Products:** one combined list (search by name, CAS, synonym or SKU; filter by status, category incl. sub-categories, private source), price range and variant count per row
- ✅ Product page: details (basics, **private sourcing** box, chemical identity with CAS check-digit validation, descriptions, SEO), Publish / Move to Draft / Archive with clear "before you can publish" reasons (D-041), delete (refused for ordered products → archive)
- ✅ **Variants** (grade + pack size): price rules (confirmed price > ₹0, "Request a Quote" never stores a price), minimum order + step, availability, automatic SKU (D-042), last-price-change date
- ✅ **Supplier offers (private):** purchase price, supplier code, lead time, minimum purchase, valid-until date, one preferred supplier per variant
- ✅ **Images** (alt text required, reorder, first = main) and **documents** (SDS/TDS/COA/other PDFs, public or Admin-only) on Cloudinary, with real file-type and size checks (D-037, D-038)
- ✅ Specifications table (add, reorder, remove rows; saved together)
- ✅ Same validation rules in browser and server (`shared/src/schemas/catalogue.js`); friendly messages for database conflicts (duplicate, in use, not found)
- ✅ Docs: DECISIONS.md D-037–D-044, README (Cloudinary step), `.env.example` (Cloudinary keys)

### Actually run (by Claude, 16-12-2026)

- ✅ Server tests: **57/57 pass** (22 earlier + 35 new: access, validation, duplicates, slugs, category tree, delete rules, publish rules, SKU, price rules, offers, specifications, uploads with a fake file store: 503 without keys, wrong type 415, too large 413, missing alt text, storage failure 502, file clean-up on delete)
- ✅ Client lint + design check + build: clean. Prettier: clean
- ✅ Browser (Edge, production build, private test API on the test database; **no files sent to Cloudinary**):
  - **43/43 admin flow checks**: add categories/sub-category, duplicate name shown on the field, grade, supplier with GSTIN check, product create → draft → edit page, publish blocked with reasons, variant with price + MOQ/step errors, automatic SKU, supplier offer, specifications, upload shows "storage not set up", publish, last-variant protection, category-in-use refusal, list search by CAS, keyboard (Esc closes dialog, focus returns)
  - Accessibility (axe, WCAG 2.1 AA) + no sideways scroll: 15 admin screens/dialogs × 4 widths. First run found 2 problems (heading order on empty lists; hidden table labels stretched the page at 360 px), both fixed, re-run **0 issues**, no console errors
  - Phase 3 regression: login/logout flows **37/37**, public/account audit clean
  - The tests also caught one wording problem (empty name said "Use at least 2 characters"), fixed
- ✅ Screenshots reviewed: product list (1280), product page (1280), categories (360), variant dialog (360). Added section jump links on the long product page

### Pending (owner action)

- ⏳ **Cloudinary keys** (optional, needed to test real uploads): free account → put the 3 keys in `server/.env` → restart the API. Then upload one image and one PDF and open them
- ✅ Phase 4 approved by the owner (16-12-2026, together with the request to start Phase 5)
- ⏳ Still open: D-005 to D-009, Q-1 (show Seller publicly?), Q-2 (billing address)

### Known issues / deferred

- ⏳ Real Cloudinary upload not yet tested (no keys on this machine); the upload code is tested with a fake store
- ✅ ~~Public catalogue must hide drafts, archived products, inactive variants and products in inactive categories~~: done in Phase 5 (D-046)
- ⏳ Image drag-and-drop reordering: arrows are used now (keyboard friendly)
- ⚠️ `npm audit`: same 3 high items in Prisma's CLI tooling (`effect`), not in the running API; no new ones from `cloudinary`/`multer`

## Phase 5: Public catalogue + admin look

### Done

- ✅ **Public catalogue API** (no login): `GET /api/v1/catalogue/products` (search by name, CAS, formula, other name or SKU; filters; sort; pages), `/catalogue/products/:slug` (product + up to 4 related), `/catalogue/filters` (categories with counts, brands, grades)
- ✅ Only visible products, and only public fields from a fixed allow-list (D-046). Prices only when confirmed, otherwise "Request a Quote"
- ✅ **Products page** `/products`: one combined list (rule 1), search, filters for category, price, availability, grade and brand, sort, active-filter chips with "Clear all", pages; filters kept in the web address (D-047); phone filter panel; skeleton, empty and error states
- ✅ **Product page** `/products/:slug`: photos, CAS / formula / molecular weight / brand / manufacturer, other names, pack table (grade, pack, price, minimum order + step, availability; cards on phones), price note, description, applications, specifications, public SDS/TDS/COA downloads, related products, page title + description for search engines, "not available" page
- ✅ **Home page**: "Browse by category" and "Featured products" from the database, hidden when empty (rule 9)
- ✅ **Admin look** (D-045): light sidebar, lock icon on private sourcing, "Soon" tags, plain white top bar; "View on website" button on published products
- ✅ Docs: DECISIONS.md D-045 to D-048, README (public pages)

### Actually run (by Claude, 16-12-2026)

- ✅ Server tests: **67/67 pass** (57 earlier + 10 new: privacy scan of every public answer, hidden drafts/archived/inactive, inactive parent category, 404s, card summary, product page, search by CAS/synonym/SKU, filters, filter counts)
- ✅ Privacy test proven: adding `sourceType` to the public field list on purpose made the test fail; the file was then restored
- ✅ Client lint + design check + build + Prettier: clean
- ✅ Browser (Edge, production build, private test API on the test database, test data only):
  - **58/58 public flow checks**: home categories + featured, draft hidden, no private text on any page, prices / "Request a Quote", search by CAS and synonym, each filter, chips, reload keeps filters, clear all, sort, empty state, product page details, pack table, related product link, hidden/unknown product page, phone filter panel, phone pack cards, admin "View on website"
  - Accessibility (axe, WCAG 2.1 AA) + no sideways scroll: 13 public and admin screens × 4 widths. The first run found 1 problem (two areas with the same name on the product page), now fixed; the re-run found **0 issues** and no console errors
  - The tests also found 2 behaviour problems, both now fixed: a clicked filter showed its old value for a moment, and changing a filter jumped to the top of the page
  - Regression: Phase 4 admin flow **43/43**, Phase 4 admin audit **0 issues**, Phase 3 login flows **36/36**, account logout check passes, public/account audit clean
- ✅ Screenshots reviewed: admin sidebar (1280 and phone menu), products list, filter panel (360), product page (1280 and 360), home page. The product page photo area was made smaller after review

### Pending (owner action)

- ✅ Phase 5 and decisions D-045 to D-048 approved by the owner (17-12-2026)
- ⏳ Try it: publish a product in the Admin Panel, then open http://localhost:5173/products
- ⏳ Still open: Q-1 (show Seller publicly?), Q-2 (billing address), D-005 to D-009, Cloudinary keys (real upload test)

### Known issues / deferred

- ⏳ Quantity picker, cart and order request → Phase 6 (D-048)
- ⏳ Brand pages and a sitemap for search engines → Phase 9
- ⏳ Search uses simple "contains" matching; enough for the catalogue size we expect. Full-text search can be added later if needed

## Phase 6: Cart, checkout and order requests

### Done

- ✅ **Cart saved in the account** (D-049): add from the product page with minimum order and step rules, header cart badge, change quantity, remove (confirm dialog); prices always read fresh on the server
- ✅ **Address book** like Amazon (D-050, answers Q-2): up to 20 addresses, one default (database index), pick or add one at checkout
- ✅ **Send order request** (D-051): one transaction, locked per customer, snapshot of every line, totals on the server, number `ORQ-YYYY-NNNNNN`, cart emptied; emails only after saving (rule 5)
- ✅ **Emails with a log** (D-052): customer "we received your request" (says it is not confirmed yet), team "new request", "cancelled"; Gmail SMTP ready (README); without SMTP the email is printed in the terminal
- ✅ **Confirm email** required before sending a request (D-053); **forgot password** (D-054)
- ✅ **My order requests**: list with status filter, detail with status steps, cancel while Pending with a reason (D-055), "Ask on WhatsApp" (D-056)
- ✅ Q-1 answered: the seller stays hidden from customers

### Actually run (by Claude)

- ✅ Server tests **101/101** at the end of Phase 6 (privacy checks prove no private field reaches customers; two deliberate code breaks were caught by the tests and then restored)
- ✅ Browser: customer journey **59/59** (register → cart → address → confirm email → send → cancel → addresses → profile → forgot/reset password → phone sizes → admin has no cart); accessibility audit of 14 screens × 4 widths: **0 issues**
- ✅ Found and fixed during testing: quantity box squashed on phones, misaligned prices on the phone order page, wrong message for an empty PIN code, invalid list markup on the order page

## Phase 7: Admin dashboard, order requests, customers, notification log

### Done

- ✅ **Dashboard** (D-061): pending, need prices, priced value 30 days, failed emails, requests-per-day chart, oldest pending, most requested products, status / customer / catalogue counts; every tile links to the filtered list
- ✅ **Order requests**: list with search and filters; detail with private source and seller, customer, address, note
- ✅ **Change status** to any status with a team note; cancel reason shown to the customer; no customer email; two admins cannot overwrite each other (D-057)
- ✅ **Edit prices** for "Request a Quote" lines; server recalculates; every change logged in the new table `OrderPriceChange` (D-058)
- ✅ **Team notes** (private), **email list** on each request with "Send again"
- ✅ **Customers**: search, detail, block / unblock with confirm; blocking logs them out everywhere (D-059)
- ✅ **Notification log** with filters and "Send again" for failed order emails (D-060)
- ✅ Migration `phase7_order_price_changes` applied to `bhilore_dev`

### Actually run (by Claude, 17/18-12-2026)

- ✅ Server tests **118/118** (17 new). A deliberate break of the "stale status" guard was caught, then restored
- ✅ Browser admin journey **45/45** (dashboard numbers, filters, prices with ₹0 refused, status changes incl. cancel reason, notes, failed email sent again, customer sees the new price and status but no private notes, block / unblock, phone sizes)
- ✅ Accessibility audit of 12 admin screens/dialogs × 4 widths: first run found the chart focusable inside a hidden area (fixed); re-run **0 issues**
- ✅ Regression (fresh test database, right order): admin catalogue 43/43, public 58/58, customer orders 59/59, login 36/36, logout check PASS, Phase 4/5/6 audits 0 issues
- ⚠️ Twice, the very first admin test after starting the servers missed the price field in "Add variant". Not reproducible in the app (0 of 25 tries); the test checks too fast on a cold start. Hardening the tests is planned for Phase 9

### Owner action

- ⏳ Restart `npm run dev` after pulling these changes (new API routes); the migration is already applied locally
- ⏳ Still open from earlier: D-005 to D-009, Cloudinary keys (real upload test), Gmail app password (real email test)

## Phase 8: Storefront redesign, site content, blog, contact + enquiries

Owner's direction (18-12-2026): a professional storefront for the same kind of chemical products as the reference site (fragrance and aroma chemicals), no payment in Phase 1, brand name decided at the end (one setting + logo upload).

### Done

- ✅ Database: `SiteSettings`, `ContentPage`, `BlogPost`, `Enquiry` + enquiry link on `NotificationLog`; migrations `20261218125221_phase8_site_content_blog_enquiries` and `20261218130729_phase8_site_settings_editor`; 3 hand-written checks; settings row and the 5 pages created by the migration (and re-created automatically if missing)
- ✅ Site content (D-062, D-063): Admin → Site content (brand, logo, contact, social, announcement, hero text + photo, up to 6 "Why choose us" cards, 5 information pages with Write / Preview); public `GET /api/v1/site` and `/site/pages/:slug`
- ✅ Brand name from one setting everywhere: header, footer, all 34 browser-tab titles, emails (`PageTitle`, `useSite`)
- ✅ Blog (D-064): Admin list + editor (draft, publish, move to drafts, cover photo, delete with confirm); public `/blog`, `/blog/:slug`, tag filter, home page teaser
- ✅ Enquiries (D-065): Contact page, "Ask about this product" dialog + per-product WhatsApp link; save first, then team + sender emails; trap field + rate limit; Admin → Enquiries (list, detail, status, team notes, reply buttons); retry in the notification log; dashboard tile "New enquiries"
- ✅ Storefront redesign (D-066): evergreen + gold theme on ivory for the public site only, Playfair Display headings, top bar, arch hero, category photo tiles, dark "Why choose us" band, "How ordering works", blog teaser, contact band, rich footer (address, hours, socials, published policies, GSTIN)
- ✅ Safe formatting for pages and posts (no HTML from the database, only safe links)
- ✅ Owner's follow-up (18-12-2026, D-067): hero moved up under the menu with a medium drop emblem instead of the big letter; **slide-out cart** (bag button in the header for visitors and customers, opens after "Add", every line + subtotal + Checkout / View cart); **Privacy Policy and Return & Refund Policy in the main menu**; "Last updated" date at the top of every information page (moves only when the text changes; migration `20261218154740_phase8_policy_pages`)

### Actually run (by Claude, 18-12-2026)

- ✅ Server tests: `node --run test` → **134/134 pass** (16 new in `test/site-content.test.js`: access, settings cleaning and errors, rows re-created, no private fields in public answers, logo upload with fake storage, brand name in emails, pages publish rules, blog draft/publish/slug/delete, enquiry save + emails + product snapshot, trap field, email failure + retry, admin list/status/notes, dashboard count)
- ✅ Mutation check: with the trap-field check removed, the trap test fails (code restored)
- ✅ Client: oxlint 0 problems, design-system check passed, production build OK
- ✅ Browser (Edge, test API with fake mailer, no Cloudinary): new Phase 8 flow **67/67**; regressions catalogue-flow 43/43, public-flow 58/58, authflow 36/36, order-flow 59/59, admin-p7 45/45
- ✅ axe (WCAG 2.1 AA + best practice) at 360/768/1024/1280 px: Phase 8 pages (home, blog, article, contact + errors, about, hidden page, product + enquiry dialog, login, admin site + page editor, blog list/editor, enquiries list/detail, notification log) **0 issues** after 2 fixes (top bar landmark, empty-state heading level); older audits on the new theme: Phase 4, 5, 6, 7 **0 issues**
- ✅ After the follow-up (D-067): server **135/135** (new: "Last updated" moves only on a text change); order-flow **68/68** (9 new cart-panel checks), Phase 8 flow **72/72** (menu order, privacy date, unpublished policy page), catalogue-flow 43/43; new audit of the header + cart panel as visitor and customer at 360/768/1024/1280 px: **0 axe issues, no sideways scroll, header on one line**
- ✅ Bugs found and fixed while testing: brand name wrapped to two lines at 1024 px with the longer menu; the visitor bag label contained "log in" (confusing next to the Log in link); hero search box wider than the screen at 360 px; "Save draft" on a new post did nothing on an empty form

### Pending (owner action)

- ✅ Decisions D-062 to D-067 approved by the owner (18-12-2026)
- ⏳ Fill in Admin → Site content with the real details, write About us and the policies (legal text from your adviser), upload a logo and a hero photo when ready
- ⏳ Final brand name: type it in Admin → Site content when decided

### Known issues

- One order-flow run stopped with no output during the long regression session (most likely the test server's request limit); two reruns passed 59/59. Phase 9 will make the browser tests independent of that limit.
- Product page meta description and blog/page social previews (Open Graph) are basic; planned for Phase 9 (SEO).

## Phase 9: Hardening (security, leak audit, SEO, test reliability, production readiness)

Started 18-12-2026 after the owner approved Phase 8.

**✅ Phase 9 approved by the owner (20-12-2026).**

### Plan (modules)

| #   | Module                                                                                                   | Status  |
| --- | -------------------------------------------------------------------------------------------------------- | ------- |
| 9.1 | Whole-API leak audit + admin lock-out + customer-to-customer access test                                 | ✅ done |
| 9.2 | Security review: headers, cookies, uploads, input limits, dependency audit, secrets scan, error messages | ✅ done |
| 9.3 | Browser tests moved into the repo (one command to run all), independent of rate limits, no timing flakes | ✅ done |
| 9.4 | SEO + link previews: page titles/descriptions, Open Graph (WhatsApp/Facebook previews), sitemap, robots  | ✅ done |
| 9.5 | Production readiness: production build run locally, health check with database, env checklist, README    | ✅ done |
| 9.6 | Final accessibility + responsive pass on every page (320/360/768/1024/1280)                              | ✅ done |

### 9.1 Done

- ✅ `server/test/public-leak.test.js` (6 tests): every private field filled with a unique marker (suppliers, sellers, purchase prices, product/order/enquiry internal notes, admin status notes, price-change history, file ids, private documents, draft pages and posts, the admin's name/email, another customer's data, email errors); then every visitor and customer endpoint (reads + answers to their own actions), 6 private-word searches, and the emails customers and enquiry senders receive are scanned for marker values AND private field names
- ✅ Admin lock-out: 38 admin paths × 5 methods → visitors always 401, customers always 403, nothing changes
- ✅ A customer cannot read, cancel or change another customer's order or address (404, data unchanged); their order list holds only their own orders

### 9.1 Actually run (by Claude, 18-12-2026)

- ✅ Server: **141/141 pass** (6 new)
- ✅ Mutation checks (each code change made on purpose, then restored): product internal notes in the public answer → caught; admin status note shown to the customer → caught; admin role check removed → caught (customers got in); order ownership check removed → caught; admin guard removed completely → whole suite fails
- ✅ No real leak found: the existing code passed the audit without changes

### 9.2 Done

- ✅ Dependency audit: 3 "high" warnings, all one issue in `effect` (used only by the Prisma command-line tool to read our own config file, never visitor input). Fixed without downgrading Prisma: root `package.json` `overrides` → `effect` 3.22.6. `npm audit` → **0 vulnerabilities**; `prisma validate`, `migrate status` and `generate` still work
- ✅ Secrets scan of every project file: no keys or passwords; only `.env.example` files with placeholders; `.env` files ignored by git; the built website contains no server settings and no source maps
- ✅ **Bug fixed:** a request body over 1 MB answered "500 internal error" (logged as a crash) instead of "413 too large" (`server/src/middleware/errorHandler.js`)
- ✅ **Hardened:** the "go back to this page after login" link now also refuses tabs, line breaks and backslashes (browsers drop them, which could turn `/␉/evil.example` into another website) (`client/src/auth/redirects.js`)
- ✅ Reviewed and already correct: login takes the same time for unknown emails (no account guessing), bcrypt cost 12, login tokens accept one signing method only, cookies httpOnly + SameSite + Secure in production, uploads checked by real file type and size, all list sizes capped, every email value HTML-escaped, safe formatting on pages/posts, cross-site writes refused by exact origin match
- ✅ New `server/test/security.test.js` (7 tests): security headers, CORS only for our site, cross-site form posts refused (also a look-alike address), 413 / broken JSON / unknown address, SQL-injection text in search, visitor HTML escaped in team emails
- ✅ `.agents/` (local AI tool files) ignored by git and Prettier (owner, 18-12-2026)

### 9.2 Actually run (by Claude, 18-12-2026)

- ✅ Server **148/148 pass** (7 new); the leak audit now also asserts the status of every call (a wrong filter value had made one search answer a 400 that was never really checked)
- ✅ Client lint + design check passed, build OK, Prettier clean
- ✅ Redirect rule: 11 tricky inputs checked, 0 wrong

### Known limits (not bugs, noted for later)

- Rate-limit counters live in server memory: right for one server; a shared store is needed only if we ever run several servers (Phase 10)
- bcrypt reads only the first 72 bytes of a password (passwords up to 200 characters are accepted); normal for bcrypt and safe in practice
- Node 22.17 is below React Router 8's stated minimum (22.22): works, but updating Node before deployment is recommended

### 9.3 Done

- ✅ Browser tests moved from Claude's temporary folder into the project: new workspace `e2e/` (`flows/` 6 user journeys, `audits/` 6 accessibility + layout audits, `lib/` shared settings, test API, database reset, seed); dev-only packages `playwright-core` + `axe-core`
- ✅ One command: `npm run test:e2e` builds the website, starts its own test API (5055) and website (5174), empties the TEST database before each group, runs everything, prints one line per suite and a total, stops its servers and returns an exit code; refuses to start if 5055/5174 are busy; never touches 5000/5173 or `bhilore_dev`; no real emails, no uploads
- ✅ Independent of request limits: the four fixed limits are now settings with the same defaults (`RATE_LIMIT_API_MAX` 1000, `RATE_LIMIT_ORDER_MAX` 30, `RATE_LIMIT_LINK_MAX` 30, `RATE_LIMIT_REFRESH_MAX` 100 in `server/.env.example`); only the test API raises them. Production behaviour unchanged; limits stay covered by `server/test/rate-limit.test.js`
- ✅ Timing flakes fixed: 16 "look once" checks in the catalogue test now wait up to 5 s, "Add …" dialogs are confirmed open before typing; the account page check waits for the order list
- ✅ Machine-specific paths removed (all addresses in `e2e/lib/config.mjs`; `E2E_BROWSER=chrome` to use Chrome); README "Browser tests" section

### 9.3 Actually run (by Claude, 18-12-2026)

- ✅ `npm run test:e2e` from a fresh build: **all 12 suites passed in 9.8 min, exit code 0** — auth 36/36, catalogue 43/43, public 58/58, order 68/68, admin orders 45/45, site content 72/72 (322 checks), 6 audits × 4 widths: 0 accessibility/layout issues
- ✅ First run found 4 failures, all in the move itself (one test file cut short by my conversion, two suites depending on it, one timing race): fixed, then the failed groups and the full run passed
- ✅ Server 148/148 after the rate-limit settings change; `npm audit` 0 vulnerabilities; Prettier clean

### 9.4 Done (SEO + link previews, D-068)

- ✅ The Node server serves the built website (`client/dist`) in production; in development nothing changes (Vite on 5173). New settings `SERVE_WEBSITE`, `WEBSITE_DIR`, `SEARCH_ENGINES` (in `server/.env.example`); the server refuses to start if it should serve the website and the build is missing
- ✅ Every page is sent with its own title, description, canonical address and link-preview tags (Open Graph + Twitter): product (name, description or admin SEO fields, first photo resized to 1200 px JPG), category, blog article (summary, date), information pages (first paragraph), home, list pages
- ✅ Typed text is escaped (no live `<script>`, `$&` kept as written); private fields never reach a page
- ✅ Hidden, draft or unknown pages answer 404 + "do not list"; private pages (admin, account, cart, checkout, login…) open but are marked "do not list"
- ✅ `sitemap.xml` (only what visitors can open) and `robots.txt` (keeps admin, account, cart, checkout and the API out; `block` mode for test copies)
- ✅ Built files cached for a year (names change per build), pages always re-checked; content security policy allows our own scripts and Cloudinary photos only
- ✅ Browser tests now run against one Node server serving website + API (as production) instead of `vite preview`; the accessibility audits skip the content security policy (it blocks the injected checker), the user-journey tests keep it

### 9.5 Done (production readiness)

- ✅ Gzip compression (new package `compression`); `prisma` moved to the main packages (database migrations on a production install)
- ✅ `TRUST_PROXY` setting (default 1 = one load balancer; 0 = nothing in front), replaces a fixed value
- ✅ Root commands `npm start`, `npm run db:deploy`, `npm run db:seed`; start-up message shows where the website is served from
- ✅ Browser tests run the server in **production mode** (HTTPS-only cookies, short error messages, production logging); the test reset recreates the site rows exactly as an empty database gets them
- ✅ `docs/PRODUCTION.md`: steps, settings checklist, checks after starting, known limits; linked from README
- Already in place from earlier phases and checked: settings checked at start-up, clean shutdown, health check with database (503 when down), hidden error details in production, admin seed script

### 9.4 + 9.5 Actually run (by Claude, 19-12-2026)

- ✅ Server tests **170/170** (15 new website tests, 7 new production tests: compression, unsafe settings refused)
- ✅ Production server started by hand on 5174: home 200, security policy and caching headers, health with database, robots.txt, gzip
- ✅ Full `npm run test:e2e` in production mode from a fresh build: 11/12 suites passed first time; order-flow hit a timing race in the test (typed into the login page's Email box before the reset page showed): fixed (waits for the page heading), then orders + auth groups re-run: **all passed** (order 68/68, auth 36/36, audits 0 issues); the other groups passed in the full run (catalogue 43/43, public 58/58, admin orders 45/45, site content 72/72, 6 audits 0 issues)
- ✅ `npm audit` 0 vulnerabilities; Prettier clean; client lint + design check pass
- ⚠️ During the run `node_modules` was found almost empty and the npm cache damaged (likely an `npm ci` stopped halfway while a server was running); repaired with `npm cache verify` + `npm ci`, then all tests above re-run. `docs/PRODUCTION.md` now says to stop servers before `npm ci`

### 9.6 Done (final accessibility + responsive pass, 20-12-2026)

- ✅ Every audit now also checks **320 px** (WCAG 1.4.10 reflow = a 1280 px screen zoomed to 400 %) and the **WCAG 2.2** rules (e.g. tap target size); widths and rules are set once in `e2e/lib/config.mjs`
- ✅ New `e2e/audits/audit-final.mjs` (group `final`): pages no other audit opened (register, website and admin "not found", unknown blog post / enquiry / customer / page), open menus (website menu drawer, admin menu drawer, account menus); keyboard use (skip link shown and working, a visible focus change on every Tab stop, drawers take focus, close with Esc and give focus back); WCAG 1.4.12 text spacing on 12 key pages
- ✅ Fixed: home search box focus was too faint (now a clear ring); "Available on request" badge pushed phone product cards sideways (now wraps); 9 page layouts could be forced wider than a 320 px screen (`grid-cols-1`); long emails / company names could not wrap (7 places, `wrap-anywhere`); product list sort box 1 px too wide at 320 px; wrong heading level in "not found" messages for pages, blog posts and enquiries
- ✅ Test fix: admin-orders flow typed team notes while the form was still reloading (now waits)

### Health check (21-12-2026, owner request)

- ✅ Route inventory: the server registers 118 API routes; every API address the website code calls exists on the server (0 mismatches); every page link in the website code points to an existing page
- ✅ Every API route is exercised by a test: server tests reached 99, browser tests 3 more; the last 16 (single-record admin list reads/edits/deletes, supplier offer edit, blog cover and home photo upload/remove, empty cart) got `server/test/route-coverage.test.js` (10 tests)
- ✅ Server **195/195**; browser 13/13 suites; lint, design check, Prettier, `npm audit` 0, Prisma schema valid, migrations up to date, production build OK
- Note: `DELETE /cart` and the single-record admin reads are not used by the website today (harmless, kept for the API)

### Owner requests during Phase 9 (19–20-12-2026)

- ✅ D-069: opening the website shows the products; business page at `/home` ("Home" first in the menu); bag always in the header
- ✅ D-073 (31-12-2026): opening the website shows the home page (`/home`) instead of the products
- ✅ Top bar shows only the announcement (phone and email are in the footer)
- ✅ Admin products list has an Edit button; an expired login sends the admin back to the login page with a message
- ✅ D-070 / D-071: category form (name, Word-style description with font colour and highlight, parent, Published / Unpublished, "Show on home page")
- ✅ D-072: **Admin → Pages & policies**: edit Privacy Policy, Return & Refund Policy, About us, Terms and Shipping in the Word-style editor (headings, quotes, links), publish or unpublish, "Last updated" shown on the website
- ✅ D-072 approved by the owner (20-12-2026); unused `InfoPagesCard.jsx` deleted

### Project review fixes (31-12-2026)

- ✅ **Bug fixed:** after sending an order request on a slow connection, the customer could land on the empty cart instead of the order page (the order was saved). The order page now opens before the cart is reloaded; `order-flow` tests this with a delayed page
- ✅ `npm audit` back to 0: `mysql2` (installed by the Prisma command-line tool, not used by the app) set to 3.27.0 or newer in root `package.json` `overrides`
- ✅ `.gitattributes`: files keep LF line endings on Windows, so a fresh download passes the Prettier check

### Design improvements (31-12-2026)

- ✅ D-074: order from the price box on the product page, search in the header, shorter home page on phones, hero photo on phones, clearer order progress, one heading style, admin order table fits at 1280 px, admin filters behind a button on phones
- ✅ D-075: policies only in the footer, order bar on phones, products start higher on phones, full rows with few items, facts under the photo, at most 2 messages at once, admin products as cards on phones

### Customer fixes (01-01-2027)

- ✅ D-076: "Ask us for this product" when a search finds nothing; out-of-stock packs cannot be ordered; messages say an email was sent only when it was; "Order again"; change password on My account
- ✅ Dialogs: text is always left-aligned (it was centred in "Ask us for this product"), one "show password" eye in Edge, and a form dialog never clears a field filled in the moment it opens
- ⬜ Owner: fill in the email settings (`SMTP_*`, `MAIL_FROM`, `ADMIN_NOTIFY_EMAIL` in `server/.env`): without them new customers cannot confirm their email, so they cannot send an order request

## Phase 10: AWS deployment — ⏸️ on hold

On hold by the owner's decision (20-12-2026). No AWS resources are planned, created or configured until the owner says to start. The code stays deployment-ready (settings from environment variables, `docs/PRODUCTION.md`).
