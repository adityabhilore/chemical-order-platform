import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/cn.js';

const TONES = {
  info: { classes: 'border-primary-200 bg-primary-50 text-primary-800', icon: Info },
  success: { classes: 'border-success-200 bg-success-50 text-success-800', icon: CircleCheck },
  warning: { classes: 'border-warning-200 bg-warning-50 text-warning-800', icon: TriangleAlert },
  danger: { classes: 'border-danger-200 bg-danger-50 text-danger-800', icon: CircleAlert },
};

/** Inline message box inside a page or form: <Alert tone="warning" title="…">…</Alert> */
export function Alert({ tone = 'info', title, className, children }) {
  const { classes, icon: Icon } = TONES[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cn('flex gap-3 rounded-xl border p-4 text-sm', classes, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-1')}>{children}</div>}
      </div>
    </div>
  );
}
