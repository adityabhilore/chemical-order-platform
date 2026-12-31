import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, CircleAlert, Plus, Save, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { specificationsSchema } from '@bhilore/shared/schemas/catalogue';
import { useToast } from '../../../components/feedback/toast-context.js';
import { Button, Card, CardHeader, IconButton } from '../../../components/ui';
import { CONTROL_CLASSES, controlBorder } from '../../../components/ui/field-utils.js';
import { api } from '../../../lib/apiClient.js';
import { cn } from '../../../lib/cn.js';

const COLUMNS = [
  { name: 'label', header: 'Property', placeholder: 'e.g. Assay' },
  { name: 'value', header: 'Value', placeholder: 'e.g. 99.0 min' },
  { name: 'unit', header: 'Unit', placeholder: 'e.g. %' },
];

const toRows = (specifications) =>
  specifications.map(({ label, value, unit }) => ({ label, value, unit: unit ?? '' }));

/** Technical specification table. All rows are saved together, in the order shown. */
export function SpecificationsSection({ product, onSpecificationsChange }) {
  const toast = useToast();
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(specificationsSchema),
    defaultValues: { items: toRows(product.specifications) },
  });
  const { fields, append, remove, move } = useFieldArray({ control, name: 'items' });

  async function onSubmit(values) {
    try {
      const { specifications } = await api.put(
        `/admin/products/${product.id}/specifications`,
        values,
      );
      onSpecificationsChange(specifications);
      reset({ items: toRows(specifications) });
      toast.success('Specifications saved');
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <Card as="section" id="specifications" className="scroll-mt-20" aria-labelledby="specs-heading">
      <CardHeader
        title={<span id="specs-heading">Specifications</span>}
        description="Only values from a verified source (COA, TDS). Shown on the product page."
      />
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <div className="px-5 py-5 sm:px-6">
          {fields.length === 0 ? (
            <p className="text-sm text-neutral-600">No specifications yet.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <div
                aria-hidden="true"
                className="hidden grid-cols-[1fr_1fr_8rem_7.5rem] gap-3 text-xs font-semibold text-neutral-600 uppercase sm:grid"
              >
                {COLUMNS.map((column) => (
                  <span key={column.name}>{column.header}</span>
                ))}
              </div>
              {fields.map((row, index) => (
                <div
                  key={row.id}
                  role="group"
                  aria-label={`Specification row ${index + 1}`}
                  className="grid gap-2 rounded-xl border border-neutral-200 p-3 sm:grid-cols-[1fr_1fr_8rem_7.5rem] sm:gap-3 sm:border-0 sm:p-0"
                >
                  {COLUMNS.map((column) => {
                    const error = errors.items?.[index]?.[column.name]?.message;
                    const errorId = `spec-${row.id}-${column.name}-error`;
                    return (
                      <div key={column.name}>
                        <input
                          aria-label={`${column.header}, row ${index + 1}`}
                          placeholder={column.placeholder}
                          aria-invalid={error ? true : undefined}
                          aria-describedby={error ? errorId : undefined}
                          className={cn(
                            CONTROL_CLASSES,
                            controlBorder(Boolean(error)),
                            'h-10 px-3',
                          )}
                          {...register(`items.${index}.${column.name}`)}
                        />
                        {error && (
                          <p
                            id={errorId}
                            className="mt-1 flex items-start gap-1 text-xs font-medium text-danger-700"
                          >
                            <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                            {error}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  <div className="flex gap-1">
                    <IconButton
                      icon={ArrowUp}
                      size="sm"
                      label={`Move row ${index + 1} up`}
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    />
                    <IconButton
                      icon={ArrowDown}
                      size="sm"
                      label={`Move row ${index + 1} down`}
                      disabled={index === fields.length - 1}
                      onClick={() => move(index, index + 1)}
                    />
                    <IconButton
                      icon={Trash2}
                      size="sm"
                      variant="danger"
                      label={`Remove row ${index + 1}`}
                      onClick={() => remove(index)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
          {errors.items?.message && (
            <p className="mt-2 text-xs font-medium text-danger-700">{errors.items.message}</p>
          )}
          <Button
            variant="secondary"
            size="sm"
            leftIcon={Plus}
            className="mt-4"
            disabled={fields.length >= 50}
            onClick={() => append({ label: '', value: '', unit: '' })}
          >
            Add row
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 rounded-b-2xl border-t border-neutral-200 bg-neutral-25 px-5 py-4 sm:px-6">
          {isDirty && <p className="text-sm text-neutral-600">You have unsaved changes.</p>}
          <Button type="submit" leftIcon={Save} loading={isSubmitting} disabled={!isDirty}>
            Save specifications
          </Button>
        </div>
      </form>
    </Card>
  );
}
