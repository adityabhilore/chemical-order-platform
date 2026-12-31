import { Badge } from '../ui/Badge.jsx';

/** Active / Inactive label used in every admin list (categories: Published / Unpublished). */
export function ActiveBadge({ active, labels = ['Active', 'Inactive'] }) {
  return active ? (
    <Badge tone="success" dot>
      {labels[0]}
    </Badge>
  ) : (
    <Badge tone="neutral" dot>
      {labels[1]}
    </Badge>
  );
}
