import { useId, useLayoutEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { showSaveError, toFormValues } from '../../lib/forms.js';
import { useToast } from '../feedback/toast-context.js';
import { Button } from '../ui/Button.jsx';
import { Modal } from '../ui/Modal.jsx';

/**
 * Dialog with a form validated by a shared Zod schema.
 * - Filled from `record` (or `defaults`) each time it opens.
 * - `onSubmit(values)` saves; the PARENT closes the dialog when it succeeds.
 *   If it throws, the server's errors appear next to the fields (or in a toast).
 * - `children(form)` renders the fields: form = React Hook Form's useForm() result.
 *
 * Keep `defaults` a constant (outside the component), so the form is not reset on every render.
 */
export function FormModal({
  open,
  onClose,
  title,
  description,
  schema,
  defaults,
  record = null,
  submitLabel = 'Save',
  onSubmit,
  size = 'lg',
  children,
}) {
  const toast = useToast();
  const formId = useId();
  const form = useForm({ resolver: zodResolver(schema), defaultValues: defaults });
  const { reset, handleSubmit, setError, formState } = form;

  // Layout effect: done before the dialog can be used, so it never clears something that was
  // already filled in (e.g. by a password manager)
  useLayoutEffect(() => {
    if (open) reset(toFormValues(record, defaults));
  }, [open, record, defaults, reset]);

  async function submit(values) {
    try {
      await onSubmit(values);
    } catch (error) {
      showSaveError(error, { setError, fields: Object.keys(defaults), toast });
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!formState.isSubmitting}
      size={size}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={formState.isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={formState.isSubmitting}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit(submit)}
        className="grid gap-4 sm:grid-cols-2"
      >
        {children(form)}
      </form>
    </Modal>
  );
}
