import { cn } from '../../lib/cn.js';
import { EmptyState } from './EmptyState.jsx';
import { ErrorState } from './ErrorState.jsx';
import { Skeleton } from './Skeleton.jsx';

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };

/**
 * Table with built-in loading (skeleton), empty and error states.
 * On small screens it scrolls horizontally (brief: admin tables usable on mobile), or, with
 * `renderCard={(row) => …}`, each row is a card below 1024 px (no sideways scrolling).
 *
 * <DataTable
 *   caption="Brands"                      // read by screen readers
 *   columns={[{ key: 'name', header: 'Name' },
 *             { key: 'price', header: 'Price', align: 'right', cell: (row) => formatINR(row.price) }]}
 *   rows={data} loading={isLoading} error={error} onRetry={reload}
 *   empty={{ title: 'No brands yet', description: '…', action: <Button>…</Button> }}
 *   // empty/error titles are <h2> (tables sit under the page <h1>); pass empty.titleAs to change
 * />
 */
export function DataTable({
  caption,
  columns,
  rows = [],
  rowKey = 'id',
  loading = false,
  error = null,
  onRetry,
  empty = {},
  skeletonRows = 5,
  minWidthClass = 'min-w-[40rem]',
  renderCard,
  className,
}) {
  if (error) {
    return (
      <div className={cn('rounded-2xl border border-neutral-200/80 bg-white shadow-sm', className)}>
        <ErrorState
          titleAs={empty.titleAs ?? 'h2'}
          message={error.message || undefined}
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (!loading && rows.length === 0) {
    return (
      <div className={cn('rounded-2xl border border-neutral-200/80 bg-white shadow-sm', className)}>
        <EmptyState
          icon={empty.icon}
          titleAs={empty.titleAs ?? 'h2'}
          title={empty.title ?? 'Nothing here yet'}
          description={empty.description}
          action={empty.action}
        />
      </div>
    );
  }

  const table = (
    // tabIndex + role + label: keyboard users can scroll the table sideways (WCAG 2.1.1)
    <div
      role="region"
      aria-label={caption}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className={cn(
        // relative: keeps screen-reader-only labels inside the scroll box (no page-wide scroll)
        'relative overflow-x-auto rounded-2xl border border-neutral-200/80 bg-white shadow-sm',
        renderCard && 'hidden lg:block',
        className,
      )}
    >
      <table className={cn('w-full border-collapse text-sm', minWidthClass)} aria-busy={loading}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-neutral-200 bg-neutral-50">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-neutral-600 uppercase',
                  ALIGN[column.align ?? 'left'],
                  column.headerClassName,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {loading
            ? Array.from({ length: skeletonRows }, (_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`}>
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-3.5">
                      <Skeleton
                        className={cn('h-4', column.align === 'right' ? 'ml-auto w-16' : 'w-3/4')}
                      />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr key={row[rowKey]} className="transition-colors hover:bg-primary-50/40">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn(
                        'px-4 py-3 align-middle text-neutral-800',
                        ALIGN[column.align ?? 'left'],
                        column.className,
                      )}
                    >
                      {column.cell ? column.cell(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {loading && <span className="sr-only">Loading…</span>}
    </div>
  );
  if (!renderCard) return table;

  return (
    <>
      {table}
      <ul aria-label={caption} aria-busy={loading} className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {loading
          ? Array.from({ length: skeletonRows }, (_, index) => (
              <li key={`skeleton-${index}`}>
                <Skeleton className="h-32 rounded-2xl" />
              </li>
            ))
          : rows.map((row) => (
              <li key={row[rowKey]} className="min-w-0">
                {renderCard(row)}
              </li>
            ))}
      </ul>
    </>
  );
}
