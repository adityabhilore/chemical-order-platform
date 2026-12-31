// Opened from the "confirm your email" link (decision D-053). Works whether or not the
// customer is logged in on this device.
import { useEffect, useState } from 'react';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { Container } from '../../components/layout/Container.jsx';
import { ButtonLink, LoadingRegion, Skeleton } from '../../components/ui';
import { api } from '../../lib/apiClient.js';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { status, refreshUser } = useAuth();
  const [result, setResult] = useState(
    token ? { state: 'checking' } : { state: 'error', message: 'This link is incomplete.' },
  );

  useEffect(() => {
    if (!token) return undefined;
    let current = true;
    api.post('/auth/verify-email', { token }).then(
      () => current && setResult({ state: 'done' }),
      (error) => current && setResult({ state: 'error', message: error.message }),
    );
    return () => {
      current = false;
    };
  }, [token]);

  // Logged in here? Update the account so the "please confirm" notices disappear
  useEffect(() => {
    if (result.state === 'done' && status === 'authenticated') refreshUser().catch(() => {});
  }, [result.state, status, refreshUser]);

  return (
    <Container className="grid place-items-center py-16">
      <PageTitle title={'Confirm your email'} />
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
        {result.state === 'checking' && (
          <LoadingRegion
            label="Confirming your email…"
            className="flex flex-col items-center gap-3"
          >
            <Skeleton className="size-12 rounded-2xl" />
            <Skeleton className="h-6 w-56" />
            <h1 className="sr-only">Confirming your email</h1>
          </LoadingRegion>
        )}
        {result.state === 'done' && (
          <div role="status">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-success-50 text-success-800">
              <CircleCheck className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-neutral-950">
              Your email is confirmed
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              Thank you. You can now send order requests.
            </p>
            <ButtonLink to={status === 'authenticated' ? '/cart' : '/login'} className="mt-6">
              {status === 'authenticated' ? 'Go to my cart' : 'Log in'}
            </ButtonLink>
          </div>
        )}
        {result.state === 'error' && (
          <div role="alert">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-danger-50 text-danger-700">
              <TriangleAlert className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-neutral-950">
              We could not confirm your email
            </h1>
            <p className="mt-2 text-sm text-neutral-600">{result.message}</p>
            <p className="mt-2 text-sm text-neutral-600">
              Log in and use &ldquo;Send a new link&rdquo; on your account page.
            </p>
            <ButtonLink to="/account" variant="secondary" className="mt-6">
              Go to my account
            </ButtonLink>
          </div>
        )}
      </div>
    </Container>
  );
}
