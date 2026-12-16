import { verseCount, type Passage } from "./passages";
import { openingWords } from "./songs";

const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "https://selahsearch.onrender.com"
).replace(/\/+$/, "");

const MINUTE = 60_000;
/** Waking the backend and its model can take 5 minutes, so allow a little more. */
const DEADLINE = 6 * MINUTE;

export interface Collection {
  /** The key the API expects. */
  key: string;
  name: string;
}

export interface SongMatch {
  name: string;
  score: number;
  themes: string[];
}

export interface CatalogueSong {
  name: string;
  artist: string;
  year: string;
  lyrics: string;
}

export type SearchRequest =
  { kind: "passage"; passages: Passage[] } | { kind: "text"; text: string };

export interface Explanation {
  summary: string;
  /** Why each of the best songs matched. Covers the first five. */
  songs: { name: string; reason: string }[];
}

/** An error whose message is safe to show to users. */
export class SearchError extends Error {}

/** The AI won't explain this search, so asking again won't help. */
export class RefusedError extends SearchError {}

/** The message to show for any failure, including ones we didn't expect. */
export function errorMessage(error: unknown): string {
  return error instanceof SearchError
    ? error.message
    : "Something went wrong on this page. Please try again.";
}

const UNREACHABLE =
  "We couldn't reach the search service. Check your internet connection and try again.";
const TIMED_OUT =
  "The search took too long to respond. Please try again in a minute.";
const NO_COLLECTIONS =
  "The search service didn't return any song collections. Please try again in a minute.";
const UPSTREAM =
  "The search service couldn't finish this search. Please try again in a minute.";
const NO_EXPLANATION =
  "We couldn't get an explanation. Please try again in a minute.";

export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Calls the API and keeps trying while it wakes up.
 *
 * Some browsers drop a request that has had no answer for 1 to 5 minutes. The backend finishes
 * and caches the search anyway, so asking again picks the answer up.
 */
async function request(
  path: string,
  init: RequestInit,
  cancel: AbortSignal,
): Promise<Response> {
  const signal = AbortSignal.any([cancel, AbortSignal.timeout(DEADLINE)]);
  let quickFailures = 0;
  let upstreamFailures = 0;

  try {
    for (;;) {
      const startedAt = Date.now();
      let response: Response;
      try {
        response = await fetch(BASE_URL + path, { ...init, signal });
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof TypeError)) throw error;
        // Failing straight away means offline or down, not waking up.
        quickFailures = Date.now() - startedAt < 5_000 ? quickFailures + 1 : 0;
        if (quickFailures >= 3) throw new SearchError(UNREACHABLE);
        await sleep(3_000, signal);
        continue;
      }
      if (response.ok) return response;
      if (response.status === 413) {
        throw new SearchError(
          "That text is too long to search. Try a shorter section.",
        );
      }

      const body: unknown = await response.json().catch(() => null);
      const detail =
        body && typeof body === "object" && "error" in body
          ? String(body.error)
          : "";
      // Only explanations have a code. Each try uses up the AI's quota, so leave it to the user.
      if (body && typeof body === "object" && "code" in body) {
        throw body.code === "refused"
          ? new RefusedError(detail)
          : new SearchError(detail);
      }
      if (/in the bible|must be greater|is required/i.test(detail)) {
        throw new SearchError(
          `The search service didn't accept that search: ${detail}.`,
        );
      }

      // Anything else means the model behind the API failed or is still starting. Each request
      // that hits a sleeping model asks it to restart, so leave a long gap before trying again.
      upstreamFailures += 1;
      if (upstreamFailures >= 3) throw new SearchError(UPSTREAM);
      await sleep(MINUTE, signal);
    }
  } catch (error) {
    if (cancel.aborted) throw cancel.reason;
    if (signal.aborted) throw new SearchError(TIMED_OUT);
    throw error;
  }
}

/** The song collections people can search. The first is the default. */
export async function fetchCollections(
  signal: AbortSignal,
): Promise<Collection[]> {
  const response = await request("/collections/v1", {}, signal);
  const body = (await response.json().catch(() => null)) as {
    collections?: (Collection & { isActive: boolean })[];
  } | null;
  const active = body?.collections?.filter((collection) => collection.isActive);
  if (!active?.length) throw new SearchError(NO_COLLECTIONS);
  return active.map(({ key, name }) => ({ key, name }));
}

/** Artist, year and lyrics for every song. Search results only carry names, scores and themes. */
export async function fetchCatalogue(
  collection: string,
  signal: AbortSignal,
): Promise<CatalogueSong[]> {
  const response = await request(
    `/songs/v1?collection=${encodeURIComponent(collection)}`,
    {},
    signal,
  );
  const body = (await response.json()) as { songs: CatalogueSong[] };
  return body.songs;
}

function post(
  path: string,
  body: unknown,
  signal: AbortSignal,
): Promise<Response> {
  return request(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    signal,
  );
}

/** Always sends exact verses. The backend misreads some overlaps when they are missing. */
function toApiPassage(p: Passage) {
  return {
    book: p.book,
    startChapter: String(p.startChapter),
    startVerse: String(p.startVerse),
    endChapter: String(p.endChapter),
    endVerse: String(p.endVerse),
  };
}

/** The opening words of a passage. Only asks for its first few verses, as books can be long. */
export async function fetchPassagePreview(
  passage: Passage,
  signal: AbortSignal,
): Promise<string> {
  const chapterEnd =
    passage.startChapter === passage.endChapter
      ? passage.endVerse
      : verseCount(passage.book, passage.startChapter);
  const opening = {
    ...passage,
    endChapter: passage.startChapter,
    endVerse: Math.min(passage.startVerse + 4, chapterEnd),
  };
  const response = await post(
    "/passages/contents/v1",
    { passages: [toApiPassage(opening)] },
    signal,
  );
  const body = (await response.json()) as { passages: { contents: string }[] };
  return openingWords(body.passages[0].contents);
}

function toApiSearch(collection: string, search: SearchRequest) {
  return search.kind === "passage"
    ? {
        path: "/songs/matches",
        body: { collection, passages: search.passages.map(toApiPassage) },
      }
    : { path: "/text/matches", body: { collection, text: search.text } };
}

export async function searchSongs(
  collection: string,
  search: SearchRequest,
  signal: AbortSignal,
): Promise<SongMatch[]> {
  const { path, body } = toApiSearch(collection, search);
  const response = await post(`${path}/v1`, body, signal);
  const result = (await response.json().catch(() => null)) as {
    matches?: SongMatch[];
  } | null;
  if (!Array.isArray(result?.matches)) throw new SearchError(UPSTREAM);
  return result.matches
    .map((match) => ({ ...match, themes: match.themes ?? [] }))
    .sort((a, b) => b.score - a.score);
}

/** Asks the API's AI why the best songs suit a search. */
export async function explainResults(
  collection: string,
  search: SearchRequest,
  signal: AbortSignal,
): Promise<Explanation> {
  const { path, body } = toApiSearch(collection, search);
  const response = await post(`${path}/explanation/v1`, body, signal);
  const result = (await response
    .json()
    .catch(() => null)) as Partial<Explanation> | null;
  if (!result?.summary || !Array.isArray(result.songs))
    throw new SearchError(NO_EXPLANATION);
  return { summary: result.summary, songs: result.songs };
}
