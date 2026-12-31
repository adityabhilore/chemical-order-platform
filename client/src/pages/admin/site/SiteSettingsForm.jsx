// The text settings of Admin > Site content (decision D-062), saved together.
import { zodResolver } from '@hookform/resolvers/zod';
import { INDIAN_STATES } from '@bhilore/shared/constants/account';
import { CONTENT_LIMITS, HIGHLIGHT_ICONS } from '@bhilore/shared/constants/content';
import { siteSettingsSchema } from '@bhilore/shared/schemas/content';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useToast } from '../../../components/feedback/toast-context.js';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  IconButton,
  SelectField,
  TextAreaField,
  TextField,
} from '../../../components/ui';
import { api } from '../../../lib/apiClient.js';
import { applyServerFieldErrors } from '../../../lib/formErrors.js';
import { highlightIcon } from '../../../site/highlightIcons.js';

const STATE_OPTIONS = INDIAN_STATES.map((state) => ({ value: state, label: state }));

const TEXT_FIELDS = [
  'brandName',
  'tagline',
  'phone',
  'whatsappNumber',
  'email',
  'addressLine',
  'city',
  'state',
  'pincode',
  'mapUrl',
  'openingHours',
  'gstin',
  'instagramUrl',
  'facebookUrl',
  'linkedinUrl',
  'youtubeUrl',
  'xUrl',
  'announcement',
  'heroTitle',
  'heroSubtitle',
  'heroImageAlt',
];

/** API values (null for empty) → form values ('' for empty inputs). */
function toFormValues(settings) {
  const values = Object.fromEntries(TEXT_FIELDS.map((field) => [field, settings?.[field] ?? '']));
  values.highlights = (settings?.highlights ?? []).map((item) => ({ ...item }));
  return values;
}

const EMPTY_HIGHLIGHT = { icon: HIGHLIGHT_ICONS[0].value, title: '', text: '' };

function HighlightsEditor({ control, register, errors }) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'highlights' });
  const full = fields.length >= CONTENT_LIMITS.maxHighlights;

  return (
    <div className="flex flex-col gap-4">
      {fields.length === 0 && (
        <p className="rounded-xl border border-dashed border-neutral-300 p-4 text-sm text-neutral-600">
          No cards yet. Until you add some, the home page shows how ordering works instead.
        </p>
      )}
      <ol className="flex flex-col gap-4">
        {fields.map((field, index) => {
          const fieldErrors = errors.highlights?.[index];
          const Icon = highlightIcon(field.icon);
          return (
            <li key={field.id} className="rounded-xl border border-neutral-200 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
                  <Icon className="size-4 text-primary-600" aria-hidden="true" />
                  Card {index + 1}
                </p>
                <div className="flex gap-1">
                  <IconButton
                    icon={ArrowUp}
                    label={`Move card ${index + 1} up`}
                    size="sm"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  />
                  <IconButton
                    icon={ArrowDown}
                    label={`Move card ${index + 1} down`}
                    size="sm"
                    disabled={index === fields.length - 1}
                    onClick={() => move(index, index + 1)}
                  />
                  <IconButton
                    icon={Trash2}
                    label={`Remove card ${index + 1}`}
                    size="sm"
                    onClick={() => remove(index)}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
                <SelectField
                  label="Icon"
                  options={HIGHLIGHT_ICONS}
                  error={fieldErrors?.icon?.message}
                  {...register(`highlights.${index}.icon`)}
                />
                <TextField
                  label="Title"
                  required
                  placeholder="e.g. Batch-wise COA"
                  error={fieldErrors?.title?.message}
                  {...register(`highlights.${index}.title`)}
                />
              </div>
              <TextAreaField
                className="mt-4"
                label="Text"
                rows={2}
                required
                error={fieldErrors?.text?.message}
                {...register(`highlights.${index}.text`)}
              />
            </li>
          );
        })}
      </ol>
      <div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={Plus}
          disabled={full}
          onClick={() => append({ ...EMPTY_HIGHLIGHT })}
        >
          Add a card
        </Button>
        {full && (
          <p className="mt-2 text-xs text-neutral-600">
            Up to {CONTENT_LIMITS.maxHighlights} cards.
          </p>
        )}
      </div>
    </div>
  );
}

export function SiteSettingsForm({ settings, onSaved }) {
  const toast = useToast();
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(siteSettingsSchema),
    values: toFormValues(settings),
  });

  async function save(values) {
    try {
      const data = await api.patch('/admin/site', values);
      reset(toFormValues(data.settings));
      toast.success('Site content saved. The website shows it now.');
      onSaved(data.settings);
    } catch (error) {
      const fields = [...TEXT_FIELDS, 'highlights'];
      const shown = applyServerFieldErrors(error, setError, fields);
      if (!shown) toast.error(error.message);
    }
  }

  const err = (name) => errors[name]?.message;

  return (
    <form noValidate onSubmit={handleSubmit(save)} className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Brand"
          description="The name is used in the header, footer, browser tabs and emails."
        />
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Brand name"
            required
            error={err('brandName')}
            {...register('brandName')}
          />
          <TextField
            label="Tagline"
            optional
            hint="One short line, e.g. what you supply"
            error={err('tagline')}
            {...register('tagline')}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Contact details"
          description="Shown in the footer, the top bar and the Contact page. Empty fields are hidden."
        />
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Phone"
            optional
            type="tel"
            error={err('phone')}
            {...register('phone')}
          />
          <TextField
            label="WhatsApp number"
            optional
            type="tel"
            hint="With country code, e.g. 919876543210"
            error={err('whatsappNumber')}
            {...register('whatsappNumber')}
          />
          <TextField
            label="Email"
            optional
            type="email"
            error={err('email')}
            {...register('email')}
          />
          <TextField label="GSTIN" optional error={err('gstin')} {...register('gstin')} />
          <TextField
            label="Address"
            optional
            className="sm:col-span-2"
            error={err('addressLine')}
            {...register('addressLine')}
          />
          <TextField label="City" optional error={err('city')} {...register('city')} />
          <SelectField
            label="State"
            optional
            placeholder="Choose a state"
            options={STATE_OPTIONS}
            error={err('state')}
            {...register('state')}
          />
          <TextField
            label="PIN code"
            optional
            inputMode="numeric"
            error={err('pincode')}
            {...register('pincode')}
          />
          <TextField
            label="Map link"
            optional
            hint="Google Maps share link"
            error={err('mapUrl')}
            {...register('mapUrl')}
          />
          <TextAreaField
            label="Opening hours"
            optional
            rows={3}
            className="sm:col-span-2"
            placeholder={'e.g. Monday to Saturday, 10 am to 7 pm\nSunday closed'}
            error={err('openingHours')}
            {...register('openingHours')}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Social media" description="Full links, starting with https://" />
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Instagram"
            optional
            error={err('instagramUrl')}
            {...register('instagramUrl')}
          />
          <TextField
            label="Facebook"
            optional
            error={err('facebookUrl')}
            {...register('facebookUrl')}
          />
          <TextField
            label="LinkedIn"
            optional
            error={err('linkedinUrl')}
            {...register('linkedinUrl')}
          />
          <TextField
            label="YouTube"
            optional
            error={err('youtubeUrl')}
            {...register('youtubeUrl')}
          />
          <TextField label="X (Twitter)" optional error={err('xUrl')} {...register('xUrl')} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Home page"
          description="Leave the hero text empty to use the default text."
        />
        <CardBody className="grid gap-5">
          <TextField
            label="Announcement bar"
            optional
            hint="Short message above the header, e.g. a holiday notice. Empty = hidden."
            error={err('announcement')}
            {...register('announcement')}
          />
          <TextField
            label="Hero title"
            optional
            error={err('heroTitle')}
            {...register('heroTitle')}
          />
          <TextAreaField
            label="Hero text"
            optional
            rows={3}
            error={err('heroSubtitle')}
            {...register('heroSubtitle')}
          />
          <TextField
            label="Hero photo description"
            optional
            hint="Describes the photo for people who cannot see it"
            error={err('heroImageAlt')}
            {...register('heroImageAlt')}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Why choose us"
          description="Your own reasons, shown as cards on the home page. Only write what is true."
        />
        <CardBody>
          <HighlightsEditor control={control} register={register} errors={errors} />
        </CardBody>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-end gap-3 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <p className="mr-auto text-sm text-neutral-600" aria-live="polite">
          {isDirty ? 'You have unsaved changes.' : 'All changes saved.'}
        </p>
        <Button variant="ghost" disabled={!isDirty || isSubmitting} onClick={() => reset()}>
          Undo changes
        </Button>
        <Button type="submit" leftIcon={Save} loading={isSubmitting} disabled={!isDirty}>
          Save
        </Button>
      </div>
    </form>
  );
}
