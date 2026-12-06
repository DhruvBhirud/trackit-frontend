# trackit-frontend

Next.js App Router + TypeScript + Tailwind CSS frontend and installable **PWA** for **TrackIT**.

## Tech Stack & Infrastructure

| Layer | Technology |
|---|---|
| **Hosting** | **Vercel** |
| **Framework** | **Next.js 16.5** (App Router, Turbopack) + **React 19** + **TypeScript** |
| **Styling & Icons** | **Tailwind CSS v4** + **Lucide React** |
| **API Client & Auth** | **openapi-typescript** (types generated from FastAPI `/openapi.json`) + Next.js Route Handlers (`httpOnly` cookie JWT & binary/multipart BFF proxy) |
| **PWA & Offline** | Native Next.js Manifest (`app/manifest.ts`), custom Service Worker (`public/sw.js`), offline fallback (`public/offline.html`), PNG/SVG app icons, and mobile bottom tab bar |
| **Media Assets** | **TMDB Image CDN** (`image.tmdb.org`) via `next/image` |
| **Linting & Checks** | **ESLint** (`eslint-config-next`) + TypeScript (`tsc --noEmit`) |

## Features & Routes

- **Mobile & PWA Ready**: Installable on Android, iOS, and Desktop (`standalone` display mode), responsive bottom tab bar (`Shows`, `Movies`, `Discover`, `Watchlist`, `More` drawer), and live install prompt.
- **Universal Inline Search**: Search bar in the navbar searches TMDB inline in a dropdown card with in-place **Import**, **Watch** / **Mark All** shortcuts, and a footer link to the full Discover page.
- **Core Pages**:
  - `/dashboard` — My Shows, Up Next episode tracking, progress bars, search/status filters, pagination, and Browse Shows (`Trending` / `Popular`)
  - `/movies` — Watched movies with play counts, ratings, rewatch logging, pagination, and Browse Movies (`Trending` / `Popular`)
  - `/search` — Partitioned TV Shows and Movies discovery & search with independent pagination and in-place import/watch shortcuts
  - `/shows/[id]` & `/movies/[id]` — Full details, season/episode watch toggles, bulk season watch, watchlist toggle, and 1–10 ratings
  - `/watchlist` — Paginated watchlist with type filters and quick watch actions
  - `/stats` — Lifetime watch time, episode/movie counts, completed shows, and ratings
  - `/settings/backup` — TV Time CSV/ZIP import with live progress polling + lossless TrackIT JSON export/restore
  - `/settings/api-apps`, `/oauth/authorize`, `/activate` — OAuth 2.0 API app management, authorization consent, and device activation

## Quick Start

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables:

   ```bash
   cp .env.local.example .env.local
   ```

3. Regenerate typed API definitions whenever the backend OpenAPI schema changes:

   ```bash
   npm run gen:api
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

## Environment Variables

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Public URL of `trackit-backend` (e.g., `http://localhost:8000` locally or `https://your-backend.vercel.app` on Vercel) |
| `API_INTERNAL_BASE_URL` | Backend URL used server-side by Next.js `/api/auth/*` and `/api/proxy/*` route handlers |

## Scripts

- `npm run dev` — Start Next.js dev server on `http://localhost:3000`
- `npm run build` — Production build
- `npm run lint` — Run ESLint
- `npm run gen:api` — Regenerate `lib/api/schema.d.ts` from `http://localhost:8000/openapi.json`

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
