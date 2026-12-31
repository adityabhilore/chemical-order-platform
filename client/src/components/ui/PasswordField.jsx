import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { Field } from './Field.jsx';
import { CONTROL_CLASSES, controlBorder, describedBy, useFieldIds } from './field-utils.js';

/** Password input with a show/hide button (fewer typos, no copy-paste needed). */
export function PasswordField({
  label = 'Password',
  hint,
  error,
  required,
  id,
  className,
  ...props
}) {
  const ids = useFieldIds(id);
  const [visible, setVisible] = useState(false);
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
      {...ids}
    >
      <div className="relative">
        <input
          id={ids.fieldId}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy({ error, hint, ...ids })}
          className={cn(CONTROL_CLASSES, controlBorder(Boolean(error)), 'h-11 pr-11 pl-3')}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </Field>
  );
}
