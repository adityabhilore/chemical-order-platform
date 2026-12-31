import { ArrowLeft, SearchX } from 'lucide-react';
import { ButtonLink, Card, EmptyState } from '../../components/ui';
import { PageTitle } from '../../site/PageTitle.jsx';

export default function AdminNotFoundPage() {
  return (
    <Card>
      <PageTitle title={'Page not found'} />
      <EmptyState
        icon={SearchX}
        titleAs="h1"
        title="Admin page not found"
        description="This page does not exist in the Admin Panel. Use the menu to find what you need."
        action={
          <ButtonLink to="/admin" variant="secondary" leftIcon={ArrowLeft}>
            Back to dashboard
          </ButtonLink>
        }
      />
    </Card>
  );
}
