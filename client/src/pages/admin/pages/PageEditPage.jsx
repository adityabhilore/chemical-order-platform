// Admin > Pages & policies > Edit (decision D-072): page title, publication status and the
// page text in the Word-style editor (with headings, quotes and links). The server keeps
// only safe formatting and moves "Last updated" only when the text itself changes.
import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CONTENT_PAGES } from '@bhilore/shared/constants/content';
import { contentPageSchema } from '@bhilore/shared/schemas/content';
import { ExternalLink, FileQuestion, Save } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { useParams } from 'react-router';
import { useToast } from '../../../components/feedback/toast-context.js';
import {
  Alert,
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
  TextField,
  buttonStyles,
} from '../../../components/ui';
import { RichTextEditor } from '../../../components/ui/RichTextEditor.jsx';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { api } from '../../../lib/apiClient.js';
import { applyServerFieldErrors } from '../../../lib/formErrors.js';
import { formatDateLong, formatDateTime } from '../../../lib/format.js';
import { formattedHtmlToPlain } from '../../../lib/formattedHtml.js';
import { PageTitle } from '../../../site/PageTitle.jsx';
import { PageStatusBadge } from './PagesListPage.jsx';

const FIELDS = ['title', 'content', 'isPublished'];
const STATUS_OPTIONS = [
  { value: 'true', label: 'Published' },
  { value: 'false', label: 'Unpublished' },
];

const toFormValues = (page) => ({
  title: page.title,
  content: page.content ?? '',
  isPublished: String(page.isPublished),
});

function PageForm({ page, onSaved }) {
  const toast = useToast();
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(contentPageSchema), defaultValues: toFormValues(page) });

  // Warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  async function save(values) {
    if (values.isPublished && !formattedHtmlToPlain(values.content)) {
      setError('content', { message: 'Write the page text before publishing it' });
      return;
    }
    try {
      const data = await api.patch(`/admin/site/pages/${page.key}`, values);
      reset(toFormValues(data.page));
      toast.success(
        data.page.isPublished
          ? `"${data.page.title}" saved and shown on the website.`
          : `"${data.page.title}" saved. It is hidden from the website.`,
      );
      onSaved(data.page);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, FIELDS)) toast.error(error.message);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(save)} className="flex flex-col gap-6">
      <Card>
        <CardBody className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Page title"
              required
              error={errors.title?.message}
              {...register('title')}
            />
            <SelectField
              label="Publication status"
              required
              options={STATUS_OPTIONS}
              hint="Unpublished pages do not open on the website."
              error={errors.isPublished?.message}
              {...register('isPublished')}
            />
          </div>
          <Controller
            name="content"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                label="Page text"
                pageTools
                tall
                hint="Use Heading and Subheading for sections, so visitors can scan the page."
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.content?.message}
              />
            )}
          />
        </CardBody>
      </Card>
      <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <p className="mr-auto text-sm text-neutral-600" aria-live="polite">
          {isDirty ? 'You have unsaved changes.' : 'All changes saved.'}
        </p>
        <Button type="submit" leftIcon={Save} loading={isSubmitting} disabled={!isDirty}>
          Save page
        </Button>
      </div>
    </form>
  );
}

function DetailsCard({ page }) {
  return (
    <Card>
      <CardHeader title="Details" actions={<PageStatusBadge published={page.isPublished} />} />
      <CardBody className="flex flex-col gap-4">
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-neutral-600">Web address</dt>
            <dd className="text-right font-medium text-neutral-900">/{page.slug}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-neutral-600">Last updated (shown to visitors)</dt>
            <dd className="text-right">{formatDateLong(page.contentUpdatedAt)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-neutral-600">Last saved</dt>
            <dd className="text-right">{formatDateTime(page.updatedAt)}</dd>
          </div>
        </dl>
        {page.isPublished ? (
          <a
            href={`/${page.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonStyles({ variant: 'secondary', fullWidth: true })}
          >
            View on the website <ExternalLink className="size-4" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <Alert tone="info">
            Hidden from the website. Choose “Published” and save to show it.
          </Alert>
        )}
        <p className="text-sm text-neutral-600">
          “Last updated” changes only when the page text changes, not when you only change the title
          or status.
        </p>
      </CardBody>
    </Card>
  );
}

export default function PageEditPage() {
  const { slug } = useParams();
  const known = CONTENT_PAGES.find((page) => page.slug === slug);
  const query = useApiQuery(known ? `/admin/site/pages/${known.key}` : null);
  const page = query.data?.page;
  const crumbs = [
    { label: 'Admin', to: '/admin' },
    { label: 'Pages & policies', to: '/admin/pages' },
  ];

  if (!known || query.error) {
    const missing = !known || query.error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title="Page · Admin" />
        <PageHeader title="Edit page" breadcrumbs={[...crumbs, { label: 'Not found' }]} />
        <Card>
          {missing ? (
            <EmptyState
              titleAs="h2"
              icon={FileQuestion}
              title="This page was not found"
              description="Choose a page from the list."
              action={<ButtonLink to="/admin/pages">Back to pages & policies</ButtonLink>}
            />
          ) : (
            <ErrorState titleAs="h2" message={query.error.message} onRetry={query.reload} />
          )}
        </Card>
      </div>
    );
  }

  if (!page || page.key !== known.key) {
    return (
      <LoadingRegion label="Loading the page…" className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Skeleton className="h-[36rem] rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </LoadingRegion>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`${page.title} · Admin`} />
      <PageHeader
        title="Edit page"
        description={page.title}
        breadcrumbs={[...crumbs, { label: page.title }]}
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <PageForm key={page.key} page={page} onSaved={(saved) => query.setData({ page: saved })} />
        <div className="xl:sticky xl:top-6">
          <DetailsCard page={page} />
        </div>
      </div>
    </div>
  );
}
