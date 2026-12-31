// Loads the Admin Panel layout on demand. React.lazy (not the router's `lazy`) means the
// file is requested only when RequireAdmin actually renders it: never for visitors or customers.
import { lazy, Suspense } from 'react';
import { FullPageLoader } from '../components/feedback/FullPageLoader.jsx';

const AdminLayout = lazy(() => import('./AdminLayout.jsx'));

export default function AdminShell() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <AdminLayout />
    </Suspense>
  );
}
