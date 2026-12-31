import { useState } from 'react';
import { ExternalLink, FilePlus2, FileText, Pencil, Trash2 } from 'lucide-react';
import { DOCUMENT_TYPES, UPLOAD_LIMITS } from '@bhilore/shared/constants/catalogue';
import { documentMetaSchema } from '@bhilore/shared/schemas/catalogue';
import { FormField } from '../../../components/admin/FormField.jsx';
import { FormModal } from '../../../components/admin/FormModal.jsx';
import { useConfirm } from '../../../components/feedback/confirm-context.js';
import { useToast } from '../../../components/feedback/toast-context.js';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  FileField,
  IconButton,
} from '../../../components/ui';
import { api } from '../../../lib/apiClient.js';
import { formatFileSize } from '../../../lib/cloudinary.js';
import { checkFile, DOCUMENT_ACCEPT } from '../../../lib/forms.js';

const DOCUMENT_DEFAULTS = { type: 'SDS', title: '', isPublic: true };
const TYPE_LABELS = Object.fromEntries(DOCUMENT_TYPES.map((item) => [item.value, item.label]));

export function DocumentsSection({ product, onProductChange }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [dialog, setDialog] = useState({ open: false, document: null });
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const documents = product.documents;
  const full = documents.length >= UPLOAD_LIMITS.maxDocumentsPerProduct;

  function openUpload() {
    setFile(null);
    setFileError(null);
    setDialog({ open: true, document: null });
  }
  const close = () => setDialog((current) => ({ ...current, open: false }));

  async function save(values) {
    if (dialog.document) {
      const data = await api.patch(`/admin/documents/${dialog.document.id}`, values);
      onProductChange(data.product);
      close();
      toast.success('Document saved');
      return;
    }
    const problem = checkFile(file, 'document');
    if (problem) {
      setFileError(problem);
      return;
    }
    const body = new FormData();
    body.append('type', values.type);
    body.append('title', values.title);
    body.append('isPublic', String(values.isPublic ?? true));
    body.append('file', file);
    try {
      const data = await api.post(`/admin/products/${product.id}/documents`, body);
      onProductChange(data.product);
      close();
      toast.success('Document uploaded');
    } catch (error) {
      if (error.details?.some((detail) => detail.field === 'file')) setFileError(error.message);
      else throw error;
    }
  }

  async function remove(document) {
    let updated;
    const deleted = await confirm({
      title: 'Delete document?',
      description: `"${document.title}" will be removed and the file deleted from storage.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        updated = (await api.delete(`/admin/documents/${document.id}`)).product;
      },
    });
    if (deleted) {
      onProductChange(updated);
      toast.success('Document deleted');
    }
  }

  return (
    <Card as="section" id="documents" className="scroll-mt-20" aria-labelledby="documents-heading">
      <CardHeader
        title={<span id="documents-heading">Documents</span>}
        description="Safety Data Sheets, Technical Data Sheets and certificates (PDF, up to 10 MB)."
        actions={
          <Button size="sm" leftIcon={FilePlus2} onClick={openUpload} disabled={full}>
            Upload PDF
          </Button>
        }
      />
      {documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents yet"
          description="Upload the manufacturer's SDS and TDS so customers can download them."
        />
      ) : (
        <ul className="divide-y divide-neutral-200">
          {documents.map((document) => (
            <li
              key={document.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-danger-50 text-danger-700">
                  <FileText className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-neutral-900">
                    {document.title}
                    {document.isPublic ? (
                      <Badge tone="success">Public</Badge>
                    ) : (
                      <Badge tone="warning">Admin only</Badge>
                    )}
                  </p>
                  <p className="truncate text-xs text-neutral-600">
                    {TYPE_LABELS[document.type]} · {document.fileName}
                    {document.fileSizeBytes ? ` · ${formatFileSize(document.fileSizeBytes)}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <a
                  href={document.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex size-8 items-center justify-center rounded-xl text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                >
                  <ExternalLink className="size-5" aria-hidden="true" />
                  <span className="sr-only">Open {document.title} (opens in a new tab)</span>
                </a>
                <IconButton
                  icon={Pencil}
                  size="sm"
                  label={`Edit ${document.title}`}
                  onClick={() => setDialog({ open: true, document })}
                />
                <IconButton
                  icon={Trash2}
                  size="sm"
                  variant="danger"
                  label={`Delete ${document.title}`}
                  onClick={() => remove(document)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <FormModal
        open={dialog.open}
        onClose={close}
        size="md"
        title={dialog.document ? 'Edit document' : 'Upload document'}
        schema={documentMetaSchema}
        defaults={DOCUMENT_DEFAULTS}
        record={dialog.document}
        submitLabel={dialog.document ? 'Save' : 'Upload'}
        onSubmit={save}
      >
        {({ register, formState }) => {
          const field = (name, label, extra = {}) => (
            <FormField
              field={{ name, label, ...extra }}
              register={register}
              errors={formState.errors}
              choices={extra.choices}
            />
          );
          return (
            <>
              {!dialog.document && (
                <FileField
                  label="PDF file"
                  required
                  accept={DOCUMENT_ACCEPT}
                  hint="PDF only, up to 10 MB."
                  error={fileError}
                  onChange={(selected) => {
                    setFile(selected);
                    setFileError(null);
                  }}
                  className="sm:col-span-2"
                />
              )}
              {field('type', 'Document type', {
                type: 'select',
                required: true,
                choices: DOCUMENT_TYPES,
              })}
              {field('title', 'Title', { required: true, placeholder: 'e.g. Safety Data Sheet' })}
              {field('isPublic', 'Customers can download it', {
                type: 'checkbox',
                span: 2,
                description: 'Untick to keep it for Admin only (e.g. an internal COA).',
              })}
            </>
          );
        }}
      </FormModal>
    </Card>
  );
}
