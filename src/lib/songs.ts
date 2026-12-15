export type Relevance = 'Strong Relevance' | 'Relevant' | 'Less relevant';

export function relevance(score: number, themes: string[]): Relevance {
  if (themes.length === 0 || score <= 0.15) return 'Less relevant';
  return score > 0.5 ? 'Strong Relevance' : 'Relevant';
}

export function songSelectUrl(title: string): string {
  return `https://songselect.ccli.com/search/results?search=${encodeURIComponent(title)}&cat=all`;
}

/** The first line of the lyrics, followed by "…". Empty if there are no lyrics. */
export function lyricPreview(lyrics: string): string {
  const line = lyrics.split('\n').find((text) => text.trim());
  return line ? `${line.trim().replace(/[\s,.;:]+$/, '')}…` : '';
}

/** Shortens long search terms at a whole word, so "Hebrews 10" never becomes "Hebrews 1…". */
export function truncate(text: string, max = 20): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const letters = [...clean];
  if (letters.length <= max) return clean;
  const start = letters.slice(0, max).join('');
  const wordEnd = letters[max] === ' ' ? -1 : start.lastIndexOf(' ');
  return `${(wordEnd > 0 ? start.slice(0, wordEnd) : start).replace(/[\s,.;:–-]+$/, '')}…`;
}
