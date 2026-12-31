// One place that decides how each business status looks, so it is identical on
// every screen. The keys match the database enums (server/prisma/schema.prisma).
import { Badge } from '../ui/Badge.jsx';

const ORDER_STATUS = {
  PENDING: { label: 'Pending', tone: 'warning' },
  CONFIRMED: { label: 'Confirmed', tone: 'primary' },
  PROCESSING: { label: 'Processing', tone: 'accent' },
  SHIPPED: { label: 'Shipped', tone: 'accent' },
  DELIVERED: { label: 'Delivered', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

const AVAILABILITY = {
  IN_STOCK: { label: 'In stock', tone: 'success' },
  ON_REQUEST: { label: 'Available on request', tone: 'primary' },
  OUT_OF_STOCK: { label: 'Out of stock', tone: 'danger' },
};

const PRODUCT_STATUS = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PUBLISHED: { label: 'Published', tone: 'success' },
  ARCHIVED: { label: 'Archived', tone: 'warning' },
};

const NOTIFICATION_STATUS = {
  PENDING: { label: 'Sending', tone: 'neutral' },
  SENT: { label: 'Sent', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
};

function StatusBadge({ map, value, wrap }) {
  const entry = map[value] ?? { label: value ?? 'Unknown', tone: 'neutral' };
  return (
    <Badge tone={entry.tone} dot wrap={wrap}>
      {entry.label}
    </Badge>
  );
}

export function OrderStatusBadge({ status }) {
  return <StatusBadge map={ORDER_STATUS} value={status} />;
}

/** wrap: the label may break onto two lines in narrow places (phone cards). */
export function AvailabilityBadge({ availability, wrap }) {
  return <StatusBadge map={AVAILABILITY} value={availability} wrap={wrap} />;
}

export function ProductStatusBadge({ status }) {
  return <StatusBadge map={PRODUCT_STATUS} value={status} />;
}

export function NotificationStatusBadge({ status }) {
  return <StatusBadge map={NOTIFICATION_STATUS} value={status} />;
}

const ENQUIRY_STATUS = {
  NEW: { label: 'New', tone: 'warning' },
  IN_PROGRESS: { label: 'In progress', tone: 'primary' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

const BLOG_STATUS = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PUBLISHED: { label: 'Published', tone: 'success' },
};

export function EnquiryStatusBadge({ status }) {
  return <StatusBadge map={ENQUIRY_STATUS} value={status} />;
}

export function BlogStatusBadge({ status }) {
  return <StatusBadge map={BLOG_STATUS} value={status} />;
}
