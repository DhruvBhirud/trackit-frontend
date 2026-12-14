"use client";

import Image from "next/image";
import Link from "next/link";
import { Bookmark, Calendar, Check, CheckCheck, ExternalLink, RotateCcw } from "lucide-react";
import { AddToListButton } from "@/components/AddToListButton";
import { formatReleaseDate, SearchResult, titleDetailHref, tmdbImageUrl } from "@/lib/api/client";

interface DiscoverCardProps {
  item: SearchResult;
  showTypeBadge?: boolean;
  showReleaseDate?: boolean;
  marking: boolean;
  watched?: boolean;
  watchlistBusy?: boolean;
  onMarkShortcut?: (item: SearchResult) => void;
  onToggleWatchlist?: (item: SearchResult) => void;
}

export function DiscoverCard({
  item,
  showTypeBadge = false,
  showReleaseDate = false,
  marking,
  watched = false,
  watchlistBusy = false,
  onMarkShortcut,
  onToggleWatchlist,
}: DiscoverCardProps) {
  const isMovie = item.media_type === "movie";
  const inWatchlist = Boolean(item.watchlist_id);
  const poster = tmdbImageUrl(item.poster_path, "w185");
  const todayIso = new Date().toISOString().slice(0, 10);
  const isFutureRelease = Boolean(item.release_date && item.release_date > todayIso);
  const formattedRelease = formatReleaseDate(item.release_date);
  const detailHref = titleDetailHref(
    isMovie ? "movie" : "tv",
    item.local_id,
    item.tmdb_id
  );

  const moviePlays = isMovie ? Math.max(item.plays ?? 0, watched ? 1 : 0) : 0;
  const episodesWatched = !isMovie ? (item.episodes_watched ?? 0) : 0;
  const airedEpisodes = !isMovie ? (item.aired_episodes ?? 0) : 0;
  const progressPct = isMovie
    ? (moviePlays > 0 ? 100 : 0)
    : Math.max(0, Math.min(100, watched ? 100 : (item.progress_percent ?? 0)));
  const roundedPct = Math.round(progressPct);
  const isCompleted = isMovie
    ? Boolean(watched || item.watched || moviePlays > 0)
    : Boolean(
        watched ||
          item.watched ||
          item.watch_status === "completed" ||
          progressPct >= 100
      );
  const showStarted = !isMovie && Boolean(isCompleted || episodesWatched > 0 || progressPct > 0);
  const isRewatchState = isMovie ? isCompleted : isCompleted;

  return (
    <div className="flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:gap-4 sm:p-4">
      <Link
        href={detailHref}
        className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-800 sm:h-32 sm:w-22"
      >
        {poster ? (
          <Image src={poster} alt={item.title} fill className="object-cover" sizes="88px" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            No poster
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {showTypeBadge && (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  item.media_type === "tv"
                    ? "bg-indigo-500/15 text-indigo-300"
                    : "bg-cyan-500/15 text-cyan-300"
                }`}
              >
                {item.media_type === "tv" ? "Show" : "Movie"}
              </span>
            )}
            {(showReleaseDate || isFutureRelease) && formattedRelease ? (
              <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                <Calendar className="h-3 w-3 shrink-0" />
                {formattedRelease}
              </span>
            ) : (
              item.year && <span className="text-xs text-slate-400">{item.year}</span>
            )}
            {isMovie && isCompleted && (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                {moviePlays > 1 ? `Watched · ${moviePlays}x` : "Watched"}
              </span>
            )}
            {showStarted && (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  isCompleted
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-indigo-500/15 text-indigo-300"
                }`}
              >
                {isCompleted ? "Completed · 100%" : `Watching · ${roundedPct}%`}
              </span>
            )}
          </div>
          <Link
            href={detailHref}
            className="mt-1 block truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
          >
            {item.title}
          </Link>
          <p className="mt-1 line-clamp-2 text-xs text-slate-400 sm:line-clamp-3">{item.overview}</p>

          {showStarted && (
            <div className="mt-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-300">
                  {airedEpisodes > 0
                    ? `${isCompleted ? airedEpisodes : episodesWatched}/${airedEpisodes} eps`
                    : isCompleted
                      ? "All aired watched"
                      : `${episodesWatched} eps watched`}
                </span>
                <span
                  className={`font-semibold ${
                    isCompleted ? "text-emerald-300" : "text-indigo-300"
                  }`}
                >
                  {roundedPct}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all ${
                    isCompleted ? "bg-emerald-500" : "bg-indigo-500"
                  }`}
                  style={{ width: `${Math.max(4, progressPct)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={detailHref}
            className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            View
          </Link>

          {onMarkShortcut && !isFutureRelease && (
            <button
              type="button"
              onClick={() => onMarkShortcut(item)}
              disabled={marking}
              title={
                isMovie
                  ? isRewatchState
                    ? "Log movie rewatch"
                    : "Mark movie as watched"
                  : isRewatchState
                    ? "Log full show rewatch"
                    : "Mark all aired episodes as watched"
              }
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 sm:flex-initial ${
                isRewatchState
                  ? "border border-emerald-500/40 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30"
                  : "bg-emerald-600 text-white hover:bg-emerald-500"
              }`}
            >
              {isRewatchState ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  {marking ? "Saving..." : "Rewatch"}
                </>
              ) : isMovie ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  {marking ? "Saving..." : "Mark Watched"}
                </>
              ) : (
                <>
                  <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                  {marking ? "Saving..." : showStarted ? "Complete All" : "Mark All"}
                </>
              )}
            </button>
          )}

          {onToggleWatchlist && (
            <button
              type="button"
              onClick={() => onToggleWatchlist(item)}
              disabled={marking || watchlistBusy}
              title={inWatchlist ? "Remove from watchlist" : "Add to watchlist"}
              className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                inWatchlist
                  ? "border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25"
                  : "border border-slate-700 bg-slate-950 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 shrink-0 ${inWatchlist ? "fill-cyan-300" : ""}`} />
              <span>{watchlistBusy ? "..." : inWatchlist ? "Watchlisted" : "Watchlist"}</span>
            </button>
          )}

          <AddToListButton
            itemType={item.media_type === "movie" ? "movie" : "show"}
            localId={item.local_id}
            tmdbId={item.tmdb_id}
            title={item.title}
            variant="compact"
          />
        </div>
      </div>
    </div>
  );
}
