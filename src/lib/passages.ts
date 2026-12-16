import { BIBLE } from '../data/bible';

/** A fully resolved stretch of one book. Every number is always known. */
export interface Passage {
  book: string;
  startChapter: number;
  startVerse: number;
  endChapter: number;
  endVerse: number;
}

export type SelectionMode = 'all' | 'single' | 'range' | 'custom';

/** What the user has typed for a chapter or verse choice. Each mode keeps its own text. */
export interface Selection {
  mode: SelectionMode;
  single: string;
  from: string;
  to: string;
  custom: string;
}

export interface PassageDraft {
  id: number;
  book: string;
  chapters: Selection;
  verses: Selection;
}

type SelectionErrors = Partial<Record<'single' | 'from' | 'to' | 'custom', string>>;

export interface DraftErrors {
  book?: string;
  chapters?: SelectionErrors;
  verses?: SelectionErrors;
}

export type DraftResult = { ok: true; passages: Passage[] } | { ok: false; errors: DraftErrors };

export type ReferenceResult = { ok: true; passages: Passage[] } | { ok: false; error: string };

type Range = [start: number, end: number];

export const BOOK_NAMES = BIBLE.map(([name]) => name);

const VERSES = new Map(BIBLE);

/** Short names that a plain "starts with" match would miss or find ambiguous. */
const ALIASES: Record<string, string> = {
  psalms: 'Psalm',
  ps: 'Psalm',
  'song of songs': 'Song of Solomon',
  songs: 'Song of Solomon',
  jn: 'John',
  mt: 'Matthew',
  mk: 'Mark',
  lk: 'Luke',
  phil: 'Philippians',
  phlm: 'Philemon',
  '1 jn': '1 John',
  '2 jn': '2 John',
  '3 jn': '3 John',
};

export function emptySelection(): Selection {
  return { mode: 'all', single: '', from: '', to: '', custom: '' };
}

export function chapterCount(book: string): number {
  return VERSES.get(book)?.length ?? 0;
}

export function verseCount(book: string, chapter: number): number {
  return VERSES.get(book)?.[chapter - 1] ?? 0;
}

/** Finds a book by full name, common short name, or the start of its name if only one fits. */
export function findBook(text: string): string | undefined {
  const wanted = text
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/^\s*([1-3])\s*/, '$1 ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!wanted) return undefined;

  const exact = BOOK_NAMES.find((name) => name.toLowerCase() === wanted);
  if (exact) return exact;
  if (Object.hasOwn(ALIASES, wanted)) return ALIASES[wanted];
  if (wanted.replace(/^[1-3] /, '').length < 2) return undefined;

  const starts = BOOK_NAMES.filter((name) => name.toLowerCase().startsWith(wanted));
  return starts.length === 1 ? starts[0] : undefined;
}

/** Books to suggest while typing: names starting with the text first, then names containing it. */
export function suggestBooks(text: string): string[] {
  const query = text.trim().toLowerCase();
  if (!query || findBook(text)?.toLowerCase() === query) return BOOK_NAMES;
  const starts = BOOK_NAMES.filter((name) => name.toLowerCase().startsWith(query));
  const contains = BOOK_NAMES.filter(
    (name) => !starts.includes(name) && name.toLowerCase().includes(query),
  );
  const matches = [...starts, ...contains];
  const alias = findBook(text);
  if (alias && !matches.includes(alias)) matches.unshift(alias);
  return matches;
}

function chapterLimit(book: string): string {
  const count = chapterCount(book);
  return count === 1 ? `${book} has only 1 chapter.` : `${book} has ${count} chapters.`;
}

function verseLimit(book: string, chapter: number): string {
  return `${book} ${chapter} has ${verseCount(book, chapter)} verses.`;
}

function toNumber(text: string): number | undefined {
  const trimmed = text.trim();
  return /^\d{1,3}$/.test(trimmed) && Number(trimmed) > 0 ? Number(trimmed) : undefined;
}

function resolveSelection(
  selection: Selection,
  noun: 'chapter' | 'verse',
  max: number,
  limitMessage: string,
): { ranges: Range[] } | { errors: SelectionErrors } {
  const check = (text: string): { value: number } | { error: string } => {
    if (!text.trim()) return { error: `Enter a ${noun}.` };
    const value = toNumber(text);
    if (value === undefined) return { error: `Enter the ${noun} as a number.` };
    return value > max ? { error: limitMessage } : { value };
  };

  switch (selection.mode) {
    case 'all':
      return { ranges: [[1, max]] };

    case 'single': {
      const single = check(selection.single);
      return 'error' in single
        ? { errors: { single: single.error } }
        : { ranges: [[single.value, single.value]] };
    }

    case 'range': {
      const from = check(selection.from);
      const to = check(selection.to);
      if ('error' in from || 'error' in to) {
        return {
          errors: {
            ...('error' in from && { from: from.error }),
            ...('error' in to && { to: to.error }),
          },
        };
      }
      return from.value > to.value
        ? { errors: { from: `The start ${noun} can't be after the end ${noun}.` } }
        : { ranges: [[from.value, to.value]] };
    }

    case 'custom': {
      const text = selection.custom.replace(/[–—]/g, '-').trim();
      if (!text) return { errors: { custom: `Enter at least one ${noun}.` } };
      const ranges: Range[] = [];
      for (const part of text.split(',')) {
        const match = part.trim().match(/^(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/);
        if (!match) {
          return { errors: { custom: 'Use numbers, commas and dashes, such as 5, 18-21.' } };
        }
        const start = Number(match[1]);
        const end = match[2] ? Number(match[2]) : start;
        if (start < 1 || end < 1) return { errors: { custom: `The first ${noun} is 1.` } };
        if (start > end) {
          return { errors: { custom: `In ${part.trim()}, the start is after the end.` } };
        }
        if (end > max) return { errors: { custom: limitMessage } };
        ranges.push([start, end]);
      }
      return { ranges };
    }
  }
}

/**
 * Turns one passage card into passages to search, or says what needs fixing.
 *
 * When both chapters and verses are "From … to …", the verses are the two ends of one
 * continuous reading (Colossians 3:19 to 4:3). Otherwise the verses apply to every chosen chapter.
 */
export function resolveDraft(draft: PassageDraft): DraftResult {
  if (!draft.book.trim()) return { ok: false, errors: { book: 'Choose a book of the Bible.' } };
  const book = findBook(draft.book);
  if (!book) return { ok: false, errors: { book: 'Choose a book from the list.' } };

  const chapters = resolveSelection(
    draft.chapters,
    'chapter',
    chapterCount(book),
    chapterLimit(book),
  );
  if ('errors' in chapters) return { ok: false, errors: { chapters: chapters.errors } };

  if (draft.chapters.mode === 'all' || draft.verses.mode === 'all') {
    return {
      ok: true,
      passages: chapters.ranges.map(([start, end]) => ({
        book,
        startChapter: start,
        startVerse: 1,
        endChapter: end,
        endVerse: verseCount(book, end),
      })),
    };
  }

  const [first, last] = chapters.ranges[0];
  if (draft.chapters.mode === 'range' && draft.verses.mode === 'range' && first !== last) {
    const ends = [
      { field: 'from', chapter: first },
      { field: 'to', chapter: last },
    ] as const;
    const errors: SelectionErrors = {};
    const values = ends.map(({ field, chapter }) => {
      const result = resolveSelection(
        { ...emptySelection(), mode: 'single', single: draft.verses[field] },
        'verse',
        verseCount(book, chapter),
        verseLimit(book, chapter),
      );
      if ('errors' in result) errors[field] = result.errors.single;
      return 'ranges' in result ? result.ranges[0][0] : 0;
    });
    if (errors.from || errors.to) return { ok: false, errors: { verses: errors } };
    return {
      ok: true,
      passages: [
        {
          book,
          startChapter: first,
          startVerse: values[0],
          endChapter: last,
          endVerse: values[1],
        },
      ],
    };
  }

  const chapterList = chapters.ranges.flatMap(([start, end]) =>
    Array.from({ length: end - start + 1 }, (_, i) => start + i),
  );
  const shortest = chapterList.reduce((a, b) =>
    verseCount(book, b) < verseCount(book, a) ? b : a,
  );
  const verses = resolveSelection(
    draft.verses,
    'verse',
    verseCount(book, shortest),
    verseLimit(book, shortest),
  );
  if ('errors' in verses) return { ok: false, errors: { verses: verses.errors } };

  return {
    ok: true,
    passages: chapterList.flatMap((chapter) =>
      verses.ranges.map(([start, end]) => ({
        book,
        startChapter: chapter,
        startVerse: start,
        endChapter: chapter,
        endVerse: end,
      })),
    ),
  };
}

/**
 * Reads typed references such as "Hebrews 4, 10:18-25, Titus".
 * A part without a book belongs to the book before it, and a bare number is a chapter,
 * except in one-chapter books, where "Jude 5" can only mean verse 5.
 */
export function parseReferences(text: string): ReferenceResult {
  const parts = text
    .replace(/[–—]/g, '-')
    .split(/[,;\n]/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (parts.length === 0) return { ok: false, error: 'Enter at least one passage.' };

  const fail = (error: string): ReferenceResult => ({ ok: false, error });
  const passages: Passage[] = [];
  let book: string | undefined;

  for (const part of parts) {
    const match = part.match(/^((?:[1-3] ?)?[a-z][a-z. ]*?)? ?(\d.*)?$/i);
    if (!match)
      return fail(`“${part}” isn't a passage we recognise. Try a format like John 15:1-17.`);
    const [, bookText, numbers] = match;

    if (bookText) {
      book = findBook(bookText);
      if (!book) return fail(`“${bookText}” isn't a book of the Bible we recognise.`);
    } else if (!book) {
      return fail(`Add a book name before “${part}”.`);
    }

    const lastChapter = chapterCount(book);
    if (!numbers) {
      passages.push({
        book,
        startChapter: 1,
        startVerse: 1,
        endChapter: lastChapter,
        endVerse: verseCount(book, lastChapter),
      });
      continue;
    }

    const ref = numbers.match(
      /^(\d{1,3})(?: ?: ?(\d{1,3}))?(?: ?- ?(\d{1,3})(?: ?: ?(\d{1,3}))?)?$/,
    );
    if (!ref)
      return fail(`“${part}” isn't a passage we recognise. Try a format like John 15:1-17.`);
    const [a, b, c, d] = ref.slice(1).map((n) => (n === undefined ? undefined : Number(n)));

    let startChapter = a!;
    let startVerse = b;
    let endChapter = c ?? a!;
    let endVerse = d;
    if (b !== undefined && d === undefined) {
      // "3:16" or "3:16-18": the last number is a verse in the same chapter.
      endChapter = startChapter;
      endVerse = c ?? b;
    } else if (lastChapter === 1 && b === undefined && d === undefined && (a !== 1 || c)) {
      startChapter = 1;
      startVerse = a!;
      endChapter = 1;
      endVerse = c ?? a!;
    }

    for (const chapter of [startChapter, endChapter]) {
      if (chapter < 1 || chapter > lastChapter) return fail(`“${part}”: ${chapterLimit(book)}`);
    }
    const passage: Passage = {
      book,
      startChapter,
      startVerse: startVerse ?? 1,
      endChapter,
      endVerse: endVerse ?? verseCount(book, endChapter),
    };
    for (const [chapter, verse] of [
      [passage.startChapter, passage.startVerse],
      [passage.endChapter, passage.endVerse],
    ]) {
      if (verse < 1 || verse > verseCount(book, chapter)) {
        return fail(`“${part}”: ${verseLimit(book, chapter)}`);
      }
    }
    if (
      passage.startChapter > passage.endChapter ||
      (passage.startChapter === passage.endChapter && passage.startVerse > passage.endVerse)
    ) {
      return fail(`“${part}” starts after it ends.`);
    }
    passages.push(passage);
  }
  return { ok: true, passages };
}

export function formatPassage(p: Passage): string {
  const wholeChapters = p.startVerse === 1 && p.endVerse === verseCount(p.book, p.endChapter);
  if (wholeChapters) {
    if (p.startChapter === 1 && p.endChapter === chapterCount(p.book)) return p.book;
    return p.startChapter === p.endChapter
      ? `${p.book} ${p.startChapter}`
      : `${p.book} ${p.startChapter}–${p.endChapter}`;
  }
  const start = `${p.book} ${p.startChapter}:${p.startVerse}`;
  if (p.startChapter !== p.endChapter) return `${start}–${p.endChapter}:${p.endVerse}`;
  return p.startVerse === p.endVerse ? start : `${start}–${p.endVerse}`;
}

export function formatPassages(passages: Passage[]): string {
  return passages.map(formatPassage).join(', ');
}
