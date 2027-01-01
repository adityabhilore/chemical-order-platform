// "Forgot password?": asks for the email and sends a reset link (decision D-054).
// The answer is the same whether or not the email has an account (privacy).
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema } from '@bhilore/shared/schemas/account';
import { Mail, MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { useToast } from '../../components/feedback/toast-context.js';
import { Button, TextField } from '../../components/ui';
import { api } from '../../lib/apiClient.js';
import { applyServerFieldErrors } from '../../lib/formErrors.js';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function ForgotPasswordPage() {
  const toast = useToast();
  const [sentTo, setSentTo] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } });

  async function onSubmit(values) {
    try {
      await api.post('/auth/forgot-password', values);
      setSentTo(values.email);
      toast.success('Check your email');
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, ['email'])) toast.error(error.message);
    }
  }

  return (
    <>
      <PageTitle title={'Forgot password'} />
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        {sentTo ? (
          <div role="status">
            <span className="grid size-12 place-items-center rounded-2xl bg-success-50 text-success-800">
              <MailCheck className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-neutral-950">
              Check your email
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              If an account exists for <strong className="break-all">{sentTo}</strong>, a link to
              choose a new password is on its way. The link works once, for 30 minutes. Also check
              your spam folder.
            </p>
            <Button variant="secondary" className="mt-6" onClick={() => setSentTo(null)}>
              Use another email
            </Button>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
              Forgot your password?
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              Enter the email you log in with. We will send you a link to choose a new password.
            </p>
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
              <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
                {isSubmitting ? 'Sending…' : 'Send reset link'}
              </Button>
            </form>
          </>
        )}
      </div>
      <p className="mt-6 text-center text-sm text-neutral-600">
        Remembered it?{' '}
        <Link
          to="/login"
          className="rounded font-semibold text-primary-700 hover:text-primary-800 hover:underline"
        >
          Back to log in
        </Link>
      </p>
    </>
  );
}
