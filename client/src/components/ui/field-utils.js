// Helpers shared by all form field components (TextField, SelectField, …).
import { useId } from 'react';

/** Shared look of every text input, textarea and select. */
export const CONTROL_CLASSES =
  'block w-full rounded-xl border bg-white text-sm text-neutral-900 shadow-xs ' +
  'placeholder:text-neutral-500 transition duration-150 ' +
  'focus:border-primary-600 focus:ring-4 focus:ring-primary-500/15 focus-visible:outline-none ' +
  'disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500';

export function controlBorder(invalid) {
  return invalid
    ? 'border-danger-700 focus:border-danger-700 focus:ring-danger-600/15'
    : 'border-neutral-450 hover:border-neutral-500';
}

/** Creates the ids that link a label, hint and error message to their input. */
export function useFieldIds(id) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return { fieldId, hintId: `${fieldId}-hint`, errorId: `${fieldId}-error` };
}

/** aria-describedby value: the error if there is one, otherwise the hint. */
export function describedBy({ error, hint, hintId, errorId }) {
  if (error) return errorId;
  if (hint) return hintId;
  return undefined;
}
