import { useState } from 'react';
import { MailWarning } from 'lucide-react';
import { useAuth } from '../../auth/auth-context.js';
import { api } from '../../lib/apiClient.js';
import { cn } from '../../lib/cn.js';
import { useToast } from '../feedback/toast-context.js';
import { Button } from '../ui/Button.jsx';

/**
 * Shown to customers whose email is not confirmed yet (decision D-053): they can browse
 * and fill their cart, but need a confirmed email to send an order request.
 */
export function VerifyEmailNotice({ className }) {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);

  if (!user || user.role !== 'CUSTOMER' || user.emailVerified) return null;

  async function resend() {
    setSending(true);
    try {
      await api.post('/auth/resend-verification');
      toast.success(`We sent a new link to ${user.email}.`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSending(false);
    }
  }

  async function check() {
    setChecking(true);
    try {
      const fresh = await refreshUser();
      if (fresh?.emailVerified) toast.success('Your email is confirmed.');
      else toast.info('Not confirmed yet. Please click the link in the email.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-warning-200 bg-warning-50 p-4 sm:flex-row sm:items-center',
        className,
      )}
    >
      <MailWarning className="size-5 shrink-0 text-warning-800" aria-hidden="true" />
      <p className="flex-1 text-sm text-warning-800">
        <strong className="font-semibold">Please confirm your email.</strong> Open the link in the
        email to <span className="font-medium break-all">{user.email}</span>. No email? Check your
        spam folder or send a new link. You need a confirmed email to send order requests.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" loading={checking} onClick={check}>
          I have confirmed
        </Button>
        <Button size="sm" variant="secondary" loading={sending} onClick={resend}>
          Send a new link
        </Button>
      </div>
    </div>
  );
}
