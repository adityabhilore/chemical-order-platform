import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@bhilore/shared/schemas/auth';
import { Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { safeNextPath } from '../../auth/redirects.js';
import { useToast } from '../../components/feedback/toast-context.js';
import { Alert, Button, TextField } from '../../components/ui';
import { PasswordField } from '../../components/ui/PasswordField.jsx';
import { ACCOUNT_NAV } from '../../config/navigation.js';
import { applyServerFieldErrors } from '../../lib/formErrors.js';
import { PageTitle } from '../../site/PageTitle.jsx';

const FIELDS = ['email', 'password'];

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState(null);
  const next = safeNextPath(params.get('next'));

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values) {
    setFormError(null);
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}.`);
      // GuestOnly (router.jsx) now sends the user to `next` or their home page
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, FIELDS)) {
        setFormError(error.message);
        toast.error(error.message);
      }
    }
  }

  const registerHref = next
    ? `${ACCOUNT_NAV.register.to}?next=${encodeURIComponent(next)}`
    : ACCOUNT_NAV.register.to;

  return (
    <>
      <PageTitle title={'Log in'} />
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">Log in</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Welcome back. Log in to your business account.
        </p>

        {next && !formError && <Alert className="mt-6">Please log in to continue.</Alert>}
        {formError && (
          <Alert tone="danger" className="mt-6">
            {formError}
          </Alert>
        )}

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-5">
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            leftIcon={Mail}
            required
            error={errors.email?.message}
            {...register('email')}
          />
          <div className="flex flex-col gap-2">
            <PasswordField
              autoComplete="current-password"
              required
              error={errors.password?.message}
              {...register('password')}
            />
            <Link
              to="/forgot-password"
              className="self-end rounded text-sm font-medium text-primary-700 hover:text-primary-800 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Button type="submit" size="lg" fullWidth loading={isSubmitting} className="mt-1">
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
      </div>

      <p className="mt-6 text-center text-sm text-neutral-600">
        New here?{' '}
        <Link
          to={registerHref}
          className="rounded font-semibold text-primary-700 hover:text-primary-800 hover:underline"
        >
          Create a business account
        </Link>
      </p>
    </>
  );
}
