<div align="center">

# TrackIT Web & PWA

**A fast, sober Next.js 16 web app & installable PWA for tracking every TV episode, movie rewatch, airing date, and watchlist across all your screens.**

<p>
  <img src="https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/PWA-Installable-4F46E5?style=for-the-badge" alt="Installable PWA" />
</p>

<img src="./docs/assets/hero.jpg" alt="TrackIT Cross-Platform Showcase" width="100%" />

</div>

---

## Interface Showcase — Sober Dark & Crisp Light Themes

Switch anytime between **Dark** (`#000000` canvas, neutral `#0f1115` cards), **Light** (`#f3f4f6` canvas, `#ffffff` cards), or **Device Settings** (`system`) from `/settings/appearance`, the desktop **More** menu, or the mobile drawer — persisted in `localStorage` with zero pre-hydration theme flash.

<div align="center">
  <img src="./docs/assets/web-showcase.png" alt="TrackIT Web Dark & Light Themes Showcase" width="100%" />
</div>

---

## What Makes TrackIT Web Stand Out

- **Instant Search Progress & Rewatches**: Every title card and the navbar quick-search dropdown display your live watch status (**Watched / Nx**, **Watching · XX%**, **Completed · 100%**), episode completion bars, and one-click **Rewatch** / **Complete All** actions.
- **Smart TMDB Discovery**: Search natural phrases (*"horror movies"*, *"independence day movies india"*, *"Korean thriller shows"*), filter by genre, country, theme, streaming subscriptions, upcoming dates, and Parent-Safe suitability.
- **On-the-Fly Detail Pages**: Open any movie or show directly by TMDB ID — details, seasons, cast & crew, YouTube trailers, *Where to Watch* providers, and recommendations load cleanly without extra import clicks.
- **Personal Airing Calendar & iCal Sync**: Track upcoming episodes and watchlisted movie releases grouped by day, plus export a personal `.ics` calendar feed to Apple or Google Calendar.
- **Year-in-Review & Rich Watch History**: Inspect lifetime stats, rolling 12-month charts, top genres, release decades, and backdate or delete individual watch plays.
- **Community & Custom Lists**: Create reorderable public/private lists, follow friends, approve follow requests, and browse friends' watched libraries.
- **Installable Cross-Device PWA**: Works standalone on desktop, Android, and iOS with an adaptive bottom tab bar, offline fallback, service worker (`public/sw.js`), and `httpOnly` cookie BFF auth proxy (`/api/auth/*` & `/api/proxy/*`).

---

## Key Routes

| Route | Purpose |
|---|---|
| `/dashboard` | **Up Next** queue, **My Shows** (`Watching` / `Completed` / `Plan to Watch` / `Dropped`), Drop/Hide controls, and Browse Shows |
| `/movies` | Watched movies with play counts, ratings, `+ Log Rewatch`, and Browse Movies (`Trending` / `Popular` / `Upcoming`) |
| `/search` | Unified Discover & Smart Search with category chips, country/theme/subscription filters, upcoming spotlight, and progress bars |
| `/shows/[id]` & `/movies/[id]` | Full title overview, season/episode catch-up & rewatch, cast & trailers, *Where to Watch*, and on-demand Parent-Safe warnings |
| `/calendar` | Personal episode & release schedule + `.ics` calendar subscription |
| `/lists` & `/lists/[id]` | Custom shareable lists with privacy toggles and item reordering |
| `/history` | Chronological watch log with date backdating & entry deletion |
| `/stats` | Lifetime KPIs, visual charts, and interactive **Year-in-Review** |
| `/community` & `/u/[username]` | Friend feed, user discovery, follow/follow-back/requests, and public/private profiles |
| `/watchlist` | Ranked Want-to-Watch queue across movies & TV shows |
| `/settings/*` | Appearance (`/settings/appearance`), Subscriptions (`/settings/subscriptions`), TMDB Key (`/settings/tmdb`), Notifications (`/settings/notifications`), Backup (`/settings/backup`), API Apps (`/settings/api-apps`), and `/activate` |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | **Next.js 16.5** (App Router, Turbopack), **React 19**, **TypeScript 5** |
| **Styling & Icons** | **Tailwind CSS v4** (`@custom-variant dark`), **Lucide React** |
| **API Layer** | **openapi-typescript** (`lib/api/schema.d.ts`) + Next.js `httpOnly` cookie auth & proxy route handlers |
| **PWA** | Native `app/manifest.ts`, `public/sw.js`, `public/offline.html`, SVG/PNG icons |
| **Hosting** | **Vercel** |

---

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.local.example .env.local
   ```

   | Variable | Description |
   |---|---|
   | `NEXT_PUBLIC_API_BASE_URL` | Public URL of `trackit-backend` (`http://localhost:8000` or your Vercel backend URL) |
   | `API_INTERNAL_BASE_URL` | Backend URL used server-side by `/api/auth/*` and `/api/proxy/*` handlers |

3. **Run development server & checks**
   ```bash
   npm run dev        # Start http://localhost:3000
   npm run lint       # Run ESLint
   npm run build      # Verify TypeScript & production build
   npm run gen:api    # Regenerate API schema from FastAPI /openapi.json
   ```

---

<div align="center">
  <sub>Ecosystem: <a href="https://github.com/DhruvBhirud/trackit-backend">Backend API</a> &bull; <a href="https://github.com/DhruvBhirud/trackit-frontend">Web &amp; PWA</a> &bull; <a href="https://github.com/DhruvBhirud/trackit-flutter">iOS &amp; Android App</a></sub><br/>
  <sub>This product uses the TMDB API but is not endorsed or certified by TMDB.</sub>
</div>
