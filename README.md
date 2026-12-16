<img src="public/logo.svg" alt="SelahSearch" width="220" />

# SelahSearch

A song finder for your church, helping you choose theologically relevant songs for your sermons.
Enter the Bible passages or themes you're preaching on, and SelahSearch lists your church's songs
in order of relevance.

This is the frontend, a single page app built with React, Vite, TypeScript and Tailwind CSS. It
only talks to [selahsearch-API](https://github.com/aidantze/selahsearch-API), never to the NLP
model behind it.

## Running locally

Needs Node 22.12 or later.

```sh
npm install
npm run dev      # http://localhost:5173, using the live API
```

| Command | Does |
|---|---|
| `npm test` | Unit tests for passage parsing, the API client and result formatting |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Type check and production build to `dist/` |
| `npm run preview` | Serve the production build locally |

To use a different backend, copy `.env.example` to `.env.local` and edit it.
This value is built into the public site, so never put secrets in it.

## How it works

| Screen | When |
|---|---|
| Initial | Filling in passages or text, before any search has run |
| Loading | Waiting for the API. This can take up to 5 minutes while the backend wakes up |
| Complete | The songs, highest score first. The + button opens the search form above them |

| API route | Used for |
|---|---|
| `GET /collections/v1` | The song collections to choose from. Runs when the page opens, which also wakes the backend |
| `GET /songs/v1` | Artist, year and lyrics, which search results don't include |
| `POST /passages/contents/v1` | The passage preview above the results |
| `POST /songs/matches/v1` | Passage Matching |
| `POST /text/matches/v1` | Text Matching |
| `POST /songs/matches/explanation/v1`, `POST /text/matches/explanation/v1` | The Explain results button, which asks Google Gemini why the best five songs matched |

- **Song collections** come from the API. Add new ones in
  the API's `src/store/collections.json`. The first active one is the default.
- **Passages** are checked in the browser against `src/data/bible.ts`, which holds the number of
  verses in every chapter, counted from the API's own Bible text.
- **Waiting:** a search allows 6 minutes and asks again if the browser drops the connection or the
  model is still starting. See `src/lib/api.ts`.
- **Searches** are kept in memory only, so refreshing the page clears them. The browser warns first.

### Layout

```
src/
  App.tsx        Which screen is showing, the search history and running searches
  components/    Interface pieces
  lib/           Passage parsing, API client, form and result logic, with tests
  data/          Bible books with their verse counts
```

## Continuous integration

`.github/workflows/ci.yml` runs the tests, type check and build on every pull request and on every
push to `main`. Its check is called `test`.

## Deploying to Cloudflare

The site is static files, set up for Cloudflare Workers static assets in `wrangler.jsonc`. Requests
to static files are free and unlimited, and the site never sleeps.

1. In the Cloudflare dashboard, go to **Workers & Pages**, create an application and import this
   repository.
2. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.
3. Deploy. Every push to `main` then deploys again. Pull requests get their own preview build, which
   needs the `previews` block in `wrangler.jsonc`.

The backend stays on Render. Hosting this site there too would share its small monthly bandwidth
allowance with the API.

## Versioning

The version shown in the bottom right corner comes from `version` in `package.json`.
