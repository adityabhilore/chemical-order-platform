# Design System (clean professional, D-036)

Every screen is built **only** from these tokens and components (brief: "use ONLY the shared design system"). Open **http://localhost:5173/dev/ui** while `npm run dev` is running to see the components live.

## 1. Look and feel

**Clean and professional**:

- White pages, one brand blue, cool greys, and clear type (**Geist**).
- Solid buttons, thin borders, small shadows, and generous spacing.
- Dark "ink" only for the footer and the admin sidebar.
- Motion is minimal (menus, dialogs, toasts) and switches off for "reduce motion" users.
- No decorative effects that compete with the content.

## 2. Tokens (defined in `client/src/index.css`)

Tailwind's built-in colour palette is **removed**. Only the colours below exist, and `npm run lint` fails on anything else.

| Token                                              | Use it for                                                                                                |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `primary-50 … 950` (blue)                          | Brand: buttons (`600`, hover `700`), links (`700`), active states, CTA band (`700`), auth panel (`800`)   |
| `accent-50 … 950` (teal)                           | Sparing highlights; text on white must be `700`+                                                          |
| `ink-950`                                          | Footer and admin sidebar. Text on ink: `white`, `neutral-300`, `neutral-400`                              |
| `neutral-25 … 950`                                 | Text (`950` headings, `900` body, `600` muted), borders (`200` cards, `450` form fields), surfaces (`50`) |
| `success-*`, `warning-*`, `danger-*`               | **Meaning only** (statuses, errors)                                                                       |
| `font-sans` / `font-mono`                          | Geist Variable / JetBrains Mono Variable (bundled)                                                        |
| `shadow-xs … xl`                                   | Subtle depth                                                                                              |
| `animate-toast-in, fade-in, pop-in, slide-in-left` | The only animations                                                                                       |

### Contrast (WCAG AA), checked with a script against the real token values

| Pair                                                 | Ratio       | Needed |
| ---------------------------------------------------- | ----------- | ------ |
| Body text `neutral-900` on white                     | 17.85       | 4.5    |
| Muted text `neutral-600` on white / on `neutral-50`  | 7.58 / 7.18 | 4.5    |
| Placeholder / small labels `neutral-500` on white    | 4.76        | 4.5    |
| White on `primary-600` (main button)                 | 5.82        | 4.5    |
| White on `primary-700` / on `accent-700` (gradients) | 7.72 / 5.63 | 4.5    |
| `primary-700` on `primary-50` (active nav pill)      | 6.99        | 4.5    |
| `primary-600` link text on white                     | 5.82        | 4.5    |
| `accent-700` text on white                           | 5.63        | 4.5    |
| White on `danger-700` button                         | 6.47        | 4.5    |
| Form-field border `neutral-450` on white             | 3.37        | 3.0    |
| Focus outline `primary-500` on white                 | 4.50        | 3.0    |

On ink (footer, admin sidebar): `white` 20.25 · `neutral-300` 13.64 · `neutral-400` 7.90. White on `primary-800` (auth panel) 9.62.

**Not allowed:** white text on `accent-600` (3.74, fails). Gradients behind white text only use stops `primary-600` or darker and `accent-700` or darker (the call-to-action band and the login brand panel: `primary-700 → primary-600 → accent-700`).

## 3. Components (`client/src/components/`)

| Component                                                     | Notes                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`, `ButtonLink`                                        | Variants `primary, accent, secondary, ghost, danger, inverse, outline-inverse, link`; sizes `sm, md, field, lg` (`field` = same height as a form field); `loading` shows a spinner **and disables** the button (no double submits); `leftIcon` / `rightIcon` take a lucide icon |
| `IconButton`                                                  | Icon-only; `label` is **required** (read by screen readers)                                                                                                                                                                                                                     |
| `TextField`, `TextAreaField`, `SelectField`, `CheckboxField`  | Label, `required` (\*), `optional`, `hint`, `error`. Errors are linked to the input with `aria-describedby` and `aria-invalid`. Use with React Hook Form: `{...register('email')}`                                                                                              |
| `Card`, `CardHeader`, `CardBody`, `CardFooter`                | The basic panel                                                                                                                                                                                                                                                                 |
| `Badge`                                                       | Tones `neutral, primary, accent, success, warning, danger`, optional `dot`                                                                                                                                                                                                      |
| `OrderStatusBadge`, `AvailabilityBadge`, `ProductStatusBadge` | The **only** way to show these statuses, so colours match on every screen                                                                                                                                                                                                       |
| `Price`                                                       | Confirmed price in ₹, or **"Request a Quote"** (business rule 4)                                                                                                                                                                                                                |
| `DataTable`                                                   | Columns config + built-in **skeleton**, **empty** and **error** states. Scrolls sideways inside its box on phones and can be scrolled with the keyboard; with `renderCard`, rows are cards below 1024 px                                                                        |
| `Pagination`                                                  | "Showing 21–40 of 134", Previous / Next                                                                                                                                                                                                                                         |
| `Skeleton`, `SkeletonText`, `LoadingRegion`                   | Loading placeholders; `LoadingRegion` announces "Loading…" to screen readers                                                                                                                                                                                                    |
| `EmptyState`, `ErrorState`                                    | `titleAs` sets the heading level that fits the page                                                                                                                                                                                                                             |
| `Alert`                                                       | Inline message: `info, success, warning, danger`                                                                                                                                                                                                                                |
| `Modal`                                                       | Native `<dialog>`: focus trapped, Esc closes, background inert, focus returns afterwards                                                                                                                                                                                        |
| `useConfirm()`                                                | **Required before every destructive action.** Focus starts on Cancel. With `onConfirm` it shows a spinner and keeps the dialog open with the error if the action fails                                                                                                          |
| `useToast()`                                                  | `toast.success / error / info`. Errors stay 8 s, others 5 s                                                                                                                                                                                                                     |
| `PageHeader`, `Breadcrumbs`                                   | Every page has exactly one `<h1>` via `PageHeader`                                                                                                                                                                                                                              |
| `Container`                                                   | Page grid: max 1280 px, responsive side padding                                                                                                                                                                                                                                 |
| `Avatar`                                                      | Round initials badge (decorative: the name is always shown next to it). Sizes `sm, md, lg, xl`                                                                                                                                                                                  |
| `PasswordField`                                               | Password input with a Show/Hide button (`aria-pressed`)                                                                                                                                                                                                                         |
| `UserMenu`                                                    | Account dropdown (header and admin top bar): Esc / click outside / tabbing away closes it, focus returns to the button                                                                                                                                                          |
| `useScrolled()`                                               | `true` once the page is scrolled; the public header uses it to turn from transparent to frosted glass with a shadow                                                                                                                                                             |
| `Logo`                                                        | Text wordmark until the real logo exists; change only this file to swap it                                                                                                                                                                                                      |

Formatting helpers in `client/src/lib/format.js`: `formatINR` (₹12,50,000.50), `formatDate` (16/12/2026), `formatDateLong` (16 Dec 2026), `formatDateTime` (16 Dec 2026, 8:35 pm, India time), `formatPack` (25 kg HDPE Bag).

## 4. Checklist for every new screen

- [ ] Built only from the components above and the tokens (lint enforces colours and icons)
- [ ] One `<h1>` (`PageHeader`) and a `<title>`
- [ ] Lists: loading skeleton, empty state, error state with "Try again"
- [ ] Forms: Zod schema, inline errors, `loading` on the submit button, success/error toast
- [ ] Destructive actions go through `useConfirm()`
- [ ] Money and dates go through `lib/format.js`
- [ ] Checked at 360, 768, 1024 and 1280 px; no sideways page scroll
- [ ] Images: fixed aspect ratio (`aspect-*`), `loading="lazy"`, `alt` text, neutral fallback

## 5. Automatic checks

- `npm run lint` = **oxlint** (React + accessibility rules) **+ `scripts/check-design.mjs`**, which fails on:
  - Tailwind default-palette colours
  - arbitrary colour values like `bg-[#123456]`
  - hex colours in components
  - inline `style` colours
  - non-lucide icon libraries
- One lint rule is switched off on purpose: `jsx-a11y/prefer-tag-over-role`. It suggests replacing `role="status"` and `role="region"` with `<output>` and `<section>`, which would be semantically wrong for loading indicators and scroll containers.
