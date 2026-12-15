import { COLLECTIONS, type Collection } from '../data/collections';

const clean = (text: string) => text.trim().toLowerCase();

/** Finds a collection by its full name or API key. */
export function findCollection(text: string): Collection | undefined {
  return COLLECTIONS.find(({ key, name }) => [key, clean(name)].includes(clean(text)));
}

/** Names to suggest while typing. Matches any part of the name or API key. */
export function suggestCollections(text: string): string[] {
  const matches = findCollection(text)
    ? COLLECTIONS
    : COLLECTIONS.filter(({ key, name }) => `${key} ${clean(name)}`.includes(clean(text)));
  return matches.map(({ name }) => name);
}
