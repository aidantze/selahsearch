import { describe, expect, it } from 'vitest';
import {
  emptySelection,
  findBook,
  formatPassages,
  parseReferences,
  resolveDraft,
  suggestBooks,
  type Selection,
} from './passages';

function read(text: string): string {
  const result = parseReferences(text);
  return result.ok ? formatPassages(result.passages) : `ERROR ${result.error}`;
}

function draft(book: string, chapters: Partial<Selection> = {}, verses: Partial<Selection> = {}) {
  return resolveDraft({
    id: 1,
    book,
    chapters: { ...emptySelection(), ...chapters },
    verses: { ...emptySelection(), ...verses },
  });
}

function readDraft(...args: Parameters<typeof draft>): string {
  const result = draft(...args);
  return result.ok ? formatPassages(result.passages) : `ERROR ${JSON.stringify(result.errors)}`;
}

describe('findBook', () => {
  it.each([
    ['John', 'John'],
    [' mat ', 'Matthew'],
    ['psalms', 'Psalm'],
    ['1cor', '1 Corinthians'],
    ['Song of Songs', 'Song of Solomon'],
    ['Phil', 'Philippians'],
  ])('%s is %s', (text, book) => expect(findBook(text)).toBe(book));

  it.each(['', 'ju', 'Hezekiah', '1', 'constructor'])('%s is not a book', (text) =>
    expect(findBook(text)).toBeUndefined(),
  );

  it('suggests names that start with the text first', () => {
    expect(suggestBooks('Mat')).toEqual(['Matthew']);
    expect(suggestBooks('john')).toHaveLength(66);
    expect(suggestBooks('joh')).toEqual(['John', '1 John', '2 John', '3 John']);
  });
});

describe('parseReferences', () => {
  it.each([
    ['1 Corinthians 6:9', '1 Corinthians 6:9'],
    ['Leviticus 1:1-10', 'Leviticus 1:1–10'],
    ['Colossians 3:19-4:3', 'Colossians 3:19–4:3'],
    ['Psalm 23', 'Psalm 23'],
    ['Titus', 'Titus'],
    ['Hebrews 4, 10:18-25', 'Hebrews 4, Hebrews 10:18–25'],
    ['Matthew 6:1-9, Mark 10:18-31, Luke 22:7-18', 'Matthew 6:1–9, Mark 10:18–31, Luke 22:7–18'],
    ['hebrews 4,1 corinthians 6:9,', 'Hebrews 4, 1 Corinthians 6:9'],
    ['Genesis 1 – 3', 'Genesis 1–3'],
    ['Genesis 1-2:3', 'Genesis 1:1–2:3'],
    ['Jude 5', 'Jude 1:5'],
    ['Jude 3-5', 'Jude 1:3–5'],
    ['Jude 1', 'Jude'],
    ['Jude 1:5', 'Jude 1:5'],
  ])('reads %s', (text, expected) => expect(read(text)).toBe(expected));

  it.each([
    ['', 'Enter at least one'],
    [' , ', 'Enter at least one'],
    ['10:18-25', 'Add a book name'],
    ['Hezekiah 3', "isn't a book"],
    ['John 22', 'John has 21 chapters'],
    ['John 3:99', 'John 3 has 36 verses'],
    ['John 0', 'John has 21 chapters'],
    ['John 3:0', 'John 3 has 36 verses'],
    ['John 4-3', 'starts after it ends'],
    ['John 3:9-4', 'starts after it ends'],
    ['John 3:16-', "isn't a passage"],
    ['John 3:16:2', "isn't a passage"],
    ['???', "isn't a passage"],
  ])('rejects %s', (text, message) => expect(read(text)).toContain(message));
});

describe('resolveDraft', () => {
  it('covers each chapter option', () => {
    expect(readDraft('Titus')).toBe('Titus');
    expect(readDraft('John', { mode: 'single', single: '15' })).toBe('John 15');
    expect(readDraft('John', { mode: 'range', from: '2', to: '5' })).toBe('John 2–5');
    expect(readDraft('John', { mode: 'custom', custom: '5, 18-21' })).toBe('John 5, John 18–21');
  });

  it('covers each verse option', () => {
    const chapter = { mode: 'single', single: '15' } as const;
    expect(readDraft('John', chapter, { mode: 'single', single: '5' })).toBe('John 15:5');
    expect(readDraft('John', chapter, { mode: 'range', from: '1', to: '17' })).toBe('John 15:1–17');
    expect(readDraft('John', chapter, { mode: 'custom', custom: '3, 5-8' })).toBe(
      'John 15:3, John 15:5–8',
    );
  });

  it('reads continuously between verses in different chapters', () => {
    expect(
      readDraft(
        'Colossians',
        { mode: 'range', from: '3', to: '4' },
        { mode: 'range', from: '19', to: '3' },
      ),
    ).toBe('Colossians 3:19–4:3');
  });

  it('applies verses to every chapter in a custom list', () => {
    expect(
      readDraft('John', { mode: 'custom', custom: '3, 5' }, { mode: 'range', from: '1', to: '4' }),
    ).toBe('John 3:1–4, John 5:1–4');
  });

  it('ignores verse choices when the whole book is chosen', () => {
    expect(readDraft('Titus', {}, { mode: 'single', single: '' })).toBe('Titus');
  });

  it('points at the field to fix', () => {
    expect(draft('')).toMatchObject({ errors: { book: expect.any(String) } });
    expect(draft('Nope')).toMatchObject({ errors: { book: expect.any(String) } });
    expect(draft('John', { mode: 'single', single: '22' })).toMatchObject({
      errors: { chapters: { single: 'John has 21 chapters.' } },
    });
    expect(draft('John', { mode: 'range', from: '5', to: '2' })).toMatchObject({
      errors: { chapters: { from: expect.stringContaining("can't be after") } },
    });
    expect(draft('John', { mode: 'custom', custom: '1,,2' })).toMatchObject({
      errors: { chapters: { custom: expect.any(String) } },
    });
    expect(
      draft('John', { mode: 'custom', custom: '1, 2' }, { mode: 'single', single: '26' }),
    ).toMatchObject({ errors: { verses: { single: 'John 2 has 25 verses.' } } });
  });
});
