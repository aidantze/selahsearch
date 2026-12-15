export interface Collection {
  /** The key the API expects. */
  key: string;
  name: string;
}

/**
 * The song collections people can search. The API has no route that lists them, so add new ones
 * here, matching `src/store/collections.json` in selahsearch-API. The first is the default.
 */
export const COLLECTIONS: readonly Collection[] = [
  { key: 'marsfield_cc', name: 'Marsfield Community Church' },
  { key: 'marsfield_cc_new', name: 'Marsfield Community Church (New Additions)' },
];
