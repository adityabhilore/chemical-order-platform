import { useCallback, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { ToastContext } from './toast-context.js';

const TONES = {
  success: { icon: CircleCheck, iconClass: 'text-success-700', role: 'status' },
  error: { icon: CircleAlert, iconClass: 'text-danger-700', role: 'alert' },
  info: { icon: Info, iconClass: 'text-primary-600', role: 'status' },
};

const MAX_VISIBLE = 2; // more would cover the page

/** Makes room for a new message: drops the oldest one, but keeps errors as long as possible. */
function makeRoom(toasts) {
  if (toasts.length < MAX_VISIBLE) return toasts;
  const oldest = toasts.find((toast) => toast.tone !== 'error') ?? toasts[0];
  return toasts.filter((toast) => toast !== oldest);
}

/** Provides toast() to the whole app and renders the toast stack. */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (tone, message, { title, duration } = {}) => {
      const id = nextId.current++;
      setToasts((current) => [...makeRoom(current), { id, tone, title, message }]);
      // Errors stay longer so they can be read; duration 0 = until closed
      const timeout = duration ?? (tone === 'error' ? 8000 : 5000);
      if (timeout > 0) setTimeout(() => dismiss(id), timeout);
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (message, options) => show('success', message, options),
      error: (message, options) => show('error', message, options),
      info: (message, options) => show('info', message, options),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* The live region always exists, so screen readers announce new toasts */}
      <div
        aria-live="polite"
        data-toasts
        className="pointer-events-none fixed inset-x-0 bottom-0 z-60 flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
      >
        {toasts.map((toast) => {
          const { icon: Icon, iconClass, role } = TONES[toast.tone];
          return (
            <div
              key={toast.id}
              role={role}
              className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-2xl border border-neutral-200 bg-white/95 p-4 shadow-xl backdrop-blur"
            >
              <Icon className={cn('mt-0.5 size-5 shrink-0', iconClass)} aria-hidden="true" />
              <div className="min-w-0 flex-1 text-sm">
                {toast.title && <p className="font-semibold text-neutral-900">{toast.title}</p>}
                <p className={cn('text-neutral-700', toast.title && 'mt-0.5')}>{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="-m-1 rounded-md p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                aria-label="Dismiss notification"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
