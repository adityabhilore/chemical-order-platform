// Route guards. These improve the experience; the REAL protection is on the server
// (every /api/v1/admin request is checked there, whatever the browser does).
import { UserRound } from 'lucide-react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { FullPageLoader } from '../components/feedback/FullPageLoader.jsx';
import { Container } from '../components/layout/Container.jsx';
import { ButtonLink, EmptyState } from '../components/ui';
import ForbiddenPage from '../pages/ForbiddenPage.jsx';
import { useAuth } from './auth-context.js';
import { destinationAfterLogin } from './redirects.js';

function LoginRedirect() {
  const location = useLocation();
  const next = encodeURIComponent(location.pathname + location.search);
  return <Navigate to={`/login?next=${next}`} replace />;
}

/** Logged-in users only (any role). */
export function RequireAuth() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageLoader label="Checking your session…" />;
  if (status === 'anonymous') return <LoginRedirect />;
  return <Outlet />;
}

/**
 * CUSTOMER accounts only (cart, checkout, orders, addresses). Admins see a short
 * explanation instead: ordering is done from a customer account.
 */
export function RequireCustomer() {
  const { status, isCustomer } = useAuth();
  if (status === 'loading') return <FullPageLoader label="Checking your session…" />;
  if (status === 'anonymous') return <LoginRedirect />;
  if (!isCustomer) {
    return (
      <Container className="py-16">
        <EmptyState
          icon={UserRound}
          titleAs="h1"
          title="This page is for customer accounts"
          description="Carts and order requests belong to customer accounts. Admins manage orders in the Admin Panel."
          action={<ButtonLink to="/admin">Go to the Admin Panel</ButtonLink>}
        />
      </Container>
    );
  }
  return <Outlet />;
}

/** ADMIN only. The admin code is not even downloaded for anyone else. */
export function RequireAdmin() {
  const { status, isAdmin } = useAuth();
  if (status === 'loading') return <FullPageLoader label="Checking your session…" />;
  if (status === 'anonymous') return <LoginRedirect />;
  if (!isAdmin) return <ForbiddenPage />;
  return <Outlet />;
}

/** Login / register pages: already logged-in users are sent onwards. */
export function GuestOnly() {
  const { status, user } = useAuth();
  const [params] = useSearchParams();
  if (status === 'loading') return <FullPageLoader />;
  if (status === 'authenticated') {
    return <Navigate to={destinationAfterLogin(user, params.get('next'))} replace />;
  }
  return <Outlet />;
}
