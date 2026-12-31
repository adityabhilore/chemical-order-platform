// Account dropdown (avatar button → name, links, log out).
// Accessible "disclosure" pattern: the button says if it is expanded; Esc, clicking
// outside or tabbing away closes it; focus returns to the button on Esc.
import { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { useLogout } from '../../auth/useLogout.js';
import { cn } from '../../lib/cn.js';
import { Avatar } from '../ui/Avatar.jsx';
import { Badge } from '../ui/Badge.jsx';

export function UserMenu({ compact = false, tone = 'light' }) {
  const { user, isAdmin } = useAuth();
  const { logout, loggingOut } = useLogout();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  const links = [
    { to: '/account', label: 'My account', icon: UserRound },
    ...(isAdmin
      ? [{ to: '/admin', label: 'Admin panel', icon: LayoutDashboard }]
      : [
          { to: '/account/orders', label: 'My order requests', icon: ClipboardList },
          { to: '/account/addresses', label: 'Addresses', icon: MapPin },
        ]),
  ];

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'flex items-center gap-2 rounded-full border border-transparent p-1 pr-2.5 transition-colors',
          tone === 'dark'
            ? 'hover:border-white/15 hover:bg-white/10'
            : 'hover:border-neutral-200 hover:bg-white hover:shadow-sm',
        )}
      >
        <Avatar name={user.name} size="sm" />
        <span
          className={cn(
            'max-w-32 truncate text-sm font-medium',
            tone === 'dark' ? 'text-white' : 'text-neutral-800',
            compact && 'sr-only',
          )}
        >
          {user.name.split(' ')[0]}
        </span>
        <span className="sr-only">: account menu</span>
        <ChevronDown
          className={cn(
            'size-4 transition-transform',
            tone === 'dark' ? 'text-neutral-300' : 'text-neutral-500',
            open && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute right-0 z-50 mt-2 w-72 origin-top-right animate-pop-in rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl"
        >
          <div className="flex items-center gap-3 rounded-xl bg-linear-to-br from-primary-50 to-accent-50 p-3">
            <Avatar name={user.name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-neutral-900">{user.name}</p>
              <p className="truncate text-xs text-neutral-600">{user.email}</p>
            </div>
            {isAdmin && (
              <Badge tone="primary" className="ml-auto">
                Admin
              </Badge>
            )}
          </div>
          <ul className="mt-2 space-y-0.5">
            {links.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
                >
                  <Icon className="size-4 text-neutral-500" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-2 border-t border-neutral-100 pt-2">
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-danger-700 hover:bg-danger-50 disabled:opacity-60"
            >
              <LogOut className="size-4" aria-hidden="true" />
              {loggingOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
