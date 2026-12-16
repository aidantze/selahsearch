import { useEffect, useRef } from 'react';
import { Icon } from './icons';

export interface ErrorNotice {
  title: string;
  message: string;
  retry: () => void;
}

/** A popup for problems outside the form. It stays until dismissed, so it can't be missed. */
export function ErrorPopup({ error, onClose }: { error?: ErrorNotice; onClose: () => void }) {
  const retryRef = useRef<HTMLButtonElement>(null);

  // A failed search removes the loading view. Pick up the focus it held, but never take it
  // away from something the user is in the middle of.
  useEffect(() => {
    if (error && document.activeElement === document.body) retryRef.current?.focus();
  }, [error]);

  return (
    // The alert region is always on the page, so screen readers announce what appears in it.
    <div
      role="alert"
      className="pointer-events-none fixed bottom-14 left-[4.5rem] right-4 z-50 flex justify-end sm:right-6"
    >
      {error && (
        <div className="pointer-events-auto w-full max-w-md rounded-xl border border-selah-danger bg-selah-surface p-4 shadow-xl">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-selah-danger">{error.title}</p>
              <p className="mt-1 text-sm">{error.message}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Dismiss error"
              title="Dismiss"
              className="icon-btn -mr-2 -mt-2 text-selah-muted hover:bg-selah-stone hover:text-selah-primary"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
          <button
            ref={retryRef}
            type="button"
            onClick={() => {
              onClose();
              error.retry();
            }}
            className="btn btn-primary mt-3"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
