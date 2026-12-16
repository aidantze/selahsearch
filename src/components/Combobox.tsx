import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './icons';

/** A text field with a filtered list of suggestions (the WAI-ARIA combobox pattern). */
export function Combobox({
  label,
  hideLabel = false,
  value,
  onChange,
  onCommit,
  options,
  emptyText,
  placeholder,
  required = false,
  numeric = false,
  error,
}: {
  label: string;
  hideLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  /** Called with the typed text when the user leaves the field. */
  onCommit?: (value: string) => void;
  options: string[];
  emptyText: string;
  placeholder?: string;
  required?: boolean;
  numeric?: boolean;
  error?: string;
}) {
  const id = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (open && active >= 0) {
      listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
    }
  }, [open, active]);

  function show() {
    setActive(options.indexOf(value));
    setOpen(true);
  }

  function choose(option: string) {
    onChange(option);
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      if (options.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const start = active < 0 && step < 0 ? 0 : active;
      setActive((start + step + options.length) % options.length);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (options[active] !== undefined) choose(options[active]);
      else setOpen(false);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div>
      <label
        htmlFor={id}
        className={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-semibold'}
      >
        {label}
        {required && (
          <span aria-hidden="true" className="text-selah-danger">
            {' '}
            *
          </span>
        )}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          inputMode={numeric ? 'numeric' : undefined}
          aria-required={required}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder={placeholder}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setActive(event.target.value.trim() ? 0 : -1);
            setOpen(true);
          }}
          onClick={(event) => {
            if (open) return;
            show();
            // Ready to type over, so a filled-in field can be searched straight away.
            event.currentTarget.select();
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            setOpen(false);
            onCommit?.(value);
          }}
          className="field pr-9"
        />
        <Icon
          name="down"
          className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-selah-muted"
        />
        {open && (
          <ul
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            // Keeps focus in the text field, so the list stays open while it is clicked or scrolled.
            onMouseDown={(event) => event.preventDefault()}
            className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-selah-border bg-selah-surface py-1 text-left shadow-lg"
          >
            {options.map((option, index) => (
              <li
                key={option}
                id={`${id}-${index}`}
                role="option"
                aria-selected={option === value}
                onClick={() => choose(option)}
                onMouseMove={() => index !== active && setActive(index)}
                className={`cursor-pointer px-3 py-2 text-sm ${index === active ? 'bg-selah-stone' : ''}`}
              >
                {option}
              </li>
            ))}
            {options.length === 0 && (
              <li role="presentation" className="px-3 py-2 text-sm text-selah-muted">
                {emptyText}
              </li>
            )}
          </ul>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
