import { CircleAlert } from 'lucide-react';
import { cn } from '../../lib/cn.js';

/**
 * Label + control + hint/error. Used inside TextField, SelectField, etc.
 * Shows "*" for required fields and "(optional)" for optional ones.
 */
export function Field({
  label,
  labelClassName,
  labelId,
  fieldId,
  hintId,
  errorId,
  hint,
  error,
  required,
  optional,
  className,
  children,
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label
          id={labelId}
          htmlFor={fieldId}
          className={cn('text-sm font-medium text-neutral-800', labelClassName)}
        >
          {label}
          {required && (
            <span className="text-danger-700" aria-hidden="true">
              {' '}
              *
            </span>
          )}
          {optional && <span className="font-normal text-neutral-600"> (optional)</span>}
        </label>
      )}
      {children}
      {hint && !error && (
        <p id={hintId} className="text-xs text-neutral-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="flex items-start gap-1 text-xs font-medium text-danger-700">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}
