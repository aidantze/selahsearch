import type { Ref } from 'react';
import { SearchSummary } from './Results';

export function Loading({
  label,
  collection,
  preview,
  onCancel,
  headingRef,
}: {
  label: string;
  collection: string;
  preview?: string;
  onCancel: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const bar = 'rounded bg-selah-stone';
  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-10 pt-4 sm:px-6">
      <SearchSummary
        label={label}
        collection={collection}
        preview={preview}
        headingRef={headingRef}
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p className="text-selah-muted">
          Searching can take up to 5 minutes. Please wait. Do not close the browser tab…
        </p>
        <button type="button" onClick={onCancel} className="btn btn-quiet -mx-3 px-3">
          Cancel search
        </button>
      </div>
      {/* One highlight sweeps the whole list, so every tile pulses together from left to right. */}
      <div aria-hidden="true" className="relative mt-6 space-y-3 overflow-hidden">
        {['w-64', 'w-48', 'w-72', 'w-56', 'w-60'].map((width) => (
          <div
            key={width}
            className="flex justify-between gap-8 rounded-xl border border-selah-border bg-selah-surface p-5"
          >
            <div className="min-w-0 flex-1">
              <div className={`h-7 max-w-full ${width} ${bar}`} />
              <div className={`mt-3 h-4 w-40 max-w-full ${bar}`} />
              <div className={`mt-2 h-4 w-12 ${bar}`} />
              <div className={`mt-3 h-4 w-56 max-w-full ${bar}`} />
            </div>
            <div className="flex flex-col items-end">
              <div className={`h-7 w-16 ${bar}`} />
              <div className={`mt-3 h-4 w-20 sm:w-28 ${bar}`} />
              <div className={`mt-2 h-3 w-20 sm:w-36 ${bar}`} />
            </div>
          </div>
        ))}
        <div className="absolute inset-0 !mt-0 animate-sweep bg-gradient-to-r from-transparent via-white/80 to-transparent motion-reduce:hidden" />
      </div>
    </section>
  );
}
