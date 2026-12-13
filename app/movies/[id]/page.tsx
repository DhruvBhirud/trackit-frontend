"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bookmark, Check } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { RatingBar } from "@/components/RatingBar";
import { TitleExtrasSection } from "@/components/TitleExtrasSection";
import { WhereToWatch } from "@/components/WhereToWatch";
import { apiFetch, apiFetchCached, ApiError, MovieDetail, tmdbImageUrl } from "@/lib/api/client";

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

  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [status, setStatus] = useState<MovieUserStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    if (!user) return;
    const st = await apiFetch<MovieUserStatus>(
      `/api/proxy/tracking/movies/${movieId}/status`
    );
    setStatus(st);
  }, [movieId, user]);

  useEffect(() => {
    let active = true;
    apiFetchCached<MovieDetail>(`/api/proxy/catalog/movies/${movieId}`, 120_000)
      .then((m) => {
        if (active) setMovie(m);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [movieId]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch<MovieUserStatus>(`/api/proxy/tracking/movies/${movieId}/status`)
      .then((st) => {
        if (active) setStatus(st);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [movieId, user]);

  async function logWatch() {
    setActionError(null);
    setActionBusy(true);
    try {
      await apiFetch(`/api/proxy/tracking/movies/${movieId}/watch`, { method: "POST" });
      await refreshStatus();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to log watch");
    } finally {
      setActionBusy(false);
    }
  }

  async function toggleWatchlist() {
    if (!movie) return;
    setActionError(null);
    setActionBusy(true);
    try {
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
      await refreshStatus();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to update watchlist");
    } finally {
      setActionBusy(false);
    }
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
            <Image src={poster} alt={movie.title} fill priority className="object-cover" sizes="208px" />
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
              {actionError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {actionError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={logWatch}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 sm:w-auto sm:py-2"
                >
                  <Check className="h-4 w-4" />
                  {status && status.plays > 0
                    ? `Watched (${status.plays}x) — Log Rewatch`
                    : "Mark as Watched"}
                </button>

                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={toggleWatchlist}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 sm:w-auto sm:py-2"
                >
                  <Bookmark className="h-4 w-4 text-cyan-400" />
                  {status?.watchlist_id ? "Remove from Watchlist" : "Add to Watchlist"}
                </button>
              </div>

              <RatingBar
                itemType="movie"
                itemId={movie.id}
                currentRating={status?.rating}
                onUpdated={(nextRating) => {
                  setStatus((prev) =>
                    prev
                      ? { ...prev, rating: nextRating }
                      : { watched: false, plays: 0, watchlist_id: null, rating: nextRating }
                  );
                }}
              />
            </div>
          )}
        </div>
      </div>

      <WhereToWatch mediaType="movie" localId={movie.id} title={movie.title} />

      <TitleExtrasSection
        mediaType="movie"
        cast={movie.cast}
        crew={movie.crew}
        trailers={movie.trailers}
        similar={movie.similar}
      />
    </div>
  );
}
