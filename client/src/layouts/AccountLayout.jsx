// "My account" area: greeting band + tabs (Overview, Order requests, Addresses) + page.
import { LayoutDashboard, LogOut } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/auth-context.js';
import { useLogout } from '../auth/useLogout.js';
import { Container } from '../components/layout/Container.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Badge, Button, ButtonLink } from '../components/ui';
import { cn } from '../lib/cn.js';

const TABS = [
  { to: '/account', label: 'Overview', end: true },
  { to: '/account/orders', label: 'Order requests' },
  { to: '/account/addresses', label: 'Addresses' },
];

export default function AccountLayout() {
  const { user, isAdmin, isCustomer } = useAuth();
  const { logout, loggingOut } = useLogout();

  return (
    <>
      <section className="border-b border-neutral-200 bg-neutral-50">
        <Container className="flex flex-col gap-6 pt-8 sm:pt-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} size="xl" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-600">My account</p>
                <p className="truncate text-2xl font-semibold tracking-tight text-neutral-950 sm:text-3xl">
                  Hello, {user.name.split(' ')[0]}
                </p>
              </div>
              {isAdmin && (
                <Badge tone="primary" className="self-start sm:self-center">
                  Admin
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <ButtonLink to="/admin" leftIcon={LayoutDashboard}>
                  Admin panel
                </ButtonLink>
              )}
              <Button variant="secondary" leftIcon={LogOut} loading={loggingOut} onClick={logout}>
                Log out
              </Button>
            </div>
          </div>

          {isCustomer ? (
            <nav aria-label="My account" className="-mb-px flex gap-1 overflow-x-auto">
              {TABS.map((tab) => (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    cn(
                      'shrink-0 border-b-2 px-3 py-3 text-sm font-medium whitespace-nowrap transition-colors',
                      isActive
                        ? 'border-primary-600 text-primary-700'
                        : 'border-transparent text-neutral-600 hover:border-neutral-300 hover:text-neutral-900',
                    )
                  }
                >
                  {tab.label}
                </NavLink>
              ))}
            </nav>
          ) : (
            <div className="pb-2" />
          )}
        </Container>
      </section>
      <Outlet />
    </>
  );
}
