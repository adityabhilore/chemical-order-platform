// All routes of the app in one place.
// - Public pages use PublicLayout; Admin pages use AdminLayout (loaded only when needed).
// - Routes for later phases show PlannedPage until they are built.
// - /dev/* pages exist only in development (`npm run dev`), never in production builds.
// - Guards (auth/guards.jsx) only shape the experience: the server checks every request.
import { CONTENT_PAGES } from '@bhilore/shared/constants/content';
import { createBrowserRouter } from 'react-router';
import { GuestOnly, RequireAdmin, RequireAuth, RequireCustomer } from './auth/guards.jsx';
import { ACCOUNT_NAV, ADMIN_NAV, BUILT_PHASE, PUBLIC_NAV } from './config/navigation.js';
import AccountLayout from './layouts/AccountLayout.jsx';
import AdminShell from './layouts/AdminShell.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import AdminNotFoundPage from './pages/admin/AdminNotFoundPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PlannedPage from './pages/PlannedPage.jsx';
import RouteErrorPage from './pages/RouteErrorPage.jsx';
import HomePage from './pages/public/HomePage.jsx';
import OpenOnHome from './pages/public/OpenOnHome.jsx';

const PLANNED_DESCRIPTIONS = {};

// Public routes that are not built yet, generated from the navigation config
const plannedPublicRoutes = PUBLIC_NAV.filter((item) => item.phase > BUILT_PHASE).map((item) => ({
  path: item.to.slice(1),
  element: (
    <PlannedPage
      title={item.label}
      phase={item.phase}
      description={PLANNED_DESCRIPTIONS[item.to]}
    />
  ),
}));

// Page components loaded on demand (each becomes its own small file in the build)
const page = (load) => () => load().then((m) => ({ Component: m.default }));

// Public catalogue (Phase 5)
const catalogueRoutes = [
  {
    path: 'products',
    lazy: page(() => import('./pages/public/catalogue/CatalogueListPage.jsx')),
  },
  {
    path: 'products/:slug',
    lazy: page(() => import('./pages/public/catalogue/ProductDetailPage.jsx')),
  },
];

// Blog, contact form and information pages (Phase 8)
const contentRoutes = [
  { path: 'blog', lazy: page(() => import('./pages/public/blog/BlogListPage.jsx')) },
  { path: 'blog/:slug', lazy: page(() => import('./pages/public/blog/BlogPostPage.jsx')) },
  { path: 'contact', lazy: page(() => import('./pages/public/contact/ContactPage.jsx')) },
  // /about, /privacy-policy, /returns-policy, /terms, /shipping-policy
  ...CONTENT_PAGES.map(({ slug }) => ({
    path: slug,
    lazy: page(() => import('./pages/public/InfoPage.jsx')),
  })),
];

// Admin pages that are built. Everything else in the sidebar shows a "planned" page.
const MASTER_KINDS = ['categories', 'brands', 'manufacturers', 'grades', 'suppliers', 'sellers'];
const builtAdminRoutes = [
  { index: true, lazy: page(() => import('./pages/admin/dashboard/DashboardPage.jsx')) },
  { path: 'orders', lazy: page(() => import('./pages/admin/orders/OrderListPage.jsx')) },
  {
    path: 'orders/:orderNumber',
    lazy: page(() => import('./pages/admin/orders/OrderDetailPage.jsx')),
  },
  { path: 'customers', lazy: page(() => import('./pages/admin/customers/CustomerListPage.jsx')) },
  {
    path: 'customers/:id',
    lazy: page(() => import('./pages/admin/customers/CustomerDetailPage.jsx')),
  },
  {
    path: 'notifications',
    lazy: page(() => import('./pages/admin/notifications/NotificationLogPage.jsx')),
  },
  { path: 'products', lazy: page(() => import('./pages/admin/products/ProductListPage.jsx')) },
  {
    path: 'products/new',
    lazy: page(() => import('./pages/admin/products/ProductCreatePage.jsx')),
  },
  {
    path: 'products/:id',
    lazy: page(() => import('./pages/admin/products/ProductEditPage.jsx')),
  },
  // Phase 8: enquiries, blog, site content
  { path: 'enquiries', lazy: page(() => import('./pages/admin/enquiries/EnquiryListPage.jsx')) },
  {
    path: 'enquiries/:id',
    lazy: page(() => import('./pages/admin/enquiries/EnquiryDetailPage.jsx')),
  },
  { path: 'blog', lazy: page(() => import('./pages/admin/blog/BlogListPage.jsx')) },
  { path: 'blog/new', lazy: page(() => import('./pages/admin/blog/BlogEditPage.jsx')) },
  { path: 'blog/:id', lazy: page(() => import('./pages/admin/blog/BlogEditPage.jsx')) },
  { path: 'site', lazy: page(() => import('./pages/admin/site/SiteContentPage.jsx')) },
  { path: 'pages', lazy: page(() => import('./pages/admin/pages/PagesListPage.jsx')) },
  { path: 'pages/:slug', lazy: page(() => import('./pages/admin/pages/PageEditPage.jsx')) },
  ...MASTER_KINDS.map((kind) => ({
    path: kind,
    lazy: () =>
      import('./pages/admin/masters/MasterListPage.jsx').then(({ default: MasterListPage }) => ({
        Component: () => <MasterListPage key={kind} kind={kind} />,
      })),
  })),
];
const builtAdminPaths = new Set(
  builtAdminRoutes.map((route) => (route.index ? '/admin' : `/admin/${route.path}`)),
);

// Admin routes not built yet, generated from the sidebar config
const plannedAdminRoutes = ADMIN_NAV.flatMap((section) => section.items)
  .filter((item) => !builtAdminPaths.has(item.to))
  .map((item) => {
    const element = <PlannedPage area="admin" title={item.label} phase={item.phase} />;
    return item.to === '/admin' ? { index: true, element } : { path: item.to.slice(7), element };
  });

const devRoutes = import.meta.env.DEV
  ? [
      {
        path: 'dev/ui',
        lazy: page(() => import('./pages/dev/DesignSystemPage.jsx')),
      },
      {
        path: 'dev/status',
        lazy: page(() => import('./pages/dev/SystemStatusPage.jsx')),
      },
    ]
  : [];

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <OpenOnHome /> },
      { path: 'home', element: <HomePage /> },
      ...catalogueRoutes,
      ...contentRoutes,
      ...plannedPublicRoutes,
      {
        path: 'verify-email',
        lazy: page(() => import('./pages/auth/VerifyEmailPage.jsx')),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: 'account',
            element: <AccountLayout />,
            children: [
              { index: true, lazy: page(() => import('./pages/account/AccountPage.jsx')) },
              {
                // Order requests and addresses belong to CUSTOMER accounts (Phase 6)
                element: <RequireCustomer />,
                children: [
                  { path: 'orders', lazy: page(() => import('./pages/account/OrdersPage.jsx')) },
                  {
                    path: 'orders/:orderNumber',
                    lazy: page(() => import('./pages/account/OrderDetailPage.jsx')),
                  },
                  {
                    path: 'addresses',
                    lazy: page(() => import('./pages/account/AddressesPage.jsx')),
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        element: <RequireCustomer />,
        children: [
          { path: 'cart', lazy: page(() => import('./pages/cart/CartPage.jsx')) },
          { path: 'checkout', lazy: page(() => import('./pages/cart/CheckoutPage.jsx')) },
        ],
      },
      ...devRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // Log in / register: own split-screen layout; logged-in users are sent onwards
    element: <GuestOnly />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: ACCOUNT_NAV.login.to, lazy: page(() => import('./pages/auth/LoginPage.jsx')) },
          {
            path: ACCOUNT_NAV.register.to,
            lazy: page(() => import('./pages/auth/RegisterPage.jsx')),
          },
          {
            path: '/forgot-password',
            lazy: page(() => import('./pages/auth/ForgotPasswordPage.jsx')),
          },
        ],
      },
    ],
  },
  {
    // Reset link: works whether or not someone is logged in on this device
    element: <AuthLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: '/reset-password',
        lazy: page(() => import('./pages/auth/ResetPasswordPage.jsx')),
      },
    ],
  },
  {
    path: '/admin',
    // ADMIN only. The admin code is split into its own file and only downloaded by admins.
    element: <RequireAdmin />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <AdminShell />,
        children: [
          ...builtAdminRoutes,
          ...plannedAdminRoutes,
          { path: '*', element: <AdminNotFoundPage /> },
        ],
      },
    ],
  },
]);
