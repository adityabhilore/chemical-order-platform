import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../components/feedback/toast-context.js';
import { useAuth } from './auth-context.js';

/** Log out + toast + go to the home page. Used by every "Log out" button. */
export function useLogout() {
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    // Leave the current page FIRST: otherwise the guard of a protected page (account,
    // admin) sees "logged out" and redirects to /login before we reach the home page.
    await navigate('/', { replace: true });
    const reachedServer = await logout();
    setLoggingOut(false);
    if (reachedServer) toast.success('You have been logged out.');
    else toast.info('Logged out on this device. The server could not be reached.');
  }

  return { logout: handleLogout, loggingOut };
}
