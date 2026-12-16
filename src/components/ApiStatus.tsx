import { useEffect, useEffectEvent, useState } from 'react';
import { checkHealth, errorMessage } from '../lib/api';

type Status = 'connecting' | 'waking' | 'ready' | 'offline';

const TEXT: Record<Status, string> = {
  connecting: 'Connecting to the search service…',
  waking: 'Waking the search service. This can take a few minutes…',
  ready: 'Search service connected',
  offline: "Can't reach the search service.",
};

/** Checks the API when the app opens. This also wakes it up before the first search. */
export function ApiStatus({ onOffline }: { onOffline: (message: string, retry: () => void) => void }) {
  const [status, setStatus] = useState<Status>('connecting');
  const [attempt, setAttempt] = useState(0);

  function retry() {
    setStatus('connecting');
    setAttempt((n) => n + 1);
  }
  const reportOffline = useEffectEvent((error: unknown) => onOffline(errorMessage(error), retry));

  useEffect(() => {
    const controller = new AbortController();
    const slow = setTimeout(() => setStatus('waking'), 4_000);
    checkHealth(controller.signal)
      .then(() => setStatus('ready'))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus('offline');
        reportOffline(error);
      })
      .finally(() => clearTimeout(slow));
    return () => {
      clearTimeout(slow);
      controller.abort();
    };
  }, [attempt]);

  const dot = {
    connecting: 'bg-selah-accent',
    waking: 'bg-selah-accent',
    ready: 'bg-selah-secondary',
    offline: 'bg-selah-danger',
  }[status];

  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <span role="status">{TEXT[status]}</span>
      {status === 'offline' && (
        <button
          type="button"
          onClick={retry}
          className="font-semibold text-selah-link underline underline-offset-2"
        >
          Try again
        </button>
      )}
    </div>
  );
}
