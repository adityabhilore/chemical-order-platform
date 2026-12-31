// Admin: write or edit a blog post (decision D-064). Saving keeps the post's status;
// "Publish" and "Move to drafts" are separate, deliberate actions.
import { zodResolver } from '@hookform/resolvers/zod';
import { blogPostSchema } from '@bhilore/shared/schemas/content';
import { EyeOff, ExternalLink, Newspaper, Save, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';
import { FormattedTextField } from '../../../components/admin/FormattedTextField.jsx';
import { ImageUploadPanel } from '../../../components/admin/ImageUploadPanel.jsx';
import { useConfirm } from '../../../components/feedback/confirm-context.js';
import { useToast } from '../../../components/feedback/toast-context.js';
import { BlogStatusBadge } from '../../../components/status/StatusBadges.jsx';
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
  Skeleton,
  TextAreaField,
  TextField,
  buttonStyles,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { api } from '../../../lib/apiClient.js';
import { applyServerFieldErrors } from '../../../lib/formErrors.js';
import { formatDateTime } from '../../../lib/format.js';
import { PageTitle } from '../../../site/PageTitle.jsx';

const FIELDS = ['title', 'slug', 'excerpt', 'content', 'tags', 'coverImageAlt'];

function toFormValues(post) {
  return {
    title: post?.title ?? '',
    slug: post?.slug ?? '',
    excerpt: post?.excerpt ?? '',
    content: post?.content ?? '',
    tags: post?.tags?.join(', ') ?? '',
    coverImageAlt: post?.coverImageAlt ?? '',
  };
}

function PostForm({ post, onSaved }) {
  const toast = useToast();
  const isNew = !post;
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(blogPostSchema), values: toFormValues(post) });
  const content = useWatch({ control, name: 'content' });

  async function save(values) {
    try {
      const data = isNew
        ? await api.post('/admin/blog', values)
        : await api.patch(`/admin/blog/${post.id}`, values);
      reset(toFormValues(data.post));
      toast.success(isNew ? 'Draft saved.' : 'Post saved.');
      onSaved(data.post, { created: isNew });
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, FIELDS)) toast.error(error.message);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(save)} className="flex flex-col gap-6">
      <Card>
        <CardBody className="flex flex-col gap-5">
          <TextField label="Title" required error={errors.title?.message} {...register('title')} />
          <TextField
            label="Web address (slug)"
            optional
            hint={
              isNew
                ? 'Leave empty to make it from the title.'
                : 'Changing it breaks links that were already shared. Empty keeps the current one.'
            }
            error={errors.slug?.message}
            {...register('slug')}
          />
          <TextAreaField
            label="Summary"
            optional
            rows={2}
            hint="One or two sentences, shown on the article cards."
            error={errors.excerpt?.message}
            {...register('excerpt')}
          />
          <TextField
            label="Tags"
            optional
            hint="Separated by commas, e.g. storage, safety (up to 8)"
            error={errors.tags?.message}
            {...register('tags')}
          />
          <TextField
            label="Cover image description"
            optional
            hint="Describes the cover photo for people who cannot see it"
            error={errors.coverImageAlt?.message}
            {...register('coverImageAlt')}
          />
          <FormattedTextField
            label="Article text"
            value={content}
            rows={20}
            error={errors.content?.message}
            {...register('content')}
          />
        </CardBody>
      </Card>
      <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <p className="mr-auto text-sm text-neutral-600" aria-live="polite">
          {isDirty ? 'You have unsaved changes.' : isNew ? 'New draft' : 'All changes saved.'}
        </p>
        <Button type="submit" leftIcon={Save} loading={isSubmitting} disabled={!isNew && !isDirty}>
          {isNew ? 'Save draft' : 'Save'}
        </Button>
      </div>
    </form>
  );
}

function StatusCard({ post, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const published = post.status === 'PUBLISHED';

  async function setStatus(status) {
    setBusy(true);
    try {
      const data = await api.patch(`/admin/blog/${post.id}/status`, { status });
      toast.success(
        status === 'PUBLISHED'
          ? 'Published: the post is on the website.'
          : 'Moved to drafts: hidden from the website.',
      );
      onChanged(data.post);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const deleted = await confirm({
      title: 'Delete this post?',
      description: `"${post.title}" and its cover image will be deleted. This cannot be undone.`,
      confirmLabel: 'Delete post',
      tone: 'danger',
      onConfirm: () => api.delete(`/admin/blog/${post.id}`),
    });
    if (deleted) {
      toast.success('Post deleted.');
      navigate('/admin/blog', { replace: true });
    }
  }

  return (
    <Card>
      <CardHeader title="Status" actions={<BlogStatusBadge status={post.status} />} />
      <CardBody className="flex flex-col gap-4">
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-neutral-600">Last change</dt>
            <dd className="text-right">{formatDateTime(post.updatedAt)}</dd>
          </div>
          {post.publishedAt && (
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-600">First published</dt>
              <dd className="text-right">{formatDateTime(post.publishedAt)}</dd>
            </div>
          )}
          {post.author && (
            <div className="flex justify-between gap-3">
              <dt className="text-neutral-600">Author</dt>
              <dd className="text-right">{post.author.name}</dd>
            </div>
          )}
        </dl>
        {published ? (
          <div className="flex flex-col gap-2">
            <a
              href={`/blog/${post.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles({ variant: 'secondary', fullWidth: true })}
            >
              View on the website <ExternalLink className="size-4" aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            <Button
              variant="ghost"
              leftIcon={EyeOff}
              loading={busy}
              onClick={() => setStatus('DRAFT')}
            >
              Move to drafts
            </Button>
          </div>
        ) : (
          <>
            {!post.content.trim() && (
              <Alert tone="info">Write and save the article text before publishing.</Alert>
            )}
            <Button
              leftIcon={Send}
              loading={busy}
              disabled={!post.content.trim()}
              onClick={() => setStatus('PUBLISHED')}
            >
              Publish
            </Button>
          </>
        )}
        <Button variant="danger-ghost" leftIcon={Trash2} onClick={remove} disabled={busy}>
          Delete post
        </Button>
      </CardBody>
    </Card>
  );
}

export default function BlogEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;
  const query = useApiQuery(isNew ? null : `/admin/blog/${encodeURIComponent(id)}`);
  const post = query.data?.post;
  const crumbs = [
    { label: 'Admin', to: '/admin' },
    { label: 'Blog', to: '/admin/blog' },
  ];

  function saved(updated, { created } = {}) {
    if (created) navigate(`/admin/blog/${updated.id}`, { replace: true });
    else query.setData({ post: updated });
  }

  if (!isNew && query.error) {
    const missing = query.error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title="Blog post · Admin" />
        <PageHeader title="Blog post" breadcrumbs={[...crumbs, { label: 'Not found' }]} />
        <Card>
          {missing ? (
            <EmptyState
              titleAs="h2"
              icon={Newspaper}
              title="This post was not found"
              description="It may have been deleted."
              action={<ButtonLink to="/admin/blog">Back to the blog</ButtonLink>}
            />
          ) : (
            <ErrorState titleAs="h2" message={query.error.message} onRetry={query.reload} />
          )}
        </Card>
      </div>
    );
  }

  if (!isNew && (!post || post.id !== id)) {
    return (
      <LoadingRegion label="Loading the post…" className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Skeleton className="h-[36rem] rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </LoadingRegion>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`${isNew ? 'New post' : post.title} · Admin`} />
      <PageHeader
        title={isNew ? 'New post' : 'Edit post'}
        description={isNew ? 'Saved as a draft first. Publish it when it is ready.' : post.title}
        breadcrumbs={[...crumbs, { label: isNew ? 'New post' : post.title }]}
      />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <PostForm key={post?.id ?? 'new'} post={post} onSaved={saved} />
        {!isNew && (
          <div className="flex flex-col gap-6 xl:sticky xl:top-6">
            <StatusCard post={post} onChanged={(updated) => query.setData({ post: updated })} />
            <Card>
              <CardHeader
                title="Cover image"
                description="Shown at 16:9 on cards and at the top of the article."
              />
              <CardBody>
                <ImageUploadPanel
                  label="Cover image"
                  endpoint={`/admin/blog/${post.id}/cover`}
                  imageUrl={post.coverImageUrl}
                  previewAlt={post.coverImageAlt ?? 'Current cover image'}
                  emptyNote="No cover yet: a neutral placeholder is shown."
                  ratio="aspect-video"
                  previewClassName="w-32"
                  onChanged={(data) => data?.post && query.setData({ post: data.post })}
                />
              </CardBody>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
