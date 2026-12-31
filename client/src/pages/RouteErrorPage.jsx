// Shown when a page crashes or fails to load (React Router "errorElement").
// Users see a friendly message; developers see details in the console.
import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Logo } from '../components/brand/Logo.jsx';
import { Button, ButtonLink } from '../components/ui';
import NotFoundPage from './NotFoundPage.jsx';
import { PageTitle } from '../site/PageTitle.jsx';

export default function RouteErrorPage() {
  const error = useRouteError();

  useEffect(() => {
    console.error(error);
  }, [error]);

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-neutral-50 px-6 text-center">
      <PageTitle title={'Something went wrong'} />
      <Logo />
      <h1 className="mt-10 text-2xl font-semibold tracking-tight text-neutral-900">
        Something went wrong
      </h1>
      <p className="mt-3 max-w-md text-neutral-600">
        An unexpected error occurred while loading this page. Please reload, or go back to the home
        page.
      </p>
      <div className="mt-8 flex gap-3">
        <Button leftIcon={RefreshCw} onClick={() => window.location.reload()}>
          Reload page
        </Button>
        <ButtonLink to="/home" variant="secondary">
          Home
        </ButtonLink>
      </div>
    </div>
  );
}
