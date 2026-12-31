// Admin: one enquiry. Message, sender, status, private team notes and its emails (D-065).
import { zodResolver } from '@hookform/resolvers/zod';
import { ENQUIRY_STATUSES } from '@bhilore/shared/constants/content';
import { enquiryUpdateSchema } from '@bhilore/shared/schemas/content';
import { Inbox, Lock, Mail, MessageCircle, Phone } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { useToast } from '../../../components/feedback/toast-context.js';
import {
  EnquiryStatusBadge,
  NotificationStatusBadge,
} from '../../../components/status/StatusBadges.jsx';
import {
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingRegion,
  PageHeader,
  SelectField,
  Skeleton,
  TextAreaField,
  buttonStyles,
} from '../../../components/ui';
import { buildWhatsappLink } from '../../../config/site.js';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { api } from '../../../lib/apiClient.js';
import { applyServerFieldErrors } from '../../../lib/formErrors.js';
import { formatDateTime, formatPhone } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';
import { RetryEmailButton } from '../notifications/RetryEmailButton.jsx';
import { isRetryableType, notificationTypeLabel } from '../notifications/notificationLabels.js';

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-neutral-600">{label}</dt>
      <dd className="mt-0.5 text-sm wrap-anywhere text-neutral-900">{children}</dd>
    </div>
  );
}

function ManageCard({ enquiry, onSaved }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(enquiryUpdateSchema),
    values: { status: enquiry.status, internalNotes: enquiry.internalNotes ?? '' },
  });

  async function save(values) {
    try {
      const data = await api.patch(`/admin/enquiries/${enquiry.id}`, values);
      reset({ status: data.enquiry.status, internalNotes: data.enquiry.internalNotes ?? '' });
      toast.success('Enquiry saved.');
      onSaved(data.enquiry);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, ['status', 'internalNotes'])) {
        toast.error(error.message);
      }
    }
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-4 text-neutral-500" aria-hidden="true" /> Follow-up
          </span>
        }
        description="Private to the team. The sender never sees this."
      />
      <CardBody>
        <form noValidate onSubmit={handleSubmit(save)} className="flex flex-col gap-4">
          <SelectField
            label="Status"
            options={ENQUIRY_STATUSES}
            error={errors.status?.message}
            {...register('status')}
          />
          <TextAreaField
            label="Team notes"
            rows={5}
            placeholder="e.g. Called back on 18-12, sent quote for 25 kg"
            error={errors.internalNotes?.message}
            {...register('internalNotes')}
          />
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Save
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

function EmailsCard({ enquiry, onChanged }) {
  return (
    <Card>
      <CardHeader title="Emails" />
      {enquiry.notifications.length === 0 ? (
        <CardBody>
          <p className="text-sm text-neutral-600">No emails for this enquiry.</p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {enquiry.notifications.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm sm:px-6"
            >
              <div className="min-w-0">
                <p className="font-medium text-neutral-900">{notificationTypeLabel(row.type)}</p>
                <p className="break-all text-neutral-700">{row.recipient}</p>
                <p className="text-xs text-neutral-600">
                  {formatDateTime(row.sentAt ?? row.createdAt)} · {row.attempts} attempt
                  {row.attempts === 1 ? '' : 's'}
                </p>
                {row.status === 'FAILED' && row.lastError && (
                  <p className="mt-1 text-xs text-danger-700">{row.lastError}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <NotificationStatusBadge status={row.status} />
                {row.status === 'FAILED' && isRetryableType(row.type) && (
                  <RetryEmailButton notification={row} onDone={onChanged} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function EnquiryDetailPage() {
  const { id } = useParams();
  const query = useApiQuery(`/admin/enquiries/${encodeURIComponent(id)}`);
  const enquiry = query.data?.enquiry;
  const crumbs = [
    { label: 'Admin', to: '/admin' },
    { label: 'Enquiries', to: '/admin/enquiries' },
  ];

  if (query.error) {
    const missing = query.error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title="Enquiry · Admin" />
        <PageHeader title="Enquiry" breadcrumbs={[...crumbs, { label: 'Not found' }]} />
        <Card>
          {missing ? (
            <EmptyState
              icon={Inbox}
              titleAs="h2"
              title="This enquiry was not found"
              action={<ButtonLink to="/admin/enquiries">Back to enquiries</ButtonLink>}
            />
          ) : (
            <ErrorState titleAs="h2" message={query.error.message} onRetry={query.reload} />
          )}
        </Card>
      </div>
    );
  }

  if (!enquiry || enquiry.id !== id) {
    return (
      <LoadingRegion label="Loading the enquiry…" className="flex flex-col gap-6">
        <Skeleton className="h-16 w-2/3 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </LoadingRegion>
    );
  }

  const mobile = enquiry.phone ? `91${enquiry.phone}` : null;
  const whatsapp = mobile
    ? buildWhatsappLink(mobile, `Hello ${enquiry.name}, thank you for your enquiry.`)
    : null;
  const replySubject = enquiry.productName
    ? `Re: your enquiry about ${enquiry.productName}`
    : 'Re: your enquiry';

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`Enquiry from ${enquiry.name} · Admin`} />
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            Enquiry from {enquiry.name}
            <EnquiryStatusBadge status={enquiry.status} />
          </span>
        }
        description={`Received ${formatDateTime(enquiry.createdAt)}`}
        breadcrumbs={[...crumbs, { label: enquiry.name }]}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Message"
              description={
                enquiry.productName ? (
                  <>
                    About{' '}
                    {enquiry.product ? (
                      <Link
                        to={`/admin/products/${enquiry.product.id}`}
                        className="font-medium text-primary-700 hover:underline"
                      >
                        {enquiry.productName}
                      </Link>
                    ) : (
                      <span className="font-medium">{enquiry.productName} (product removed)</span>
                    )}
                  </>
                ) : (
                  'From the Contact page'
                )
              }
            />
            <CardBody>
              <p className="text-sm leading-relaxed whitespace-pre-line text-neutral-800">
                {enquiry.message}
              </p>
            </CardBody>
          </Card>
          <EmailsCard enquiry={enquiry} onChanged={query.reload} />
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Sender" />
            <CardBody>
              <dl className="grid gap-4">
                <Detail label="Name">{enquiry.name}</Detail>
                <Detail label="Company">{enquiry.companyName ?? 'Not given'}</Detail>
                <Detail label="Email">{enquiry.email}</Detail>
                <Detail label="Mobile">
                  {enquiry.phone ? formatPhone(enquiry.phone) : 'Not given'}
                </Detail>
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={`mailto:${enquiry.email}?subject=${encodeURIComponent(replySubject)}`}
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                >
                  <Mail className="size-4" aria-hidden="true" /> Reply by email
                </a>
                {enquiry.phone && (
                  <a
                    href={`tel:+91${enquiry.phone}`}
                    className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                  >
                    <Phone className="size-4" aria-hidden="true" /> Call
                  </a>
                )}
                {whatsapp && (
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                  >
                    <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
              </div>
            </CardBody>
          </Card>
          <ManageCard
            enquiry={enquiry}
            onSaved={(updated) => query.setData({ enquiry: updated })}
          />
        </div>
      </div>
    </div>
  );
}
