# trackit-frontend

Next.js App Router + TypeScript + Tailwind CSS frontend for **TrackIT**.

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

## Scripts

- `npm run dev` — Start Next.js dev server on `http://localhost:3000`
- `npm run build` — Production build
- `npm run lint` — Run ESLint
- `npm run gen:api` — Regenerate `lib/api/schema.d.ts` from `http://localhost:8000/openapi.json`
