// "My account" overview: email confirmation notice, latest order requests, and the
// customer's details (editable, except the email, which is the login).
import { useMemo, useState } from 'react';
import { profileSchema } from '@bhilore/shared/schemas/account';
import {
  Building2,
  CalendarDays,
  ClipboardList,
  Mail,
  Pencil,
  Phone,
  ReceiptText,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/auth-context.js';
import { ChangePasswordCard } from '../../components/account/ChangePasswordCard.jsx';
import { VerifyEmailNotice } from '../../components/account/VerifyEmailNotice.jsx';
import { FormField } from '../../components/admin/FormField.jsx';
import { FormModal } from '../../components/admin/FormModal.jsx';
import { useToast } from '../../components/feedback/toast-context.js';
import { Container } from '../../components/layout/Container.jsx';
import { OrderStatusBadge } from '../../components/status/StatusBadges.jsx';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingRegion,
  Skeleton,
} from '../../components/ui';
import { useApiQuery } from '../../hooks/useApiQuery.js';
import { api } from '../../lib/apiClient.js';
import { formatDate, formatDateLong, formatINR, formatPhone } from '../../lib/format.js';
import { PageTitle } from '../../site/PageTitle.jsx';

const PROFILE_DEFAULTS = { name: '', phone: '', companyName: '', gstin: '' };
const PROFILE_FIELDS = [
  { name: 'name', label: 'Full name', required: true },
  { name: 'phone', label: 'Mobile number', type: 'tel', inputMode: 'tel', required: true },
  { name: 'companyName', label: 'Company name', required: true },
  { name: 'gstin', label: 'GSTIN', hint: '15 characters, e.g. 27AAPFU0939F1ZV' },
];

function DetailRow({ icon: Icon, label, children }) {
  // <dl> may only hold <div> groups of <dt>/<dd>, so the icon lives inside the <dt>
  return (
    <div className="relative py-3.5 pl-12 first:pt-0 last:pb-0">
      <dt className="text-xs font-medium text-neutral-600">
        <span className="absolute left-0 grid size-9 place-items-center rounded-xl bg-primary-50 text-primary-600">
          <Icon className="size-4.5" aria-hidden="true" />
        </span>
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-medium wrap-anywhere text-neutral-900">{children}</dd>
    </div>
  );
}

export default function AccountPage() {
  const { user, isCustomer, updateUser } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);

  async function saveProfile(values) {
    const data = await api.patch('/account/profile', values);
    updateUser(data.user);
    setEditing(false);
    toast.success('Your details are saved');
  }

  // Same object until the user changes, so the open dialog is not reset while typing
  const profileRecord = useMemo(
    () => ({
      name: user.name,
      phone: user.phone,
      companyName: user.company?.name,
      gstin: user.company?.gstin,
    }),
    [user],
  );

  return (
    <Container className="py-10">
      <PageTitle title={'My account'} />
      <h1 className="sr-only">My account</h1>
      <VerifyEmailNotice className="mb-6" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {isCustomer ? (
            <RecentOrders />
          ) : (
            <Card>
              <CardHeader title="Admin account" />
              <p className="px-5 pb-6 text-sm text-neutral-600 sm:px-6">
                Admin accounts do not send order requests. Manage the catalogue and orders in the
                Admin Panel.
              </p>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader
              title="Your details"
              actions={
                isCustomer && (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={Pencil}
                    onClick={() => setEditing(true)}
                  >
                    Edit
                  </Button>
                )
              }
            />
            <dl className="divide-y divide-neutral-100 px-5 py-5 sm:px-6">
              <DetailRow icon={UserRound} label="Name">
                {user.name}
              </DetailRow>
              <DetailRow icon={Mail} label="Email">
                {user.email}{' '}
                {isCustomer &&
                  (user.emailVerified ? (
                    <Badge tone="success">Confirmed</Badge>
                  ) : (
                    <Badge tone="warning">Not confirmed</Badge>
                  ))}
              </DetailRow>
              <DetailRow icon={Phone} label="Mobile">
                {user.phone ? formatPhone(user.phone) : 'Not added'}
              </DetailRow>
              {user.company && (
                <>
                  <DetailRow icon={Building2} label="Company name">
                    {user.company.name}
                  </DetailRow>
                  <DetailRow icon={ReceiptText} label="GSTIN">
                    {user.company.gstin ?? 'Not added'}
                  </DetailRow>
                </>
              )}
              <DetailRow icon={CalendarDays} label="Member since">
                {formatDateLong(user.createdAt)}
              </DetailRow>
            </dl>
          </Card>
          <ChangePasswordCard />
        </div>
      </div>

      {isCustomer && (
        <FormModal
          open={editing}
          onClose={() => setEditing(false)}
          title="Edit your details"
          description="To change the email address you log in with, please contact us."
          schema={profileSchema}
          defaults={PROFILE_DEFAULTS}
          record={profileRecord}
          submitLabel="Save details"
          onSubmit={saveProfile}
        >
          {({ register, formState: { errors } }) =>
            PROFILE_FIELDS.map((field) => (
              <FormField key={field.name} field={field} register={register} errors={errors} />
            ))
          }
        </FormModal>
      )}
    </Container>
  );
}

function RecentOrders() {
  const query = useApiQuery('/orders?pageSize=3');
  const data = query.data;

  return (
    <Card className="h-full">
      <CardHeader
        title="Latest order requests"
        actions={
          data?.total > 0 && (
            <Link
              to="/account/orders"
              className="text-sm font-semibold text-primary-700 hover:underline"
            >
              View all ({data.total})
            </Link>
          )
        }
      />
      {query.error && !data ? (
        <ErrorState message={query.error.message} onRetry={query.reload} />
      ) : !data ? (
        <LoadingRegion label="Loading order requests…" className="flex flex-col gap-3 px-6 pb-6">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </LoadingRegion>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No order requests yet"
          description="Browse the catalogue, choose grades and pack sizes, and send your first request."
          action={<ButtonLink to="/products">Browse products</ButtonLink>}
        />
      ) : (
        <ul className="divide-y divide-neutral-100 px-5 pb-3 sm:px-6">
          {data.items.map((order) => (
            <li key={order.orderNumber} className="flex flex-wrap items-center gap-3 py-3.5">
              <div className="min-w-0 flex-1">
                <Link
                  to={`/account/orders/${order.orderNumber}`}
                  className="font-mono text-sm font-semibold text-primary-700 hover:underline"
                >
                  {order.orderNumber}
                </Link>
                <p className="truncate text-sm text-neutral-600">
                  {formatDate(order.createdAt)} · {order.productNames.join(', ')}
                  {order.itemCount > order.productNames.length ? '…' : ''}
                </p>
              </div>
              <span className="text-sm font-medium text-neutral-900 tabular-nums">
                {Number(order.subtotal) > 0 ? formatINR(order.subtotal) : 'Quote'}
              </span>
              <OrderStatusBadge status={order.status} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
