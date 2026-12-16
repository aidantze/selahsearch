import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { Collection, SearchRequest } from '../lib/api';
import { findCollection, suggestCollections } from '../lib/collections';
import { buildSearch, newDraft, type SearchForm } from '../lib/form';
import { formatPassages, parseReferences, resolveDraft } from '../lib/passages';
import { Combobox } from './Combobox';
import { ConfirmDialog } from './ConfirmDialog';
import { Icon } from './icons';
import { PassageCard } from './PassageCard';
import { Tabs } from './Tabs';

/** The home page contents: title, description and the search form. */
export function SearchPanel({
  form,
  collections,
  onChange,
  onSearch,
  busy,
}: {
  form: SearchForm;
  /** Undefined until they load. */
  collections?: readonly Collection[];
  onChange: (form: SearchForm) => void;
  onSearch: (label: string, collection: Collection, request: SearchRequest) => void;
  busy: boolean;
}) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [confirming, setConfirming] = useState(false);
  // Errors only show for what the user has already tried to submit, then update as they type.
  const [tried, setTried] = useState<ReadonlySet<string | number>>(new Set());
  const [failures, setFailures] = useState(0);

  const search = buildSearch(form, collections ?? []);
  const current =
    form.kind === 'text'
      ? ['text']
      : form.entry === 'typed'
        ? ['typed']
        : form.drafts.map((draft) => draft.id);
  const references = parseReferences(form.references);
  const referencesError = tried.has('typed') && !references.ok ? references.error : '';
  const textError = tried.has('text') && !form.text.trim() ? 'Enter some text to match.' : '';
  const collection = findCollection(collections ?? [], form.collection);
  const collectionError =
    !collection && current.some((key) => tried.has(key))
      ? collections
        ? 'Choose a collection from the list.'
        : "The collections haven't loaded yet. Please try again in a moment."
      : '';
  const needsFixing =
    collectionError ||
    (form.kind === 'text'
      ? textError
      : form.entry === 'typed'
        ? referencesError
        : form.drafts.some((draft) => tried.has(draft.id) && !resolveDraft(draft).ok));

  useEffect(() => {
    if (failures) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failures]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (search) {
      setTried(new Set());
      onSearch(search.label, search.collection, search.request);
    } else {
      setTried(new Set([...tried, ...current]));
      setFailures(failures + 1);
    }
  }

  function focusBook(index: number) {
    requestAnimationFrame(() =>
      formRef.current?.querySelectorAll<HTMLElement>('[data-book-field] input')[index]?.focus(),
    );
  }

  function addPassage() {
    onChange({ ...form, drafts: [...form.drafts, newDraft()] });
    focusBook(form.drafts.length);
  }

  function removePassage(index: number) {
    const drafts = form.drafts.filter((_, i) => i !== index);
    onChange({ ...form, drafts: drafts.length ? drafts : [newDraft()] });
    focusBook(Math.max(0, Math.min(index, drafts.length - 1)));
  }

  const collectionField = (
    <div className="mb-5 text-left">
      <Combobox
        label="Song collection"
        placeholder={collections ? 'Select a collection' : 'Waiting for the search service…'}
        required
        value={form.collection}
        onChange={(text) => onChange({ ...form, collection: text })}
        onCommit={(text) => {
          const name = findCollection(collections ?? [], text)?.name;
          if (name && name !== text) onChange({ ...form, collection: name });
        }}
        options={suggestCollections(collections ?? [], form.collection)}
        emptyText={collections ? 'No matching collection' : 'Waiting for the search service…'}
        error={collectionError}
      />
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 text-center sm:px-6">
      <h1 className="font-serif text-5xl tracking-tight sm:text-6xl">SelahSearch</h1>
      <p className="mx-auto mt-4 max-w-md text-balance text-selah-muted">
        A song finder for your church, helping you choose theologically relevant songs for your
        sermons.
      </p>

      <form ref={formRef} onSubmit={submit} noValidate className="mt-8">
        <Tabs
          look="pill"
          label="Type of search"
          options={[
            ['passage', 'Passage Matching'],
            ['text', 'Text Matching'],
          ]}
          value={form.kind}
          onChange={(kind) => onChange({ ...form, kind })}
        >
          {form.kind === 'text' ? (
            <div className="text-left">
              {collectionField}
              <label htmlFor={`${id}-text`} className="mb-1.5 block text-sm font-semibold">
                Themes, sermon notes or any other text
              </label>
              <textarea
                id={`${id}-text`}
                rows={9}
                value={form.text}
                onChange={(event) => onChange({ ...form, text: event.target.value })}
                aria-invalid={Boolean(textError)}
                aria-describedby={textError ? `${id}-text-error` : undefined}
                className="field resize-none overflow-y-auto"
              />
              {textError && (
                <p id={`${id}-text-error`} className="field-error">
                  {textError}
                </p>
              )}
            </div>
          ) : (
            <Tabs
              look="line"
              label="How to enter passages"
              options={[
                ['configure', 'Configure'],
                ['typed', 'Text entry'],
              ]}
              value={form.entry}
              onChange={(entry) => onChange({ ...form, entry })}
              actions={
                form.entry === 'configure' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirming(true)}
                      aria-label="Remove all passages"
                      title="Remove all passages"
                      className="icon-btn text-selah-muted hover:bg-selah-stone hover:text-selah-primary"
                    >
                      <Icon name="reset" />
                    </button>
                    <button
                      type="button"
                      onClick={addPassage}
                      aria-label="Add another passage"
                      title="Add another passage"
                      className="icon-btn btn-primary"
                    >
                      <Icon name="plus" />
                    </button>
                  </>
                )
              }
            >
              {collectionField}
              {form.entry === 'configure' ? (
                <ul className="space-y-4">
                  {form.drafts.map((draft, index) => (
                    <PassageCard
                      key={draft.id}
                      draft={draft}
                      number={index + 1}
                      showErrors={tried.has(draft.id)}
                      onChange={(next) =>
                        onChange({
                          ...form,
                          drafts: form.drafts.map((d) => (d.id === next.id ? next : d)),
                        })
                      }
                      onRemove={() => removePassage(index)}
                    />
                  ))}
                </ul>
              ) : (
                <div className="text-left">
                  <label htmlFor={`${id}-refs`} className="mb-1.5 block text-sm font-semibold">
                    Bible passages
                  </label>
                  <input
                    id={`${id}-refs`}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={form.references}
                    onChange={(event) => onChange({ ...form, references: event.target.value })}
                    aria-invalid={Boolean(referencesError)}
                    aria-describedby={`${id}-refs-hint${referencesError ? ` ${id}-refs-error` : ''}`}
                    className="field"
                  />
                  {referencesError && (
                    <p id={`${id}-refs-error`} className="field-error">
                      {referencesError}
                    </p>
                  )}
                  <p id={`${id}-refs-hint`} className="mt-1.5 text-sm text-selah-muted">
                    Separate passages with commas, such as Titus, Hebrews 4, 10:18-25.
                  </p>
                  {references.ok && (
                    <p className="mt-4 text-sm text-selah-muted">
                      Searches{' '}
                      <span className="font-semibold text-selah-secondary">
                        {formatPassages(references.passages)}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </Tabs>
          )}
        </Tabs>

        <p
          role="alert"
          className="flex min-h-16 items-center justify-center py-3 text-sm font-semibold text-selah-danger"
        >
          {needsFixing && 'Please fix the fields marked in red.'}
        </p>

        <button
          type="submit"
          aria-disabled={busy}
          className="btn btn-primary min-h-14 w-full text-base aria-disabled:cursor-not-allowed aria-disabled:bg-selah-muted sm:w-72"
        >
          Get songs
        </button>
        {busy && (
          <p className="mt-3 text-sm text-selah-muted">
            You can start another search when the current one finishes.
          </p>
        )}
      </form>

      {confirming && (
        <ConfirmDialog
          onNo={() => setConfirming(false)}
          onYes={() => {
            setConfirming(false);
            onChange({ ...form, drafts: [newDraft()] });
            focusBook(0);
          }}
        />
      )}
    </div>
  );
}
