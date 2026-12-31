import { createContext, useContext } from 'react';

export const ConfirmContext = createContext(null);

/**
 * Ask before destructive actions (brief: "destructive actions always use a confirmation dialog").
 *
 * const confirm = useConfirm();
 * const deleted = await confirm({
 *   title: 'Delete brand?',
 *   description: 'This cannot be undone.',
 *   confirmLabel: 'Delete',
 *   tone: 'danger',
 *   onConfirm: () => api.delete(`/admin/brands/${id}`),  // optional; shows a spinner,
 * });                                                    // keeps the dialog open on error
 * // deleted === true when confirmed (and onConfirm succeeded), false when cancelled
 */
export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return context;
}
