import { useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Pencil, Trash2 } from 'lucide-react';
import { UPLOAD_LIMITS } from '@bhilore/shared/constants/catalogue';
import { imageMetaSchema } from '@bhilore/shared/schemas/catalogue';
import { FormField } from '../../../components/admin/FormField.jsx';
import { FormModal } from '../../../components/admin/FormModal.jsx';
import { Thumbnail } from '../../../components/admin/Thumbnail.jsx';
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
import { checkFile, IMAGE_ACCEPT } from '../../../lib/forms.js';

const IMAGE_DEFAULTS = { altText: '' };
const ALT_HINT =
  'Describe the photo for people who cannot see it, e.g. "25 kg bag of sodium hydroxide flakes".';

export function ImagesSection({ product, onProductChange }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [dialog, setDialog] = useState({ open: false, image: null });
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [moving, setMoving] = useState(false);
  const images = product.images;
  const full = images.length >= UPLOAD_LIMITS.maxImagesPerProduct;

  function openUpload() {
    setFile(null);
    setFileError(null);
    setDialog({ open: true, image: null });
  }
  const close = () => setDialog((current) => ({ ...current, open: false }));

  async function save(values) {
    if (dialog.image) {
      const data = await api.patch(`/admin/images/${dialog.image.id}`, values);
      onProductChange(data.product);
      close();
      toast.success('Image description saved');
      return;
    }
    const problem = checkFile(file, 'image');
    if (problem) {
      setFileError(problem);
      return;
    }
    const body = new FormData();
    body.append('altText', values.altText);
    body.append('file', file);
    try {
      const data = await api.post(`/admin/products/${product.id}/images`, body);
      onProductChange(data.product);
      close();
      toast.success('Image uploaded');
    } catch (error) {
      if (error.details?.some((detail) => detail.field === 'file')) setFileError(error.message);
      else throw error;
    }
  }

  async function move(index, direction) {
    const ids = images.map((image) => image.id);
    const target = index + direction;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setMoving(true);
    try {
      const data = await api.put(`/admin/products/${product.id}/images/order`, { ids });
      onProductChange(data.product);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setMoving(false);
    }
  }

  async function remove(image) {
    let updated;
    const deleted = await confirm({
      title: 'Delete image?',
      description: 'The image will be removed from the product and deleted from storage.',
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        updated = (await api.delete(`/admin/images/${image.id}`)).product;
      },
    });
    if (deleted) {
      onProductChange(updated);
      toast.success('Image deleted');
    }
  }

  return (
    <Card as="section" id="images" className="scroll-mt-20" aria-labelledby="images-heading">
      <CardHeader
        title={<span id="images-heading">Images</span>}
        description={`JPG, PNG or WebP, up to 5 MB each, at most ${UPLOAD_LIMITS.maxImagesPerProduct}. The first image is the main one.`}
        actions={
          <Button size="sm" leftIcon={ImagePlus} onClick={openUpload} disabled={full}>
            Upload image
          </Button>
        }
      />
      {images.length === 0 ? (
        <EmptyState
          title="No images yet"
          description="Products without an image show a neutral placeholder. Use real product photos only."
        />
      ) : (
        <ul className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 sm:p-6 lg:grid-cols-4">
          {images.map((image, index) => (
            <li key={image.id} className="flex flex-col gap-2">
              <div className="relative">
                <Thumbnail src={image.url} alt={image.altText} width={240} />
                {index === 0 && (
                  <Badge tone="primary" className="absolute top-2 left-2">
                    Main image
                  </Badge>
                )}
              </div>
              <p className="line-clamp-2 text-xs text-neutral-700">{image.altText}</p>
              <div className="flex flex-wrap gap-1">
                <IconButton
                  icon={ArrowLeft}
                  size="sm"
                  label={`Move image ${index + 1} earlier`}
                  disabled={index === 0 || moving}
                  onClick={() => move(index, -1)}
                />
                <IconButton
                  icon={ArrowRight}
                  size="sm"
                  label={`Move image ${index + 1} later`}
                  disabled={index === images.length - 1 || moving}
                  onClick={() => move(index, 1)}
                />
                <IconButton
                  icon={Pencil}
                  size="sm"
                  label={`Edit description of image ${index + 1}`}
                  onClick={() => setDialog({ open: true, image })}
                />
                <IconButton
                  icon={Trash2}
                  size="sm"
                  variant="danger"
                  label={`Delete image ${index + 1}`}
                  onClick={() => remove(image)}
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
        title={dialog.image ? 'Edit image description' : 'Upload image'}
        schema={imageMetaSchema}
        defaults={IMAGE_DEFAULTS}
        record={dialog.image}
        submitLabel={dialog.image ? 'Save' : 'Upload'}
        onSubmit={save}
      >
        {({ register, formState }) => (
          <>
            {!dialog.image && (
              <FileField
                label="Image file"
                required
                accept={IMAGE_ACCEPT}
                hint="JPG, PNG or WebP, up to 5 MB."
                error={fileError}
                onChange={(selected) => {
                  setFile(selected);
                  setFileError(null);
                }}
                className="sm:col-span-2"
              />
            )}
            <FormField
              field={{
                name: 'altText',
                label: 'Image description (alt text)',
                required: true,
                span: 2,
                hint: ALT_HINT,
              }}
              register={register}
              errors={formState.errors}
            />
          </>
        )}
      </FormModal>
    </Card>
  );
}
