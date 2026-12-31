// Temporary page for routes whose feature is built in a later phase.
// It states plainly what is coming instead of showing fake content.
import { ArrowLeft, Hammer } from 'lucide-react';
import { Container } from '../components/layout/Container.jsx';
import { Badge, ButtonLink, PageHeader } from '../components/ui';
import { PageTitle } from '../site/PageTitle.jsx';

export default function PlannedPage({ title, phase, description, area = 'public' }) {
  const content = (
    <>
      <PageTitle title={title} />
      <PageHeader title={title} description={description} />
      <section
        aria-labelledby="planned-title"
        className="mt-6 rounded-2xl border border-neutral-200 bg-white px-6 py-14 text-center"
      >
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-primary-50 text-primary-700">
          <Hammer className="size-6" aria-hidden="true" />
        </span>
        <Badge tone="neutral" className="mt-5">
          Phase {phase}
        </Badge>
        <h2 id="planned-title" className="mt-3 text-xl font-semibold text-neutral-950">
          Being built
        </h2>
        <p className="mx-auto mt-2 max-w-md text-neutral-600">
          This page is delivered in Phase {phase} of the project plan.
        </p>
        {area === 'public' && (
          <ButtonLink to="/home" variant="secondary" leftIcon={ArrowLeft} className="mt-6">
            Back to home
          </ButtonLink>
        )}
      </section>
    </>
  );

  if (area === 'admin') return content;
  return <Container className="py-10 sm:py-14">{content}</Container>;
}
