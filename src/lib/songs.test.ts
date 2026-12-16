import { expect, it } from 'vitest';
import { lyricPreview, openingWords, relevance, songSelectUrl, truncate } from './songs';

it.each([
  [0.51, ['Love'], 'Strong Relevance'],
  [0.5, ['Love'], 'Relevant'],
  [0.16, ['Love'], 'Relevant'],
  [0.15, ['Love'], 'Less relevant'],
  [0.9, [], 'Less relevant'],
  [-0.05, ['Love'], 'Less relevant'],
])('%s with %j is %s', (score, themes, expected) =>
  expect(relevance(score, themes)).toBe(expected),
);

it('links to a SongSelect search', () => {
  expect(songSelectUrl('O Holy Night')).toBe(
    'https://songselect.ccli.com/search/results?search=O%20Holy%20Night&cat=all',
  );
  expect(songSelectUrl('You & Me')).toContain('search=You%20%26%20Me&cat');
});

it('previews the first line of lyrics', () => {
  expect(lyricPreview('\nCrown him with many crowns,\nThe Lamb')).toBe(
    'Crown him with many crowns…',
  );
  expect(lyricPreview('')).toBe('');
});

it('shows the opening words of a passage', () => {
  expect(
    openingWords('Shall we continue in sin, so that grace may increase? Certainly not!', 45),
  ).toBe('Shall we continue in sin, so that grace may increase?…');
  expect(openingWords('Jesus wept.')).toBe('Jesus wept…');
});

it('shortens long search terms', () => {
  expect(truncate('John 15:1–17')).toBe('John 15:1–17');
  expect(truncate('Colossians 3:19–4:3, John 5')).toBe('Colossians 3:19–4:3…');
  expect(truncate('Hebrews 4, Hebrews 10:18–25')).toBe('Hebrews 4, Hebrews…');
  expect(truncate('Supercalifragilisticexpialidocious')).toBe('Supercalifragilistic…');
  expect(truncate('Suffering and the hope of glory')).toBe('Suffering and the…');
});
