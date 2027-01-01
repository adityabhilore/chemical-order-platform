import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { IconButton } from './IconButton.jsx';

const SIZES = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

/**
 * Accessible dialog built on the browser's native <dialog> element, which gives us
 * for free: focus kept inside the dialog, Esc to close, background made inert, and
 * focus returned to the button that opened it.
 *
 * <Modal open={open} onClose={() => setOpen(false)} title="Edit brand" footer={…}>…</Modal>
 * dismissible={false} blocks Esc / backdrop clicks (e.g. while saving).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  size = 'md',
  dismissible = true,
  initialFocusRef,
  children,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  // Open / close the native dialog when `open` changes
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      initialFocusRef?.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialFocusRef]);

  // Stop the page behind from scrolling while the dialog is open
  useEffect(() => {
    if (!open) return undefined;
    document.documentElement.classList.add('overflow-hidden');
    return () => document.documentElement.classList.remove('overflow-hidden');
  }, [open]);

  function requestClose() {
    if (dismissible) onClose?.();
  }

  return (
    // The dialog closes on Esc (cancel event) and on a click on the dark backdrop.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) requestClose();
      }}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-2xl bg-white p-0 text-left text-neutral-900 shadow-xl',
        'max-h-[calc(100dvh-2rem)] backdrop:bg-primary-950/40 backdrop:backdrop-blur-sm open:animate-pop-in',
        SIZES[size],
      )}
    >
      {open && (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 id={titleId} className="text-lg font-semibold text-neutral-900">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-1 text-sm text-neutral-600">
                  {description}
                </p>
              )}
            </div>
            {dismissible && (
              <IconButton
                icon={X}
                label="Close dialog"
                size="sm"
                onClick={requestClose}
                className="-mt-1 -mr-2"
              />
            )}
          </div>
          {children && <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>}
          {footer && (
            <div className="flex flex-col-reverse gap-2 rounded-b-2xl border-t border-neutral-200 bg-neutral-25 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
