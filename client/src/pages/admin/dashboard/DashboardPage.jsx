// Admin dashboard (decision D-061): what needs attention first, then the trend.
// Every number comes from GET /admin/dashboard (nothing hardcoded, rule 9).
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  FlaskConical,
  IndianRupee,
  Inbox,
  MailWarning,
  Tag,
  Users,
} from 'lucide-react';
import { Link } from 'react-router';
import { OrderStatusBadge } from '../../../components/status/StatusBadges.jsx';
import {
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  LoadingRegion,
  PageHeader,
  Skeleton,
} from '../../../components/ui';
import { useApiQuery } from '../../../hooks/useApiQuery.js';
import { cn } from '../../../lib/cn.js';
import { formatDateTime, formatINR, formatNumber } from '../../../lib/format.js';
import { OrdersChart } from './OrdersChart.jsx';
import { PageTitle } from '../../../site/PageTitle.jsx';

const STATUS_ORDER = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

/** One number with a label; links to the list behind it. `attention` highlights it. */
function StatTile({ icon: Icon, label, value, detail, to, attention = false }) {
  return (
    <Link
      to={to}
      className={cn(
        'group flex flex-col gap-3 rounded-2xl border bg-white p-5 shadow-xs transition-colors hover:border-primary-200 hover:bg-primary-50/30',
        attention ? 'border-warning-200' : 'border-neutral-200/80',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-neutral-700">{label}</span>
        <span
          className={cn(
            'grid size-9 place-items-center rounded-xl',
            attention ? 'bg-warning-50 text-warning-700' : 'bg-primary-50 text-primary-700',
          )}
        >
          <Icon className="size-4.5" aria-hidden="true" />
        </span>
      </div>
      <span className="text-3xl font-semibold tracking-tight text-neutral-950 tabular-nums">
        {value}
      </span>
      <span className="text-xs text-neutral-600">{detail}</span>
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <LoadingRegion label="Loading the dashboard…" className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-36 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </LoadingRegion>
  );
}

export default function DashboardPage() {
  const query = useApiQuery('/admin/dashboard');
  const data = query.data;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={'Dashboard · Admin'} />
      <PageHeader
        title="Dashboard"
        description={
          data
            ? `Live numbers from the database, as of ${formatDateTime(data.generatedAt)}.`
            : 'Live numbers from the database.'
        }
      />

      {query.error ? (
        <Card>
          <ErrorState titleAs="h2" message={query.error.message} onRetry={query.reload} />
        </Card>
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          <section aria-labelledby="attention-title">
            <h2 id="attention-title" className="sr-only">
              Needs attention
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
              <StatTile
                icon={ClipboardList}
                label="Pending requests"
                value={formatNumber(data.orders.pending)}
                detail="Waiting for our team to contact the customer"
                to="/admin/orders?status=PENDING"
                attention={data.orders.pending > 0}
              />
              <StatTile
                icon={Tag}
                label="Need prices"
                value={formatNumber(data.orders.needsPrice)}
                detail="Open requests with “Request a Quote” items"
                to="/admin/orders?pricing=needs-price"
                attention={data.orders.needsPrice > 0}
              />
              <StatTile
                icon={IndianRupee}
                label="Priced value, 30 days"
                value={formatINR(data.orders.pricedValueLast30Days)}
                detail={`${formatNumber(data.orders.last30Days)} requests sent; cancelled excluded; quote items not counted`}
                to="/admin/orders"
              />
              <StatTile
                icon={MailWarning}
                label="Failed emails"
                value={formatNumber(data.failedEmails)}
                detail={
                  data.failedEmails ? 'Open the log to send them again' : 'All emails were sent'
                }
                to="/admin/notifications?status=FAILED"
                attention={data.failedEmails > 0}
              />
              <StatTile
                icon={Inbox}
                label="New enquiries"
                value={formatNumber(data.enquiries.new)}
                detail={data.enquiries.new ? 'Messages waiting for a reply' : 'No new messages'}
                to="/admin/enquiries?status=NEW"
                attention={data.enquiries.new > 0}
              />
            </div>
          </section>

          <Card>
            <CardHeader
              title="Order requests, last 30 days"
              description={`${formatNumber(data.orders.last30Days)} sent · by day, Indian time`}
            />
            <CardBody>
              <OrdersChart data={data.ordersPerDay} />
            </CardBody>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Oldest pending requests"
                description="They have waited longest"
                actions={
                  <Link
                    to="/admin/orders?status=PENDING"
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
                  >
                    All pending <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                }
              />
              {data.recentPending.length === 0 ? (
                <CardBody>
                  <p className="text-sm text-neutral-600">No pending requests right now.</p>
                </CardBody>
              ) : (
                <ul className="divide-y divide-neutral-100">
                  {data.recentPending.map((order) => (
                    <li key={order.orderNumber}>
                      <Link
                        to={`/admin/orders/${order.orderNumber}`}
                        className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-neutral-50 sm:px-6"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-sm font-semibold text-neutral-900">
                            {order.orderNumber}
                          </p>
                          <p className="truncate text-sm text-neutral-700">
                            {order.companyName} · {order.itemCount} item
                            {order.itemCount === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs text-neutral-600">
                          <p>{formatDateTime(order.createdAt)}</p>
                          {order.hasUnpricedItems && (
                            <p className="mt-0.5 font-medium text-warning-800">Needs prices</p>
                          )}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Most requested products"
                description={`Last ${data.topProductDays} days, cancelled excluded`}
              />
              {data.topProducts.length === 0 ? (
                <CardBody>
                  <p className="text-sm text-neutral-600">No order requests in this period yet.</p>
                </CardBody>
              ) : (
                <ol className="divide-y divide-neutral-100">
                  {data.topProducts.map((product, index) => (
                    <li
                      key={product.name}
                      className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-neutral-100 text-xs font-semibold text-neutral-700">
                          {index + 1}
                        </span>
                        {product.productId ? (
                          <Link
                            to={`/admin/products/${product.productId}`}
                            className="truncate text-sm font-medium text-neutral-900 hover:text-primary-700 hover:underline"
                          >
                            {product.name}
                          </Link>
                        ) : (
                          <span className="truncate text-sm font-medium text-neutral-900">
                            {product.name}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-sm text-neutral-700 tabular-nums">
                        {product.requests} request{product.requests === 1 ? '' : 's'} ·{' '}
                        {formatNumber(product.packs)} packs
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader title="Requests by status" description="All time" />
              <ul className="divide-y divide-neutral-100">
                {STATUS_ORDER.map((status) => (
                  <li key={status}>
                    <Link
                      to={`/admin/orders?status=${status}`}
                      className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-neutral-50 sm:px-6"
                    >
                      <OrderStatusBadge status={status} />
                      <span className="text-sm font-medium text-neutral-900 tabular-nums">
                        {formatNumber(data.orders.byStatus[status] ?? 0)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader
                title="Customers"
                actions={
                  <Link
                    to="/admin/customers"
                    className="text-sm font-medium text-primary-700 hover:underline"
                  >
                    View all
                  </Link>
                }
              />
              <CardBody>
                <dl className="grid grid-cols-2 gap-4">
                  <Figure icon={Users} label="Accounts" value={data.customers.total} />
                  <Figure label="New, 30 days" value={data.customers.newLast30Days} />
                  <Figure label="Email not confirmed" value={data.customers.emailNotConfirmed} />
                  <Figure label="Blocked" value={data.customers.blocked} />
                </dl>
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Catalogue"
                actions={
                  <Link
                    to="/admin/products"
                    className="text-sm font-medium text-primary-700 hover:underline"
                  >
                    Products
                  </Link>
                }
              />
              <CardBody>
                <dl className="grid grid-cols-2 gap-4">
                  <Figure
                    icon={FlaskConical}
                    label="Published"
                    value={data.products.PUBLISHED ?? 0}
                  />
                  <Figure label="Drafts" value={data.products.DRAFT ?? 0} />
                  <Figure label="Archived" value={data.products.ARCHIVED ?? 0} />
                </dl>
                {(data.products.PUBLISHED ?? 0) === 0 && (
                  <p className="mt-4 flex items-start gap-2 text-sm text-warning-800">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    No published products: customers see an empty catalogue.
                  </p>
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Figure({ icon: Icon, label, value }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs text-neutral-600">
        {Icon && <Icon className="size-3.5" aria-hidden="true" />}
        {label}
      </dt>
      <dd className="mt-0.5 text-xl font-semibold text-neutral-950 tabular-nums">
        {formatNumber(value)}
      </dd>
    </div>
  );
}
