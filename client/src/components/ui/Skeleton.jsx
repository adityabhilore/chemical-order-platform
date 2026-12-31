import { cn } from '../../lib/cn.js';

/** Grey placeholder block shown while data loads. Size it with classes: "h-4 w-32". */
export function Skeleton({ className }) {
  return (
    <div className={cn('animate-pulse rounded-md bg-neutral-200', className)} aria-hidden="true" />
  );
}

/** Several text-like lines; the last one is shorter, like a real paragraph. */
export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={cn('flex flex-col gap-2', className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={cn('h-3.5', index === lines - 1 ? 'w-3/5' : 'w-full')} />
      ))}
    </div>
  );
}

/** Wrap skeletons in this so screen readers hear "Loading…" once. */
export function LoadingRegion({ label = 'Loading…', className, children }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
