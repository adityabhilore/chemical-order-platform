import { Controller } from 'react-hook-form';
import { CheckboxField } from '../ui/CheckboxField.jsx';
import { RichTextEditor } from '../ui/RichTextEditor.jsx';
import { SelectField } from '../ui/SelectField.jsx';
import { TextAreaField } from '../ui/TextAreaField.jsx';
import { TextField } from '../ui/TextField.jsx';
import { cn } from '../../lib/cn.js';

/**
 * Renders one form field from a small description, so config-driven forms stay short:
 * { name, label, type: 'text'|'textarea'|'richtext'|'select'|'checkbox'|'number'|'email'|'url'|
 *   'tel'|'date', required, hint, placeholder, span: 2, rows, description (checkbox),
 *   options (fixed select choices), emptyOption (null = no empty choice) }
 * `choices` = the <select> options for this field. 'richtext' needs `control`.
 */
export function FormField({ field, register, control, errors, choices = [] }) {
  const { name, label, type = 'text', required = false, hint, placeholder, span, rows } = field;
  const error = errors?.[name]?.message;
  const className = cn(span === 2 && 'sm:col-span-2', field.className);

  if (type === 'checkbox') {
    return (
      <CheckboxField
        label={label}
        description={field.description}
        error={error}
        className={className}
        {...register(name)}
      />
    );
  }

  const common = { label, hint, error, required, optional: !required, className };

  if (type === 'richtext') {
    return (
      <Controller
        name={name}
        control={control}
        render={({ field: input }) => (
          <RichTextEditor
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
            value={input.value ?? ''}
            onChange={input.onChange}
            onBlur={input.onBlur}
          />
        )}
      />
    );
  }
  if (type === 'textarea') {
    return (
      <TextAreaField rows={rows ?? 3} placeholder={placeholder} {...common} {...register(name)} />
    );
  }
  if (type === 'select') {
    return (
      <SelectField
        options={field.options ?? choices}
        placeholder={
          field.emptyOption === null
            ? undefined
            : (field.emptyOption ?? (required ? 'Choose…' : 'None'))
        }
        {...common}
        {...register(name)}
      />
    );
  }
  return (
    <TextField
      type={type}
      placeholder={placeholder}
      inputMode={field.inputMode ?? (type === 'number' ? 'numeric' : undefined)}
      autoComplete="off"
      {...common}
      {...register(name)}
    />
  );
}
