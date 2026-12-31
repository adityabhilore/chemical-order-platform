import { CircleAlert } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { describedBy, useFieldIds } from './field-utils.js';

/** Checkbox with its label on the right, an optional description, and inline error. */
export function CheckboxField({ label, description, error, id, className, ...props }) {
  const ids = useFieldIds(id);
  const hint = description;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-start gap-3">
        <input
          id={ids.fieldId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy({ error, hint, ...ids })}
          className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-neutral-450 accent-primary-600 disabled:cursor-not-allowed"
          {...props}
        />
        <div className="text-sm">
          <label htmlFor={ids.fieldId} className="cursor-pointer font-medium text-neutral-800">
            {label}
          </label>
          {description && !error && (
            <p id={ids.hintId} className="text-neutral-600">
              {description}
            </p>
          )}
        </div>
      </div>
      {error && (
        <p
          id={ids.errorId}
          className="flex items-start gap-1 pl-7 text-xs font-medium text-danger-700"
        >
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}
