import {useEffect, useRef, useState} from 'react';
import {ApiStatus} from './components/ApiStatus';
import {ErrorPopup, type ErrorNotice} from './components/ErrorPopup';
import {Icon} from './components/icons';
import {Loading} from './components/Loading';
import {Logo} from './components/Logo';
import {Results, type ExplanationState} from './components/Results';
import {SearchPanel} from './components/SearchPanel';
import {Sidebar} from './components/Sidebar';
import {
  errorMessage,
  explainResults,
  fetchCatalogue,
  fetchPassagePreview,
  RefusedError,
  searchSongs,
  type CatalogueSong,
  type Collection,
  type SearchRequest,
  type SongMatch,
} from './lib/api';
import {newForm} from './lib/form';
import {truncate} from './lib/songs';

interface PendingSearch {
  id: number;
  label: string;
  collection: Collection;
  controller: AbortController;
}

/** Song details by lower-case title. */
type Catalogue = ReadonlyMap<string, CatalogueSong>;

const NO_DETAILS: Catalogue = new Map();

interface FinishedSearch {
  id: number;
  label: string;
  collection: Collection;
  request: SearchRequest;
  matches: SongMatch[];
}

export function App() {
  const [form, setForm] = useState(newForm);
  const [collections, setCollections] = useState<Collection[]>();
  const [finished, setFinished] = useState<FinishedSearch[]>([]);
  const [pending, setPending] = useState<PendingSearch>();
  /** The search on screen. Undefined shows the home page. */
  const [viewId, setViewId] = useState<number>();
  const [composing, setComposing] = useState(false);
  const [error, setError] = useState<ErrorNotice>();
  const [announcement, setAnnouncement] = useState('');
  /** Details for each collection searched so far, by collection key. */
  const [catalogues, setCatalogues] = useState<Record<string, Catalogue | 'failed'>>({});
  /** Opening words of each search, by search id. Empty if a passage couldn't be loaded. */
  const [previews, setPreviews] = useState<Record<number, string>>({});
  /** AI explanations, by search id. */
  const [explanations, setExplanations] = useState<Record<number, ExplanationState | undefined>>(
    {},
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const viewIdRef = useRef(viewId);
  viewIdRef.current = viewId;

  const result = finished.find((search) => search.id === viewId);
  const loading = pending && pending.id === viewId ? pending : undefined;
  const home = !result && !loading;
  const catalogue = result && catalogues[result.collection.key];

  // Searches are only kept in memory. Browsers show their own wording for this warning.
  const hasSearches = finished.length > 0 || pending !== undefined;
  useEffect(() => {
    if (!hasSearches) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasSearches]);

  // Move to the new content when the view changes, so keyboard and screen reader users follow it.
  useEffect(() => {
    window.scrollTo(0, 0);
    if (viewId !== undefined) {
      headingRef.current?.focus({preventScroll: true});
    } else if (nextId.current > 1 && document.activeElement === document.body) {
      // The cancelled or failed search held the focus.
      document.getElementById('main')?.focus({preventScroll: true});
    }
  }, [viewId, result !== undefined]);

  const shown = result ?? loading;
  useEffect(() => {
    document.title = shown
      ? `${loading ? 'Searching' : 'Results'}: ${truncate(shown.label)} | SelahSearch`
      : 'SelahSearch';
  }, [shown, loading]);

  // Artist, year and lyrics. Results still work without them, so a failure is only a note.
  async function loadCatalogue(key: string) {
    if (catalogues[key] instanceof Map) return;
    let loaded: Catalogue | 'failed';
    try {
      const songs = await fetchCatalogue(key, new AbortController().signal);
      loaded = new Map(songs.map((song) => [song.name.toLowerCase(), song]));
    } catch {
      loaded = 'failed';
    }
    setCatalogues((all) => ({...all, [key]: loaded}));
  }

  async function loadPreview(id: number, request: SearchRequest, signal: AbortSignal) {
    const preview =
      request.kind === 'text'
        ? truncate(request.text, 100)
        : await fetchPassagePreview(request.passages[0], signal).catch(() => '');
    setPreviews((all) => ({...all, [id]: preview}));
  }

  async function search(label: string, collection: Collection, request: SearchRequest) {
    const id = nextId.current++;
    const controller = new AbortController();
    setPending({id, label, collection, controller});
    setViewId(id);
    setComposing(false);
    setError(undefined);
    setAnnouncement(`Searching for ${truncate(label)}. This can take up to 5 minutes.`);
    void loadCatalogue(collection.key);
    void loadPreview(id, request, controller.signal);

    try {
      const matches = await searchSongs(collection.key, request, controller.signal);
      setFinished((searches) => [{id, label, collection, request, matches}, ...searches]);
      setAnnouncement(`Results for ${truncate(label)} are ready: ${matches.length} songs.`);
    } catch (problem) {
      if (viewIdRef.current === id) setViewId(undefined);
      if (controller.signal.aborted) {
        setAnnouncement('Search cancelled.');
      } else {
        setError({
          title: "Your search didn't finish",
          message: errorMessage(problem),
          retry: () => search(label, collection, request),
        });
      }
    } finally {
      setPending(undefined);
    }
  }

  async function explain(search: FinishedSearch) {
    const {id, label, collection, request} = search;
    const update = (state?: ExplanationState) =>
      setExplanations((all) => ({...all, [id]: state}));
    update({status: 'loading'});
    setError(undefined);
    setAnnouncement('Explaining the results. This can take up to a minute.');
    try {
      const explanation = await explainResults(
        collection.key,
        request,
        new AbortController().signal,
      );
      update({status: 'done', ...explanation});
      setAnnouncement(`The explanation for ${truncate(label)} is ready. ${explanation.summary}`);
    } catch (problem) {
      if (problem instanceof RefusedError) {
        update({status: 'refused', message: problem.message});
        setAnnouncement(problem.message);
        return;
      }
      update(undefined);
      setAnnouncement('');
      setError({
        title: "We couldn't explain these results",
        message: errorMessage(problem),
        retry: () => explain(search),
      });
    }
  }

  function select(id: number | undefined) {
    setViewId(id);
    setComposing(false);
    if (window.innerWidth < 768) setSidebarOpen(false);
  }

  function toggleComposer() {
    setComposing(!composing);
    if (composing) return;
    window.scrollTo({top: 0, behavior: 'smooth'});
    requestAnimationFrame(() =>
      composerRef.current?.querySelector<HTMLElement>('[role="tab"][tabindex="0"]')?.focus({
        preventScroll: true,
      }),
    );
  }

  const panel = (
    <SearchPanel
      form={form}
      collections={collections}
      onChange={setForm}
      onSearch={search}
      busy={pending !== undefined}
    />
  );

  return (
    <div className="flex min-h-dvh bg-selah-gradient">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-16 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-selah-surface focus:px-4 focus:py-2"
      >
        Skip to main content
      </a>

      {/* Mobile backdrop (only visible below md when sidebar is open) */}
      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Sidebar wrapper: hidden when closed; overlay modal on mobile, pushes content on desktop */}
      {sidebarOpen && (
        <div className="fixed inset-y-0 left-0 z-50 md:static md:z-auto md:shrink-0">
          <Sidebar
            open={sidebarOpen}
            onToggle={() => setSidebarOpen(false)}
            items={[...(pending ? [{...pending, searching: true}] : []), ...finished]}
            currentId={viewId}
            onSelect={select}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-[4.5rem] items-center justify-between gap-4 px-4 py-3 sm:px-6 flex-wrap gap-y-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-expanded={sidebarOpen}
              aria-label={
                sidebarOpen ? 'Close search history sidebar' : 'Open search history sidebar'
              }
              className={`btn btn-ghost relative z-[60] shrink-0 rounded-lg p-2 transition-colors ${sidebarOpen ? 'text-white hover:bg-white/10' : 'text-black hover:bg-black/5'
                }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <button type="button" onClick={() => select(undefined)} className="rounded-lg">
              <Logo className="h-8 sm:h-12" />
              <span className="sr-only">SelahSearch home</span>
            </button>
          </div>

          {result && (
            <button
              type="button"
              onClick={toggleComposer}
              aria-expanded={composing}
              aria-controls="composer"
              className="btn btn-primary ml-auto shrink-0 gap-1.5 whitespace-nowrap px-3 sm:gap-2 sm:px-4"
            >
              <Icon
                name="plus"
                className={`h-5 w-5 transition-transform duration-200 ${composing ? 'rotate-45' : ''}`}
              />
              {composing ? 'Close' : 'Search again'}
            </button>
          )}
        </header>

        <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {home && <div className="sm:pt-[5vh]">{panel}</div>}
          {!home && !composing && <h1 className="sr-only">SelahSearch</h1>}
          {loading && (
            <Loading
              label={loading.label}
              collection={loading.collection.name}
              preview={previews[loading.id]}
              onCancel={() => loading.controller.abort(new DOMException('Cancelled', 'AbortError'))}
              headingRef={headingRef}
            />
          )}
          {result && (
            <>
              {/* Animates open by growing the grid row, pushing the results down. */}
              <div
                id="composer"
                ref={composerRef}
                inert={!composing}
                className={`grid transition-[grid-template-rows] duration-300 ${composing ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
              >
                <div className={`min-h-0 ${composing ? '' : 'overflow-hidden'}`}>
                  {panel}
                  <hr className="mx-auto mb-6 mt-2 max-w-4xl border-selah-border" />
                </div>
              </div>
              <Results
                label={result.label}
                collection={result.collection.name}
                preview={previews[result.id]}
                matches={result.matches}
                explanation={explanations[result.id]}
                onExplain={() => explain(result)}
                catalogue={catalogue === 'failed' || !catalogue ? NO_DETAILS : catalogue}
                detailsMissing={catalogue === 'failed'}
                headingRef={headingRef}
              />
            </>
          )}
        </main>

        <ErrorPopup error={error} onClose={() => setError(undefined)} />
        <p role="status" className="sr-only">
          {announcement}
        </p>
        <footer className="flex items-center justify-between gap-4 px-4 py-4 text-xs text-selah-muted sm:px-6">
          <ApiStatus
            onReady={(loaded) => {
              setCollections(loaded);
              setForm((current) => ({
                ...current,
                collection: current.collection || loaded[0].name,
              }));
            }}
            onOffline={(message, retry) =>
              setError({
                title: "Can't connect to SelahSearch",
                message,
                retry,
              })
            }
          />
          <span className="font-mono">v{__APP_VERSION__}</span>
        </footer>
      </div>
    </div>
  );
}
