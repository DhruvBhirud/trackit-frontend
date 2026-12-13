"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Bookmark, Check, Film, Flame, Plus, Search, Star, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AddToListButton } from "@/components/AddToListButton";
import { DiscoverCard } from "@/components/DiscoverCard";
import { Pagination } from "@/components/Pagination";
import {
  apiFetch,
  ApiError,
  MyMovieItem,
  PaginatedResponse,
  SearchResult,
  tmdbImageUrl,
  toggleDiscoverWatchlistItem,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

const WATCHED_LIMIT = 12;
const DISCOVER_LIMIT = 12;

export default function MoviesPage() {
  const { user, loading: authLoading } = useAuth();

  const [myMoviesData, setMyMoviesData] = useState<PaginatedResponse<MyMovieItem>>({
    items: [],
    total: 0,
    page: 1,
    limit: WATCHED_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [watchedPage, setWatchedPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loadingWatched, setLoadingWatched] = useState(true);

  const [discoverData, setDiscoverData] = useState<PaginatedResponse<SearchResult>>({
    items: [],
    total: 0,
    page: 1,
    limit: DISCOVER_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [category, setCategory] = useState<"trending" | "popular" | "upcoming">("trending");
  const [discoverPage, setDiscoverPage] = useState(1);
  const [loadingDiscover, setLoadingDiscover] = useState(true);

  const importing = useBusySet<number>();
  const marking = useBusySet<number>();
  const watchlistBusy = useBusySet<string>();
  const [watchedDiscoverIds, setWatchedDiscoverIds] = useState<Set<number>>(new Set());
  const busyMovies = useBusySet<number>();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const buildWatchedUrl = useCallback(
    (p: number) => {
      const params = new URLSearchParams({
        page: String(p),
        limit: String(WATCHED_LIMIT),
      });
      if (activeSearch) params.set("q", activeSearch);
      return `/api/proxy/tracking/my-movies?${params.toString()}`;
    },
    [activeSearch]
  );

  const refreshWatched = useCallback(async () => {
    if (!user) return;
    const updated = await apiFetch<PaginatedResponse<MyMovieItem>>(
      buildWatchedUrl(watchedPage)
    );
    setMyMoviesData(updated);
  }, [user, buildWatchedUrl, watchedPage]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<PaginatedResponse<MyMovieItem>>(buildWatchedUrl(watchedPage))
      .then((data) => {
        if (active) setMyMoviesData(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingWatched(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, buildWatchedUrl, watchedPage]);

  useEffect(() => {
    let active = true;
    apiFetch<PaginatedResponse<SearchResult>>(
      `/api/proxy/catalog/discover?media_type=movie&category=${category}&page=${discoverPage}&limit=${DISCOVER_LIMIT}`
    )
      .then((data) => {
        if (active) setDiscoverData(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDiscover(false);
      });
    return () => {
      active = false;
    };
  }, [category, discoverPage]);

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setLoadingWatched(true);
    setWatchedPage(1);
    setActiveSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setLoadingWatched(true);
    setWatchedPage(1);
    setActiveSearch("");
  }

  async function logRewatch(movieId: number) {
    busyMovies.add(movieId);
    try {
      await apiFetch(`/api/proxy/tracking/movies/${movieId}/watch`, { method: "POST" });
      await refreshWatched();
    } finally {
      busyMovies.remove(movieId);
    }
  }

  async function importMovieInPlace(item: SearchResult) {
    importing.add(item.tmdb_id);
    setError(null);
    setNotice(null);
    try {
      const imported = await apiFetch<{ id: number }>(
        `/api/proxy/catalog/movies/${item.tmdb_id}/import`,
        { method: "POST" }
      );
      setDiscoverData((prev) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.tmdb_id === item.tmdb_id ? { ...x, local_id: imported.id } : x
        ),
      }));
      setNotice(`Imported "${item.title}" to your library.`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to import movies from TMDB."
            : err.message
          : "Failed to import movie"
      );
    } finally {
      importing.remove(item.tmdb_id);
    }
  }

  async function markMovieWatchedShortcut(item: SearchResult) {
    marking.add(item.tmdb_id);
    setError(null);
    setNotice(null);
    try {
      let localId = item.local_id;
      if (!localId) {
        const imported = await apiFetch<{ id: number }>(
          `/api/proxy/catalog/movies/${item.tmdb_id}/import`,
          { method: "POST" }
        );
        localId = imported.id;
      }
      await apiFetch(`/api/proxy/tracking/movies/${localId}/watch`, { method: "POST" });
      setDiscoverData((prev) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.tmdb_id === item.tmdb_id ? { ...x, local_id: localId } : x
        ),
      }));
      setWatchedDiscoverIds((prev) => new Set(prev).add(item.tmdb_id));
      setNotice(`Marked "${item.title}" as watched.`);
      await refreshWatched();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark movies as watched."
            : err.message
          : "Failed to mark movie as watched"
      );
    } finally {
      marking.remove(item.tmdb_id);
    }
  }

  async function toggleWatchedMovieWatchlist(
    movieId: number,
    currentWlId: number | null | undefined,
    title: string
  ) {
    const busyKey = `watched-${movieId}`;
    watchlistBusy.add(busyKey);
    setError(null);
    setNotice(null);
    try {
      if (currentWlId) {
        await apiFetch(`/api/proxy/tracking/watchlist/${currentWlId}`, { method: "DELETE" });
        setMyMoviesData((prev) => ({
          ...prev,
          items: prev.items.map((x) =>
            x.movie.id === movieId ? { ...x, watchlist_id: null } : x
          ),
        }));
        setNotice(`Removed "${title}" from your watchlist.`);
      } else {
        const created = await apiFetch<{ id: number }>("/api/proxy/tracking/watchlist", {
          method: "POST",
          body: JSON.stringify({ item_type: "movie", item_id: movieId }),
        });
        setMyMoviesData((prev) => ({
          ...prev,
          items: prev.items.map((x) =>
            x.movie.id === movieId ? { ...x, watchlist_id: created.id } : x
          ),
        }));
        setNotice(`Added "${title}" to your watchlist.`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update watchlist");
    } finally {
      watchlistBusy.remove(busyKey);
    }
  }

  async function toggleDiscoverMovieWatchlist(item: SearchResult) {
    const busyKey = `discover-${item.tmdb_id}`;
    watchlistBusy.add(busyKey);
    setError(null);
    setNotice(null);
    try {
      const { localId, watchlistId } = await toggleDiscoverWatchlistItem(item);
      setDiscoverData((prev) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.tmdb_id === item.tmdb_id ? { ...x, local_id: localId, watchlist_id: watchlistId } : x
        ),
      }));
      setNotice(
        watchlistId
          ? `Added "${item.title}" to your watchlist.`
          : `Removed "${item.title}" from your watchlist.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to manage your watchlist."
            : err.message
          : "Failed to update watchlist"
      );
    } finally {
      watchlistBusy.remove(busyKey);
    }
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Movies</h1>
          <p className="text-sm text-slate-400">
            Your watched movies, rewatches, ratings, and trending films on TMDB.
          </p>
        </div>
        <Link
          href="/search"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Search Movies
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {notice}
        </div>
      )}

      {/* Watched Movies Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-cyan-400" />
            <h2 className="text-lg font-semibold text-white">
              Watched Movies{user ? ` (${myMoviesData.total.toLocaleString()})` : ""}
            </h2>
          </div>

          {user && (
            <form onSubmit={onSearchSubmit} className="relative w-full sm:w-auto">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Filter watched movies..."
                className="w-full rounded-lg border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-7 text-base text-white outline-none focus:border-indigo-500 sm:w-52 sm:text-xs"
              />
              {(searchInput || activeSearch) && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>
          )}
        </div>

        {authLoading ? (
          <div className="text-sm text-slate-400">Checking session...</div>
        ) : !user ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">
            <Link href="/login?next=/movies" className="font-semibold text-indigo-400 underline">
              Sign in
            </Link>{" "}
            to track watched movies, play counts, and ratings.
          </div>
        ) : loadingWatched ? (
          <div className="text-sm text-slate-400">Loading your movies...</div>
        ) : myMoviesData.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            No watched movies matched. Pick one below or search TMDB to get started.
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {myMoviesData.items.map(({ movie, plays, rating, watchlist_id }) => {
                const poster = tmdbImageUrl(movie.poster_path, "w185");
                return (
                  <div
                    key={movie.id}
                    className="flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:gap-4 sm:p-4"
                  >
                    <Link
                      href={`/movies/${movie.id}`}
                      className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-800 sm:h-32 sm:w-22"
                    >
                      {poster ? (
                        <Image
                          src={poster}
                          alt={movie.title}
                          fill
                          className="object-cover"
                          sizes="88px"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-500">
                          No poster
                        </div>
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <Link
                          href={`/movies/${movie.id}`}
                          className="block truncate text-sm font-semibold text-white hover:text-indigo-300"
                        >
                          {movie.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          {movie.year && <span>{movie.year}</span>}
                          {movie.runtime && <span>&middot; {movie.runtime}m</span>}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-300">
                            <Check className="h-3 w-3" />
                            {plays}x watched
                          </span>
                          {rating !== null && rating !== undefined && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
                              <Star className="h-3 w-3" />
                              {rating}/10
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => logRewatch(movie.id)}
                          disabled={busyMovies.has(movie.id)}
                          className="flex-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-indigo-600 hover:text-white disabled:opacity-50"
                        >
                          {busyMovies.has(movie.id) ? "Logging..." : "+ Log Rewatch"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            toggleWatchedMovieWatchlist(movie.id, watchlist_id, movie.title)
                          }
                          disabled={watchlistBusy.has(`watched-${movie.id}`)}
                          title={watchlist_id ? "Remove from watchlist" : "Add to watchlist"}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            watchlist_id
                              ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                              : "border-slate-700 bg-slate-950 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
                          }`}
                        >
                          <Bookmark
                            className={`h-3.5 w-3.5 ${watchlist_id ? "fill-cyan-300" : ""}`}
                          />
                          <span>{watchlist_id ? "Watchlisted" : "Watchlist"}</span>
                        </button>
                        <AddToListButton
                          itemType="movie"
                          localId={movie.id}
                          tmdbId={movie.tmdb_id}
                          title={movie.title}
                          variant="compact"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              page={myMoviesData.page}
              pages={myMoviesData.pages}
              total={myMoviesData.total}
              limit={myMoviesData.limit}
              onPageChange={(p) => {
                setLoadingWatched(true);
                setWatchedPage(p);
              }}
            />
          </>
        )}
      </section>

      {/* Trending / Popular Movies Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-white">Browse Movies</h2>
          </div>

          <div className="flex gap-2">
            {(["trending", "popular", "upcoming"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setLoadingDiscover(true);
                  setDiscoverPage(1);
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
          <div className="text-sm text-slate-400">Loading {category} movies...</div>
        ) : discoverData.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            No movies found yet. Try searching on the{" "}
            <Link href="/search" className="text-indigo-400 underline">
              Discover
            </Link>{" "}
            page.
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {discoverData.items.map((item) => (
                <DiscoverCard
                  key={item.tmdb_id}
                  item={item}
                  importing={importing.has(item.tmdb_id)}
                  marking={marking.has(item.tmdb_id)}
                  watched={watchedDiscoverIds.has(item.tmdb_id)}
                  watchlistBusy={watchlistBusy.has(`discover-${item.tmdb_id}`)}
                  onImport={importMovieInPlace}
                  onMarkShortcut={markMovieWatchedShortcut}
                  onToggleWatchlist={toggleDiscoverMovieWatchlist}
                />
              ))}
            </div>

            <Pagination
              page={discoverData.page}
              pages={discoverData.pages}
              total={discoverData.total}
              limit={discoverData.limit}
              onPageChange={(p) => {
                setLoadingDiscover(true);
                setDiscoverPage(p);
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}
