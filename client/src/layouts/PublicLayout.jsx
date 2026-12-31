import { Outlet, ScrollRestoration } from 'react-router';
import { CartDrawer } from '../components/cart/CartDrawer.jsx';
import { PublicFooter } from '../components/layout/PublicFooter.jsx';
import { PublicHeader } from '../components/layout/PublicHeader.jsx';
import { SkipLink } from '../components/layout/SkipLink.jsx';
import { TopBar } from '../components/layout/TopBar.jsx';

/**
 * Shell of every public page: skip link, top bar, header, page content, footer, and the
 * slide-out cart (customers only).
 * "theme-store" switches the design tokens to the storefront look (decision D-066).
 */
export default function PublicLayout() {
  return (
    <div className="theme-store flex min-h-dvh flex-col bg-white">
      <SkipLink />
      <TopBar />
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <PublicFooter />
      <CartDrawer />
      <ScrollRestoration />
    </div>
  );
}
