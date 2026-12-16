import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  explainResults,
  fetchCollections,
  fetchPassagePreview,
  RefusedError,
  searchSongs,
  SearchError,
} from "./api";

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const text = { kind: "text", text: "Suffering" } as const;
const signal = () => new AbortController().signal;
const john = {
  book: "John",
  startChapter: 15,
  startVerse: 1,
  endChapter: 15,
  endVerse: 17,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  fetchMock.mockReset();
});

it("sends passages in the format the API expects and sorts the results", async () => {
  fetchMock.mockResolvedValue(
    json({
      matches: [
        { name: "B", score: 0.1, themes: [] },
        { name: "A", score: 0.6, themes: [] },
      ],
    }),
  );
  const matches = await searchSongs(
    "marsfield_cc",
    { kind: "passage", passages: [john] },
    signal(),
  );
  expect(matches.map((m) => m.name)).toEqual(["A", "B"]);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("https://selahsearch.onrender.com/songs/matches/v1");
  expect(JSON.parse(init!.body as string)).toEqual({
    collection: "marsfield_cc",
    passages: [
      {
        book: "John",
        startChapter: "15",
        startVerse: "1",
        endChapter: "15",
        endVerse: "17",
      },
    ],
  });
});

it("tries again while the model wakes up", async () => {
  fetchMock
    .mockResolvedValueOnce(json({ error: "Could not resolve app config" }, 400))
    .mockResolvedValueOnce(json({ matches: [] }));
  const search = searchSongs("marsfield_cc", text, signal());
  await vi.advanceTimersByTimeAsync(61_000);
  await expect(search).resolves.toEqual([]);
});

it("gives up quickly when offline", async () => {
  fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
  const search = expect(
    searchSongs("marsfield_cc", text, signal()),
  ).rejects.toThrow("couldn't reach");
  await vi.advanceTimersByTimeAsync(10_000);
  await search;
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("does not retry a rejected passage, and passes on the reason", async () => {
  fetchMock.mockImplementation(async () =>
    json({ error: "book does not exist in the bible" }, 404),
  );
  await expect(
    searchSongs(
      "marsfield_cc",
      { kind: "passage", passages: [john] },
      signal(),
    ),
  ).rejects.toThrow("book does not exist in the bible");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("stops when cancelled", async () => {
  fetchMock.mockResolvedValue(json({}, 503));
  const controller = new AbortController();
  const search = searchSongs("marsfield_cc", text, controller.signal).catch(
    (error: unknown) => error,
  );
  await vi.advanceTimersByTimeAsync(1_000);
  controller.abort();
  const error = await search;
  expect(error).not.toBeInstanceOf(SearchError);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("previews a long passage from its first verses only", async () => {
  fetchMock.mockResolvedValue(
    json({ passages: [{ contents: "In the beginning God created" }] }),
  );
  const genesis = {
    book: "Genesis",
    startChapter: 1,
    startVerse: 1,
    endChapter: 50,
    endVerse: 26,
  };
  await expect(fetchPassagePreview(genesis, signal())).resolves.toBe(
    "In the beginning God created…",
  );
  expect(
    JSON.parse(fetchMock.mock.calls[0][1]!.body as string).passages,
  ).toEqual([
    {
      book: "Genesis",
      startChapter: "1",
      startVerse: "1",
      endChapter: "1",
      endVerse: "5",
    },
  ]);
});

it("lists the active collections", async () => {
  fetchMock.mockResolvedValue(
    json({
      total_collections: 2,
      collections: [
        {
          id: 1,
          key: "a",
          name: "A",
          description: "",
          isActive: true,
          createdAt: "",
        },
        {
          id: 2,
          key: "b",
          name: "B",
          description: "",
          isActive: false,
          createdAt: "",
        },
      ],
    }),
  );
  await expect(fetchCollections(signal())).resolves.toEqual([
    { key: "a", name: "A" },
  ]);
  expect(fetchMock.mock.calls[0][0]).toBe(
    "https://selahsearch.onrender.com/collections/v1",
  );
});

it("reports an empty list of collections as an error", async () => {
  fetchMock.mockResolvedValue(json({ total_collections: 0, collections: [] }));
  await expect(fetchCollections(signal())).rejects.toThrow(
    "didn't return any song collections",
  );
});

it("asks for an explanation with the same search", async () => {
  const explanation = {
    summary: "Both are about hope.",
    songs: [{ name: "A", reason: "Hope" }],
  };
  fetchMock.mockImplementation(async () =>
    json({ collection: "marsfield_cc", ...explanation }),
  );
  await expect(explainResults("marsfield_cc", text, signal())).resolves.toEqual(
    explanation,
  );
  await explainResults(
    "marsfield_cc",
    { kind: "passage", passages: [john] },
    signal(),
  );

  const [textCall, passageCall] = fetchMock.mock.calls;
  expect(textCall[0]).toMatch(/\/text\/matches\/explanation\/v1$/);
  expect(JSON.parse(textCall[1]!.body as string)).toEqual({
    collection: "marsfield_cc",
    text: "Suffering",
  });
  expect(passageCall[0]).toMatch(/\/songs\/matches\/explanation\/v1$/);
});

it.each([
  [422, "refused", true],
  [429, "rate_limited", false],
  [503, "unavailable", false],
])(
  "passes on a %i from the AI without trying again",
  async (status, code, refused) => {
    fetchMock.mockResolvedValue(json({ error: "The reason", code }, status));
    const error = await explainResults("marsfield_cc", text, signal()).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(SearchError);
    expect(error instanceof RefusedError).toBe(refused);
    expect((error as Error).message).toBe("The reason");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  },
);

it("reports an incomplete explanation as an error", async () => {
  fetchMock.mockResolvedValue(json({ summary: "" }));
  await expect(explainResults("marsfield_cc", text, signal())).rejects.toThrow(
    SearchError,
  );
});
