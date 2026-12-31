import { RefreshCw, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { Button } from './Button.jsx';

/** Shown when loading data failed. Offers "Try again" when `onRetry` is given. */
export function ErrorState({
  title = 'Something went wrong',
  message = 'We could not load this information. Please try again.',
  onRetry,
  retrying = false,
  titleAs: Title = 'h3',
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center sm:py-16',
        className,
      )}
    >
      <div className="grid size-14 place-items-center rounded-2xl bg-danger-50 text-danger-700 ring-1 ring-danger-100">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </div>
      <Title className="mt-4 text-base font-semibold text-neutral-900">{title}</Title>
      <p className="mt-1 max-w-sm text-sm text-neutral-600">{message}</p>
      {onRetry && (
        <Button
          variant="secondary"
          className="mt-5"
          leftIcon={RefreshCw}
          loading={retrying}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  );
}
