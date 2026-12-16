import { expect, it } from 'vitest';
import { findCollection, suggestCollections } from './collections';
import { buildSearch, newForm } from './form';

const MAIN = 'Marsfield Community Church';
const NEW = 'Marsfield Community Church (New Additions)';

it('searches the main collection unless another is chosen', () => {
  const form = { ...newForm(), kind: 'text' as const, text: 'Hope' };
  expect(buildSearch(form)?.collection.key).toBe('marsfield_cc');
  expect(buildSearch({ ...form, collection: NEW })?.collection.key).toBe('marsfield_cc_new');
});

it('needs a collection from the list', () => {
  const form = { ...newForm(), kind: 'text' as const, text: 'Hope' };
  expect(buildSearch({ ...form, collection: '' })).toBeUndefined();
  expect(buildSearch({ ...form, collection: 'Somewhere else' })).toBeUndefined();
});

it('finds collections by name or key', () => {
  expect(findCollection(' marsfield_cc ')?.name).toBe(MAIN);
  expect(suggestCollections('new')).toEqual([NEW]);
  expect(suggestCollections('cc_new')).toEqual([NEW]);
  expect(suggestCollections('')).toEqual([MAIN, NEW]);
  expect(suggestCollections(MAIN)).toEqual([MAIN, NEW]);
  expect(suggestCollections('zzz')).toEqual([]);
});
