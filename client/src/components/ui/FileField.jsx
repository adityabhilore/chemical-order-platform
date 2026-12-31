import { cn } from '../../lib/cn.js';
import { Field } from './Field.jsx';
import { describedBy, useFieldIds } from './field-utils.js';

/**
 * File picker with label, hint and inline error.
 * <FileField label="Image" accept="image/png,image/jpeg" onChange={(file) => …} error={…} />
 */
export function FileField({ label, hint, error, required, id, accept, onChange, className }) {
  const ids = useFieldIds(id);
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
      {...ids}
    >
      <input
        id={ids.fieldId}
        type="file"
        accept={accept}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy({ error, hint, ...ids })}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        className={cn(
          'block w-full cursor-pointer rounded-xl border bg-white text-sm text-neutral-700 shadow-xs',
          'file:mr-3 file:cursor-pointer file:border-0 file:border-r file:border-neutral-200 file:bg-neutral-50 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-primary-700',
          'hover:file:bg-primary-50 focus-visible:outline-none focus:border-primary-600 focus:ring-4 focus:ring-primary-500/15',
          error ? 'border-danger-700' : 'border-neutral-450',
        )}
      />
    </Field>
  );
}
