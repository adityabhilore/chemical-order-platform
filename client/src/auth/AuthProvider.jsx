// Knows who is logged in, for the whole app. The session itself lives in httpOnly
// cookies that JavaScript cannot read: we ask the server (GET /auth/me) instead.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '../components/feedback/toast-context.js';
import { api, SESSION_EXPIRED_EVENT } from '../lib/apiClient.js';
import { AuthContext } from './auth-context.js';

export function AuthProvider({ children }) {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', user: null });

  const setUser = useCallback((user) => {
    setState({ status: user ? 'authenticated' : 'anonymous', user: user ?? null });
  }, []);

  // On first load: is there a session?
  useEffect(() => {
    let ignore = false;
    api
      .get('/auth/me')
      .then((data) => !ignore && setUser(data.user))
      .catch(() => !ignore && setUser(null));
    return () => {
      ignore = true;
    };
  }, [setUser]);

  // The API client tells us when a session could not be refreshed
  useEffect(() => {
    function onExpired() {
      setState((current) => {
        if (current.status === 'authenticated') {
          toast.info('Your session has ended. Please log in again.');
        }
        return { status: 'anonymous', user: null };
      });
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [toast]);

  const login = useCallback(
    async (credentials) => {
      const { user } = await api.post('/auth/login', credentials);
      setUser(user);
      return user;
    },
    [setUser],
  );

  const register = useCallback(
    async (details) => {
      const { user } = await api.post('/auth/register', details);
      setUser(user);
      return user;
    },
    [setUser],
  );

  // Never throws: the user is logged out on this screen even if the server could not
  // be reached (returns false then, so the caller can say so).
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
      return true;
    } catch {
      return false;
    } finally {
      setUser(null);
    }
  }, [setUser]);

  // Reads the user again (e.g. after the email was confirmed in another tab)
  const refreshUser = useCallback(async () => {
    const data = await api.get('/auth/me');
    setUser(data.user);
    return data.user;
  }, [setUser]);

  const value = useMemo(
    () => ({
      ...state,
      isAdmin: state.user?.role === 'ADMIN',
      isCustomer: state.user?.role === 'CUSTOMER',
      login,
      register,
      logout,
      refreshUser,
      updateUser: setUser, // after saving profile details
    }),
    [state, login, register, logout, refreshUser, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
