import { ArrowLeft } from 'lucide-react';
import { Container } from '../components/layout/Container.jsx';
import { ButtonLink } from '../components/ui';
import { PageTitle } from '../site/PageTitle.jsx';

export default function NotFoundPage() {
  return (
    <Container className="flex flex-col items-center py-24 text-center sm:py-32">
      <PageTitle title={'Page not found'} />
      <p className="text-sm font-semibold text-accent-700">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-4 max-w-md text-neutral-600">
        The page you are looking for does not exist or has been moved.
      </p>
      <ButtonLink to="/home" className="mt-8" leftIcon={ArrowLeft}>
        Back to home
      </ButtonLink>
    </Container>
  );
}
