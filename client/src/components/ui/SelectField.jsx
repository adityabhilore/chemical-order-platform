import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { Field } from './Field.jsx';
import { CONTROL_CLASSES, controlBorder, describedBy, useFieldIds } from './field-utils.js';

/**
 * Native <select> (best keyboard + mobile support) styled like the other fields.
 * options: [{ value, label, disabled? }]. `placeholder` adds an empty first option.
 */
export function SelectField({
  label,
  labelClassName,
  hint,
  error,
  required,
  optional,
  id,
  options = [],
  placeholder,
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
        <select
          id={ids.fieldId}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy({ error, hint, ...ids })}
          className={cn(
            CONTROL_CLASSES,
            controlBorder(Boolean(error)),
            'h-11 appearance-none pr-9 pl-3',
            inputClassName,
          )}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-neutral-500"
          aria-hidden="true"
        />
      </div>
    </Field>
  );
}
