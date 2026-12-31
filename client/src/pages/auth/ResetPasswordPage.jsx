// Opened from the "reset your password" email: choose a new password (decision D-054).
// Afterwards every session of the account is ended, so the user logs in again.
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordFormSchema } from '@bhilore/shared/schemas/account';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { useToast } from '../../components/feedback/toast-context.js';
import { Alert, Button } from '../../components/ui';
import { PasswordField } from '../../components/ui/PasswordField.jsx';
import { api } from '../../lib/apiClient.js';
import { applyServerFieldErrors } from '../../lib/formErrors.js';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const { status, logout } = useAuth();
  const [linkError, setLinkError] = useState(token ? null : 'This link is incomplete.');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  async function onSubmit({ password }) {
    try {
      await api.post('/auth/reset-password', { token, password });
      if (status === 'authenticated') await logout(); // the server ended every session
      toast.success('Password changed. Please log in with your new password.');
      navigate('/login', { replace: true });
    } catch (error) {
      if (error.details?.some((detail) => detail.field === 'token')) {
        setLinkError(error.message);
      } else if (!applyServerFieldErrors(error, setError, ['password'])) {
        toast.error(error.message);
      }
    }
  }

  return (
    <>
      <PageTitle title={'Choose a new password'} />
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
          Choose a new password
        </h1>
        {linkError ? (
          <>
            <Alert tone="danger" className="mt-6">
              {linkError}
            </Alert>
            <Link
              to="/forgot-password"
              className="mt-6 inline-block font-semibold text-primary-700 hover:underline"
            >
              Ask for a new link
            </Link>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-neutral-600">
              After saving, you will be logged out on every device. Log in again with the new
              password.
            </p>
            <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-5">
              <PasswordField
                label="New password"
                autoComplete="new-password"
                hint="At least 10 characters, with a letter and a number"
                required
                error={errors.password?.message}
                {...register('password')}
              />
              <PasswordField
                label="Confirm new password"
                autoComplete="new-password"
                required
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />
              <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
                {isSubmitting ? 'Saving…' : 'Save new password'}
              </Button>
            </form>
          </>
        )}
      </div>
    </>
  );
}
