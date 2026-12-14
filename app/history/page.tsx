"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  Film,
  History,
  Search,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import {
  apiFetch,
  ApiError,
  PaginatedResponse,
  tmdbImageUrl,
  WatchHistoryItem,
} from "@/lib/api/client";

const PAGE_LIMIT = 24;

function toLocalDatetimeInputValue(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const tzOffsetMs = dt.getTimezoneOffset() * 60_000;
  return new Date(dt.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

function formatWatchedTimestamp(iso: string): { dayLabel: string; timeLabel: string } {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return { dayLabel: iso, timeLabel: "" };
  }
  const now = new Date();
  const toLocalDateStr = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const todayStr = toLocalDateStr(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const entryStr = toLocalDateStr(dt);

  const dayLabel =
    entryStr === todayStr
      ? "Today"
      : entryStr === toLocalDateStr(yesterday)
        ? "Yesterday"
        : new Intl.DateTimeFormat("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
          }).format(dt);

  const timeLabel = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(dt);

  return { dayLabel, timeLabel };
}

export default function HistoryPage() {
  const { user, loading: authLoading } = useAuth();

  const [data, setData] = useState<PaginatedResponse<WatchHistoryItem>>({
    items: [],
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [page, setPage] = useState(1);
  const [itemType, setItemType] = useState<"all" | "movie" | "episode">("all");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<WatchHistoryItem | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editBusy, setEditBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<WatchHistoryItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const buildUrl = useCallback(
    (p: number) => {
      const params = new URLSearchParams({
        page: String(p),
        limit: String(PAGE_LIMIT),
      });
      if (itemType !== "all") params.set("item_type", itemType);
      if (activeSearch) params.set("q", activeSearch);
      return `/api/proxy/tracking/history?${params.toString()}`;
    },
    [itemType, activeSearch]
  );

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const res = await apiFetch<PaginatedResponse<WatchHistoryItem>>(buildUrl(page));
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load watch history");
    } finally {
      setLoading(false);
    }
  }, [user, buildUrl, page]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<PaginatedResponse<WatchHistoryItem>>(buildUrl(page))
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Failed to load watch history");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, buildUrl, page]);

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setActiveSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setLoading(true);
    setPage(1);
    setActiveSearch("");
  }

  function openEditModal(item: WatchHistoryItem) {
    setEditTarget(item);
    setEditValue(toLocalDatetimeInputValue(item.watched_at));
    setError(null);
  }

  async function saveEditedDate(e: FormEvent) {
    e.preventDefault();
    if (!editTarget || !editValue) return;
    const parsed = new Date(editValue);
    if (Number.isNaN(parsed.getTime())) {
      setError("Please select a valid date and time.");
      return;
    }
    setEditBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/proxy/tracking/history/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ watched_at: parsed.toISOString() }),
      });
      setEditTarget(null);
      setNotice("Updated watch timestamp.");
      await loadHistory();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update watch date");
    } finally {
      setEditBusy(false);
    }
  }

  async function executeDeletePlay() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/proxy/tracking/history/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      setNotice("Removed play from watch history.");
      await loadHistory();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to remove play");
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  function itemTitle(item: WatchHistoryItem): string {
    if (item.movie) return item.movie.title;
    if (item.show && item.episode) {
      return `${item.show.name} · S${item.episode.season_number}E${item.episode.episode_number}`;
    }
    return item.episode?.name || "Watch Entry";
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <History className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-slate-100">
              Watch History{user ? ` (${data.total.toLocaleString()})` : ""}
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Browse every chronological watch play, backdate timestamps, or remove individual plays.
          </p>
        </div>
      </div>

      {authLoading ? (
        <div className="text-sm text-slate-400">Checking session...</div>
      ) : !user ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">
          <Link href="/login?next=/history" className="font-semibold text-indigo-400 underline">
            Sign in
          </Link>{" "}
          to browse and edit your chronological watch history.
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <form onSubmit={onSearchSubmit} className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title or episode..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-8 pr-8 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
              {(searchInput || activeSearch) && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "movie", label: "Movies" },
                  { id: "episode", label: "Episodes" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setPage(1);
                    setItemType(tab.id);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    itemType === tab.id
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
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

          {loading ? (
            <div className="text-sm text-slate-400">Loading watch history...</div>
          ) : data.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
              No watch history plays matched yet.
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
                {data.items.map((item) => {
                  const isMovie = item.item_type === "movie" && item.movie;
                  const poster = tmdbImageUrl(
                    isMovie ? item.movie?.poster_path : item.show?.poster_path,
                    "w185"
                  );
                  const href = isMovie
                    ? `/movies/${item.movie!.id}`
                    : item.show
                      ? `/shows/${item.show.id}`
                      : "#";
                  const { dayLabel, timeLabel } = formatWatchedTimestamp(item.watched_at);

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-3.5 transition hover:bg-slate-800/35 sm:flex-row sm:items-center sm:justify-between sm:p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <Link
                          href={href}
                          className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                        >
                          {poster ? (
                            <Image
                              src={poster}
                              alt={itemTitle(item)}
                              fill
                              className="object-cover"
                              sizes="56px"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                              {isMovie ? "Movie" : "TV"}
                            </div>
                          )}
                        </Link>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                            {isMovie ? (
                              <span className="inline-flex items-center gap-1 text-cyan-400">
                                <Film className="h-3 w-3" />
                                Movie
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-indigo-400">
                                <Tv className="h-3 w-3" />
                                {item.episode
                                  ? `S${item.episode.season_number}E${item.episode.episode_number}`
                                  : "Episode"}
                              </span>
                            )}
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-slate-400">
                              {item.action}
                            </span>
                          </div>

                          <Link
                            href={href}
                            className="mt-0.5 block truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                          >
                            {isMovie ? item.movie!.title : item.show?.name || "Show"}
                          </Link>

                          {!isMovie && item.episode && (
                            <p className="truncate text-xs text-slate-300">{item.episode.name}</p>
                          )}

                          <p className="mt-1 text-xs text-slate-400">
                            {dayLabel}
                            {timeLabel ? ` · ${timeLabel}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-indigo-500/60 hover:text-slate-100"
                        >
                          <CalendarClock className="h-3.5 w-3.5 text-indigo-400" />
                          Edit Date
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          title="Remove this play"
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-950/30 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-900/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <Pagination
                page={data.page}
                pages={data.pages}
                total={data.total}
                limit={data.limit}
                onPageChange={(p) => {
                  setLoading(true);
                  setPage(p);
                }}
              />
            </>
          )}
        </>
      )}

      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!editBusy) setEditTarget(null);
          }}
        >
          <form
            onSubmit={saveEditedDate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-slate-100">Edit Watch Date</h3>
            <p className="mt-1 text-xs text-slate-400">{itemTitle(editTarget)}</p>

            <div className="mt-4 space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Watched at
                <input
                  type="datetime-local"
                  required
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setEditValue(toLocalDatetimeInputValue(new Date().toISOString()))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
                >
                  Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const y = new Date();
                    y.setDate(y.getDate() - 1);
                    setEditValue(toLocalDatetimeInputValue(y.toISOString()));
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
                >
                  Yesterday
                </button>
                {(editTarget.movie?.release_date || editTarget.episode?.air_date) && (
                  <button
                    type="button"
                    onClick={() => {
                      const rawDate =
                        editTarget.movie?.release_date || editTarget.episode?.air_date;
                      if (rawDate) {
                        setEditValue(`${rawDate.slice(0, 10)}T20:00`);
                      }
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Release / Air Date
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditTarget(null)}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editBusy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {editBusy ? "Saving..." : "Save Date"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Remove this play from history?"
        description={
          deleteTarget
            ? `This removes the watch play on ${formatWatchedTimestamp(deleteTarget.watched_at).dayLabel} for "${itemTitle(deleteTarget)}".`
            : ""
        }
        confirmLabel="Remove Play"
        confirmTone="danger"
        loading={deleteBusy}
        onConfirm={executeDeletePlay}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
