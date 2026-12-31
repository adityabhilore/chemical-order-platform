import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

/**
 * const { status, user, isAdmin, login, register, logout } = useAuth();
 * status: 'loading' (checking the session) | 'authenticated' | 'anonymous'
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
