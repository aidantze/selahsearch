import type { Ref } from 'react';
import type { CatalogueSong, SongMatch } from '../lib/api';
import { lyricPreview, relevance, songSelectUrl, truncate } from '../lib/songs';
import { Icon } from './icons';

const RELEVANCE_COLOUR = {
  'Strong Relevance': 'text-selah-secondary',
  Relevant: 'text-selah-link',
  'Less relevant': 'text-selah-muted',
};

/** What was searched. Shared by the loading and results screens so nothing moves between them. */
export function SearchSummary({
  label,
  collection,
  preview,
  headingRef,
}: {
  label: string;
  collection: string;
  /** Opening words of the search. Undefined while loading, empty if they couldn't be loaded. */
  preview?: string;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} title={label} className="font-serif text-3xl outline-none">
        Results for {truncate(label)}
      </h2>
      <p className="mt-1 text-sm text-selah-muted">Collection: {collection}</p>
      {preview !== '' && (
        <p className="mt-2 min-h-7 font-serif text-lg italic text-selah-muted">{preview}</p>
      )}
    </>
  );
}

export function Results({
  label,
  collection,
  preview,
  matches,
  catalogue,
  detailsMissing,
  headingRef,
}: {
  label: string;
  collection: string;
  preview?: string;
  matches: SongMatch[];
  /** Song details by lower-case title. */
  catalogue: ReadonlyMap<string, CatalogueSong>;
  /** True when artists, years and lyrics couldn't be loaded. */
  detailsMissing: boolean;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-10 pt-4 sm:px-6">
      <SearchSummary
        label={label}
        collection={collection}
        preview={preview}
        headingRef={headingRef}
      />
      {matches.length === 0 && <p className="mt-6">No songs matched. Try a different search.</p>}
      {detailsMissing && (
        <p className="mt-3 text-sm text-selah-muted">
          Artists, years and lyrics couldn't be loaded. They'll be tried again with your next
          search.
        </p>
      )}
      <ol className="mt-6 space-y-3">
        {matches.map((match) => {
          const song = catalogue.get(match.name.toLowerCase());
          const preview = lyricPreview(song?.lyrics ?? '');
          const strength = relevance(match.score, match.themes);
          return (
            <li
              key={match.name}
              className="flex flex-col gap-4 rounded-xl border border-selah-border bg-selah-surface p-5 sm:flex-row sm:justify-between sm:gap-8"
            >
              <div className="min-w-0">
                <h3 className="font-serif text-2xl leading-snug">
                  <a
                    href={songSelectUrl(match.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-selah-link underline decoration-selah-link/40 underline-offset-4 hover:decoration-selah-link"
                  >
                    {match.name}
                    <Icon name="external" className="ml-1.5 inline h-4 w-4 align-baseline" />
                    <span className="sr-only"> on SongSelect (opens in a new tab)</span>
                  </a>
                </h3>
                {song?.artist && <p className="mt-1.5 text-sm">{song.artist}</p>}
                {song?.year && <p className="mt-0.5 text-sm text-selah-muted">{song.year}</p>}
                {preview && (
                  <p className="mt-2 font-serif text-base italic text-selah-muted">{preview}</p>
                )}
              </div>
              <div className="shrink-0 border-t border-selah-border pt-3 sm:w-48 sm:border-0 sm:pt-0 sm:text-right">
                <p className="font-mono text-2xl">
                  <span className="sr-only">Score </span>
                  {match.score.toFixed(2)}
                </p>
                <p className={`mt-1 text-sm font-semibold ${RELEVANCE_COLOUR[strength]}`}>
                  {strength}
                </p>
                {match.themes.length > 0 && (
                  <p className="mt-1 text-xs leading-relaxed text-selah-muted">
                    <span className="sr-only">Themes: </span>
                    {match.themes.join(', ')}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
