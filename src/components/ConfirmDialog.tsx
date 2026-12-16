import { useEffect, useId, useRef } from 'react';

/** Asks before removing every passage. "No" is the emphasised, focused choice. */
export function ConfirmDialog({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);

  const noRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    noRef.current?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onNo();
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-selah-surface p-6 text-left text-selah-primary shadow-xl backdrop:bg-selah-primary/50"
    >
      <h2 id={id} className="font-serif text-xl">
        Are you sure you want to remove all passages?
      </h2>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onYes} className="btn btn-quiet">
          Yes, Remove
        </button>
        <button ref={noRef} type="button" onClick={onNo} className="btn btn-primary">
          No, Continue
        </button>
      </div>
    </dialog>
  );
}
