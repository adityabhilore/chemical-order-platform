import { cn } from '../../lib/cn.js';
import { Field } from './Field.jsx';
import { CONTROL_CLASSES, controlBorder, describedBy, useFieldIds } from './field-utils.js';

/**
 * Text input with label, hint and inline error. Works directly with React Hook Form:
 *   <TextField label="Email" type="email" required error={errors.email?.message} {...register('email')} />
 * (React 19 passes `ref` as a normal prop, so register()'s ref reaches the <input>.)
 */
export function TextField({
  label,
  labelClassName,
  hint,
  error,
  required,
  optional,
  id,
  leftIcon: LeftIcon,
  className,
  inputClassName,
  ...props
}) {
  const ids = useFieldIds(id);
  return (
    <Field
      label={label}
      labelClassName={labelClassName}
      hint={hint}
      error={error}
      required={required}
      optional={optional}
      className={className}
      {...ids}
    >
      <div className="relative">
        {LeftIcon && (
          <LeftIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500"
            aria-hidden="true"
          />
        )}
        <input
          id={ids.fieldId}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy({ error, hint, ...ids })}
          className={cn(
            CONTROL_CLASSES,
            controlBorder(Boolean(error)),
            'h-11 px-3',
            LeftIcon && 'pl-9',
            inputClassName,
          )}
          {...props}
        />
      </div>
    </Field>
  );
}
