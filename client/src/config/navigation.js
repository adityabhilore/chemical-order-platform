// All navigation menus in one place. `phase` = the build phase that delivers the page;
// until then the route shows a "planned" page (see pages/PlannedPage.jsx).
import {
  Bell,
  Building2,
  ClipboardList,
  Factory,
  FlaskConical,
  FolderTree,
  Inbox,
  LayoutDashboard,
  Layers,
  Newspaper,
  PanelsTopLeft,
  FileText,
  Tag,
  Truck,
  Users,
} from 'lucide-react';

/** The latest finished build phase. Menu items of later phases are marked "Soon". */
export const BUILT_PHASE = 8;

// "About us" (once published) and the menu policies (Privacy Policy, Return & Refund
// Policy) are added by site/usePublicNav.js.
export const PUBLIC_NAV = [
  { label: 'Home', to: '/home', phase: 8 },
  { label: 'Products', to: '/products', phase: 5 },
  { label: 'Blog', to: '/blog', phase: 8 },
  { label: 'Contact', to: '/contact', phase: 8 },
];

export const ACCOUNT_NAV = {
  login: { label: 'Log in', to: '/login', phase: 3 },
  register: { label: 'Create account', to: '/register', phase: 3 },
};

export const ADMIN_NAV = [
  {
    group: 'Overview',
    items: [{ label: 'Dashboard', to: '/admin', icon: LayoutDashboard, phase: 7, end: true }],
  },
  {
    group: 'Sales',
    items: [
      { label: 'Order requests', to: '/admin/orders', icon: ClipboardList, phase: 7 },
      { label: 'Customers', to: '/admin/customers', icon: Users, phase: 7 },
    ],
  },
  {
    group: 'Catalogue',
    items: [
      { label: 'Products', to: '/admin/products', icon: FlaskConical, phase: 4 },
      { label: 'Categories', to: '/admin/categories', icon: FolderTree, phase: 4 },
      { label: 'Brands', to: '/admin/brands', icon: Tag, phase: 4 },
      { label: 'Manufacturers', to: '/admin/manufacturers', icon: Factory, phase: 4 },
      { label: 'Grades', to: '/admin/grades', icon: Layers, phase: 4 },
    ],
  },
  {
    group: 'Sourcing (private)',
    private: true,
    items: [
      { label: 'Suppliers', to: '/admin/suppliers', icon: Truck, phase: 4 },
      { label: 'Sellers', to: '/admin/sellers', icon: Building2, phase: 4 },
    ],
  },
  {
    group: 'Content',
    items: [
      { label: 'Enquiries', to: '/admin/enquiries', icon: Inbox, phase: 8 },
      { label: 'Blog', to: '/admin/blog', icon: Newspaper, phase: 8 },
      { label: 'Site content', to: '/admin/site', icon: PanelsTopLeft, phase: 8 },
      { label: 'Pages & policies', to: '/admin/pages', icon: FileText, phase: 8 },
    ],
  },
  {
    group: 'System',
    items: [{ label: 'Notification log', to: '/admin/notifications', icon: Bell, phase: 7 }],
  },
];
