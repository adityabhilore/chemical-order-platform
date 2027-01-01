# Decisions Log

Each decision records what we chose, why, and what it means, in plain language.
Newest at the bottom. Status: **Agreed** = approved by the project owner, **Proposed** = waiting for approval.

---

## D-001 · Login method: JWT access token + refresh token in httpOnly cookies — Agreed (2026-12-16)

**What:** After login the server sets two cookies the browser's JavaScript cannot read (httpOnly):
a short-lived _access token_ (about 15 minutes) and a longer _refresh token_ (about 7 days).
When the access token expires, the app silently asks for a new one using the refresh token.
Refresh tokens are stored (hashed) in the database so we can revoke them on logout or when an admin blocks a user.

**Why:** Chosen by the owner. Tokens let the API stay stateless and scale on AWS; keeping them in
httpOnly cookies (not localStorage) protects them from being stolen by malicious scripts.

**Alternative considered:** server sessions stored in PostgreSQL (simpler, instant revoke).

---

## D-002 · Customer access: register and order immediately — Agreed (2026-12-16)

**What:** A business customer signs up with company details (GST number optional) and can submit order requests right away. No admin approval step. Our team verifies the customer when they call about the order.

**Alternatives considered:** admin approval before ordering; guest order requests without an account.

---

## D-003 · Price visibility: confirmed prices are public — Agreed (2026-12-16)

**What:** If a variant has a confirmed price, everyone (including visitors who are not logged in) can see it. If the price is not confirmed, the product shows **"Request a Quote"** (business rule 4).

---

## D-004 · One repository with `client/` and `server/` — Agreed (2026-12-16)

**What:** One Git repository, using npm _workspaces_: `client/` (React app) and `server/` (Express API).
One `npm install` at the root installs both; one `npm run dev` starts both.

**Why:** Frontend and backend change together; one repo keeps them in sync, makes reviews easier and gives one deployment pipeline later.

---

## D-005 · Prisma 7.10.1 (stable), not the 8.0 release candidate — Accepted (approved 19-12-2026)

**What:** npm's "latest" tag for Prisma currently points to `8.0.0-rc` (a release candidate, i.e. not final).
We pinned the last stable release, **7.10.1**.

**Why:** A production project should not start on pre-release software.

**Note:** `npm audit` reports a high-severity issue in `effect`, a package used only by the Prisma **command-line tool** (developer machine). It is not part of the running API. The suggested "fix" downgrades Prisma to v6, so we did not apply it. Re-check when Prisma releases a patch.

---

## D-006 · Prisma generator `prisma-client-js` (JavaScript output) — Accepted (approved 19-12-2026)

**What:** Prisma 7's new default generator writes **TypeScript** files. Our backend is plain JavaScript and Node 22.17 cannot run `.ts` files without extra flags or a build step. The classic `prisma-client-js` generator (still supported in Prisma 7) generates plain JavaScript, so imports work directly.

**Also:** Prisma 7 connects through a _driver adapter_. We use the official `@prisma/adapter-pg` (based on the standard `pg` PostgreSQL driver).

---

## D-007 · API base path `/api/v1` and one response shape — Accepted (approved 19-12-2026)

**What:** Every endpoint lives under `/api/v1/...`. Every response has the same shape:

```json
{ "success": true,  "data": { ... } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [ ... ] } }
```

**Why:** The version prefix lets us release a `v2` later without breaking existing clients. One response shape means the frontend handles errors in one place, and the error codes are stable for Postman tests.

---

## D-008 · Vite dev proxy instead of a hardcoded API URL — Accepted (approved 19-12-2026)

**What:** In development the browser calls `/api/v1/...` on the Vite server (port 5173), and Vite forwards the call to Express (port 5000). The frontend reads its API base path from `VITE_API_BASE_URL`.

**Why:** The browser sees one origin, so auth cookies work without cross-site cookie settings, and there is no hardcoded backend URL in the code (brief: "no hardcoded URLs").

---

## D-009 · Root scripts use `node --run` — Accepted (approved 19-12-2026)

**What:** Root scripts such as `npm run dev` start the client and server with Node's built-in `node --run <script>` instead of calling `npm` again.

**Why:** On the development machine the Node install at `D:\nodejs` is missing `npm.cmd`, so `npm` cannot be called from inside another npm script on Windows. `node --run` avoids this and starts faster. Every developer still types `npm run dev` as normal.

---

## D-010 · Local PostgreSQL on port 5433 — Fact (2026-12-16)

**What:** On the development machine, PostgreSQL 18 runs as a Windows service on port **5433**. PostgreSQL 17 was installed first and took the default port 5432. `DATABASE_URL` in `server/.env` uses 5433. Other machines use whatever port their PostgreSQL uses.

---

## D-011 · No GST in Phase 1 — Agreed (2026-12-16)

**What:** Variant prices are the base price per pack. The website shows no GST rate, HSN code or tax line. The team adds GST in the final quote by phone or email.

**Later:** adding GST means one migration (`hsnCode` and `gstRate` on Product, tax columns on Order/OrderItem). Old orders stay as they are because they are snapshots.

---

## D-012 · Variant = grade + pack size — Agreed (2026-12-16)

**What:** Each `ProductVariant` has an optional **grade** (from an Admin-managed `Grade` list, e.g. LR, AR, Technical), a **pack size + unit** (e.g. 25 KG), an optional packaging type (e.g. "HDPE Bag"), its own SKU and its own price.

---

## D-013 · Quantity = number of packs, with MOQ and step — Agreed (2026-12-16)

**What:** The customer orders a whole number of packs. Each variant has `minOrderQty` (MOQ) and `orderQtyStep` (e.g. step 4 means 4, 8, 12 drums). The server checks both in Phase 6, and the database refuses values below 1.

---

## D-014 · Availability set manually, no stock counts — Agreed (2026-12-16)

**What:** Admin sets each variant to In stock / Available on request / Out of stock. No quantities are stored, so the site never claims stock that hasn't been confirmed (rule 4).

---

## D-015 · IDs, money and deletes — Agreed (2026-12-16)

- **IDs are UUID v7** (e.g. `0193b6c2-…`), not 1, 2, 3. Outsiders can't guess other customers' order or user IDs, and v7 is time-ordered, so database indexes stay fast.
- **Money is `Decimal(12,2)`** in rupees, never floating point.
- **Catalogue data is deactivated or archived, not deleted,** once it is in use (see DATABASE.md §6).

---

## D-016 · Safety checks inside the database — Agreed (2026-12-16)

**What:** 14 `CHECK` constraints were added by hand at the end of the first migration (list in DATABASE.md §5), e.g. "a CONFIRMED price must be greater than 0".

**Why:** The code validates everything too, but the database is the last line of defence. If any future bug or manual SQL tries to save invalid data, PostgreSQL refuses it. Prisma ignores these constraints, so they don't interfere with future migrations; drift was checked and the diff is empty.

---

## D-017 · Order numbers `ORQ-YYYY-NNNNNN` — Agreed (2026-12-16)

**What:** Each order request gets a readable number like `ORQ-2026-000123` that restarts every year. A small `OrderCounter` table is increased with **one atomic SQL statement**, so two customers ordering at the same moment can never get the same number. "ORQ" = Order ReQuest, a reminder that it's not a confirmed order.

---

## D-018 · Private sourcing per variant, seller per product — Agreed (2026-12-16)

**What:** `SupplierOffer` links a **variant** to a **supplier** with purchase price, lead time and private terms. It's per variant because a 25 kg bag and a 200 L drum have different purchase prices. Several suppliers can offer the same variant, and one can be marked preferred. The fulfilment `Seller` is set per **product**, and each order line keeps a copy for Admin.

---

## D-019 · Prisma 7 does not regenerate the client after migrating — Fact (2026-12-16)

**What:** In Prisma 7, `prisma migrate dev` no longer runs `prisma generate`. Our `npm run db:migrate -w server` script now runs both, so the code always knows the latest tables.

---

## D-020 · Colours: navy + teal, Tailwind's default palette removed — Superseded by D-028 (2026-12-16)

**What:** Navy (`primary`) for trust, teal (`accent`) used sparingly, cool neutral greys, plus success/warning/danger for meaning only. Tailwind's built-in palette (red, blue, slate…) is switched off, so only our tokens can be used. All text pairs pass WCAG AA (see DESIGN_SYSTEM.md §2).

---

## D-021 · Typeface: Inter, bundled with the site — Superseded by D-035 (2026-12-16)

**What:** `@fontsource-variable/inter` ships the font files with our build. No request goes to Google Fonts, which is faster and doesn't share visitor data with Google. Browsers only download the character sets a page needs (about 48 KB for Latin).

---

## D-022 · Text logo "Bhilore" until the real logo exists — Agreed (2026-12-16)

**What:** A flask icon plus the name from `VITE_SITE_NAME`. The real logo replaces `components/brand/Logo.jsx` only.

---

## D-023 · Admin Panel: left sidebar — Agreed (2026-12-16)

**What:** A fixed sidebar (white since D-028) with grouped links on screens ≥ 1024 px, and a slide-in drawer below that. "Suppliers" and "Sellers" sit in a group labelled **Sourcing (private)** as a reminder of rule 3.

---

## D-024 · Automatic design and accessibility checks in `npm run lint` — Agreed (2026-12-16)

**What:** The linter (oxlint) now includes accessibility rules (`jsx-a11y`), and a small script blocks colours or icons outside the design system. A rule break fails the lint instead of relying on code review.

---

## D-025 · Modals and drawers use the browser's native `<dialog>` — Agreed (2026-12-16)

**What:** No UI library. The native `<dialog>` element already traps focus, closes on Esc, makes the page behind inert and returns focus afterwards. That's fewer dependencies and correct accessibility by default. Tested with keyboard in Edge.

---

## D-026 · Page structure: admin split out, dev pages dev-only, honest placeholders — Agreed (2026-12-16)

- **Admin code is a separate download** (lazy-loaded). _Correction in Phase 3:_ the browser test showed the admin file was still downloaded when a customer opened `/admin` (they saw the 403 page, and the file holds no data). It is now loaded only after the ADMIN check passes, and a test confirms customers never download it (D-034).
- **`/dev/ui`** (design system) and **`/dev/status`** (health check, moved from the Phase 0 home page) exist only in `npm run dev`. The build was checked to contain neither.
- **Routes for later phases** show "Not built yet: delivered in Phase N" instead of fake content.
- **Admin routes are not protected yet.** The ADMIN-only guard comes in Phase 3. They show no data until then. _(Done in Phase 3, D-034.)_

---

## D-027 · Forms: React Hook Form + Zod, our field components, browser validation off — Agreed (2026-12-16)

**What:** Each form has a Zod schema, React Hook Form manages it, and fields are our `TextField`, `SelectField` and so on. Forms use `noValidate`, so the browser's own popups don't compete with our inline, accessible messages. After a failed submit, focus jumps to the first invalid field. Phase 3 will reuse the **same Zod schemas on the server**, so frontend and backend validate identically.

**Note:** React Router 8 declares Node ≥ 22.22 for its server-side features. The browser app builds and runs fine on the current Node 22.17, but updating Node is recommended (it would also restore the missing `npm.cmd`, see D-009).

---

## D-028 · New look: "Bright & clean" — Superseded by D-035 (2026-12-16)

**Why:** After Phase 2 the owner found the navy UI dull and asked for "a cool and better UI", specifically more motion and depth, more vivid colour and a better Admin Panel. They chose the **Bright & clean** direction.

**What:** White and light-blue surfaces, vivid blue `primary` + teal `accent`, bold large headings, rounded cards that lift on hover, blue-tinted shadows, a frosted-glass header, scroll fade-ins and floating decorative shapes. The Admin Panel has a white sidebar with a gradient "active" marker, a glass top bar and an account menu. Same components and rules as before: only the token values and some layouts changed. Every text pair was re-checked for WCAG AA (DESIGN_SYSTEM.md §2), and all motion switches off for "reduce motion" users.

---

## D-029 · Shared validation package `@bhilore/shared` — Proposed (2026-12-16)

**What:** A third workspace, `shared/`, holds the Zod schemas for register and login. The browser form and the server import **the same file**, so a rule (for example "phone must be a 10-digit Indian mobile") can't differ between the two. The server still validates everything itself: the browser check is only for quick feedback.

---

## D-030 · Session cookie details — Proposed (2026-12-16)

Details of D-001, in plain words:

- **Access token** (cookie `bh_access`): a signed JWT valid **15 minutes**, sent only to `/api`. `SameSite=Lax`.
- **Refresh token** (cookie `bh_refresh`): a long random string valid **7 days**, sent **only** to `/api/v1/auth`. `SameSite=Strict`. The database stores only its SHA-256 fingerprint, so a database leak reveals no usable tokens.
- Both cookies are `httpOnly` (JavaScript can't read them) and `Secure` in production.
- **Rotation:** each refresh issues a new refresh token and retires the old one. If a retired token is used again (sign of theft), the **whole login session is cancelled** on every device that shared it.
- **Two tabs at once:** if two tabs refresh within 30 s, the second gets "just refreshed" (409) and simply retries, instead of logging the user out.
- **Disabled users and role changes take effect immediately:** every request re-reads the user from the database.
- The browser refreshes silently when the 15 minutes run out. A shared single refresh serves all requests that expired at the same moment.

---

## D-031 · Abuse protection: rate limits + origin check — Proposed (2026-12-16)

- **Failed logins:** max 10 per 15 min per IP (successful logins don't count). **Sign-ups:** 5 per hour per IP. **Refresh:** 100 per 15 min. **Whole API:** 1000 per 15 min. Limits are in `.env` (`RATE_LIMIT_LOGIN_MAX`, `RATE_LIMIT_REGISTER_MAX`).
- **CSRF protection:** requests that change data (POST/PUT/PATCH/DELETE) are refused if they come from a website other than `CLIENT_URL`. Requests with no `Origin` header (Postman, server-to-server) are allowed: browsers always send `Origin` on such requests, so another website cannot use this gap.
- **Login errors don't reveal whether an email exists** ("Invalid email or password"), and the response time is the same either way.

---

## D-032 · Registration fields: Indian mobile required, GSTIN optional — Proposed (2026-12-16)

- **Mobile:** required. Accepts `9876543210`, `+91 98765 43210`, `098765-43210` and so on, and stores the 10 digits. Shown as `+91 98765 43210`.
- **GSTIN:** optional (D-011: no GST in Phase 1). If given, it must have the official 15-character format and is stored in capitals.
- **Company name:** required (B2B).
- **Password:** at least 10 characters, with at least one letter and one number. At most 72 bytes (bcrypt's limit).

**Not in Phase 3:** "Forgot password" needs email, so it comes with SMTP in Phase 6. Until then, an admin can reset a password manually (the seed script).

---

## D-033 · Page guards in the browser are for convenience; the server is the lock — Proposed (2026-12-16)

- `/account` needs a login. `/admin/*` needs the ADMIN role (customers see a "No access" page). `/login` and `/register` send already-logged-in users onwards.
- After login, users return to the page they wanted (`?next=`), but only to pages **on this site** (blocks "open redirect" tricks such as `?next=//evil.example`) and never into `/admin` for customers.
- These checks only shape what the browser shows. **The real protection is on the server**: every `/api/v1/admin` request is checked for the ADMIN role, whatever the browser does.

---

## D-034 · Admin code downloads only after the ADMIN check — Proposed (2026-12-16)

**What:** The Admin Panel layout loads with `React.lazy` inside the ADMIN guard, instead of the router's own lazy loading (which fetched the file before the guard ran). Tested: a customer who opens `/admin` sees "No access", and the admin file is never requested.

---

## D-035 · Look v2: "Lab Noir" (dark cinematic marketing, clean light app) — Superseded by D-036 (2026-12-16)

**Why:** The owner found "Bright & clean" still looked like a local website. They asked for something far more striking ("crazy") and told us to build it without asking design questions.

**What:**

- **Public home page is dark** ("ink" near-black blue) with an animated molecule network that reacts to the mouse, soft aurora glows, film grain, and a technical grid. It has a giant headline with a shimmering gradient, a command-bar search with a glowing animated border (press `/` to focus it), and a 3D-tilted app preview that flattens as you scroll. Then come a scrolling feature ticker, a bento grid of cards with a cursor spotlight, a "how it works" section whose line fills as you scroll, an animated atom call-to-action, and a dark footer with a giant wordmark.
- **Floating glass header** (dark on the home page, light elsewhere). **Logo:** a periodic-table tile "Bh" (bohrium is element 107).
- **Login and register:** a dark brand panel with the molecule network and element tiles. **Admin Panel:** a dark sidebar with a glowing active item. **App screens** (forms, account, admin content) stay light for readability.
- **Fonts:** Geist (headings and text) + JetBrains Mono (technical labels, CAS numbers), both bundled (no Google requests). Replaces Inter.
- **New tokens:** `ink-*` (dark surfaces), `plasma-*` (violet, decoration only).

**Guardrails kept:**

- No invented content. Sample values in illustrations are labelled "Example", and placeholder rows are grey bars.
- Every text colour passes WCAG AA (on ink: 7.9 to 20:1).
- All animation stops for "reduce motion" users.
- The molecule animation pauses when off-screen or when the tab is hidden.
- Only design tokens and lucide icons are used (the lint guard still passes).

---

## D-036 · Final look: clean and professional — Proposed (2026-12-16)

**Why:** The owner saw "Lab Noir" (D-035) and asked for "the professional UI, not too complex".

**What:**

- A light, calm business look, like the B2B portals of large suppliers: white pages, one brand blue (`primary`), cool greys, solid buttons without animation, and a standard sticky header with a bottom border.
- The home page has a hero (headline, catalogue search, an "order request" example card), "Ordering in three steps", six "For business buyers" features and a blue call-to-action band.
- The footer and the admin sidebar are dark "ink" (`ink-950`) (admin sidebar changed to light in D-045). The login/register panel is solid brand blue with three facts.
- **Removed:** molecule animation, aurora glows, glowing borders, 3D tilt, ticker, cursor lights, atom, giant wordmark, the violet `plasma` colour and their CSS utilities.
- **Kept:** Geist font; JetBrains Mono, available for CAS numbers/SKUs in later phases; the fade-in component (used only on the account page); all accessibility rules.

---

## D-037 · Files: uploaded through our API to Cloudinary — Proposed (2026-12-16)

**What:** The admin browser sends the file to our API. The API checks it, then stores it on Cloudinary with the official `cloudinary` SDK. `multer` reads the upload into memory (nothing is written to the server's disk). Images are stored as Cloudinary "image" files, so they can be resized when shown. PDFs are stored as "raw" files with a `.pdf` ending, which new Cloudinary accounts deliver without changing any setting. Each environment uses its own top folder (`CLOUDINARY_FOLDER`, e.g. `bhilore-dev`).

**Why:** One place checks every file (type, size), and the secret keys stay on the server.
**Alternative not chosen:** signed uploads straight from the browser to Cloudinary. That is faster for very big files, but has more moving parts and the server checks are weaker. Easy to switch later.

**Without Cloudinary keys** the app still runs. Every upload then answers "File uploads are not available: file storage is not set up yet" (503). A blank key (`CLOUDINARY_API_KEY=`) counts as "not set". Setting only some of the three keys stops the server with a clear message.

**New libraries (not a stack change):** `cloudinary` (Cloudinary's official SDK) and `multer` (the standard Express upload reader).

---

## D-038 · Upload rules — Proposed (2026-12-16)

- Images: JPG, PNG or WebP, up to 5 MB. PDFs: up to 10 MB.
- The **real** file type is read from the file's first bytes. The name and the type the browser claims are ignored, so a text file renamed `.jpg` is refused.
- At most 10 images and 20 documents per product. Every image needs a description (alt text).
- Upload order: check → store the file → save the database row (if saving fails, the stored file is deleted again).
- Delete order: database row first, then the file. If the file delete fails, it is only logged; the admin's action still succeeds.

---

## D-039 · Web addresses (slugs) — Proposed (2026-12-16)

When left empty, a slug is made from the name (`Merck & Co` → `merck-and-co`). If that slug is taken, `-2`, `-3`… is added. A slug typed by Admin must be free, or the form shows "already used". Renaming a product keeps its slug, so old links keep working. Clearing the field makes a new slug from the name.

---

## D-040 · Categories have two levels — Proposed (2026-12-16)

Category → sub-category, no deeper. A category cannot be its own parent, and a category that has sub-categories must stay top-level. Filtering the admin product list by a top-level category also shows the products of its sub-categories.

---

## D-041 · Product status rules — Proposed (2026-12-16)

- New products always start as **Draft**. Status changes only through Publish / Move to Draft / Archive, never through the edit form.
- **Publish** needs at least one active variant and an active category. The page lists what is missing.
- A published product must keep at least one active variant. Deactivating or deleting the last one is refused.
- The first publish date is kept (re-publishing does not change it).

---

## D-042 · SKUs — Proposed (2026-12-16)

When the SKU is left empty it is made from product + grade + pack, e.g. `SODIUM-HYDROXIDE-LR-25KG`. If that SKU is taken, `-2` is added. Admin can type their own SKU (letters, numbers, `.`, `-`, `_`), which must be unique.

---

## D-043 · Delete, deactivate or archive — Proposed (2026-12-16)

- **Masters** (category, brand, manufacturer, grade, supplier, seller) can be deleted only when nothing uses them. Otherwise the answer says where they are used ("used by 3 products") and suggests **deactivating**. Inactive masters stay on existing records but cannot be chosen again.
- **Products** and **variants** that appear in order requests are never deleted: they are **archived** (products) or **deactivated** (variants).
- Price rules: "Confirmed price" needs a price above ₹0. "Request a Quote" never keeps a price. The minimum order must be a multiple of the quantity step. The date of the last price change is recorded.
- Only one supplier offer per variant can be "preferred".

---

## D-044 · Admin catalogue API shape — Proposed (2026-12-16)

All under `/api/v1/admin` (ADMIN only, checked once for the whole area). Every change to a product's parts (variants, offers, images, documents) returns the **whole product**, so the admin page updates in one step. These admin answers include private fields (source, seller, supplier offers, notes). The public catalogue (Phase 5) will use its own queries that never select them (rule 3).

---

## D-045 · Light admin sidebar — Agreed (2026-12-18)

**Why:** The owner did not like the dark sidebar colours.

**What:** The admin sidebar is now white with a thin border, like the rest of the Admin Panel. Group titles are small grey capitals. The current page has a light-blue background with blue text. "Sourcing (private)" shows a lock icon, and pages of later phases show a small "Soon" tag. The top bar is plain white. This replaces the "dark admin sidebar" part of D-036; the footer of the public site stays dark.

---

## D-046 · What the public catalogue shows — Agreed (2026-12-18)

- A product is visible only when it is **Published**, its category is active (and the parent category too, if any) and it has **at least one active variant**. Drafts, archived products and inactive variants are never shown. A hidden product's address shows "This product is not available".
- Public queries use a fixed **allow-list** of fields (`server/src/modules/storefront/storefront.service.js`). Source type, seller, suppliers, offers, purchase prices and internal notes are never read from the database for public pages, so they cannot leak (rule 3). A test fails if any of them appears in a public answer, and we proved the test catches it by adding a private field on purpose.
- A price is shown only when it is **confirmed**; otherwise "Request a Quote" (rule 4). Only documents marked public are listed.
- Manufacturer name and country are shown (public information on the label). The seller stays hidden (Q-1 answered by the owner: not shown publicly for now).
- Filter lists only offer choices that lead to at least one product (no dead ends). Empty categories are hidden on the home page.

---

## D-047 · Catalogue filters live in the web address — Agreed (2026-12-18)

Search, category, price, availability, grade, brand, sort and page are stored in the address, e.g. `/products?category=solvents&price=shown`. Customers can bookmark or share a filtered list, the Back button undoes a filter, and a reload keeps the choices. Each group is one choice at a time (radio buttons). Changing a filter does not jump to the top of the page. On phones, the filters open in a side panel.

---

## D-048 · No ordering on the product page yet — Replaced by D-049/D-051 in Phase 6 (2026-12-16)

Phase 5 shows products, packs, prices, minimum orders and documents only. The quantity picker, cart and "Send order request" come in Phase 6, where totals are calculated on the server (rule 6). Until then the product page has no order button rather than a button that does nothing.

---

## D-049 · The cart is saved in the customer's account — Agreed (2026-12-16)

**What:** Adding a pack to the cart needs a customer login (visitors see "Log in to order" and come back to the same product after logging in or registering). The cart is a database table (`CartItem`), so it is the same on phone and laptop and survives a logout. Adding the same pack twice adds the quantities. At most 50 lines per cart.

**Rules on the server:** quantity must respect the pack's minimum order and step (e.g. "minimum 2, in steps of 2"); a pack that was hidden or deactivated after it was added shows "No longer available" and blocks checkout until removed. Prices in the cart are always read fresh from the catalogue: the browser never sends a price or a total (rule 6).

**Admins** cannot have a cart: ordering is for customer accounts.

**Alternative considered:** a cart kept only in the browser (works without login, but lost between devices).

---

## D-050 · Address book, like Amazon (answers Q-2) — Agreed (2026-12-16)

**What:** Customers save up to 20 delivery addresses in **My account → Addresses** (name for the address, contact person, mobile, street, city, state, PIN code). One is the **default**; the database allows only one default per customer (a partial unique index). At checkout the customer picks one saved address or adds a new one without leaving the page.

**The order keeps its own copy** of the chosen address. Editing or deleting an address later never changes an order request that was already sent. Deleting the default address makes the oldest remaining address the default.

**Billing address:** not collected separately in Phase 1; the GSTIN from the profile is copied to the order and the team confirms invoice details on the call.

---

## D-051 · Sending an order request — Agreed (2026-12-18)

1. The customer must have a **confirmed email** (D-053) and a complete profile (company name and mobile).
2. Inside one database transaction the server: locks this customer's checkout (a second click cannot create a second order), reads the cart again, checks every line (still available, quantity rules), checks the address belongs to the customer, takes the next number `ORQ-YYYY-NNNNNN` (year in Indian time), copies product, pack, SKU, CAS, grade, brand and confirmed price into each order line, calculates line totals and the subtotal **on the server**, writes the first status "Pending" in the history and empties the cart.
3. Only **after** the order is saved are the emails queued (rule 5). If the email fails, the order still exists.
4. If the cart changed (a pack was removed or its rules changed), nothing is saved and the customer is sent back to the cart with a clear message.
5. "Request a Quote" packs can be in the same request; they have no price, and the subtotal says "Subtotal of priced items".
6. The seller and source type are copied into the order line privately (for the team in Phase 7) and never returned to the customer.

---

## D-052 · Email notifications are queued and logged — Agreed (2026-12-18)

Every email (order received, new order for the team, cancellation, email confirmation, password reset) gets a row in `NotificationLog` first, then is sent in the background with Nodemailer over SMTP. The row is marked **Sent** or **Failed** with the error text, so a failed email is visible and can be retried from the Admin Panel in Phase 7. A slow or broken mail server never slows down or breaks the customer's request.

- The customer email says clearly: "This is not a confirmed order yet."
- The team email goes to `ADMIN_NOTIFY_EMAIL` (comma-separated list) and includes the contact details, GSTIN, items with their internal source label, and the note. Pressing "Reply" answers the customer directly.
- Every email has a plain-text and an HTML version; customer text is escaped so it cannot inject HTML.
- Without SMTP settings the app still works; in development the email text is printed in the server terminal.

---

## D-053 · A confirmed email is required before sending an order request — Agreed (2026-12-16)

After registering, the customer gets an email with a confirmation link (valid 24 hours, one use). They can browse and fill the cart straight away, but "Send order request" stays disabled until the email is confirmed, with a notice offering "Send a new link" (at most once a minute). This proves we can reach the customer before the team spends time on the request. D-002 still holds: no admin approval.

Links contain a long random secret; only its **hash** is stored in `UserToken`, like the login tokens.

---

## D-054 · Forgot password — Agreed (2026-12-16)

"Forgot password?" on the login page asks for the email. The answer is always the same ("If an account exists for this email, we have sent a reset link") so nobody can find out which emails are registered. The link works **once, for 30 minutes**. Choosing a new password logs the account out on every device and also confirms the email (the link proves the inbox is theirs). Requests are rate limited (`RATE_LIMIT_EMAIL_MAX` per 15 minutes per IP) and at most one email a minute per account.

---

## D-055 · Customers can cancel only while Pending — Agreed (2026-12-16)

On the order request page a customer can cancel with an optional reason while the status is **Pending**. Once the team has confirmed it, the customer must contact the team. The server checks the status in the same statement that changes it, so a cancel and a team confirmation at the same moment cannot both win. The cancellation is added to the status history and the team gets an email.

---

## D-056 · WhatsApp click-to-chat — Agreed (2026-12-18)

The order request page has "Ask on WhatsApp", which opens WhatsApp with a ready message containing the order number. It is a plain link (`wa.me`), no WhatsApp API or account needed. The number is `VITE_WHATSAPP_NUMBER` in `client/.env`; if it is empty, the button is hidden. (It is a public number, so it is safe in browser code.)

---

## D-057 · Admins can set any order status, and every change is logged — Agreed (2026-12-18)

**What:** In **Admin → Order requests → Change status** the team can choose any status, forwards or backwards (owner's choice "free choice"). Each change is saved in the status history with the old and new status, who changed it, when, and an optional **note for the team** (never shown to the customer).

- **No email to the customer** on status changes (owner's choice). The customer sees the new status on their order page; the team phones or emails them as usual.
- When the new status is **Cancelled**, an optional **reason shown to the customer** can be added. Re-opening the request removes that reason from the customer's page (the history keeps it).
- **Two admins at once:** the change is only saved if the status is still the one the admin was looking at; otherwise they get "The status was changed in the meantime" and reload. Nobody's change is silently overwritten.
- No payment status in Phase 1 (owner's choice).

---

## D-058 · Admins enter and correct prices on an order request — Agreed (2026-12-18)

**What:** **Edit prices** on an order request lets the team type the agreed price per pack for "Request a Quote" lines, or correct a confirmed price. Leaving a price empty puts the line back to "Request a Quote".

- The browser shows a preview, but the **server recalculates** every line total, the subtotal and the "has quote items" flag (rule 6).
- Every change is stored in a new private table `OrderPriceChange` (line, old price, new price, who, when) and listed on the order page.
- The customer sees the current prices on their order page, never the change log.
- Prices of a **cancelled** request cannot be changed (change the status first). The order row is locked while saving, so two admins saving at once are applied one after the other.

---

## D-059 · Customer accounts in the Admin Panel — Agreed (2026-12-18)

Admins can search customers (company, name, email, mobile, GSTIN), see their details, address book and requests, and **block / unblock** an account (with a confirm dialog). Blocking logs the customer out on every device at once (every request checks the account, and all sessions are revoked); their order requests stay. Admins cannot edit a customer's details (the customer owns them) and never see passwords. Admin accounts are not listed and cannot be blocked from here.

---

## D-060 · Notification log and "Send again" — Agreed (2026-12-18)

**Admin → Notification log** lists every email the website tried to send, with the result (Sent / Failed / Sending), number of attempts and the error. A **failed order email** can be sent again: it is rebuilt from the saved order, and the row is claimed first so two clicks cannot send it twice. Account emails (confirm email, reset password) cannot be re-sent, because their one-time link is never stored; the customer simply asks for a new link. A team email saved before `ADMIN_NOTIFY_EMAIL` was set goes to the team addresses when re-sent.

---

## D-061 · Admin dashboard — Agreed (2026-12-18)

The dashboard shows what needs attention first: **pending requests**, **requests that need prices**, **priced value of the last 30 days** (cancelled excluded; "Request a Quote" lines are not counted because they have no price) and **failed emails**. Below: a chart of requests per day for 30 days (Indian days), the oldest pending requests, the most requested products of the last 90 days, requests by status, and customer and catalogue counts. Every number is read from the database when the page opens (rule 9); each tile links to the filtered list behind it. The chart has a hidden table with the same numbers for screen readers.

---

## D-062 · One "Site content" settings page for brand, contact details and home page — Accepted (approved 18-12-2026)

**What:** **Admin → Site content** holds everything about the business that customers see: **brand name**, tagline, **logo**, phone, WhatsApp number, email, address, map link, opening hours, GSTIN, social links (Instagram, Facebook, LinkedIn, YouTube, X), the **announcement bar**, the home page **hero title, text and photo**, and up to 6 **"Why choose us" cards** (icon + title + text).

- The brand name is **one setting**: header, footer, browser tabs and every email use it. The owner can decide the final name at the end and change it in one place (owner's direction). Until it loads, `VITE_SITE_NAME` is used as a fallback.
- The WhatsApp number now comes from this setting; `VITE_WHATSAPP_NUMBER` is only a fallback.
- **Nothing is invented:** empty fields are hidden. Until the team writes its own "Why choose us" cards, the home page shows true statements about how ordering works. Until a hero photo is uploaded, a decorative panel is shown (no stock photos).
- Stored in a single-row table `SiteSettings` (database check: only row id 1). The public API returns an allow-list of fields (never file ids or who edited).

---

## D-063 · Information pages: About us and policies — Accepted (approved 18-12-2026)

Five fixed pages: **About us** (`/about`), **Privacy policy**, **Returns and refunds**, **Terms and conditions**, **Shipping and delivery**. The team writes them in Admin → Site content and ticks **Show on the website**. Hidden pages answer "not available yet"; a page cannot be published empty. Published pages appear in the footer (About us also in the main menu). The website does **not** write legal text: the owner should get it from their adviser.

**Formatting (also for the blog):** simple marks typed in the text box (`## heading`, `- list`, `1. list`, `**bold**`, `*italic*`, `[link](https://…)`, `> quote`) with a **Preview** button. The website turns them into page elements itself: HTML typed in the text is shown as plain text and never runs, and only `https://`, `mailto:`, `tel:` and same-site links become links. No new library was needed.

---

## D-064 · Blog — Accepted (approved 18-12-2026)

Admins write posts (title, web address, summary, tags, cover photo, text) in **Admin → Blog**. A post is saved as a **draft** first; **Publish** and **Move to drafts** are separate buttons. The first publish date is kept (re-publishing does not move a post to the top). Customers see published posts only, at `/blog` (newest first, filter by tag) and `/blog/<web address>`; the home page shows the latest 3. Renaming a post keeps its web address so shared links keep working. Deleting asks for confirmation and also deletes the cover photo.

---

## D-065 · Enquiries: Contact page and "Ask about this product" — Accepted (approved 18-12-2026)

**What:** Visitors (no login needed) can send a message from the **Contact page** or with **Ask about this product** on a product page. Logged-in customers get their details filled in.

- Same safety rule as order requests (rule 5): the enquiry is **saved first**, then one email goes to the team (`ADMIN_NOTIFY_EMAIL`, "Reply" answers the sender) and a confirmation to the sender. If an email fails, the enquiry is still in the Admin Panel and the email can be **sent again** from the notification log or the enquiry page.
- The product name is copied into the enquiry, so it stays readable if the product is later renamed or removed. Only published products can be asked about.
- **Spam protection:** a hidden trap field (people never see it; robots that fill it get a normal "sent" answer but nothing is saved) and a limit of `RATE_LIMIT_ENQUIRY_MAX` messages per network per hour (default 10).
- **Admin → Enquiries:** list with status (New / In progress / Closed) and search, detail page with the message, reply by email / call / WhatsApp buttons, and private team notes. The dashboard shows the number of new enquiries.

---

## D-066 · Storefront look: warm, premium, still simple — Accepted (approved 18-12-2026)

Following the owner's reference site (a fragrance-supply business) and "the UI should look professional so customers come": the **public website** now uses a deep evergreen + warm gold palette on ivory, an elegant serif for headings (Playfair Display, bundled with the site, no Google calls), an arch-shaped hero photo, photo tiles for categories, a dark "Why choose us" band, a contact band and a richer footer. The **Admin Panel keeps its blue look** (already approved).

How: the storefront switches the same design-system colour names to the new values (`theme-store` in `index.css`), so every shared component follows automatically and the design rules stay the same. Every text/background pair was checked for WCAG AA contrast, and axe found 0 issues at 360/768/1024/1280 px.

## D-067 · Cart panel, policies in the main menu, "Last updated" date — Accepted (approved 18-12-2026)

Owner's request: customers could not see where their selected products and the total were, and Privacy Policy and Return & Refund Policy must be in the menu with the last update date on top.

- **Slide-out cart.** A bag button in the header opens a panel on the right with every item (packs × price, line total or "Request a Quote"), the server-calculated subtotal and Checkout / View cart / Keep shopping. It also opens right after "Add". Visitors see the bag too; it asks them to log in first (the cart is saved in the account, D-049). Admins do not see it. The full cart page stays for changing quantities.
- **Menu.** Products, Blog, About us (once published), Contact, Privacy Policy, Return & Refund Policy. The two policies are always in the menu; until Admin publishes them the page politely says "not available yet". The inline menu shows from 1024 px; smaller screens use the menu drawer. The footer lists the policies only under "Information" (once published).
- **"Last updated".** A new `contentUpdatedAt` date moves only when the page **text** changes, not when the title is edited or the page is published again, so the date visitors see means "the policy changed then". Existing pages took their last save date; the two policy titles were renamed only if they still had the old default.

## D-068 · In production the Node server also serves the website — Accepted (owner, 18-12-2026)

The built website (`client/dist`) is served by the same Express server as the API. Reasons: WhatsApp, Facebook and LinkedIn do not run JavaScript when they build a link preview, so the server must put each product's and article's name, description and photo into the page before sending it; the sitemap and robots.txt live at the main web address; one app to run and deploy. The API stays under `/api/v1`. In development nothing changes: Vite on 5173 with its proxy. This decides packaging only; no AWS resources are planned or created (that waits for the owner, Phase 10).

## D-069 · Opening the website shows the products; the business page is "Home" — Accepted (owner, 19-12-2026); opening page changed by D-073

Like shopping websites (e.g. Myntra), visitors come for the products, so opening the website (`/`) goes straight to the product list (`/products`). The business page (hero, categories, featured products, about, blog teaser) moves to `/home`, reached with the new first menu link "Home". In production the server answers `/` with a temporary redirect (302) to `/products` (keeps the address bar honest and lets the choice change later without browsers remembering it); the sitemap lists `/home` instead of `/`. Breadcrumbs "Home" and "Back to home" buttons open `/home`; the logo, "Back to website" and logging out open the products. The cart bag is now also shown to an admin (it explains that ordering needs a customer account) and while the login is being checked, so the header never "loses" it.

## D-070 · Category form: name, formatted description, parent, publication status — Accepted (owner, 20-12-2026)

The Add / Edit category form now has exactly: **Category name**, **Category description** (a Word-style editor: font, size, bold, italic, underline, strikethrough, bullet and numbered lists, alignment, undo / redo, clear formatting), **Parent category** and **Publication status** (Published / Unpublished = the existing `isActive`). Removed from the form: the image, the web address (made from the name, kept when the name changes, so links keep working) and the sort order (categories are listed A–Z). Editor: TipTap 3 (new client packages `@tiptap/*`). The description is stored as HTML and cleaned by the server on every save and every read (`sanitize-html`, new server package; `server/src/lib/richText.js`): only the editor's own formatting and the fonts / sizes in `shared/src/constants/richText.js` survive, so nothing pasted can run as code on the website. Old plain-text descriptions are shown as paragraphs. Impact: the home page category tiles show a brand-coloured tile with an icon instead of a photo; category images already uploaded stay stored (database columns kept, no data deleted) and their file is removed from Cloudinary when that category is deleted. Blog posts and information pages keep their simple text marks (RichText.jsx); the new HTML is shown with FormattedHtml.jsx.

## D-071 · "Show on home page" for categories — Accepted (owner, 20-12-2026)

New tick box on the category form (`Category.showOnHome`, default ticked; existing categories were set to ticked, so the home page did not change). The home page's "Browse by category" shows main categories that are published, have products and are ticked (up to 8, A–Z). Unticked categories stay in the product filters and on the website; only the home tile is hidden. The admin category list has a "Home page" column (Shown / Hidden; "—" for sub-categories, which never have a tile).

**Addition (owner, 20-12-2026):** the editor also has **Font colour** (8 colours, each readable on white at WCAG AA 4.5:1 or more) and **Highlight colour** (6 light colours), chosen from small palettes; "Automatic" / "No highlight" remove them. The server keeps only these palette colours (written as #hex or rgb).

## D-072 · "Pages & policies" section with the Word-style editor — Accepted (approved 20-12-2026)

The owner asked for admin control of the website's Privacy Policy and Return & Refund Policy text. New admin menu item **Content → Pages & policies** (`/admin/pages`) lists the five information pages (About us, Privacy Policy, Return & Refund Policy, Terms and conditions, Shipping and delivery) with status and "Last updated" date. **Edit** opens a full page (`/admin/pages/<web address>`, e.g. `/admin/pages/privacy-policy`) with **Page title**, **Publication status** (Published / Unpublished) and **Page text** in the same editor as categories (D-070, D-071), plus three tools only pages need: **Paragraph style** (Normal text / Heading / Subheading), **Quote** and **Link** (web address, email, phone number or a page of this site such as `/products`; `javascript:` and other unsafe links are refused in the editor and removed by the server).

- Text is stored as HTML and cleaned by the server on every save and every read (`cleanPageHtml` in `server/src/lib/richText.js`). Outside links open in a new tab with `rel="noopener noreferrer nofollow"`; links inside the site open without reloading the website.
- Pages written earlier with the old text marks (`## heading`, `**bold**`, `- list`, `[text](link)`) are converted to the new formatting automatically when read; nothing is lost and no data migration is needed.
- "Last updated" keeps its rule (D-067): it moves only when the page **text** (including its formatting) changes.
- Impact: the "Information pages" box in Admin → Site content is replaced by a short pointer to the new section; its old file `client/src/pages/admin/site/InfoPagesCard.jsx` was deleted with the owner's approval. Blog posts keep the simple text marks for now.

## D-073 · Opening the website shows the home page — Accepted (owner, 31-12-2026)

Replaces the opening-page part of D-069. Opening the website (`/`) now goes to the home page (`/home`) instead of the product list, in development (client router) and in production (the server's temporary 302 redirect). The logo, "Back to website" and logging out use `/`, so they open the home page too. The product list stays at `/products`. The rest of D-069 (menu, sitemap, cart bag) is unchanged.

## D-074 · Design improvements: buy box, header search, shorter phone pages — Accepted (owner, 31-12-2026)

- **Product page:** the price box at the top has the pack choice (buttons; a list when there are more than 6 packs), price, minimum order, availability, quantity and **Add to cart**. Packs without a confirmed price show "Request a Quote". The full pack table stays below.
- **Header search:** a search button on every website page opens a search row (name or CAS number) that leads to the product list.
- **Home page on phones:** shorter (compact rows instead of large cards, category tiles two per row, less empty space). A hero photo uploaded in the admin panel now shows on phones and tablets too; the drawn picture stays desktop-only.
- **Order progress:** only reached steps have a tick; later steps show their number.
- **Headings:** every page title on the website uses the display font (rule for `h1` in `.theme-store`); the admin panel is unchanged.
- **Buttons next to a form field** use the new size `field` (44 px, the same height as the field).
- **Admin:** on the order page, source and seller are under the product name, so all amounts fit at 1280 px. On phones, list filters are behind a "Filters" button that shows how many are in use.

## D-075 · Policies only in the footer, phone order bar, layouts for few items — Accepted (owner, 31-12-2026)

- **Main menu:** Privacy Policy and Return & Refund Policy are no longer in the menu; published policies are in the footer under "Information" (changes the menu part of D-067). An unpublished policy is not linked anywhere; its address still shows "not available yet".
- **Product page on phones and tablets:** while the order button of the price box is off the screen, a bar at the bottom shows the chosen pack, its price per pack and the button (visitors: "Log in to order"). It stops above the footer. It never shows a calculated total (the server calculates totals).
- **Product page from 1024 px:** CAS number, formula and other facts are under the photo.
- **Products page on phones:** smaller title, no introduction text, search box and button on one line, so products start higher.
- **Few items:** 1 or 2 products are wide cards (photo beside the text); 1 to 3 categories are wider tiles; on the home page a single article is a wide card. With more items the normal grid returns by itself.
- **Messages (toasts):** at most 2 at once; the oldest message goes first, errors are kept as long as possible.
- **Admin → Products below 1024 px:** cards instead of a wide table (`renderCard` of `DataTable`; other lists can use it too).

## D-076 · Customer fixes: ask for a product, out of stock, honest email messages, order again, change password — Accepted (owner, 01-01-2027)

- **Ask us for this product:** when a search finds nothing, a button opens the enquiry form (D-065) with the searched words already in the message.
- **Out of stock:** a pack with availability "Out of stock" cannot be added to the cart or sent in an order request (the server refuses it: `OUT_OF_STOCK`). The product page explains this and points to "Ask about this product"; the price box starts with a pack that can be ordered. A pack that goes out of stock while it is in a cart is marked there and must be removed before checkout. "Available on request" packs can still be ordered.
- **Email messages say what really happened:** the order page says "We emailed a copy" only when the email was sent (`confirmationEmail` in the customer's order: PENDING, SENT or FAILED). "Send a new link" waits for the email and shows an error when it cannot be sent. "Forgot password" says so when email is not set up, with the same answer for every address, so it still does not show which emails have an account (D-054). The enquiry form promises a copy only when email is set up.
- **Order again:** a button on every order request puts its packs back in the cart at today's price (`POST /orders/:orderNumber/reorder`). Nothing is sent. Packs that cannot be ordered now are listed with the reason; quantities go up to today's minimum order; a larger quantity already in the cart is kept.
- **Change password:** on My account, for customers and admins; the current password is needed. This device stays logged in, every other session ends and unused reset links stop working. (Another device can keep reading for at most 15 minutes, until its short access token ends, as after a reset.)
