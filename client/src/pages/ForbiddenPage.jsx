import { ArrowLeft, ShieldX } from 'lucide-react';
import { ButtonLink } from '../components/ui';
import { PageTitle } from '../site/PageTitle.jsx';

export default function ForbiddenPage() {
  return (
    <main
      id="main-content"
      className="grid min-h-dvh place-items-center bg-linear-to-b from-primary-50/60 to-white px-6"
    >
      <PageTitle title={'No access'} />
      <div className="flex max-w-md flex-col items-center text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-danger-50 text-danger-700 ring-1 ring-danger-100">
          <ShieldX className="size-7" aria-hidden="true" />
        </div>
        <p className="mt-6 text-sm font-semibold text-danger-700">403</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-neutral-900">
          You don&apos;t have access to this area
        </h1>
        <p className="mt-3 text-neutral-600">
          This part of the site is for administrators only. If you think this is a mistake, please
          contact our team.
        </p>
        <ButtonLink to="/home" className="mt-8" leftIcon={ArrowLeft}>
          Back to home
        </ButtonLink>
      </div>
    </main>
  );
}
