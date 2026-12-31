import { Lock, LogOut } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { useLogout } from '../../auth/useLogout.js';
import { ADMIN_NAV, BUILT_PHASE } from '../../config/navigation.js';
import { cn } from '../../lib/cn.js';
import { Logo } from '../brand/Logo.jsx';
import { Avatar } from '../ui/Avatar.jsx';
import { IconButton } from '../ui/IconButton.jsx';

/**
 * Light admin sidebar (D-045): white panel, grouped links, the current page in brand
 * blue, pages of later phases marked "Soon", the signed-in admin at the bottom.
 * Used fixed on desktop and inside the mobile drawer.
 */
export function AdminSidebar({ onNavigate }) {
  const { user } = useAuth();
  const { logout, loggingOut } = useLogout();

  return (
    <div className="flex h-full flex-col border-r border-neutral-200 bg-white">
      <div className="flex h-16 shrink-0 items-center border-b border-neutral-200 px-5">
        <Logo to="/admin" suffix="Admin" />
      </div>
      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pt-3 pb-6">
        {ADMIN_NAV.map((section) => (
          <div key={section.group} className="mt-5 first:mt-1">
            <h2 className="flex items-center gap-1.5 px-3 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
              {section.group}
              {section.private && <Lock className="size-3" aria-hidden="true" />}
            </h2>
            <ul className="mt-1.5 space-y-0.5">
              {section.items.map(({ label, to, icon: Icon, end, phase }) => {
                const soon = phase > BUILT_PHASE;
                return (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-primary-50 text-primary-800'
                            : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={cn(
                              'size-4.5 shrink-0',
                              isActive
                                ? 'text-primary-700'
                                : 'text-neutral-500 group-hover:text-neutral-700',
                            )}
                            aria-hidden="true"
                          />
                          <span className="flex-1">{label}</span>
                          {soon && (
                            <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-600">
                              Soon
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {user && (
        <div className="border-t border-neutral-200 p-3">
          <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-2.5 ring-1 ring-neutral-200">
            <Avatar name={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-neutral-900">{user.name}</p>
              <p className="truncate text-xs text-neutral-600">{user.email}</p>
            </div>
            <IconButton
              icon={LogOut}
              label="Log out"
              size="sm"
              disabled={loggingOut}
              onClick={async () => {
                onNavigate?.();
                await logout();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
