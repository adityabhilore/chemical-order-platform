// Enquiry form: the Contact page and "Ask about this product" (decision D-065).
// - Logged-in customers get their name, email, phone and company filled in.
// - "website" is a hidden trap field: people never see it, simple spam robots fill it in
//   (the server then quietly ignores the message).
// - The server saves the enquiry first, then emails the team and the sender.
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { enquirySchema } from '@bhilore/shared/schemas/content';
import { CircleCheck, Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../auth/auth-context.js';
import { api } from '../../lib/apiClient.js';
import { applyServerFieldErrors } from '../../lib/formErrors.js';
import { useToast } from '../feedback/toast-context.js';
import { Button, TextAreaField, TextField } from '../ui';

const FIELDS = ['name', 'companyName', 'email', 'phone', 'message', 'productId'];

export function EnquiryForm({ product, defaultMessage = '', onSent, idPrefix = 'enquiry' }) {
  const toast = useToast();
  const { user } = useAuth();
  const [sent, setSent] = useState(null); // the server's answer once sent
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      name: user?.name ?? '',
      companyName: user?.company?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      message: defaultMessage,
      productId: product?.id ?? '',
      website: '',
    },
  });

  async function onSubmit(values) {
    try {
      setSent(await api.post('/enquiries', values));
      toast.success('Message sent. Our team will reply soon.');
      onSent?.();
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, FIELDS)) toast.error(error.message);
    }
  }

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-start gap-4 py-2">
        <span className="grid size-12 place-items-center rounded-full bg-success-50 text-success-800">
          <CircleCheck className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="font-display text-2xl font-semibold text-neutral-950">
            Thank you, we received your message
          </p>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600">
            Our team will reply by email or phone.
            {sent.emailCopy && ' We are also emailing you a copy of your message.'}
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            reset(); // back to the starting values (your details stay filled in when logged in)
            setSent(null);
          }}
        >
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {product && (
        <p className="rounded-xl bg-primary-50 px-4 py-3 text-sm text-primary-800">
          About: <strong className="font-semibold">{product.name}</strong>
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id={`${idPrefix}-name`}
          label="Your name"
          autoComplete="name"
          required
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          id={`${idPrefix}-company`}
          label="Company"
          optional
          autoComplete="organization"
          error={errors.companyName?.message}
          {...register('companyName')}
        />
        <TextField
          id={`${idPrefix}-email`}
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          id={`${idPrefix}-phone`}
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          optional
          hint="10 digits, so we can call you back"
          error={errors.phone?.message}
          {...register('phone')}
        />
      </div>
      <TextAreaField
        id={`${idPrefix}-message`}
        label="Message"
        rows={5}
        required
        hint="Product, grade, quantity and delivery city help us reply faster."
        error={errors.message?.message}
        {...register('message')}
      />
      {/* Trap field for spam robots: hidden from people and screen readers */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${idPrefix}-website`}>Leave this empty</label>
        <input
          id={`${idPrefix}-website`}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register('website')}
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-neutral-500">
          We use your details only to reply to this message.
        </p>
        <Button
          type="submit"
          size="lg"
          leftIcon={Send}
          loading={isSubmitting}
          className="sm:shrink-0"
        >
          {isSubmitting ? 'Sending…' : 'Send message'}
        </Button>
      </div>
    </form>
  );
}
