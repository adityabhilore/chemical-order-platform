// Helpers for admin forms (React Hook Form + the shared Zod schemas).
import { UPLOAD_LIMITS } from '@bhilore/shared/constants/catalogue';
import { applyServerFieldErrors } from './formErrors.js';

/**
 * API record -> form values. Inputs need strings: null becomes '', numbers become
 * text, lists (e.g. synonyms) become one item per line. Checkboxes stay true/false.
 * @param {object|null} record
 * @param {Record<string, unknown>} defaults  every form field with its empty value
 */
export function toFormValues(record, defaults) {
  return Object.fromEntries(
    Object.entries(defaults).map(([name, fallback]) => {
      const value = record?.[name];
      if (value === null || value === undefined) return [name, fallback];
      if (typeof value === 'boolean' && typeof fallback === 'string') return [name, String(value)];
      if (Array.isArray(value)) return [name, value.join('\n')];
      if (typeof value === 'number') return [name, String(value)];
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value))
        return [name, value.slice(0, 10)];
      return [name, value];
    }),
  );
}

/**
 * Shows a failed save: errors on the right fields when the server named them,
 * otherwise one toast with the server's message.
 */
export function showSaveError(
  error,
  { setError, fields, toast, fallback = 'Could not save. Please try again.' },
) {
  const shown = setError ? applyServerFieldErrors(error, setError, fields) : false;
  toast.error(shown ? 'Please check the highlighted fields.' : error?.message || fallback);
}

/** Quick check in the browser (the server checks the real file content again). */
export function checkFile(file, kind) {
  if (!file) return 'Choose a file to upload';
  if (kind === 'image') {
    if (!UPLOAD_LIMITS.imageMimeTypes.includes(file.type)) return 'Choose a JPG, PNG or WebP image';
    if (file.size > UPLOAD_LIMITS.imageMaxBytes) return 'The image is larger than 5 MB';
  } else {
    if (file.type !== 'application/pdf') return 'Choose a PDF file';
    if (file.size > UPLOAD_LIMITS.documentMaxBytes) return 'The PDF is larger than 10 MB';
  }
  return null;
}

export const IMAGE_ACCEPT = UPLOAD_LIMITS.imageMimeTypes.join(',');
export const DOCUMENT_ACCEPT = 'application/pdf';

/**
 * Options for a <select> from a list of records. Inactive records are hidden, except
 * the one currently chosen (shown as "(inactive)") so old records still display.
 */
export function selectOptions(records = [], currentId, { label = (record) => record.name } = {}) {
  return records
    .filter((record) => record.isActive || record.id === currentId)
    .map((record) => ({
      value: record.id,
      label: record.isActive ? label(record) : `${label(record)} (inactive)`,
    }));
}

/** Category options with sub-categories indented under their parent. */
export function categoryOptions(
  categories = [],
  currentId,
  { topLevelOnly = false, excludeId } = {},
) {
  const visible = categories.filter(
    (category) => (category.isActive || category.id === currentId) && category.id !== excludeId,
  );
  const tops = visible.filter((category) => !category.parentId);
  const option = (category, prefix = '') => ({
    value: category.id,
    label: `${prefix}${category.name}${category.isActive ? '' : ' (inactive)'}`,
  });
  if (topLevelOnly) return tops.map((category) => option(category));
  const topIds = new Set(tops.map((category) => category.id));
  return [
    ...tops.flatMap((top) => [
      option(top),
      ...visible.filter((child) => child.parentId === top.id).map((child) => option(child, '— ')),
    ]),
    // sub-categories whose parent is inactive are still listed, at the end
    ...visible
      .filter((category) => category.parentId && !topIds.has(category.parentId))
      .map((category) => option(category)),
  ];
}
