import Link from "next/link";
import { ArrowRight, BarChart3, Bookmark, CheckCircle2, Film, KeyRound, Search, Tv } from "lucide-react";

export default function HomePage() {
  return (
    <div className="space-y-12 py-4">
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950/40 p-8 sm:p-12">
        <div className="max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Tv className="h-3.5 w-3.5" />
            Episode-level tracking &amp; OAuth2 sync API
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Every episode, movie, and rewatch in one place.
          </h1>
          <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
            TrackIT keeps your shows, progress percentages, watchlist, ratings, and
            media-center scrobbles in sync across web and third-party clients.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              Open My Shows
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/movies"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <Film className="h-4 w-4" />
              Browse Movies
            </Link>
            <Link
              href="/search"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <Search className="h-4 w-4" />
              Discover
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <CheckCircle2 className="mb-3 h-6 w-6 text-emerald-400" />
          <h2 className="font-semibold text-white">Up Next &amp; Progress</h2>
          <p className="mt-1 text-sm text-slate-400">
            Automatically calculates aired episode progress and surfaces your next unwatched episode.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <Bookmark className="mb-3 h-6 w-6 text-cyan-400" />
          <h2 className="font-semibold text-white">Watchlist &amp; Ratings</h2>
          <p className="mt-1 text-sm text-slate-400">
            Queue titles to watch later and rate shows, seasons, episodes, or movies from 1 to 10.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <BarChart3 className="mb-3 h-6 w-6 text-indigo-400" />
          <h2 className="font-semibold text-white">Watch Stats</h2>
          <p className="mt-1 text-sm text-slate-400">
            Review total watch time, completed series, episode counts, and rewatch history.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <KeyRound className="mb-3 h-6 w-6 text-amber-400" />
          <h2 className="font-semibold text-white">OAuth2 API Apps</h2>
          <p className="mt-1 text-sm text-slate-400">
            Register client apps and connect media players via standard authorization or device code flow.
          </p>
        </div>
      </section>
    </div>
  );
}
