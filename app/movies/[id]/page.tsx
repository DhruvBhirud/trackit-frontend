"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bookmark, Check, Star } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { WhereToWatch } from "@/components/WhereToWatch";
import { apiFetch, Movie, tmdbImageUrl } from "@/lib/api/client";

interface MovieUserStatus {
  watched: boolean;
  plays: number;
  watchlist_id: number | null;
  rating: number | null;
}

export default function MovieDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const movieId = params.id;

  const [movie, setMovie] = useState<Movie | null>(null);
  const [status, setStatus] = useState<MovieUserStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const m = await apiFetch<Movie>(`/api/proxy/catalog/movies/${movieId}`);
      setMovie(m);
      if (user) {
        const st = await apiFetch<MovieUserStatus>(
          `/api/proxy/tracking/movies/${movieId}/status`
        );
        setStatus(st);
      }
    } finally {
      setLoading(false);
    }
  }, [movieId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function logWatch() {
    await apiFetch(`/api/proxy/tracking/movies/${movieId}/watch`, { method: "POST" });
    await load();
  }

  async function toggleWatchlist() {
    if (!movie) return;
    if (status?.watchlist_id) {
      await apiFetch(`/api/proxy/tracking/watchlist/${status.watchlist_id}`, {
        method: "DELETE",
      });
    } else {
      await apiFetch("/api/proxy/tracking/watchlist", {
        method: "POST",
        body: JSON.stringify({ item_type: "movie", item_id: movie.id }),
      });
    }
    await load();
  }

  async function rateMovie(rating: number) {
    if (!movie) return;
    await apiFetch("/api/proxy/tracking/ratings", {
      method: "POST",
      body: JSON.stringify({ item_type: "movie", item_id: movie.id, rating }),
    });
    await load();
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading movie...</div>;
  }
  if (!movie) {
    return <div className="py-12 text-center text-slate-400">Movie not found.</div>;
  }

  const poster = tmdbImageUrl(movie.poster_path, "w500");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 md:flex-row">
        <div className="relative mx-auto h-72 w-48 shrink-0 overflow-hidden rounded-xl bg-slate-800 sm:h-80 sm:w-52 md:mx-0">
          {poster ? (
            <Image src={poster} alt={movie.title} fill className="object-cover" sizes="208px" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              No poster
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-white sm:text-3xl">{movie.title}</h1>
              {movie.year && (
                <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-sm text-slate-300">
                  {movie.year}
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{movie.overview}</p>
            <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-400">
              {movie.runtime && <span>Runtime: {movie.runtime} min</span>}
              {movie.release_date && <span>Released: {movie.release_date}</span>}
              <span>TMDB: {movie.tmdb_id}</span>
              {movie.imdb_id && <span>IMDB: {movie.imdb_id}</span>}
            </div>
          </div>

          {user && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={logWatch}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 sm:w-auto sm:py-2"
                >
                  <Check className="h-4 w-4" />
                  {status && status.plays > 0
                    ? `Watched (${status.plays}x) — Log Rewatch`
                    : "Mark as Watched"}
                </button>

                <button
                  onClick={toggleWatchlist}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 sm:w-auto sm:py-2"
                >
                  <Bookmark className="h-4 w-4 text-cyan-400" />
                  {status?.watchlist_id ? "Remove from Watchlist" : "Add to Watchlist"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 sm:justify-start sm:py-1.5">
                <div className="flex items-center">
                  <Star className="mr-1 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="mr-2 text-xs text-slate-400">Rate:</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                    <button
                      key={num}
                      onClick={() => rateMovie(num)}
                      className={`min-w-[24px] rounded px-1.5 py-1 text-center text-xs font-medium transition sm:px-2 sm:py-0.5 ${
                        status?.rating === num
                          ? "bg-amber-500 text-slate-950"
                          : "text-slate-300 hover:bg-amber-500/20 hover:text-amber-300"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <WhereToWatch mediaType="movie" localId={movie.id} />
    </div>
  );
}
