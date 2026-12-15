import { useId } from 'react';
import type { Selection, SelectionMode } from '../lib/passages';
import { Combobox } from './Combobox';

type Field = 'single' | 'from' | 'to';

/** The radio options for choosing chapters or verses, with the fields each one needs. */
export function SelectionPicker({
  noun,
  value,
  onChange,
  limits,
  fromLabel,
  toLabel,
  errors = {},
}: {
  noun: 'chapter' | 'verse';
  value: Selection;
  onChange: (value: Selection) => void;
  /** Highest number to list for each field. 0 means it isn't known yet. */
  limits: Record<Field, number>;
  fromLabel: string;
  toLabel: string;
  errors?: Partial<Record<Field | 'custom', string>>;
}) {
  const id = useId();
  const modes: [SelectionMode, string][] = [
    ['all', 'All'],
    ['single', `Single ${noun}`],
    ['range', 'From … to …'],
    ['custom', 'Custom'],
  ];

  const numberField = (field: Field, label: string, hideLabel = false) => {
    const typed = value[field].trim();
    const all = Array.from({ length: limits[field] }, (_, i) => String(i + 1));
    return (
      <Combobox
        label={label}
        hideLabel={hideLabel}
        numeric
        value={value[field]}
        onChange={(text) => onChange({ ...value, [field]: text })}
        options={all.includes(typed) ? all : all.filter((n) => n.startsWith(typed))}
        emptyText={
          limits[field]
            ? `Choose 1 to ${limits[field]}`
            : noun === 'chapter'
              ? 'Choose a book first'
              : 'Choose a chapter first'
        }
        error={errors[field]}
      />
    );
  };

  return (
    <fieldset className="mt-5 min-w-0">
      <legend className="text-sm font-semibold">{noun === 'chapter' ? 'Chapters' : 'Verses'}</legend>
      <div className="mt-1 flex flex-wrap gap-x-6">
        {modes.map(([mode, label]) => (
          <label key={mode} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name={id}
              checked={value.mode === mode}
              onChange={() => onChange({ ...value, mode })}
            />
            {label}
          </label>
        ))}
      </div>
      {value.mode === 'single' && (
        <div className="mt-1 max-w-40">
          {numberField('single', noun === 'chapter' ? 'Chapter' : 'Verse', true)}
        </div>
      )}
      {value.mode === 'range' && (
        <div className="mt-1 grid max-w-md grid-cols-2 gap-4">
          {numberField('from', fromLabel)}
          {numberField('to', toLabel)}
        </div>
      )}
      {value.mode === 'custom' && (
        <div className="mt-1 max-w-md">
          <label htmlFor={`${id}-custom`} className="sr-only">
            Custom {noun}s
          </label>
          <input
            id={`${id}-custom`}
            type="text"
            autoComplete="off"
            placeholder="e.g. 5, 18-21"
            value={value.custom}
            onChange={(event) => onChange({ ...value, custom: event.target.value })}
            aria-invalid={Boolean(errors.custom)}
            aria-describedby={`${id}-hint${errors.custom ? ` ${id}-error` : ''}`}
            className="field"
          />
          {errors.custom && (
            <p id={`${id}-error`} className="field-error">
              {errors.custom}
            </p>
          )}
          <p id={`${id}-hint`} className="mt-1.5 text-sm text-selah-muted">
            Separate {noun}s with commas, and use a dash for a range.
          </p>
        </div>
      )}
    </fieldset>
  );
}
