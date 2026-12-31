// App root: global providers (toasts, confirmation dialogs, site settings, who is logged in,
// the cart) + the router.
// AuthProvider sits inside ToastProvider because it shows a toast when a session ends.
import { RouterProvider } from 'react-router/dom';
import { AuthProvider } from './auth/AuthProvider.jsx';
import { CartProvider } from './cart/CartProvider.jsx';
import { ConfirmProvider } from './components/feedback/ConfirmProvider.jsx';
import { ToastProvider } from './components/feedback/ToastProvider.jsx';
import { router } from './router.jsx';
import { SiteProvider } from './site/SiteProvider.jsx';

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <SiteProvider>
          <AuthProvider>
            <CartProvider>
              <RouterProvider router={router} />
            </CartProvider>
          </AuthProvider>
        </SiteProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
