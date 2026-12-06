"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Download, Film, Flame, Plus, Star } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  ApiError,
  MyMovieItem,
  SearchResult,
  tmdbImageUrl,
} from "@/lib/api/client";

export default function MoviesPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [myMovies, setMyMovies] = useState<MyMovieItem[]>([]);
  const [discoverMovies, setDiscoverMovies] = useState<SearchResult[]>([]);
  const [category, setCategory] = useState<"trending" | "popular">("trending");
  const [loadingWatched, setLoadingWatched] = useState(true);
  const [loadingDiscover, setLoadingDiscover] = useState(true);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [busyMovieId, setBusyMovieId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<MyMovieItem[]>("/api/proxy/tracking/my-movies")
      .then((data) => {
        if (active) setMyMovies(data);
      })
      .catch(() => {
        if (active) setMyMovies([]);
      })
      .finally(() => {
        if (active) setLoadingWatched(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  useEffect(() => {
    let active = true;
    apiFetch<SearchResult[]>(
      `/api/proxy/catalog/discover?media_type=movie&category=${category}`
    )
      .then((data) => {
        if (active) setDiscoverMovies(data);
      })
      .catch(() => {
        if (active) setDiscoverMovies([]);
      })
      .finally(() => {
        if (active) setLoadingDiscover(false);
      });
    return () => {
      active = false;
    };
  }, [category]);

  async function logRewatch(movieId: number) {
    setBusyMovieId(movieId);
    try {
      await apiFetch(`/api/proxy/tracking/movies/${movieId}/watch`, { method: "POST" });
      const updated = await apiFetch<MyMovieItem[]>("/api/proxy/tracking/my-movies");
      setMyMovies(updated);
    } finally {
      setBusyMovieId(null);
    }
  }

  async function openOrImportMovie(item: SearchResult) {
    if (item.local_id) {
      router.push(`/movies/${item.local_id}`);
      return;
    }
    setImportingId(item.tmdb_id);
    setError(null);
    try {
      const imported = await apiFetch<{ id: number }>(
        `/api/proxy/catalog/movies/${item.tmdb_id}/import`,
        { method: "POST" }
      );
      router.push(`/movies/${imported.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to import movies from TMDB."
            : err.message
          : "Failed to import movie"
      );
    } finally {
      setImportingId(null);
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
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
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

      {/* Watched Movies Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Film className="h-5 w-5 text-cyan-400" />
          <h2 className="text-lg font-semibold text-white">Watched Movies</h2>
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
        ) : myMovies.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            You haven&apos;t logged any movies yet. Pick one below or search TMDB to get started.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myMovies.map(({ movie, plays, rating }) => {
              const poster = tmdbImageUrl(movie.poster_path, "w342");
              return (
                <div
                  key={movie.id}
                  className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                >
                  <Link
                    href={`/movies/${movie.id}`}
                    className="relative h-32 w-22 shrink-0 overflow-hidden rounded-xl bg-slate-800"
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

                    <button
                      onClick={() => logRewatch(movie.id)}
                      disabled={busyMovieId === movie.id}
                      className="mt-3 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-indigo-600 hover:text-white disabled:opacity-50"
                    >
                      {busyMovieId === movie.id ? "Logging..." : "+ Log Rewatch"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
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
          <div className="text-sm text-slate-400">Loading {category} movies...</div>
        ) : discoverMovies.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            No movies found yet. Try searching on the{" "}
            <Link href="/search" className="text-indigo-400 underline">
              Discover
            </Link>{" "}
            page.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {discoverMovies.map((item) => {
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
                      onClick={() => openOrImportMovie(item)}
                      disabled={importingId === item.tmdb_id}
                      className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {importingId === item.tmdb_id
                        ? "Importing..."
                        : item.local_id
                        ? "View Movie"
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
