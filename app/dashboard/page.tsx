"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, Download, Flame, Plus, Tv } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  ApiError,
  MyShowItem,
  SearchResult,
  tmdbImageUrl,
} from "@/lib/api/client";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [shows, setShows] = useState<MyShowItem[]>([]);
  const [discoverShows, setDiscoverShows] = useState<SearchResult[]>([]);
  const [filter, setFilter] = useState<"all" | "watching" | "completed" | "plan_to_watch">("all");
  const [category, setCategory] = useState<"trending" | "popular">("trending");
  const [loading, setLoading] = useState(true);
  const [loadingDiscover, setLoadingDiscover] = useState(true);
  const [busyEpisodeId, setBusyEpisodeId] = useState<number | null>(null);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadShows = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<MyShowItem[]>("/api/proxy/tracking/my-shows");
      setShows(data);
    } catch {
      setShows([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<MyShowItem[]>("/api/proxy/tracking/my-shows")
      .then((data) => {
        if (active) setShows(data);
      })
      .catch(() => {
        if (active) setShows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  useEffect(() => {
    let active = true;
    apiFetch<SearchResult[]>(
      `/api/proxy/catalog/discover?media_type=tv&category=${category}`
    )
      .then((data) => {
        if (active) setDiscoverShows(data);
      })
      .catch(() => {
        if (active) setDiscoverShows([]);
      })
      .finally(() => {
        if (active) setLoadingDiscover(false);
      });
    return () => {
      active = false;
    };
  }, [category]);

  async function markNextWatched(episodeId: number) {
    setBusyEpisodeId(episodeId);
    try {
      await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
        method: "POST",
      });
      await loadShows();
    } finally {
      setBusyEpisodeId(null);
    }
  }

  async function openOrImportShow(item: SearchResult) {
    if (item.local_id) {
      router.push(`/shows/${item.local_id}`);
      return;
    }
    setImportingId(item.tmdb_id);
    setError(null);
    try {
      const imported = await apiFetch<{ id: number }>(
        `/api/proxy/catalog/shows/${item.tmdb_id}/import`,
        { method: "POST" }
      );
      router.push(`/shows/${imported.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to import shows from TMDB."
            : err.message
          : "Failed to import show"
      );
    } finally {
      setImportingId(null);
    }
  }

  const filtered = shows.filter((item) =>
    filter === "all" ? true : item.progress.status === filter
  );

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">My Shows &amp; Up Next</h1>
          <p className="text-sm text-slate-400">
            Progress is computed from aired episodes watched, plus trending TV shows on TMDB.
          </p>
        </div>
        <Link
          href="/search"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Search Shows
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Tracked Shows Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tv className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-white">Tracked Shows</h2>
          </div>

          {user && (
            <div className="flex flex-wrap gap-2">
              {(["all", "watching", "completed", "plan_to_watch"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                    filter === tab
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {tab.replaceAll("_", " ")}
                </button>
              ))}
            </div>
          )}
        </div>

        {authLoading ? (
          <div className="text-sm text-slate-400">Checking session...</div>
        ) : !user ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">
            <Link href="/login?next=/dashboard" className="font-semibold text-indigo-400 underline">
              Sign in
            </Link>{" "}
            to track episodes, see your progress percentage, and jump straight into your next episode.
          </div>
        ) : loading ? (
          <div className="text-sm text-slate-400">Loading your shows...</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            No shows tracked here yet. Pick a show below or search TMDB to start tracking episodes.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map(({ show, progress }) => {
              const poster = tmdbImageUrl(show.poster_path, "w342");
              const nextEp = progress.next_episode;
              return (
                <div
                  key={show.id}
                  className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                >
                  <Link
                    href={`/shows/${show.id}`}
                    className="relative h-32 w-22 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                  >
                    {poster ? (
                      <Image
                        src={poster}
                        alt={show.name}
                        fill
                        className="object-cover"
                        sizes="88px"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        No image
                      </div>
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/shows/${show.id}`}
                          className="truncate text-base font-semibold text-white hover:text-indigo-300"
                        >
                          {show.name}
                        </Link>
                        <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300">
                          {progress.progress_percent}%
                        </span>
                      </div>

                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${Math.min(100, progress.progress_percent)}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400">
                        {progress.episodes_watched} / {progress.aired_episodes} aired episodes
                      </p>
                    </div>

                    {nextEp ? (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-400">
                            Up Next &middot; S{nextEp.season_number}E{nextEp.episode_number}
                          </p>
                          <p className="truncate text-xs text-slate-200">{nextEp.name}</p>
                        </div>
                        <button
                          onClick={() => markNextWatched(nextEp.id)}
                          disabled={busyEpisodeId === nextEp.id}
                          title="Mark watched"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white transition hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
                        All aired episodes watched
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Trending / Popular Shows Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-white">Browse Shows</h2>
          </div>

          <div className="flex gap-2">
            {(["trending", "popular"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setLoadingDiscover(true);
                  setCategory(cat);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  category === cat
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loadingDiscover ? (
          <div className="text-sm text-slate-400">Loading {category} shows...</div>
        ) : discoverShows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            No shows found yet. Try searching on the{" "}
            <Link href="/search" className="text-indigo-400 underline">
              Discover
            </Link>{" "}
            page.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {discoverShows.map((item) => {
              const poster = tmdbImageUrl(item.poster_path, "w342");
              return (
                <div
                  key={item.tmdb_id}
                  className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                >
                  <div className="relative h-32 w-22 shrink-0 overflow-hidden rounded-xl bg-slate-800">
                    {poster ? (
                      <Image
                        src={poster}
                        alt={item.title}
                        fill
                        className="object-cover"
                        sizes="88px"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        No poster
                      </div>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-white">
                          {item.title}
                        </span>
                        {item.year && (
                          <span className="shrink-0 text-xs text-slate-400">{item.year}</span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-3 text-xs text-slate-400">{item.overview}</p>
                    </div>

                    <button
                      onClick={() => openOrImportShow(item)}
                      disabled={importingId === item.tmdb_id}
                      className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {importingId === item.tmdb_id
                        ? "Importing..."
                        : item.local_id
                        ? "View Show"
                        : "Import & Track"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
