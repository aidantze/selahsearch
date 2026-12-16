import {
  chapterCount,
  findBook,
  formatPassages,
  resolveDraft,
  suggestBooks,
  verseCount,
  type PassageDraft,
} from '../lib/passages';
import { Combobox } from './Combobox';
import { Icon } from './icons';
import { SelectionPicker } from './SelectionPicker';

export function PassageCard({
  draft,
  number,
  showErrors,
  onChange,
  onRemove,
}: {
  draft: PassageDraft;
  number: number;
  showErrors: boolean;
  onChange: (draft: PassageDraft) => void;
  onRemove: () => void;
}) {
  const result = resolveDraft(draft);
  const errors = !result.ok && showErrors ? result.errors : {};
  const book = findBook(draft.book) ?? '';
  const { chapters, verses } = draft;
  const verseLimit = (chapter: string) => verseCount(book, Number(chapter));

  // A verse range across two chapters runs from a verse in the first to a verse in the last.
  const spansChapters = chapters.mode === 'range' && chapters.from.trim() !== chapters.to.trim();
  const everyChapter = chapters.mode === 'single' ? chapters.single : chapters.from;

  return (
    <li className="rounded-xl border border-selah-border bg-selah-surface p-4 text-left sm:p-5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1" data-book-field>
          <Combobox
            label={`Passage ${number}`}
            placeholder="Select Book of the Bible"
            required
            value={draft.book}
            onChange={(text) => onChange({ ...draft, book: text })}
            onCommit={(text) => {
              const name = findBook(text);
              if (name && name !== text) onChange({ ...draft, book: name });
            }}
            options={suggestBooks(draft.book)}
            emptyText="No matching book"
            error={errors.book}
          />
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove passage ${number}`}
          title="Remove passage"
          className="icon-btn -mr-2 -mt-2 text-selah-muted hover:bg-selah-stone hover:text-selah-primary"
        >
          <Icon name="close" className="h-4 w-4" />
        </button>
      </div>

      <SelectionPicker
        noun="chapter"
        value={chapters}
        onChange={(next) => onChange({ ...draft, chapters: next })}
        limits={{ single: chapterCount(book), from: chapterCount(book), to: chapterCount(book) }}
        fromLabel="From chapter"
        toLabel="To chapter"
        errors={errors.chapters}
      />
      {chapters.mode !== 'all' && (
        <SelectionPicker
          noun="verse"
          value={verses}
          onChange={(next) => onChange({ ...draft, verses: next })}
          limits={
            chapters.mode === 'custom'
              ? // Chapters differ in length, so list enough verses for the typed chapter if there is one.
                {
                  single: verseLimit(chapters.custom),
                  from: verseLimit(chapters.custom),
                  to: verseLimit(chapters.custom),
                }
              : {
                  single: verseLimit(everyChapter),
                  from: verseLimit(everyChapter),
                  to: verseLimit(spansChapters ? chapters.to : everyChapter),
                }
          }
          fromLabel={
            spansChapters && chapters.from ? `From chapter ${chapters.from}, verse` : 'From verse'
          }
          toLabel={spansChapters && chapters.to ? `To chapter ${chapters.to}, verse` : 'To verse'}
          errors={errors.verses}
        />
      )}

      {result.ok && (
        <p className="mt-4 line-clamp-2 border-t border-selah-border pt-3 text-sm text-selah-muted">
          Searches <span className="font-semibold text-selah-secondary">{formatPassages(result.passages)}</span>
        </p>
      )}
    </li>
  );
}
