import { useCallback, useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Alert } from '../ui/Alert.jsx';
import { Button } from '../ui/Button.jsx';
import { Modal } from '../ui/Modal.jsx';
import { ConfirmContext } from './confirm-context.js';

/** Provides confirm() to the whole app and renders the one confirmation dialog. */
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null); // { options, resolve }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const cancelRef = useRef(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setError(null);
        setBusy(false);
        setRequest({ options, resolve });
      }),
    [],
  );

  function finish(result) {
    request?.resolve(result);
    setRequest(null);
    setBusy(false);
    setError(null);
  }

  async function handleConfirm() {
    const onConfirm = request?.options.onConfirm;
    if (!onConfirm) return finish(true);
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      finish(true);
    } catch (err) {
      setError(err?.message || 'The action failed. Please try again.');
      setBusy(false);
    }
  }

  const options = request?.options ?? {};
  const isDanger = options.tone === 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(request)}
        onClose={() => finish(false)}
        dismissible={!busy}
        size="sm"
        title={options.title ?? 'Are you sure?'}
        // Focus "Cancel" first: pressing Enter by accident must not delete anything
        initialFocusRef={cancelRef}
        footer={
          <>
            <Button
              ref={cancelRef}
              variant="secondary"
              onClick={() => finish(false)}
              disabled={busy}
            >
              {options.cancelLabel ?? 'Cancel'}
            </Button>
            <Button
              variant={isDanger ? 'danger' : 'primary'}
              loading={busy}
              onClick={handleConfirm}
            >
              {options.confirmLabel ?? 'Confirm'}
            </Button>
          </>
        }
      >
        <div className="flex gap-4">
          {isDanger && (
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-danger-50 text-danger-700">
              <TriangleAlert className="size-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-3">
            {options.description && (
              <p className="text-sm text-neutral-700">{options.description}</p>
            )}
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}
