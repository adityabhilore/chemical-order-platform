// "Password" on My account: change it while logged in (decision D-076).
import { useState } from 'react';
import { changePasswordFormSchema } from '@bhilore/shared/schemas/auth';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../../auth/auth-context.js';
import { api } from '../../lib/apiClient.js';
import { FormModal } from '../admin/FormModal.jsx';
import { useToast } from '../feedback/toast-context.js';
import { Button, Card, CardHeader } from '../ui';
import { PasswordField } from '../ui/PasswordField.jsx';

const DEFAULTS = { currentPassword: '', newPassword: '', confirmPassword: '' };
const FIELDS = [
  { name: 'currentPassword', label: 'Current password', autoComplete: 'current-password' },
  {
    name: 'newPassword',
    label: 'New password',
    autoComplete: 'new-password',
    hint: 'At least 10 characters, with a letter and a number',
  },
  { name: 'confirmPassword', label: 'Confirm new password', autoComplete: 'new-password' },
];

export function ChangePasswordCard() {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);

  async function save({ currentPassword, newPassword }) {
    await api.post('/auth/change-password', { currentPassword, newPassword });
    setOpen(false);
    toast.success('Your password is changed. Other devices need to log in again.');
  }

  return (
    <Card>
      <CardHeader
        title="Password"
        actions={
          <Button variant="secondary" size="sm" leftIcon={KeyRound} onClick={() => setOpen(true)}>
            Change password
          </Button>
        }
      />
      <p className="px-5 pb-5 text-sm text-neutral-600 sm:px-6">
        After a change, you stay logged in here and every other device is logged out.
      </p>
      <FormModal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title="Change password"
        schema={changePasswordFormSchema}
        defaults={DEFAULTS}
        submitLabel="Change password"
        onSubmit={save}
      >
        {({ register, formState: { errors } }) => (
          <>
            {/* Tells password managers which account this password belongs to */}
            <input type="email" autoComplete="username" value={user.email} readOnly hidden />
            {FIELDS.map(({ name, ...field }) => (
              <PasswordField
                key={name}
                required
                className="sm:col-span-2"
                error={errors[name]?.message}
                {...field}
                {...register(name)}
              />
            ))}
          </>
        )}
      </FormModal>
    </Card>
  );
}
