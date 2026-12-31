import { useState } from 'react';
import { ExternalLink, Menu, X } from 'lucide-react';
import { Link, Outlet, ScrollRestoration } from 'react-router';
import { AdminSidebar } from '../components/layout/AdminSidebar.jsx';
import { Drawer } from '../components/layout/Drawer.jsx';
import { SkipLink } from '../components/layout/SkipLink.jsx';
import { UserMenu } from '../components/layout/UserMenu.jsx';
import { IconButton } from '../components/ui/IconButton.jsx';

/**
 * Shell of every Admin Panel page: fixed light sidebar on desktop (≥1024 px),
 * slide-in drawer on smaller screens, white top bar with the account menu.
 * Only ADMIN users reach this layout (see RequireAdmin in router.jsx);
 * the server checks the role again on every /api/v1/admin request.
 */
export default function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-dvh bg-neutral-50">
      <SkipLink />

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <AdminSidebar />
      </aside>

      {/* Mobile / tablet sidebar */}
      <Drawer open={menuOpen} onClose={closeMenu} label="Admin menu" className="bg-white">
        <div className="relative h-full">
          <AdminSidebar onNavigate={closeMenu} />
          <IconButton
            icon={X}
            label="Close menu"
            onClick={closeMenu}
            className="absolute top-3 right-3"
          />
        </div>
      </Drawer>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-neutral-200 bg-white px-4 sm:px-6 lg:px-8">
          <IconButton
            icon={Menu}
            label="Open admin menu"
            className="-ml-2 lg:hidden"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
            >
              <span className="hidden sm:inline">View website</span>
              <ExternalLink className="size-4" aria-hidden="true" />
              <span className="sr-only sm:hidden">View website</span>
              <span className="sr-only">(opens in a new tab)</span>
            </Link>
            <UserMenu compact />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          <div className="mx-auto w-full max-w-7xl animate-fade-in px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
