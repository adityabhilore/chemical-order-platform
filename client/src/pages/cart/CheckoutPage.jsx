// Checkout: choose a saved delivery address (like large shopping sites, decision D-050),
// add a note, review, send. The browser sends ONLY the address id and the note: the
// server reads the cart itself and calculates everything (rule 6).
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { placeOrderSchema } from '@bhilore/shared/schemas/account';
import { ACCOUNT_LIMITS } from '@bhilore/shared/constants/account';
import { MapPin, Plus, Send } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { AddressLines, AddressTitle } from '../../components/account/AddressCard.jsx';
import { AddressFormModal } from '../../components/account/AddressFormModal.jsx';
import { VerifyEmailNotice } from '../../components/account/VerifyEmailNotice.jsx';
import { useToast } from '../../components/feedback/toast-context.js';
import { Container } from '../../components/layout/Container.jsx';
import {
  Breadcrumbs,
  Button,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Skeleton,
  TextAreaField,
} from '../../components/ui';
import { useCart } from '../../cart/cart-context.js';
import { useApiQuery } from '../../hooks/useApiQuery.js';
import { api } from '../../lib/apiClient.js';
import { cn } from '../../lib/cn.js';
import { applyServerFieldErrors } from '../../lib/formErrors.js';
import { formatINR, formatPack, formatPhone } from '../../lib/format.js';
import { OrderSummary } from './OrderSummary.jsx';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function CheckoutPage() {
  const { cart, loading, error, reload } = useCart();
  const addresses = useApiQuery('/account/addresses');

  const body =
    (error && !cart) || addresses.error ? (
      <div className="mt-8 rounded-2xl border border-neutral-200">
        <ErrorState
          titleAs="h2"
          message={(error ?? addresses.error).message}
          onRetry={() => {
            reload();
            addresses.reload();
          }}
        />
      </div>
    ) : loading || !cart || !addresses.data ? (
      <LoadingRegion label="Loading checkout…" className="mt-8 grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-56 rounded-2xl" />
      </LoadingRegion>
    ) : cart.items.length === 0 ? (
      <Navigate to="/cart" replace />
    ) : !cart.summary.canCheckout ? (
      <div className="mt-8 rounded-2xl border border-neutral-200">
        <EmptyState
          titleAs="h2"
          title="Some items in your cart need attention"
          description="A product or its minimum order changed. Please review your cart first."
          action={
            <Link to="/cart" className="font-semibold text-primary-700 hover:underline">
              Review your cart
            </Link>
          }
        />
      </div>
    ) : (
      <CheckoutForm
        cart={cart}
        addresses={addresses.data.items}
        onAddressesChange={(items) => addresses.setData({ items })}
      />
    );

  return (
    <Container className="py-8 sm:py-10">
      <PageTitle title={'Checkout'} />
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/home' },
          { label: 'Cart', to: '/cart' },
          { label: 'Checkout' },
        ]}
      />
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-neutral-950">
        Send order request
      </h1>
      <VerifyEmailNotice className="mt-6" />
      {body}
    </Container>
  );
}

function CheckoutForm({ cart, addresses, onAddressesChange }) {
  const { user } = useAuth();
  const { reload: reloadCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [addressOpen, setAddressOpen] = useState(false);
  const defaultAddress = addresses.find((address) => address.isDefault) ?? addresses[0];

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(placeOrderSchema),
    defaultValues: { addressId: defaultAddress?.id ?? '', customerNote: '' },
  });
  const selectedId = useWatch({ control, name: 'addressId' });

  async function saveNewAddress(values) {
    const { address } = await api.post('/account/addresses', values);
    const next = address.isDefault
      ? [address, ...addresses.map((item) => ({ ...item, isDefault: false }))]
      : [...addresses, address];
    onAddressesChange(next);
    setValue('addressId', address.id, { shouldValidate: true });
    setAddressOpen(false);
    toast.success('Address added');
  }

  async function onSubmit(values) {
    try {
      const { order } = await api.post('/orders', values);
      // Open the order page FIRST, then load the (now empty) cart: the other way round, an
      // empty cart could arrive before the order page and send the customer to /cart.
      await navigate(`/account/orders/${order.orderNumber}`, {
        replace: true,
        state: { placed: true },
      });
      reloadCart();
    } catch (error) {
      if (error.code === 'CART_CHANGED' || error.code === 'CART_EMPTY') {
        toast.error(error.message);
        reloadCart();
        navigate('/cart');
        return;
      }
      if (!applyServerFieldErrors(error, setError, ['addressId', 'customerNote'])) {
        toast.error(error.message);
      }
    }
  }

  return (
    <>
      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-3"
      >
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* 1. Delivery address */}
          <section
            aria-labelledby="address-heading"
            className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="address-heading" className="text-lg font-semibold text-neutral-950">
                1. Delivery address
              </h2>
              {addresses.length > 0 && addresses.length < ACCOUNT_LIMITS.maxAddresses && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={Plus}
                  onClick={() => setAddressOpen(true)}
                >
                  Add a new address
                </Button>
              )}
            </div>

            {addresses.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No saved address yet"
                description="Add the address where the goods should be delivered."
                action={
                  <Button leftIcon={Plus} onClick={() => setAddressOpen(true)}>
                    Add an address
                  </Button>
                }
              />
            ) : (
              <fieldset className="mt-4">
                <legend className="sr-only">Choose a delivery address</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {addresses.map((address) => (
                    <label
                      key={address.id}
                      className={cn(
                        'flex cursor-pointer gap-3 rounded-xl border p-4 text-sm transition-colors',
                        selectedId === address.id
                          ? 'border-primary-600 bg-primary-50/50 ring-1 ring-primary-600'
                          : 'border-neutral-200 hover:border-neutral-300',
                      )}
                    >
                      <input
                        type="radio"
                        value={address.id}
                        className="mt-0.5 size-4 shrink-0 accent-primary-600"
                        aria-describedby={errors.addressId ? 'address-error' : undefined}
                        {...register('addressId')}
                      />
                      <span className="flex min-w-0 flex-col gap-1.5">
                        <AddressTitle address={address} />
                        <AddressLines address={address} />
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {errors.addressId && (
              <p id="address-error" className="mt-3 text-sm text-danger-700">
                {errors.addressId.message}
              </p>
            )}
          </section>

          {/* 2. Company details (from the account) */}
          <section
            aria-labelledby="company-heading"
            className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="company-heading" className="text-lg font-semibold text-neutral-950">
                2. Your details
              </h2>
              <Link
                to="/account"
                className="text-sm font-semibold text-primary-700 hover:underline"
              >
                Edit in My account
              </Link>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {[
                ['Company', user.company?.name ?? 'Not added'],
                ['GSTIN', user.company?.gstin ?? 'Not added'],
                ['Email', user.email],
                ['Mobile', user.phone ? formatPhone(user.phone) : 'Not added'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-neutral-600">{label}</dt>
                  <dd className="font-medium wrap-anywhere text-neutral-900">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 3. Note + review */}
          <section
            aria-labelledby="review-heading"
            className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"
          >
            <h2 id="review-heading" className="text-lg font-semibold text-neutral-950">
              3. Review and add a note
            </h2>
            <ul className="mt-4 divide-y divide-neutral-100 text-sm">
              {cart.items.map((line) => (
                <li key={line.variantId} className="flex justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-medium text-neutral-900">{line.product.name}</span>
                    <span className="block text-neutral-600">
                      {formatPack(
                        line.variant.packSize,
                        line.variant.packUnit,
                        line.variant.packagingType,
                      )}
                      {line.variant.grade ? ` · ${line.variant.grade}` : ''} × {line.quantity}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {line.lineTotal ? (
                      formatINR(line.lineTotal)
                    ) : (
                      <span className="font-medium text-accent-700">Request a Quote</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <TextAreaField
              label="Note to our team"
              optional
              rows={3}
              className="mt-4"
              hint="Delivery timing, documents you need (e.g. COA), or anything else."
              maxLength={ACCOUNT_LIMITS.maxCustomerNote}
              error={errors.customerNote?.message}
              {...register('customerNote')}
            />
          </section>
        </div>

        <OrderSummary summary={cart.summary} className="lg:sticky lg:top-24">
          <Button
            type="submit"
            size="lg"
            fullWidth
            leftIcon={Send}
            loading={isSubmitting}
            disabled={!user.emailVerified || addresses.length === 0}
          >
            {isSubmitting ? 'Sending…' : 'Send order request'}
          </Button>
          {!user.emailVerified && (
            <p className="text-sm text-warning-800">Confirm your email to send the request.</p>
          )}
          <p className="text-xs text-neutral-600">
            No payment now. You will receive an email, and our team will contact you.
          </p>
        </OrderSummary>
      </form>

      {/* Outside the checkout <form>: the dialog has its own form (forms cannot be nested) */}
      <AddressFormModal
        open={addressOpen}
        onClose={() => setAddressOpen(false)}
        address={null}
        onSave={saveNewAddress}
      />
    </>
  );
}
