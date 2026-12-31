// Admin > Site content (decisions D-062, D-063): brand, logo, contact details, social
// links, home page text and photo and "Why choose us" cards. Information pages moved to
// Admin > Pages & policies (decision D-072).
// After a save the public website updates straight away (useSite().refresh()).
import { ExternalLink, FileText } from 'lucide-react';
import { ImageUploadPanel } from '../../../components/admin/ImageUploadPanel.jsx';
import {
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  LoadingRegion,
  ButtonLink,
  PageHeader,
  Skeleton,
  buttonStyles,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { PageTitle } from '../../../site/PageTitle.jsx';
import { useSite } from '../../../site/site-context.js';
import { SiteSettingsForm } from './SiteSettingsForm.jsx';

export default function SiteContentPage() {
  const query = useApiQuery('/admin/site');
  const site = useSite();
  const settings = query.data?.settings;

  function changed(data) {
    if (data?.settings) query.setData({ settings: data.settings });
    else query.reload();
    site.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Site content · Admin" />
      <PageHeader
        title="Site content"
        description="What customers see on the website: your brand, contact details, home page and policies."
        breadcrumbs={[{ label: 'Admin', to: '/admin' }, { label: 'Site content' }]}
        actions={
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonStyles({ variant: 'secondary' })}
          >
            View website <ExternalLink className="size-4" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        }
      />

      {query.error && !settings ? (
        <Card>
          <ErrorState message={query.error.message} onRetry={query.reload} />
        </Card>
      ) : !settings ? (
        <LoadingRegion
          label="Loading site content…"
          className="grid gap-6 xl:grid-cols-[1fr_24rem]"
        >
          <Skeleton className="h-[40rem] rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </LoadingRegion>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex min-w-0 flex-col gap-6">
            <SiteSettingsForm
              settings={settings}
              onSaved={(saved) => changed({ settings: saved })}
            />
            <Card>
              <CardHeader
                title="Information pages"
                description="About us, Privacy Policy, Return & Refund Policy, Terms and Shipping are written in their own section."
                actions={
                  <ButtonLink to="/admin/pages" size="sm" variant="secondary" leftIcon={FileText}>
                    Open pages & policies
                  </ButtonLink>
                }
              />
            </Card>
          </div>
          <div className="flex flex-col gap-6 xl:sticky xl:top-6">
            <Card>
              <CardHeader
                title="Logo"
                description="Shown in the header next to the brand name. A wide logo on a transparent background works best."
              />
              <CardBody>
                <ImageUploadPanel
                  label="Logo"
                  endpoint="/admin/site/logo"
                  imageUrl={settings.logoUrl}
                  previewAlt="Current logo"
                  emptyNote="No logo yet: the first letters of the brand name are shown."
                  ratio="aspect-square"
                  onChanged={changed}
                />
              </CardBody>
            </Card>
            <Card>
              <CardHeader
                title="Home page photo"
                description="Large photo in the hero, shown in an arch (portrait 4:5). Use your own photo."
              />
              <CardBody>
                <ImageUploadPanel
                  label="Photo"
                  endpoint="/admin/site/hero-image"
                  imageUrl={settings.heroImageUrl}
                  previewAlt={settings.heroImageAlt ?? 'Current home page photo'}
                  emptyNote="No photo yet: a decorative panel is shown instead."
                  ratio="aspect-4/5"
                  previewClassName="w-24"
                  onChanged={changed}
                />
              </CardBody>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
