# Database Design (Phase 1)

PostgreSQL + Prisma. The schema lives in [server/prisma/schema.prisma](../server/prisma/schema.prisma); the first migration is `server/prisma/migrations/20261215192926_init_schema/`.

## 1. The big picture

```mermaid
erDiagram
    User ||--o| CustomerProfile : "has (customers only)"
    User ||--o{ Address : "saves"
    User ||--o{ RefreshToken : "logs in with"
    User ||--o{ Order : "submits"

    Category ||--o{ Category : "parent of"
    Category ||--o{ Product : "contains"
    Brand ||--o{ Product : "labels"
    Manufacturer ||--o{ Brand : "owns"
    Manufacturer ||--o{ Product : "makes"
    Seller ||--o{ Product : "fulfils (private)"

    Product ||--o{ ProductVariant : "sold as"
    Product ||--o{ ProductImage : "shown with"
    Product ||--o{ ProductDocument : "SDS / TDS / COA"
    Product ||--o{ ProductSpecification : "described by"
    Grade ||--o{ ProductVariant : "grade of"

    Supplier ||--o{ SupplierOffer : "offers (private)"
    ProductVariant ||--o{ SupplierOffer : "bought via (private)"

    Order ||--|{ OrderItem : "contains"
    Order ||--o{ OrderStatusHistory : "tracked by"
    Order ||--o{ NotificationLog : "notified via"
    ProductVariant |o--o{ OrderItem : "snapshot of"
```

**How to read it:** a product (e.g. _Sodium Hydroxide_) belongs to one category and can have a brand and a manufacturer. It is sold as **variants**; each variant is one _grade_ + one _pack size_, for example "AR grade, 25 kg HDPE bag". The customer's order request copies the variant details into **order items**, so the order never changes later, even if the product is edited or removed.

## 2. Tables in plain language

| Table                                                     | What it holds                                                                                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **User**                                                  | Everyone who logs in. `role` is ADMIN or CUSTOMER. `isActive = false` blocks login. Email is always lower-case (database check). `emailVerifiedAt` = when the email was confirmed (D-053). |
| **CustomerProfile**                                       | A customer's company name and optional GSTIN.                                                                                                                                              |
| **Address**                                               | A customer's address book (up to 20, exactly one default: partial unique index, D-050).                                                                                                    |
| **RefreshToken**                                          | One row per login session for the JWT refresh flow (D-001). Only a **hash** of the token is stored.                                                                                        |
| **UserToken**                                             | 🔒 One-time email links: email confirmation (24 h) and password reset (30 min). Only a **hash** is stored; `usedAt` makes it single-use (D-053, D-054).                                    |
| **CartItem**                                              | A customer's saved cart: one row per pack (variant) with the number of packs. No price is stored: it is read fresh (D-049).                                                                |
| **Category**                                              | Catalogue categories, nestable (parent → children).                                                                                                                                        |
| **Brand**                                                 | Trade name printed on the product. Public.                                                                                                                                                 |
| **Manufacturer**                                          | Who actually makes the chemical. Public (name, country).                                                                                                                                   |
| **Supplier**                                              | 🔒 Who **we** buy from: contacts, GSTIN, agreements. Never public.                                                                                                                         |
| **Seller**                                                | 🔒 Who fulfils/invoices the order (us or a partner). Private (Q-1 answered: not shown publicly for now).                                                                                   |
| **Grade**                                                 | Admin-managed list of grades (LR, AR, Technical…), used for filters.                                                                                                                       |
| **Product**                                               | The chemical: name, CAS number, formula, descriptions. Plus 🔒 `sourceType` and 🔒 `internalNotes`.                                                                                        |
| **ProductVariant**                                        | Grade + pack size, SKU, price status, price, MOQ, order step, availability.                                                                                                                |
| **SupplierOffer**                                         | 🔒 Purchase price, lead time and terms from each supplier, per variant.                                                                                                                    |
| **ProductImage / ProductDocument / ProductSpecification** | Photos, SDS/TDS/COA PDFs and spec rows. All entered by Admin; nothing is invented.                                                                                                         |
| **OrderCounter**                                          | Makes readable order numbers like `ORQ-2026-000123`.                                                                                                                                       |
| **Order**                                                 | One order **request**: snapshot of customer + delivery address, server-calculated subtotal, status.                                                                                        |
| **OrderItem**                                             | One line: snapshot of product/variant, quantity in packs, price (or "on request").                                                                                                         |
| **OrderStatusHistory**                                    | Every status change: from → to, who, when, why.                                                                                                                                            |
| **OrderPriceChange**                                      | 🔒 Every price an admin entered or changed on an order line: old → new, who, when (Phase 7, D-058).                                                                                        |
| **NotificationLog**                                       | Every email/WhatsApp attempt: SENT or FAILED, error, retries. Linked to an order or (Phase 8) an enquiry.                                                                                  |
| **SiteSettings**                                          | One row: brand name, logo, contact details, social links, home page text/photo, "Why choose us" cards (Phase 8, D-062).                                                                    |
| **ContentPage**                                           | The five information pages (About us + 4 policies): title, text, shown or hidden (D-063).                                                                                                  |
| **BlogPost**                                              | Blog articles: draft or published, first publish date, tags, cover photo, author (D-064).                                                                                                  |
| **Enquiry**                                               | Messages from the Contact page and product pages, with a copy of the product name, status and 🔒 team notes (D-065).                                                                       |

## 3. How the business rules are enforced

| Rule                                     | Where it is enforced                                                                                                                                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. One public catalogue                  | `sourceType` is a hidden product field, not a separate table. Public queries simply ignore it.                                                                                                              |
| 2. Roles kept separate                   | `Brand`, `Manufacturer`, `Supplier` and `Seller` are four different tables. The same real company can appear in several of them.                                                                            |
| 3. No private data in public APIs        | Private fields are marked 🔒 below. From Phase 4 every public endpoint uses an explicit **allow-list** (`select`) of public fields; Phase 9 adds an automated leak test.                                    |
| 4. Never invent data / "Request a Quote" | Every chemical/spec field is optional and Admin-entered. A **database check** refuses a `CONFIRMED` price without a positive amount.                                                                        |
| 5. Save before notifying                 | `Order` is saved first. Each notification is a separate `NotificationLog` row, so a failed email never removes the order.                                                                                   |
| 6. Snapshots, server totals              | `OrderItem` copies name, SKU, grade, pack and price. A **database check** requires `CONFIRMED` lines to carry a price and `ON_REQUEST` lines to carry none. Totals are calculated in the service (Phase 6). |
| 7. Fixed statuses                        | `OrderStatus` enum: exactly PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED. No payment fields yet.                                                                                           |
| 9. Nothing hardcoded                     | The seed creates **only** the first admin user. All catalogue data comes from the Admin Panel.                                                                                                              |
| 11. INR                                  | Money is `Decimal(12,2)` in rupees. Never `Float`, which cannot store ₹0.10 exactly.                                                                                                                        |

## 4. Public vs private fields (rule 3)

🔒 = must **never** be returned by a public (customer/visitor) endpoint. Admin endpoints may return them.

| Table              | 🔒 Private fields                                               |
| ------------------ | --------------------------------------------------------------- |
| Product            | `sourceType`, `internalNotes`, `sellerId`, `seller`             |
| ProductVariant     | `supplierOffers` (and everything inside)                        |
| Supplier           | **the whole table**                                             |
| SupplierOffer      | **the whole table** (`purchasePrice`, `notes`, …)               |
| Seller             | **the whole table** (Q-1: hidden for now)                       |
| ProductDocument    | rows with `isPublic = false`                                    |
| Order              | `internalNotes` (the customer sees their own order without it)  |
| OrderItem          | `sourceType`, `sellerId`                                        |
| User               | `passwordHash` (never returned anywhere, not even to Admin)     |
| RefreshToken       | **the whole table**                                             |
| UserToken          | **the whole table**                                             |
| NotificationLog    | **the whole table** (Admin only, Phase 7)                       |
| OrderPriceChange   | **the whole table**                                             |
| OrderStatusHistory | `note`, `changedBy` (the customer sees only status + date)      |
| SiteSettings       | `logoPublicId`, `heroImagePublicId`, `updatedById`              |
| ContentPage        | rows with `isPublished = false`                                 |
| BlogPost           | drafts, `coverImagePublicId`, `authorId`                        |
| Enquiry            | **the whole table** (Admin only; the sender gets an email copy) |

## 5. Database safety checks (added by hand to the migration)

Prisma cannot express these, so they are written in SQL at the end of the migration. They protect the data even if a code bug tries to save something invalid. All were tested; see the checklist.

| Check                                                          | Blocks                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------- |
| `User_email_lowercase_chk`                                     | `Admin@X.com` stored with capitals (duplicate accounts) |
| `Category_not_own_parent_chk`                                  | a category being its own parent                         |
| `ProductVariant_pack_size_positive_chk`                        | pack size 0 or negative                                 |
| `ProductVariant_min_order_qty_chk`, `…_order_qty_step_chk`     | MOQ or step below 1                                     |
| `ProductVariant_confirmed_price_required_chk`                  | a "confirmed" price that is empty or ₹0                 |
| `ProductVariant_price_non_negative_chk`, `SupplierOffer_*_chk` | negative prices or lead times                           |
| `Order_subtotal_non_negative_chk`                              | negative totals                                         |
| `OrderItem_quantity_positive_chk`, `…_pack_size_positive_chk`  | 0 packs                                                 |
| `OrderItem_price_matches_status_chk`                           | priced "quote" lines, or unpriced "confirmed" lines     |
| `NotificationLog_attempts_chk`                                 | negative retry counts                                   |
| `CartItem_quantity_positive_chk`                               | 0 or negative packs in the cart (Phase 6)               |
| `OrderCounter_last_value_chk`                                  | a negative order counter (Phase 6)                      |
| `Address_one_default_per_user_key` (partial unique index)      | two default addresses for one customer (Phase 6)        |
| `OrderPriceChange_prices_positive_chk`                         | a logged price of ₹0 or less (Phase 7)                  |
| `SiteSettings_single_row_chk`                                  | a second settings row (Phase 8)                         |
| `BlogPost_published_date_chk`                                  | a published post without a publish date (Phase 8)       |
| `Enquiry_email_lowercase_chk`                                  | sender emails stored with capitals (Phase 8)            |

## 6. Deleting things

- Catalogue masters (category, brand, manufacturer, grade, supplier, seller) **cannot be deleted while products use them** (`Restrict`). Admin deactivates them instead (`isActive = false`).
- Products used in orders are **archived**, not deleted. If a product is ever deleted, old order items keep their snapshot (`productId` becomes empty).
- Deleting a product deletes its own variants, images, documents and specs (`Cascade`). Their Cloudinary files are deleted by the service right after (D-038). Products that appear in order requests are never deleted, only archived (D-043).

## 7. Open questions

- ~~Q-1 Seller visibility~~ **Answered (Phase 6):** the seller is **not shown publicly** for now. It stays private in the product and is copied privately into each order line for the team.
- ~~Q-2 Billing address~~ **Answered (Phase 6):** an Amazon-style **address book**. The customer saves addresses and selects one at checkout; the order keeps a copy (D-050). No separate billing address in Phase 1.
- **Q-3 Blog and enquiries:** their tables are added in Phase 8 with their own migration, so we don't design them before their requirements are clear.
