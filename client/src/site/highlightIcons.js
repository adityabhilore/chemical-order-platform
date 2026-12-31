// Icon keys an admin can choose for a "Why choose us" card (shared list in
// @bhilore/shared constants HIGHLIGHT_ICONS) → lucide-react icons.
import {
  BadgeCheck,
  Boxes,
  FlaskConical,
  Headset,
  IndianRupee,
  Leaf,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';

export const HIGHLIGHT_ICON_COMPONENTS = {
  quality: ShieldCheck,
  lab: FlaskConical,
  certified: BadgeCheck,
  delivery: Truck,
  packaging: Package,
  support: Headset,
  bulk: Boxes,
  custom: Sparkles,
  natural: Leaf,
  price: IndianRupee,
};

export const highlightIcon = (key) => HIGHLIGHT_ICON_COMPONENTS[key] ?? Sparkles;
