import { INDIAN_STATES } from '@bhilore/shared/constants/account';
import { addressSchema } from '@bhilore/shared/schemas/account';
import { FormField } from '../admin/FormField.jsx';
import { FormModal } from '../admin/FormModal.jsx';

// Keep outside the component: FormModal resets the form when these change
const DEFAULTS = {
  label: '',
  contactName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  pincode: '',
  isDefault: false,
};

const FIELDS = [
  { name: 'contactName', label: 'Contact name', required: true, hint: 'Who receives the goods' },
  { name: 'phone', label: 'Mobile number', type: 'tel', required: true, inputMode: 'tel' },
  { name: 'line1', label: 'Building, plot or street', required: true, span: 2 },
  { name: 'line2', label: 'Area or landmark', span: 2 },
  { name: 'city', label: 'City or town', required: true },
  { name: 'pincode', label: 'PIN code', required: true, inputMode: 'numeric' },
  { name: 'state', label: 'State', type: 'select', required: true },
  { name: 'label', label: 'Name for this address', hint: 'e.g. Factory, Head office' },
];

const STATE_OPTIONS = INDIAN_STATES.map((state) => ({ value: state, label: state }));

/**
 * Add or edit a saved address. `address` = null to add.
 * onSave(values) must call the API and close the dialog; errors appear on the fields.
 */
export function AddressFormModal({ open, onClose, address, onSave, canChooseDefault = true }) {
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={address ? 'Edit address' : 'Add an address'}
      description="Deliveries go to this address. Your order requests keep their own copy."
      schema={addressSchema}
      defaults={DEFAULTS}
      record={address}
      submitLabel={address ? 'Save address' : 'Add address'}
      onSubmit={onSave}
    >
      {({ register, formState: { errors } }) => (
        <>
          {FIELDS.map((field) => (
            <FormField
              key={field.name}
              field={field}
              register={register}
              errors={errors}
              choices={field.name === 'state' ? STATE_OPTIONS : undefined}
            />
          ))}
          {canChooseDefault && !address?.isDefault && (
            <FormField
              field={{
                name: 'isDefault',
                label: 'Use as my default address',
                type: 'checkbox',
                span: 2,
              }}
              register={register}
              errors={errors}
            />
          )}
        </>
      )}
    </FormModal>
  );
}
