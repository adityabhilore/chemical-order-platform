import { formatPhone } from '../../lib/format.js';
import { Badge } from '../ui/Badge.jsx';

/** The lines of an address, as on a parcel label. Works for saved and order addresses. */
export function AddressLines({ address, className }) {
  return (
    <address className={className}>
      <span className="block font-medium text-neutral-900 not-italic">{address.contactName}</span>
      <span className="block text-neutral-700 not-italic">
        {address.line1}
        {address.line2 ? `, ${address.line2}` : ''}
      </span>
      <span className="block text-neutral-700 not-italic">
        {address.city}, {address.state} {address.pincode}
      </span>
      {address.phone && (
        <span className="block text-neutral-600 not-italic">{formatPhone(address.phone)}</span>
      )}
    </address>
  );
}

/** Label + default badge, used above an address. */
export function AddressTitle({ address }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="font-semibold text-neutral-900">{address.label || 'Address'}</span>
      {address.isDefault && <Badge tone="primary">Default</Badge>}
    </span>
  );
}
