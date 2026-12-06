"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bookmark, Check, CheckCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Pagination } from "@/components/Pagination";
import { RatingBar } from "@/components/RatingBar";
import { WhereToWatch } from "@/components/WhereToWatch";
import { apiFetch, ApiError, ShowDetail, ShowProgress, tmdbImageUrl } from "@/lib/api/client";

const EPISODES_PER_PAGE = 24;

export default function ShowDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const showId = params.id;

  const [show, setShow] = useState<ShowDetail | null>(null);
  const [progress, setProgress] = useState<ShowProgress | null>(null);
  const [watchedEpisodeIds, setWatchedEpisodeIds] = useState<Set<number>>(new Set());
  const [activeSeason, setActiveSeason] = useState<number>(1);
  const [episodePage, setEpisodePage] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const showData = await apiFetch<ShowDetail>(`/api/proxy/catalog/shows/${showId}`);
      setShow(showData);
      const nonSpecial = showData.seasons.filter((s) => s.tmdb_season_number > 0);
      if (nonSpecial.length > 0) {
        setActiveSeason((prev) =>
          showData.seasons.some((s) => s.tmdb_season_number === prev)
            ? prev
            : nonSpecial[0].tmdb_season_number
        );
      }
      if (user) {
        const prog = await apiFetch<ShowProgress>(
          `/api/proxy/tracking/shows/${showId}/progress`
        );
        setProgress(prog);
        if (prog.watched_episode_ids) {
          setWatchedEpisodeIds(new Set(prog.watched_episode_ids));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [showId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleEpisode(episodeId: number) {
    setBusy(true);
    try {
      const isWatched = watchedEpisodeIds.has(episodeId);
      if (isWatched) {
        await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
          method: "DELETE",
        });
      } else {
        await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
          method: "POST",
        });
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function markSeasonWatched(seasonId: number) {
    setBusy(true);
    try {
      await apiFetch(`/api/proxy/tracking/seasons/${seasonId}/watch`, { method: "POST" });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function toggleWatchlist() {
    if (!show) return;
    setActionError(null);
    setBusy(true);
    try {
      if (progress?.watchlist_id) {
        await apiFetch(`/api/proxy/tracking/watchlist/${progress.watchlist_id}`, {
          method: "DELETE",
        });
      } else {
        await apiFetch("/api/proxy/tracking/watchlist", {
          method: "POST",
          body: JSON.stringify({ item_type: "show", item_id: show.id }),
        });
      }
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to update watchlist");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading show...</div>;
  }
  if (!show) {
    return <div className="py-12 text-center text-slate-400">Show not found.</div>;
  }

  const poster = tmdbImageUrl(show.poster_path, "w500");
  const currentSeason = show.seasons.find((s) => s.tmdb_season_number === activeSeason);
  const seasonEpisodes = currentSeason?.episodes ?? [];
  const totalEpPages = Math.ceil(seasonEpisodes.length / EPISODES_PER_PAGE);
  const safeEpPage = Math.min(episodePage, Math.max(1, totalEpPages));
  const pagedEpisodes = seasonEpisodes.slice(
    (safeEpPage - 1) * EPISODES_PER_PAGE,
    safeEpPage * EPISODES_PER_PAGE
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 md:flex-row">
        <div className="relative mx-auto h-64 w-44 shrink-0 overflow-hidden rounded-xl bg-slate-800 sm:h-72 sm:w-48 md:mx-0">
          {poster ? (
            <Image src={poster} alt={show.name} fill className="object-cover" sizes="192px" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              No poster
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-white sm:text-3xl">{show.name}</h1>
              {show.year && (
                <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-sm text-slate-300">
                  {show.year}
                </span>
              )}
              {show.status && (
                <span className="rounded-lg border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300">
                  {show.status}
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{show.overview}</p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
              <span>TMDB: {show.tmdb_id}</span>
              {show.imdb_id && <span>IMDB: {show.imdb_id}</span>}
              {show.tvdb_id && <span>TVDB: {show.tvdb_id}</span>}
            </div>
          </div>

          {user && (
            <div className="space-y-4">
              {progress && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      {progress.episodes_watched} / {progress.aired_episodes} aired episodes watched
                    </span>
                    <span className="font-semibold text-emerald-400">
                      {progress.progress_percent}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, progress.progress_percent)}%` }}
                    />
                  </div>
                </div>
              )}

              {actionError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {actionError}
                </p>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={toggleWatchlist}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 sm:w-auto"
                >
                  <Bookmark className="h-3.5 w-3.5 text-cyan-400" />
                  {progress?.watchlist_id ? "Remove from Watchlist" : "Add to Watchlist"}
                </button>
                <RatingBar
                  itemType="show"
                  itemId={show.id}
                  currentRating={progress?.rating}
                  onUpdated={(nextRating) => {
                    setProgress((prev) => (prev ? { ...prev, rating: nextRating } : prev));
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <WhereToWatch mediaType="tv" localId={show.id} title={show.name} />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
            {show.seasons.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setActiveSeason(s.tmdb_season_number);
                  setEpisodePage(1);
                }}
                className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeSeason === s.tmdb_season_number
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {s.tmdb_season_number === 0 ? "Specials" : `Season ${s.tmdb_season_number}`}
              </button>
            ))}
          </div>

          {user && currentSeason && (
            <button
              onClick={() => markSeasonWatched(currentSeason.id)}
              disabled={busy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4" />
              Mark Season Watched
            </button>
          )}
        </div>

        {currentSeason && (
          <>
            <div className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
              {pagedEpisodes.map((ep) => {
                const watched = watchedEpisodeIds.has(ep.id);
                return (
                  <div
                    key={ep.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3 hover:bg-slate-800/40 sm:gap-4 sm:px-5 sm:py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white">
                        <span className="mr-2 font-mono text-indigo-400">
                          E{String(ep.episode_number).padStart(2, "0")}
                        </span>
                        {ep.name}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                        {ep.air_date || "TBA"} {ep.runtime ? `· ${ep.runtime}m` : ""}
                        {ep.overview ? ` — ${ep.overview}` : ""}
                      </p>
                    </div>

                    {user && (
                      <button
                        onClick={() => toggleEpisode(ep.id)}
                        disabled={busy}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          watched
                            ? "border border-emerald-500/40 bg-emerald-600/20 text-emerald-300"
                            : "bg-slate-800 text-slate-200 hover:bg-indigo-600"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {watched ? "Watched" : "Watch"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <Pagination
              page={safeEpPage}
              pages={totalEpPages}
              total={seasonEpisodes.length}
              limit={EPISODES_PER_PAGE}
              onPageChange={(p) => setEpisodePage(p)}
            />
          </>
        )}
      </div>
    </div>
  );
}
