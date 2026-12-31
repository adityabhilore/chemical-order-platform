// Upload / replace / remove ONE image that is saved straight away (site logo, home page
// photo, blog cover). Same steps as the category image panel: pick → Upload → saved.
import { useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { api } from '../../lib/apiClient.js';
import { checkFile, IMAGE_ACCEPT } from '../../lib/forms.js';
import { useConfirm } from '../feedback/confirm-context.js';
import { useToast } from '../feedback/toast-context.js';
import { Alert, Button, FileField } from '../ui';
import { Thumbnail } from './Thumbnail.jsx';

/**
 * @param {string} endpoint      e.g. /admin/site/logo (POST uploads, DELETE removes)
 * @param {string|null} imageUrl the current image
 * @param {(data) => void} onChanged  called with the API answer after a change
 */
export function ImageUploadPanel({
  label,
  endpoint,
  imageUrl,
  previewAlt = '',
  hint = 'JPG, PNG or WebP, up to 5 MB. Saved straight away.',
  emptyNote = 'No image yet.',
  ratio = 'aspect-square',
  previewClassName = 'size-24',
  onChanged,
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  async function upload() {
    const problem = checkFile(file, 'image');
    if (problem) {
      setFileError(problem);
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const data = await api.post(endpoint, body);
      setFile(null);
      setInputKey((key) => key + 1);
      toast.success(`${label} saved`);
      onChanged?.(data);
    } catch (error) {
      setFileError(error.message);
    } finally {
      setUploading(false);
    }
  }

  async function remove() {
    let answer;
    const removed = await confirm({
      title: `Remove ${label.toLowerCase()}?`,
      description: 'The image file will be deleted.',
      confirmLabel: 'Remove',
      tone: 'danger',
      onConfirm: async () => {
        answer = await api.delete(endpoint);
      },
    });
    if (removed) {
      toast.success(`${label} removed`);
      onChanged?.(answer);
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <Thumbnail
        src={imageUrl}
        alt={imageUrl ? previewAlt : ''}
        width={160}
        ratio={ratio}
        className={`${previewClassName} shrink-0`}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <FileField
          key={inputKey}
          label={imageUrl ? `Replace ${label.toLowerCase()}` : `Choose ${label.toLowerCase()}`}
          hint={hint}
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
        {!imageUrl && !file && <Alert tone="info">{emptyNote}</Alert>}
      </div>
    </div>
  );
}
