import { useEffect, useId, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { FormField } from '../../../components/admin/FormField.jsx';
import { Thumbnail } from '../../../components/admin/Thumbnail.jsx';
import { useConfirm } from '../../../components/feedback/confirm-context.js';
import { useToast } from '../../../components/feedback/toast-context.js';
import { Alert, Button, FileField, Modal } from '../../../components/ui';
import { api } from '../../../lib/apiClient.js';
import { checkFile, IMAGE_ACCEPT, showSaveError, toFormValues } from '../../../lib/forms.js';

/** Add / edit dialog for one master record. `item` null = add. */
export function MasterFormModal({ config, open, item, options, onClose, onSaved, onImageChanged }) {
  const toast = useToast();
  const formId = useId();
  const isNew = !item;
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(config.schema), defaultValues: config.defaults });

  // Fill the form each time the dialog opens (empty for "add", the record for "edit")
  useEffect(() => {
    if (open) reset(toFormValues(item, config.defaults));
  }, [open, item, reset, config.defaults]);

  async function onSubmit(values) {
    try {
      const data = isNew
        ? await api.post(config.apiPath, values)
        : await api.patch(`${config.apiPath}/${item.id}`, values);
      onSaved(data.item, isNew);
    } catch (error) {
      showSaveError(error, { setError, fields: Object.keys(config.defaults), toast });
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!isSubmitting}
      size="lg"
      title={isNew ? `Add ${config.singular}` : `Edit ${config.singular}`}
      description={config.privateNote}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={isSubmitting}>
            {isNew ? `Add ${config.singular}` : 'Save changes'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="grid gap-4 sm:grid-cols-2"
      >
        {config.fields.map((field) => (
          <FormField
            key={field.name}
            field={field}
            register={register}
            control={control}
            errors={errors}
            choices={field.choices?.(options, item)}
          />
        ))}
      </form>

      {config.media &&
        (isNew ? (
          <p className="mt-5 text-sm text-neutral-600">
            You can add the {config.media.label.toLowerCase()} after saving.
          </p>
        ) : (
          <MasterImagePanel key={item.id} config={config} item={item} onChanged={onImageChanged} />
        ))}
    </Modal>
  );
}

/** Category image / brand logo: upload, replace, remove (saved immediately). */
function MasterImagePanel({ config, item, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { route, urlField, label } = config.media;
  const endpoint = `${config.apiPath}/${item.id}/${route}`;
  const [imageUrl, setImageUrl] = useState(item[urlField]);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  async function upload() {
    const problem = checkFile(file, 'image');
    if (problem) return setFileError(problem);
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const data = await api.post(endpoint, body);
      setImageUrl(data.item[urlField]);
      setFile(null);
      setInputKey((key) => key + 1);
      toast.success(`${label} saved`);
      onChanged?.();
    } catch (error) {
      setFileError(error.message);
    } finally {
      setUploading(false);
    }
    return undefined;
  }

  async function remove() {
    const removed = await confirm({
      title: `Remove ${label.toLowerCase()}?`,
      description: 'The image file will be deleted.',
      confirmLabel: 'Remove',
      tone: 'danger',
      onConfirm: () => api.delete(endpoint),
    });
    if (removed) {
      setImageUrl(null);
      toast.success(`${label} removed`);
      onChanged?.();
    }
  }

  return (
    <section aria-labelledby={`${item.id}-media`} className="mt-6 border-t border-neutral-200 pt-5">
      <h3 id={`${item.id}-media`} className="text-sm font-semibold text-neutral-900">
        {label}
      </h3>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
        <Thumbnail
          src={imageUrl}
          alt={imageUrl ? `${label} of ${item.name}` : ''}
          width={96}
          className="size-24 shrink-0"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <FileField
            key={inputKey}
            label={imageUrl ? 'Replace with' : 'Choose an image'}
            hint="JPG, PNG or WebP, up to 5 MB. Saved straight away."
            accept={IMAGE_ACCEPT}
            error={fileError}
            onChange={(selected) => {
              setFile(selected);
              setFileError(null);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              leftIcon={ImagePlus}
              onClick={upload}
              loading={uploading}
              disabled={!file}
            >
              Upload
            </Button>
            {imageUrl && (
              <Button
                size="sm"
                variant="danger-ghost"
                leftIcon={Trash2}
                onClick={remove}
                disabled={uploading}
              >
                Remove
              </Button>
            )}
          </div>
          {!imageUrl && !file && (
            <Alert tone="info">No image yet. A neutral placeholder is shown instead.</Alert>
          )}
        </div>
      </div>
    </section>
  );
}
