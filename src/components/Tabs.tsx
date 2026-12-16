import { useId, type KeyboardEvent, type ReactNode } from 'react';

const STYLES = {
  pill: {
    list: 'inline-flex gap-2 rounded-full border border-selah-border bg-selah-stone p-1',
    tab: 'min-h-10 whitespace-nowrap rounded-full px-2.5 text-[0.8125rem] font-semibold transition-colors sm:px-6 sm:text-sm',
    on: 'bg-selah-primary text-white',
    off: 'text-selah-primary hover:bg-selah-bgStart',
  },
  line: {
    list: 'flex gap-6',
    tab: 'min-h-11 border-b-2 text-sm font-semibold transition-colors',
    on: 'border-selah-accent text-selah-primary',
    off: 'border-transparent text-selah-muted hover:text-selah-primary',
  },
};

/** Accessible tabs: one tab stop, with the arrow keys moving between tabs. */
export function Tabs<T extends string>({
  label,
  options,
  value,
  onChange,
  look,
  actions,
  children,
}: {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
  look: keyof typeof STYLES;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const style = STYLES[look];

  function onKeyDown(event: KeyboardEvent) {
    const last = options.length - 1;
    const now = options.findIndex(([option]) => option === value);
    const next = {
      ArrowRight: now === last ? 0 : now + 1,
      ArrowLeft: now === 0 ? last : now - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(options[next][0]);
    document.getElementById(`${id}-${options[next][0]}`)?.focus();
  }

  const list = (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={style.list}>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          role="tab"
          id={`${id}-${option}`}
          aria-selected={option === value}
          aria-controls={`${id}-panel`}
          tabIndex={option === value ? 0 : -1}
          onClick={() => onChange(option)}
          className={`${style.tab} ${option === value ? style.on : style.off}`}
        >
          {text}
        </button>
      ))}
    </div>
  );

  return (
    <>
      {look === 'pill' ? (
        <div className="text-center">{list}</div>
      ) : (
        <div className="flex items-center justify-between gap-2 border-b border-selah-border">
          {list}
          <div className="flex items-center gap-1 pb-1">{actions}</div>
        </div>
      )}
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`} className="pt-5">
        {children}
      </div>
    </>
  );
}
