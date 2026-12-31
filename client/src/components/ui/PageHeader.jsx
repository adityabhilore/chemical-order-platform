import { cn } from '../../lib/cn.js';
import { Breadcrumbs } from './Breadcrumbs.jsx';

/** Top of every page: breadcrumbs, the page's single <h1>, description, actions. */
export function PageHeader({ title, description, actions, breadcrumbs, className }) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <Breadcrumbs items={breadcrumbs} />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl">
            {title}
          </h1>
          {description && <p className="mt-1.5 max-w-2xl text-neutral-600">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
