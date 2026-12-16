import { useEffect, useRef, type Ref } from "react";
import type { CatalogueSong, Explanation, SongMatch } from "../lib/api";
import { lyricPreview, relevance, songSelectUrl, truncate } from "../lib/songs";
import { Icon } from "./icons";

const RELEVANCE_COLOUR = {
  "Strong Relevance": "text-selah-secondary",
  Relevant: "text-selah-link",
  "Less relevant": "text-selah-muted",
};

export type ExplanationState =
  | { status: "loading" }
  | { status: "refused"; message: string }
  | ({ status: "done" } & Explanation);

/** The button that asks the AI to explain the results, then what it said about them overall. */
function ExplainResults({
  state,
  onExplain,
}: {
  state?: ExplanationState;
  onExplain: () => void;
}) {
  const answerRef = useRef<HTMLDivElement>(null);
  // The answer replaces the button. Pick up the focus it held.
  useEffect(() => {
    if (document.activeElement === document.body)
      answerRef.current?.focus({ preventScroll: true });
  }, [state]);

  if (state?.status === "done" || state?.status === "refused") {
    return (
      <div
        ref={answerRef}
        tabIndex={-1}
        className="mt-5 rounded-xl border border-selah-border bg-selah-stone/40 p-5 outline-none"
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold text-selah-secondary">
          <Icon name="sparkles" />
          {state.status === "done"
            ? "Why these songs"
            : "No explanation for this search"}
        </h3>
        <p className="mt-2 leading-relaxed">
          {state.status === "done" ? state.summary : state.message}
        </p>
        {state.status === "done" && (
          <p className="mt-2 text-xs text-selah-muted">
            Written by AI, which can make mistakes. Check the lyrics before you
            choose a song.
          </p>
        )}
      </div>
    );
  }

  const loading = state?.status === "loading";
  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
      {/* Stays focusable while loading, so keyboard users don't lose their place. */}
      <button
        type="button"
        onClick={loading ? undefined : onExplain}
        aria-disabled={loading}
        className="btn btn-primary gap-2 px-4 aria-disabled:cursor-wait aria-disabled:opacity-70"
      >
        <Icon
          name="sparkles"
          className={`h-5 w-5 ${loading ? "animate-pulse" : ""}`}
        />
        {loading ? "Explaining…" : "Explain results"}
      </button>
      <p className="text-xs text-selah-muted">
        {loading
          ? "This can take up to a minute."
          : "Sends your search to Google Gemini."}
      </p>
    </div>
  );
}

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
      <h2
        ref={headingRef}
        tabIndex={-1}
        title={label}
        className="font-serif text-3xl outline-none"
      >
        Results for {truncate(label)}
      </h2>
      <p className="mt-1 text-sm text-selah-muted">Collection: {collection}</p>
      {preview !== "" && (
        <p className="mt-2 min-h-7 font-serif text-lg italic text-selah-muted">
          {preview}
        </p>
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
  explanation,
  onExplain,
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
  explanation?: ExplanationState;
  onExplain: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const reasons = new Map(
    explanation?.status === "done"
      ? explanation.songs.map((s) => [s.name, s.reason])
      : [],
  );
  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-10 pt-4 sm:px-6">
      <SearchSummary
        label={label}
        collection={collection}
        preview={preview}
        headingRef={headingRef}
      />
      {matches.length === 0 && (
        <p className="mt-6">No songs matched. Try a different search.</p>
      )}
      {matches.length > 0 && (
        <ExplainResults state={explanation} onExplain={onExplain} />
      )}
      {detailsMissing && (
        <p className="mt-3 text-sm text-selah-muted">
          Artists, years and lyrics couldn't be loaded. They'll be tried again
          with your next search.
        </p>
      )}
      <ol className="mt-6 space-y-3">
        {matches.map((match) => {
          const song = catalogue.get(match.name.toLowerCase());
          const preview = lyricPreview(song?.lyrics ?? "");
          const reason = reasons.get(match.name);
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
                    <Icon
                      name="external"
                      className="ml-1.5 inline h-4 w-4 align-baseline"
                    />
                    <span className="sr-only">
                      {" "}
                      on SongSelect (opens in a new tab)
                    </span>
                  </a>
                </h3>
                {song?.artist && (
                  <p className="mt-1.5 text-sm">{song.artist}</p>
                )}
                {song?.year && (
                  <p className="mt-0.5 text-sm text-selah-muted">{song.year}</p>
                )}
                {preview && (
                  <p className="mt-2 font-serif text-base italic text-selah-muted">
                    {preview}
                  </p>
                )}
                {reason && (
                  <p className="mt-3 flex gap-2 text-sm leading-relaxed">
                    <Icon
                      name="sparkles"
                      className="mt-0.5 h-4 w-4 shrink-0 text-selah-secondary"
                    />
                    <span>
                      <span className="sr-only">Why it matched: </span>
                      {reason}
                    </span>
                  </p>
                )}
              </div>
              <div className="shrink-0 border-t border-selah-border pt-3 sm:w-48 sm:border-0 sm:pt-0 sm:text-right">
                <p className="font-mono text-2xl">
                  <span className="sr-only">Score </span>
                  {match.score.toFixed(2)}
                </p>
                <p
                  className={`mt-1 text-sm font-semibold ${RELEVANCE_COLOUR[strength]}`}
                >
                  {strength}
                </p>
                {match.themes.length > 0 && (
                  <p className="mt-1 text-xs leading-relaxed text-selah-muted">
                    <span className="sr-only">Themes: </span>
                    {match.themes.join(", ")}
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
