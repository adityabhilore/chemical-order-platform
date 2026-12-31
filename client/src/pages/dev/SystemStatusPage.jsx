// DEVELOPMENT ONLY (/dev/status): proves the frontend reaches the API and the database.
// Moved here from App.jsx in Phase 2; not included in production builds.
import { useEffect, useState } from 'react';
import { CircleCheck, CircleX, RefreshCw } from 'lucide-react';
import { Container } from '../../components/layout/Container.jsx';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  LoadingRegion,
  SkeletonText,
} from '../../components/ui';
import { api } from '../../lib/apiClient.js';

function StatusRow({ label, ok, value }) {
  return (
    <div className="flex items-center justify-between border-b border-neutral-200 py-3 last:border-b-0">
      <span className="text-sm text-neutral-600">{label}</span>
      <span className="flex items-center gap-2 text-sm font-medium text-neutral-900">
        {ok ? (
          <CircleCheck className="size-4 text-success-700" aria-hidden="true" />
        ) : (
          <CircleX className="size-4 text-danger-700" aria-hidden="true" />
        )}
        {value}
      </span>
    </div>
  );
}

export default function SystemStatusPage() {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    api
      .get('/health')
      .then((data) => !ignore && setState({ loading: false, data, error: null }))
      .catch((error) => !ignore && setState({ loading: false, data: null, error }));
    return () => {
      ignore = true;
    };
  }, [attempt]);

  const checkAgain = () => {
    setState({ loading: true, data: null, error: null });
    setAttempt((n) => n + 1);
  };

  const { loading, data, error } = state;

  return (
    <Container className="max-w-xl py-12">
      <title>System status (dev)</title>
      <Card>
        <CardHeader
          as="h1"
          title="System status"
          description="Developer page: frontend → API → PostgreSQL"
        />
        <CardBody>
          {loading && (
            <LoadingRegion label="Checking API and database">
              <SkeletonText lines={3} />
            </LoadingRegion>
          )}
          {!loading && data && (
            <div>
              <StatusRow label="Frontend → API" ok value="Connected" />
              <StatusRow
                label="API → PostgreSQL"
                ok={data.database === 'up'}
                value={data.database === 'up' ? `Connected (${data.databaseLatencyMs} ms)` : 'Down'}
              />
              <StatusRow label="Server uptime" ok value={`${data.uptimeSeconds}s`} />
            </div>
          )}
          {!loading && error && (
            <Alert
              tone="danger"
              title={
                error.status === 503
                  ? 'API is running, but it cannot reach the database.'
                  : 'Cannot reach the API.'
              }
            >
              {error.status === 503
                ? 'Check DATABASE_URL in server/.env and that PostgreSQL is running.'
                : error.message}
            </Alert>
          )}
          <Button
            variant="secondary"
            className="mt-6"
            leftIcon={RefreshCw}
            loading={loading}
            onClick={checkAgain}
          >
            Check again
          </Button>
        </CardBody>
      </Card>
    </Container>
  );
}
