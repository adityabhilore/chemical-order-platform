// Long text with simple formatting marks (## heading, - list, **bold**, [link](https://…)),
// with "Write" and "Preview" views. The preview uses the same RichText component as the
// website, so what the team sees is what customers will see.
import { useState } from 'react';
import { Eye, PencilLine } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { RichText } from '../content/RichText.jsx';
import { FORMATTING_HELP } from '../content/richTextParse.js';
import { TextAreaField } from '../ui';

function ViewButton({ active, icon: Icon, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
        active ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900',
      )}
      {...props}
    >
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </button>
  );
}

/** Use with React Hook Form: <FormattedTextField label="Text" value={watch('content')} {...register('content')} /> */
export function FormattedTextField({ label, value, error, rows = 16, hint, required, ...field }) {
  const [preview, setPreview] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={`${label}: view`}
          className="inline-flex rounded-xl bg-neutral-100 p-1"
        >
          <ViewButton active={!preview} icon={PencilLine} onClick={() => setPreview(false)}>
            Write
          </ViewButton>
          <ViewButton active={preview} icon={Eye} onClick={() => setPreview(true)}>
            Preview
          </ViewButton>
        </div>
        <details className="text-sm text-neutral-600">
          <summary className="cursor-pointer rounded font-medium text-primary-700">
            Formatting help
          </summary>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl border border-neutral-200 bg-white p-3">
            {FORMATTING_HELP.map(([mark, meaning]) => (
              <div key={mark} className="contents">
                <dt className="font-mono text-xs text-neutral-900">{mark}</dt>
                <dd className="text-xs">{meaning}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>

      {/* The textarea stays in the page while previewing, so the form keeps its value */}
      <div className={preview ? 'hidden' : undefined}>
        <TextAreaField
          label={label}
          rows={rows}
          hint={hint}
          error={error}
          required={required}
          inputClassName="font-mono text-sm leading-relaxed"
          {...field}
        />
      </div>
      {preview && (
        <div className="min-h-48 rounded-xl border border-neutral-200 bg-white p-5">
          <p className="mb-4 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            Preview
          </p>
          {value?.trim() ? (
            <RichText source={value} />
          ) : (
            <p className="text-sm text-neutral-500">Nothing written yet.</p>
          )}
          {error && <p className="mt-3 text-sm text-danger-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
