import { createContext, useContext } from 'react';

export const ToastContext = createContext(null);

/**
 * const toast = useToast();
 * toast.success('Brand saved');
 * toast.error('Could not save brand', { title: 'Error' });
 * toast.info('…', { duration: 0 })   // 0 = stays until closed
 */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
}
