import { LoaderCircle } from 'lucide-react';

/** Shown for a moment while the app checks whether the user is logged in. */
export function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div role="status" className="grid min-h-dvh place-items-center bg-white">
      <div className="flex flex-col items-center gap-3 text-sm text-neutral-600">
        <LoaderCircle className="size-6 animate-spin text-primary-600" aria-hidden="true" />
        {label}
      </div>
    </div>
  );
}
