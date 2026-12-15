import type { SearchRequest } from './api';
import {
  emptySelection,
  formatPassages,
  parseReferences,
  resolveDraft,
  type Passage,
  type PassageDraft,
} from './passages';

/** Everything typed into the search form. Kept by App so it survives the form being hidden. */
export interface SearchForm {
  kind: 'passage' | 'text';
  entry: 'configure' | 'typed';
  drafts: PassageDraft[];
  references: string;
  text: string;
}

let nextId = 1;

export function newDraft(): PassageDraft {
  return { id: nextId++, book: '', chapters: emptySelection(), verses: emptySelection() };
}

export function newForm(): SearchForm {
  return { kind: 'passage', entry: 'configure', drafts: [newDraft()], references: '', text: '' };
}

/** Builds the search from the form, or returns undefined if something still needs fixing. */
export function buildSearch(form: SearchForm): { label: string; request: SearchRequest } | undefined {
  if (form.kind === 'text') {
    const text = form.text.trim();
    return text ? { label: text, request: { kind: 'text', text } } : undefined;
  }

  let passages: Passage[] = [];
  if (form.entry === 'typed') {
    const result = parseReferences(form.references);
    if (!result.ok) return undefined;
    passages = result.passages;
  } else {
    for (const draft of form.drafts) {
      const result = resolveDraft(draft);
      if (!result.ok) return undefined;
      passages.push(...result.passages);
    }
  }
  return { label: formatPassages(passages), request: { kind: 'passage', passages } };
}
