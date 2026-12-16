import { expect, it } from 'vitest';
import { findCollection, suggestCollections } from './collections';
import { buildSearch, newForm } from './form';

const MAIN = 'Marsfield Community Church';
const NEW = 'Marsfield Community Church (New Additions)';
const COLLECTIONS = [
  { key: 'marsfield_cc', name: MAIN },
  { key: 'marsfield_cc_new', name: NEW },
];
const form = { ...newForm(), kind: 'text' as const, text: 'Hope' };

it('searches the chosen collection', () => {
  expect(buildSearch({ ...form, collection: MAIN }, COLLECTIONS)?.collection.key).toBe(
    'marsfield_cc',
  );
  expect(buildSearch({ ...form, collection: NEW }, COLLECTIONS)?.collection.key).toBe(
    'marsfield_cc_new',
  );
});

it('needs a collection from the list', () => {
  expect(buildSearch({ ...form, collection: '' }, COLLECTIONS)).toBeUndefined();
  expect(buildSearch({ ...form, collection: 'Somewhere else' }, COLLECTIONS)).toBeUndefined();
  // Still loading.
  expect(buildSearch({ ...form, collection: MAIN }, [])).toBeUndefined();
});

it('finds collections by name or key', () => {
  expect(findCollection(COLLECTIONS, ' marsfield_cc ')?.name).toBe(MAIN);
  expect(suggestCollections(COLLECTIONS, 'new')).toEqual([NEW]);
  expect(suggestCollections(COLLECTIONS, 'cc_new')).toEqual([NEW]);
  expect(suggestCollections(COLLECTIONS, '')).toEqual([MAIN, NEW]);
  expect(suggestCollections(COLLECTIONS, MAIN)).toEqual([MAIN, NEW]);
  expect(suggestCollections(COLLECTIONS, 'zzz')).toEqual([]);
});
