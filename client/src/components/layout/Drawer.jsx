import { useEffect, useRef } from 'react';
import { cn } from '../../lib/cn.js';

/**
 * Slide-in panel: from the left (mobile menu) or the right (cart). Built on native
 * <dialog> like Modal: focus stays inside, Esc closes, the page behind is inert.
 * Width comes from className when the default (20rem) is not right.
 */
export function Drawer({ open, onClose, label, side = 'left', className, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className={cn(
        'm-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-none p-0 shadow-lg',
        'backdrop:bg-primary-950/40 backdrop:backdrop-blur-sm',
        side === 'right' ? 'ml-auto open:animate-slide-in-right' : 'open:animate-slide-in-left',
        className,
      )}
    >
      {open && children}
    </dialog>
  );
}
