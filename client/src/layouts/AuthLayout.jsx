// Shell of the login and register pages: form on the left, brand panel on the right
// (the panel appears from 1024 px; on smaller screens only the form is shown).
import { CircleCheck } from 'lucide-react';
import { Link, Outlet, ScrollRestoration } from 'react-router';
import { Logo } from '../components/brand/Logo.jsx';
import { SkipLink } from '../components/layout/SkipLink.jsx';

// True statements about how ordering works (no invented numbers or claims)
const POINTS = [
  'One catalogue with grades and pack sizes',
  'Prices in ₹ where confirmed, otherwise request a quote',
  'No online payment: our team confirms every request with you',
];

export default function AuthLayout() {
  return (
    <div className="theme-store grid min-h-dvh lg:grid-cols-[1fr_minmax(0,44rem)] xl:grid-cols-2">
      <SkipLink />

      <div className="relative isolate flex flex-col">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-neutral-50 lg:bg-white"
        />
        <header className="flex h-16 items-center justify-between px-4 sm:h-18 sm:px-8">
          <Logo />
          <Link
            to="/"
            className="rounded-lg px-2 py-1 text-sm font-medium text-neutral-600 hover:text-neutral-900"
          >
            Back to website
          </Link>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-1 items-start justify-center px-4 py-8 focus:outline-none sm:items-center sm:px-8 sm:py-12"
        >
          <div className="w-full max-w-md animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Brand panel: short true facts about ordering */}
      <aside
        aria-label="About ordering"
        className="hidden bg-primary-800 lg:flex lg:flex-col lg:justify-center lg:p-14 xl:p-20"
      >
        <p className="text-sm font-semibold tracking-wide text-accent-200 uppercase">
          For business buyers
        </p>
        <p className="mt-4 max-w-md font-display text-4xl leading-tight font-semibold text-white xl:text-5xl">
          Order chemicals for your business, simply.
        </p>
        <ul className="mt-10 max-w-md space-y-5">
          {POINTS.map((point) => (
            <li key={point} className="flex items-start gap-3 text-base text-white">
              <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary-200" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </aside>
      <ScrollRestoration />
    </div>
  );
}
