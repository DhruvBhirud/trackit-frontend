"use client";

import Image from "next/image";
import Link from "next/link";
import { Bookmark, Calendar, Check, CheckCheck, Download, ExternalLink } from "lucide-react";
import { AddToListButton } from "@/components/AddToListButton";
import { formatReleaseDate, SearchResult, tmdbImageUrl } from "@/lib/api/client";

interface DiscoverCardProps {
  item: SearchResult;
  showTypeBadge?: boolean;
  showReleaseDate?: boolean;
  importing: boolean;
  marking: boolean;
  watched?: boolean;
  watchlistBusy?: boolean;
  onImport: (item: SearchResult) => void;
  onMarkShortcut?: (item: SearchResult) => void;
  onToggleWatchlist?: (item: SearchResult) => void;
}

export function DiscoverCard({
  item,
  showTypeBadge = false,
  showReleaseDate = false,
  importing,
  marking,
  watched = false,
  watchlistBusy = false,
  onImport,
  onMarkShortcut,
  onToggleWatchlist,
}: DiscoverCardProps) {
  const inWatchlist = Boolean(item.watchlist_id);
  const poster = tmdbImageUrl(item.poster_path, "w185");
  const todayIso = new Date().toISOString().slice(0, 10);
  const isFutureRelease = Boolean(item.release_date && item.release_date > todayIso);
  const formattedRelease = formatReleaseDate(item.release_date);
  const detailHref = item.local_id
    ? item.media_type === "movie"
      ? `/movies/${item.local_id}`
      : `/shows/${item.local_id}`
    : null;

  return (
    <div className="flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:gap-4 sm:p-4">
      <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-800 sm:h-32 sm:w-22">
        {poster ? (
          <Image src={poster} alt={item.title} fill className="object-cover" sizes="88px" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            No poster
          </div>
        )}
      </div>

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
          </div>
          {detailHref ? (
            <Link
              href={detailHref}
              className="mt-1 block truncate text-sm font-semibold text-white hover:text-indigo-300"
            >
              {item.title}
            </Link>
          ) : (
            <h3 className="mt-1 truncate text-sm font-semibold text-white">{item.title}</h3>
          )}
          <p className="mt-1 line-clamp-2 text-xs text-slate-400 sm:line-clamp-3">{item.overview}</p>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {detailHref ? (
            <Link
              href={detailHref}
              className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              View
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onImport(item)}
              disabled={importing || marking}
              className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
            >
              <Download className="h-3 w-3 shrink-0" />
              {importing ? "Importing..." : "Import & Track"}
            </button>
          )}

          {onMarkShortcut && !isFutureRelease && (
            <button
              type="button"
              onClick={() => onMarkShortcut(item)}
              disabled={importing || marking}
              title={
                item.media_type === "movie"
                  ? "Mark movie as watched"
                  : "Mark all aired episodes as watched"
              }
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 sm:flex-initial ${
                watched
                  ? "border border-emerald-500/40 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30"
                  : "bg-emerald-600 text-white hover:bg-emerald-500"
              }`}
            >
              {item.media_type === "movie" ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  {marking ? "Saving..." : watched ? "Watched" : "Mark Watched"}
                </>
              ) : (
                <>
                  <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                  {marking ? "Saving..." : watched ? "All Watched" : "Mark All"}
                </>
              )}
            </button>
          )}

          {onToggleWatchlist && (
            <button
              type="button"
              onClick={() => onToggleWatchlist(item)}
              disabled={importing || marking || watchlistBusy}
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
