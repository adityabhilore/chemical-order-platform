# Project Brief: B2B Chemical Marketplace

> Source of truth for scope, stack and business rules. Changes to this file need the project owner's approval.

## Project

A production-quality B2B Chemical Marketplace. Business customers browse one combined catalogue of chemicals, choose variants and quantities, and submit **order requests** (no online payment in Phase 1). Our team then contacts the customer and, for partner-sourced products, coordinates with the partner company. Admins manage everything from one Admin Panel. Partner companies have no accounts in Phase 1.

## Build strategy

- Build the complete application end to end on the local machine first: frontend, backend, database, Cloudinary and email.
- Deploy to AWS **only** after the application is finished and tested, and only when the project owner says so. Until then, do not plan, create or configure AWS resources.
- Keep the code deployment-ready: all config in environment variables, no hardcoded URLs, production-safe defaults.

## Fixed stack (do not change without approval)

| Layer    | Technology                                                                                           |
| -------- | ---------------------------------------------------------------------------------------------------- |
| Frontend | React + Vite (JavaScript), Tailwind CSS, React Router, React Hook Form, Zod, Recharts, lucide-react  |
| Backend  | Node.js + Express, REST API, modular (routes, controllers, services, validation schemas, middleware) |
| Database | PostgreSQL + Prisma ORM with migrations                                                              |
| Auth     | bcrypt, httpOnly secure cookies, JWT + refresh tokens, roles ADMIN and CUSTOMER                      |
| Files    | Cloudinary (product and blog images, SDS/TDS PDFs)                                                   |
| Email    | Nodemailer (SMTP). WhatsApp click-to-chat link now; WhatsApp Business API later                      |
| Tools    | VS Code, Git/GitHub, Postman                                                                         |

## Business rules

1. Each product has an internal source type: `OUR_COMPANY` or `OTHER_COMPANY`. Publicly there is ONE combined catalogue. Never split it into "Our Products" and "Other Products".
2. Keep these roles separate in the database: Product, Brand, Manufacturer, Supplier/Source, Seller/Fulfilment company. They may be the same company but are never interchangeable.
3. Never expose supplier details, internal purchase prices, internal notes, source type or private agreements in any public API.
4. Never invent product data, specifications, prices, stock, certifications or safety claims. If a price is not confirmed, show "Request a Quote".
5. An order request is NOT a confirmed order. Save it in the database BEFORE sending notifications. If a notification fails, the order must still exist and be visible to Admin.
6. OrderItem stores a snapshot of product and variant data. Never trust totals sent by the frontend.
7. Order statuses: `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`. No "Success" status. Payment status (future) is separate.
8. No payment gateway and no supplier logins in Phase 1.
9. No hardcoded products, categories, brands or dashboard numbers. Everything comes from the API and database.
10. Never commit secrets. Use `.env` and `.env.example`.
11. Currency is INR (₹) and dates use the Indian format unless the owner says otherwise.

## UI quality standard (every screen)

- Premium, trustworthy B2B industrial look: clean, modern, generous white space, strong grid, subtle shadows, crisp borders. Never a student project or default template.
- Use ONLY the shared design system (tokens and reusable components from the UI phase). No one-off styling, no inline colours.
- Every list or data screen has loading (skeleton), empty and error states. Every form has inline validation, a loading/disabled submit button, and a success or error toast.
- Responsive at 360, 768, 1024 and 1280 px. Admin tables stay usable on mobile (horizontal scroll or card layout).
- Accessible: labels on all inputs, visible focus rings, keyboard navigation, AA colour contrast, alt text on images.
- Images use fixed aspect ratios, lazy loading and a neutral fallback. No lorem ipsum or fake data in the final product.
- Destructive actions always use a confirmation dialog. Icons come from lucide-react only.

## Way of working

- Work phase by phase. Never generate the whole app at once.
- Explain decisions in simple language.
- For each module: list files created or modified, give complete code, then setup commands, env variables and exact test steps.
- Never claim code is tested unless it was actually run.
- Never overwrite existing files or remove functionality without explaining the impact first.
- If something is ambiguous, give alternatives and ask before assuming.
- At the end of every phase: update [CHECKLIST.md](CHECKLIST.md) (done / pending / blocked) and wait for approval.
