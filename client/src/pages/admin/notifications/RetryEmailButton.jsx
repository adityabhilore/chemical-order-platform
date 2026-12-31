// "Send again" for a failed order or enquiry email. Waits for the result and reports it.
import { useState } from 'react';
import { RotateCw } from 'lucide-react';
import { useToast } from '../../../components/feedback/toast-context.js';
import { Button } from '../../../components/ui';
import { api } from '../../../lib/apiClient.js';

export function RetryEmailButton({ notification, onDone, label = 'Send again' }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    try {
      const data = await api.post(`/admin/notifications/${notification.id}/retry`);
      if (data.sent) toast.success(`Email sent to ${data.notification.recipient}.`);
      else toast.error(`Still not sent: ${data.notification.lastError ?? 'unknown error'}`);
      onDone?.(data.notification);
    } catch (error) {
      toast.error(error.message);
      onDone?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size="sm" variant="secondary" leftIcon={RotateCw} loading={busy} onClick={retry}>
      {label}
      <span className="sr-only">: {notification.recipient}</span>
    </Button>
  );
}
