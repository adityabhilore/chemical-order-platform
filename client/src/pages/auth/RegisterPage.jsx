import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, registerFormSchema } from '@bhilore/shared/schemas/auth';
import { Building2, Mail, Phone, UserRound } from 'lucide-react';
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

const FIELDS = ['name', 'companyName', 'email', 'phone', 'gstin', 'password', 'confirmPassword'];

function SectionLabel({ children }) {
  return (
    <legend className="mb-4 text-xs font-semibold tracking-wider text-neutral-500 uppercase">
      {children}
    </legend>
  );
}

export default function RegisterPage() {
  const { register: createAccount } = useAuth();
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
    resolver: zodResolver(registerFormSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      companyName: '',
      email: '',
      phone: '',
      gstin: '',
      password: '',
      confirmPassword: '',
    },
  });

  async function onSubmit({ confirmPassword: _confirm, ...details }) {
    setFormError(null);
    try {
      const user = await createAccount(details);
      toast.success(
        `Account created. Welcome, ${user.name.split(' ')[0]}! Please confirm your email with the link we send you.`,
        { duration: 8000 },
      );
      // GuestOnly (router.jsx) now sends the new customer onwards
    } catch (error) {
      if (error.code === 'EMAIL_TAKEN') {
        setError('email', { type: 'server', message: error.message }, { shouldFocus: true });
        toast.error(error.message);
      } else if (applyServerFieldErrors(error, setError, FIELDS)) {
        toast.error('Please correct the highlighted fields.');
      } else {
        setFormError(error.message);
        toast.error(error.message);
      }
    }
  }

  const loginHref = next
    ? `${ACCOUNT_NAV.login.to}?next=${encodeURIComponent(next)}`
    : ACCOUNT_NAV.login.to;

  return (
    <>
      <PageTitle title={'Create account'} />
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
          Create a business account
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          You need an account to send order requests. It takes about a minute.
        </p>

        {formError && (
          <Alert tone="danger" className="mt-6">
            {formError}
          </Alert>
        )}

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-7">
          <fieldset className="flex flex-col gap-5">
            <SectionLabel>About you</SectionLabel>
            <TextField
              label="Full name"
              autoComplete="name"
              leftIcon={UserRound}
              required
              error={errors.name?.message}
              {...register('name')}
            />
            <TextField
              label="Work email"
              type="email"
              autoComplete="email"
              inputMode="email"
              leftIcon={Mail}
              required
              error={errors.email?.message}
              {...register('email')}
            />
            <TextField
              label="Mobile number"
              type="tel"
              autoComplete="tel-national"
              inputMode="tel"
              leftIcon={Phone}
              required
              hint="10-digit Indian mobile number. Our team uses it to confirm your requests."
              error={errors.phone?.message}
              {...register('phone')}
            />
          </fieldset>

          <fieldset className="flex flex-col gap-5">
            <SectionLabel>Your company</SectionLabel>
            <TextField
              label="Company name"
              autoComplete="organization"
              leftIcon={Building2}
              required
              error={errors.companyName?.message}
              {...register('companyName')}
            />
            <TextField
              label="GSTIN"
              optional
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={15}
              hint="15 characters. You can also add it later."
              error={errors.gstin?.message}
              inputClassName="uppercase"
              {...register('gstin')}
            />
          </fieldset>

          <fieldset className="flex flex-col gap-5">
            <SectionLabel>Choose a password</SectionLabel>
            <PasswordField
              autoComplete="new-password"
              required
              hint={`At least ${PASSWORD_MIN_LENGTH} characters, with at least one letter and one number.`}
              error={errors.password?.message}
              {...register('password')}
            />
            <PasswordField
              label="Confirm password"
              autoComplete="new-password"
              required
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
          </fieldset>

          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
      </div>

      <p className="mt-6 text-center text-sm text-neutral-600">
        Already have an account?{' '}
        <Link
          to={loginHref}
          className="rounded font-semibold text-primary-700 hover:text-primary-800 hover:underline"
        >
          Log in
        </Link>
      </p>
    </>
  );
}
