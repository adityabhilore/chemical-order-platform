// Site header: logo, main links, account actions. Gains a shadow once the page is scrolled.
import { useId, useRef, useState } from 'react';
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { useLogout } from '../../auth/useLogout.js';
import { ACCOUNT_NAV } from '../../config/navigation.js';
import { useScrolled } from '../../hooks/useScrolled.js';
import { cn } from '../../lib/cn.js';
import { usePublicNav } from '../../site/usePublicNav.js';
import { Logo } from '../brand/Logo.jsx';
import { Avatar } from '../ui/Avatar.jsx';
import { Button, ButtonLink } from '../ui/Button.jsx';
import { CartLink } from './CartLink.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';
import { Container } from './Container.jsx';
import { Drawer } from './Drawer.jsx';
import { HeaderSearch } from './HeaderSearch.jsx';
import { UserMenu } from './UserMenu.jsx';

function mobileLinkClass({ isActive }) {
  return cn(
    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium',
    isActive ? 'bg-primary-50 text-primary-700' : 'text-neutral-700 hover:bg-neutral-100',
  );
}

export function PublicHeader() {
  const { status, user, isAdmin } = useAuth();
  const { logout, loggingOut } = useLogout();
  const scrolled = useScrolled(12);
  const [menuOpen, setMenuOpen] = useState(false);
  const navItems = usePublicNav();
  const closeMenu = () => setMenuOpen(false);

  // The search row belongs to the page it was opened on, so going to any page closes it
  const { key: pageKey } = useLocation();
  const [searchPage, setSearchPage] = useState(null);
  const searchOpen = searchPage === pageKey;
  const searchId = useId();
  const searchButton = useRef(null);
  function closeSearch() {
    setSearchPage(null);
    searchButton.current?.focus();
  }

  async function handleMobileLogout() {
    closeMenu();
    await logout();
  }

  const navLinkClass = ({ isActive }) =>
    cn(
      'relative rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
      'after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors',
      isActive
        ? 'text-primary-700 after:bg-accent-500'
        : 'text-neutral-700 after:bg-transparent hover:text-neutral-950',
    );

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-shadow',
        scrolled ? 'border-neutral-200 shadow-sm' : 'border-neutral-200/70',
      )}
    >
      <Container className="flex h-16 items-center justify-between gap-2 sm:gap-4 lg:h-18 xl:gap-6">
        <div className="flex min-w-0 items-center gap-4 xl:gap-8">
          <Logo />
          <nav aria-label="Main" className="hidden items-center lg:flex xl:gap-1">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* One search and one cart button for every screen width; the rest changes at 1024 px */}
        <div className="flex shrink-0 items-center justify-end sm:gap-1 lg:gap-2">
          <IconButton
            ref={searchButton}
            icon={searchOpen ? X : Search}
            label={searchOpen ? 'Close search' : 'Search products'}
            aria-expanded={searchOpen}
            aria-controls={searchOpen ? searchId : undefined}
            onClick={() => (searchOpen ? closeSearch() : setSearchPage(pageKey))}
          />
          <CartLink />
          <IconButton
            icon={Menu}
            label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="lg:hidden"
          />
          <div className="hidden items-center gap-2 lg:flex">
            {status === 'loading' && <Skeleton className="h-9 w-36 rounded-lg" />}
            {status === 'authenticated' && <UserMenu />}
            {status === 'anonymous' && (
              <>
                <ButtonLink to={ACCOUNT_NAV.login.to} variant="ghost">
                  {ACCOUNT_NAV.login.label}
                </ButtonLink>
                <ButtonLink to={ACCOUNT_NAV.register.to}>{ACCOUNT_NAV.register.label}</ButtonLink>
              </>
            )}
          </div>
        </div>
      </Container>

      {searchOpen && <HeaderSearch id={searchId} onClose={closeSearch} />}

      {/* Menu below 1024 px */}
      <Drawer open={menuOpen} onClose={closeMenu} label="Menu" className="bg-white">
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-neutral-100 px-4">
            <Logo />
            <IconButton icon={X} label="Close menu" onClick={closeMenu} />
          </div>

          {user && (
            <div className="m-4 mb-0 flex items-center gap-3 rounded-2xl bg-linear-to-br from-primary-50 to-accent-50 p-3">
              <Avatar name={user.name} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-neutral-900">{user.name}</p>
                <p className="truncate text-xs text-neutral-600">{user.email}</p>
              </div>
            </div>
          )}

          <nav aria-label="Main" className="flex flex-col gap-1 p-4">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} onClick={closeMenu} className={mobileLinkClass}>
                {item.label}
              </NavLink>
            ))}
            {user && (
              <NavLink to="/account" end onClick={closeMenu} className={mobileLinkClass}>
                <UserRound className="size-4.5 text-neutral-500" aria-hidden="true" />
                My account
              </NavLink>
            )}
            {user && !isAdmin && (
              <>
                <NavLink to="/account/orders" onClick={closeMenu} className={mobileLinkClass}>
                  <ClipboardList className="size-4.5 text-neutral-500" aria-hidden="true" />
                  My order requests
                </NavLink>
                <NavLink to="/account/addresses" onClick={closeMenu} className={mobileLinkClass}>
                  <MapPin className="size-4.5 text-neutral-500" aria-hidden="true" />
                  Addresses
                </NavLink>
              </>
            )}
            {isAdmin && (
              <NavLink to="/admin" onClick={closeMenu} className={mobileLinkClass}>
                <LayoutDashboard className="size-4.5 text-neutral-500" aria-hidden="true" />
                Admin panel
              </NavLink>
            )}
          </nav>

          <div className="mt-auto flex flex-col gap-2 border-t border-neutral-100 p-4">
            {user ? (
              <Button
                variant="secondary"
                fullWidth
                leftIcon={LogOut}
                loading={loggingOut}
                onClick={handleMobileLogout}
              >
                Log out
              </Button>
            ) : (
              <>
                <ButtonLink to={ACCOUNT_NAV.register.to} onClick={closeMenu} fullWidth>
                  {ACCOUNT_NAV.register.label}
                </ButtonLink>
                <ButtonLink
                  to={ACCOUNT_NAV.login.to}
                  onClick={closeMenu}
                  variant="secondary"
                  fullWidth
                >
                  {ACCOUNT_NAV.login.label}
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </Drawer>
    </header>
  );
}
