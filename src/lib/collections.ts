import type { Collection } from './api';

const clean = (text: string) => text.trim().toLowerCase();

/** Finds a collection by its full name or API key. */
export function findCollection(
  collections: readonly Collection[],
  text: string,
): Collection | undefined {
  return collections.find(({ key, name }) => [key, clean(name)].includes(clean(text)));
}

/** Names to suggest while typing. Matches any part of the name or API key. */
export function suggestCollections(collections: readonly Collection[], text: string): string[] {
  const matches = findCollection(collections, text)
    ? collections
    : collections.filter(({ key, name }) => `${key} ${clean(name)}`.includes(clean(text)));
  return matches.map(({ name }) => name);
}
