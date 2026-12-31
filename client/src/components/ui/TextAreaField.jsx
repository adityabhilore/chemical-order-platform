import { cn } from '../../lib/cn.js';
import { Field } from './Field.jsx';
import { CONTROL_CLASSES, controlBorder, describedBy, useFieldIds } from './field-utils.js';

/** Multi-line text input with label, hint and inline error. */
export function TextAreaField({
  label,
  hint,
  error,
  required,
  optional,
  id,
  rows = 4,
  className,
  inputClassName,
  ...props
}) {
  const ids = useFieldIds(id);
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      optional={optional}
      className={className}
      {...ids}
    >
      <textarea
        id={ids.fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy({ error, hint, ...ids })}
        className={cn(
          CONTROL_CLASSES,
          controlBorder(Boolean(error)),
          'px-3 py-2.5 leading-relaxed',
          inputClassName,
        )}
        {...props}
      />
    </Field>
  );
}
