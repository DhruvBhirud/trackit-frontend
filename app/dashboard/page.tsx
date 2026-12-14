"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Bookmark, CalendarDays, Check, CheckCheck, Eye, EyeOff, Flame, PlayCircle, Plus, Search, Tv, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AddToListButton } from "@/components/AddToListButton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DiscoverCard } from "@/components/DiscoverCard";
import { HorizontalCarousel } from "@/components/HorizontalCarousel";
import { Pagination } from "@/components/Pagination";
import {
  apiFetch,
  apiFetchCached,
  ApiError,
  MyShowItem,
  PaginatedResponse,
  SearchResult,
  tmdbImageUrl,
  toggleDiscoverWatchlistItem,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

const TRACKED_LIMIT = 12;
const UP_NEXT_LIMIT = 12;
const DISCOVER_LIMIT = 12;

type ConfirmShowTarget =
  | { kind: "tracked"; showId: number; name: string }
  | { kind: "discover"; item: SearchResult };

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();

  const [upNextData, setUpNextData] = useState<PaginatedResponse<MyShowItem>>({
    items: [],
    total: 0,
    page: 1,
    limit: UP_NEXT_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [upNextSort, setUpNextSort] = useState<"last_watched" | "air_date">("last_watched");
  const [loadingUpNext, setLoadingUpNext] = useState(true);

  const [showsData, setShowsData] = useState<PaginatedResponse<MyShowItem>>({
    items: [],
    total: 0,
    page: 1,
    limit: TRACKED_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [filter, setFilter] = useState<
    "all" | "watching" | "completed" | "plan_to_watch" | "hidden"
  >("all");
  const [trackedPage, setTrackedPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(true);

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

  const busyEpisodes = useBusySet<number>();
  const hidingShows = useBusySet<number>();
  const marking = useBusySet<string>();
  const watchlistBusy = useBusySet<string>();
  const [watchedDiscoverIds, setWatchedDiscoverIds] = useState<Set<number>>(new Set());
  const [confirmTarget, setConfirmTarget] = useState<ConfirmShowTarget | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const buildTrackedUrl = useCallback(
    (p: number) => {
      const params = new URLSearchParams({
        page: String(p),
        limit: String(TRACKED_LIMIT),
      });
      if (filter !== "all") params.set("status", filter);
      if (activeSearch) params.set("q", activeSearch);
      return `/api/proxy/tracking/my-shows?${params.toString()}`;
    },
    [filter, activeSearch]
  );

  const loadUpNext = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<PaginatedResponse<MyShowItem>>(
        `/api/proxy/tracking/up-next?page=1&limit=${UP_NEXT_LIMIT}&sort=${upNextSort}`
      );
      setUpNextData(data);
    } catch {
      // Keep current state
    } finally {
      setLoadingUpNext(false);
    }
  }, [user, upNextSort]);

  const loadShows = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<PaginatedResponse<MyShowItem>>(
        buildTrackedUrl(trackedPage)
      );
      setShowsData(data);
    } catch {
      // Keep current state
    } finally {
      setLoading(false);
    }
  }, [user, buildTrackedUrl, trackedPage]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<PaginatedResponse<MyShowItem>>(
      `/api/proxy/tracking/up-next?page=1&limit=${UP_NEXT_LIMIT}&sort=${upNextSort}`
    )
      .then((data) => {
        if (active) setUpNextData(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingUpNext(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, upNextSort]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<PaginatedResponse<MyShowItem>>(buildTrackedUrl(trackedPage))
      .then((data) => {
        if (active) setShowsData(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, buildTrackedUrl, trackedPage]);

  useEffect(() => {
    let active = true;
    apiFetchCached<PaginatedResponse<SearchResult>>(
      `/api/proxy/catalog/discover?media_type=tv&category=${category}&page=${discoverPage}&limit=${DISCOVER_LIMIT}`,
      60_000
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
    setLoading(true);
    setTrackedPage(1);
    setActiveSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setLoading(true);
    setTrackedPage(1);
    setActiveSearch("");
  }

  async function markNextWatched(episodeId: number) {
    busyEpisodes.add(episodeId);
    setError(null);
    try {
      await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
        method: "POST",
      });
      await Promise.all([loadUpNext(), loadShows()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to mark episode watched");
    } finally {
      busyEpisodes.remove(episodeId);
    }
  }

  async function toggleHideShow(showId: number, showName: string, currentlyHidden: boolean) {
    hidingShows.add(showId);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/proxy/tracking/shows/${showId}/hide`, {
        method: currentlyHidden ? "DELETE" : "POST",
      });
      setNotice(
        currentlyHidden
          ? `Restored "${showName}" back to Up Next.`
          : `Dropped "${showName}" from Up Next. Find it anytime under the Dropped tab.`
      );
      await Promise.all([loadUpNext(), loadShows()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update show visibility");
    } finally {
      hidingShows.remove(showId);
    }
  }

  async function toggleTrackedShowWatchlist(showId: number, currentWlId: number | null | undefined, showName: string) {
    const busyKey = `tracked-${showId}`;
    watchlistBusy.add(busyKey);
    setError(null);
    setNotice(null);
    try {
      if (currentWlId) {
        await apiFetch(`/api/proxy/tracking/watchlist/${currentWlId}`, { method: "DELETE" });
        setShowsData((prev) => ({
          ...prev,
          items: prev.items.map((x) =>
            x.show.id === showId ? { ...x, progress: { ...x.progress, watchlist_id: null } } : x
          ),
        }));
        setNotice(`Removed "${showName}" from your watchlist.`);
      } else {
        const created = await apiFetch<{ id: number }>("/api/proxy/tracking/watchlist", {
          method: "POST",
          body: JSON.stringify({ item_type: "show", item_id: showId }),
        });
        setShowsData((prev) => ({
          ...prev,
          items: prev.items.map((x) =>
            x.show.id === showId
              ? { ...x, progress: { ...x.progress, watchlist_id: created.id } }
              : x
          ),
        }));
        setNotice(`Added "${showName}" to your watchlist.`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update watchlist");
    } finally {
      watchlistBusy.remove(busyKey);
    }
  }

  async function toggleDiscoverShowWatchlist(item: SearchResult) {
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

  async function executeMarkAllConfirmed() {
    if (!confirmTarget) return;
    const markKey =
      confirmTarget.kind === "tracked"
        ? `tracked-${confirmTarget.showId}`
        : `discover-${confirmTarget.item.tmdb_id}`;
    setConfirmBusy(true);
    marking.add(markKey);
    setError(null);
    setNotice(null);
    try {
      if (confirmTarget.kind === "tracked") {
        await apiFetch(`/api/proxy/tracking/shows/${confirmTarget.showId}/watch`, {
          method: "POST",
        });
        setNotice(`Marked all aired episodes of "${confirmTarget.name}" as watched.`);
        await Promise.all([loadUpNext(), loadShows()]);
      } else {
        const item = confirmTarget.item;
        const isCompleted = Boolean(
          watchedDiscoverIds.has(item.tmdb_id) ||
            item.watched ||
            item.watch_status === "completed" ||
            (item.progress_percent ?? 0) >= 100
        );
        let localId = item.local_id;
        if (!localId) {
          const imported = await apiFetch<{ id: number }>(
            `/api/proxy/catalog/shows/${item.tmdb_id}/import`,
            { method: "POST" }
          );
          localId = imported.id;
        }
        await apiFetch(`/api/proxy/tracking/shows/${localId}/watch`, {
          method: "POST",
          body: isCompleted ? JSON.stringify({ rewatch: true }) : undefined,
        });
        setDiscoverData((prev) => ({
          ...prev,
          items: prev.items.map((x) => {
            if (x.tmdb_id !== item.tmdb_id) return x;
            const aired = x.aired_episodes ?? 0;
            return {
              ...x,
              local_id: localId,
              watchlist_id: null,
              watched: true,
              progress_percent: 100,
              episodes_watched: aired > 0 ? aired : Math.max(x.episodes_watched ?? 0, 1),
              watch_status: "completed",
            };
          }),
        }));
        setWatchedDiscoverIds((prev) => new Set(prev).add(item.tmdb_id));
        setNotice(
          isCompleted
            ? `Logged full rewatch of "${item.title}".`
            : `Marked all aired episodes of "${item.title}" as watched.`
        );
        await Promise.all([loadUpNext(), loadShows()]);
      }
      setConfirmTarget(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark shows as watched."
            : err.message
          : "Failed to mark show as watched"
      );
      setConfirmTarget(null);
    } finally {
      setConfirmBusy(false);
      marking.remove(markKey);
    }
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">My Shows &amp; Up Next</h1>
          <p className="text-sm text-slate-400">
            Progress is computed from aired episodes watched, plus trending TV shows on TMDB.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          {user && (
            <Link
              href="/calendar"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 hover:border-indigo-500/50 hover:text-slate-100 sm:w-auto"
            >
              <CalendarDays className="h-4 w-4 text-indigo-400" />
              Calendar
            </Link>
          )}
          <Link
            href="/search"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Search Shows
          </Link>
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

      {/* Up Next Deck */}
      {user && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <PlayCircle className="h-5 w-5 text-emerald-400" />
              <h2 className="text-lg font-semibold text-slate-100">
                Up Next ({upNextData.total.toLocaleString()})
              </h2>
            </div>

            <div className="flex gap-1.5">
              {(
                [
                  { id: "last_watched", label: "Recently Watched" },
                  { id: "air_date", label: "Air Date" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLoadingUpNext(true);
                    setUpNextSort(opt.id);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                    upNextSort === opt.id
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {loadingUpNext ? (
            <div className="text-sm text-slate-400">Loading your Up Next queue...</div>
          ) : upNextData.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
              You&apos;re all caught up! Watch an episode from any tracked show to add it to Up Next.
            </div>
          ) : (
            <HorizontalCarousel className="gap-4 pb-1" fadeColorClass="from-[#090b10]">
              {upNextData.items.map(({ show, progress }) => {
                const nextEp = progress.next_episode;
                if (!nextEp) return null;
                const poster = tmdbImageUrl(show.poster_path, "w185");
                const isEpBusy = busyEpisodes.has(nextEp.id);
                const isHideBusy = hidingShows.has(show.id);
                return (
                  <div
                    key={show.id}
                    className="flex w-72 shrink-0 flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 sm:w-80"
                  >
                    <div className="flex gap-3">
                      <Link
                        href={`/shows/${show.id}`}
                        className="relative h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                      >
                        {poster ? (
                          <Image
                            src={poster}
                            alt={show.name}
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                            No image
                          </div>
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/shows/${show.id}`}
                          className="block truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                        >
                          {show.name}
                        </Link>
                        <p className="mt-1 text-xs font-semibold text-indigo-400">
                          S{nextEp.season_number}E{nextEp.episode_number}
                          {nextEp.air_date ? (
                            <span className="ml-1.5 font-normal text-slate-400">
                              &middot; {nextEp.air_date}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-200">{nextEp.name}</p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.min(100, progress.progress_percent)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {progress.episodes_watched} / {progress.aired_episodes} aired ({progress.progress_percent}%)
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => markNextWatched(nextEp.id)}
                        disabled={isEpBusy || isHideBusy}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {isEpBusy ? "Marking..." : "Mark Next Episode"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHideShow(show.id, show.name, false)}
                        disabled={isHideBusy || isEpBusy}
                        title="Drop / Hide show from Up Next"
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-50"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        Drop
                      </button>
                    </div>
                  </div>
                );
              })}
            </HorizontalCarousel>
          )}
        </section>
      )}

      {/* Tracked Shows Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <Tv className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-slate-100">
              Tracked Shows{user ? ` (${showsData.total.toLocaleString()})` : ""}
            </h2>
          </div>

          {user && (
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <form onSubmit={onSearchSubmit} className="relative w-full sm:w-auto">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Filter my shows..."
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-7 text-base text-slate-100 outline-none focus:border-indigo-500 sm:w-48 sm:text-xs"
                />
                {(searchInput || activeSearch) && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>

              <div className="flex flex-wrap gap-1.5">
                {(["all", "watching", "completed", "plan_to_watch", "hidden"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => {
                      setLoading(true);
                      setTrackedPage(1);
                      setFilter(tab);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition sm:px-3 ${
                      filter === tab
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {tab === "hidden" ? "Dropped" : tab.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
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
        ) : showsData.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            No shows matched. Pick a show below or search TMDB to start tracking episodes.
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {showsData.items.map(({ show, progress }) => {
                const poster = tmdbImageUrl(show.poster_path, "w185");
                const nextEp = progress.next_episode;
                return (
                  <div
                    key={show.id}
                    className="flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:gap-4 sm:p-4"
                  >
                    <Link
                      href={`/shows/${show.id}`}
                      className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-800 sm:h-32 sm:w-22"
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
                            className="truncate text-sm font-semibold text-slate-100 hover:text-indigo-300 sm:text-base"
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
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 text-xs text-slate-400">
                          <span>
                            {progress.episodes_watched} / {progress.aired_episodes} aired episodes
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                toggleTrackedShowWatchlist(show.id, progress.watchlist_id, show.name)
                              }
                              disabled={watchlistBusy.has(`tracked-${show.id}`)}
                              title={
                                progress.watchlist_id ? "Remove from watchlist" : "Add to watchlist"
                              }
                              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium transition disabled:opacity-50 ${
                                progress.watchlist_id
                                  ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                                  : "border-slate-700 bg-slate-950 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
                              }`}
                            >
                              <Bookmark
                                className={`h-3 w-3 ${progress.watchlist_id ? "fill-cyan-300" : ""}`}
                              />
                              {progress.watchlist_id ? "Watchlisted" : "Watchlist"}
                            </button>
                            <AddToListButton
                              itemType="show"
                              localId={show.id}
                              tmdbId={show.tmdb_id}
                              title={show.name}
                              variant="micro"
                            />
                            {progress.status !== "completed" && !progress.hidden && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmTarget({
                                    kind: "tracked",
                                    showId: show.id,
                                    name: show.name,
                                  })
                                }
                                disabled={marking.has(`tracked-${show.id}`)}
                                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300"
                              >
                                <CheckCheck className="h-3 w-3" />
                                Mark All
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                toggleHideShow(show.id, show.name, Boolean(progress.hidden))
                              }
                              disabled={hidingShows.has(show.id)}
                              title={
                                progress.hidden
                                  ? "Restore show to Up Next"
                                  : "Drop / Hide show from Up Next"
                              }
                              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium transition disabled:opacity-50 ${
                                progress.hidden
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                  : "border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
                              }`}
                            >
                              {progress.hidden ? (
                                <>
                                  <Eye className="h-3 w-3" />
                                  Restore
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3 w-3" />
                                  Drop
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      {nextEp ? (
                        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-2 sm:mt-3 sm:px-3">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-400">
                              Up Next &middot; S{nextEp.season_number}E{nextEp.episode_number}
                            </p>
                            <p className="truncate text-xs text-slate-200">{nextEp.name}</p>
                          </div>
                          <button
                            onClick={() => markNextWatched(nextEp.id)}
                            disabled={busyEpisodes.has(nextEp.id)}
                            title="Mark next episode watched"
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

            <Pagination
              page={showsData.page}
              pages={showsData.pages}
              total={showsData.total}
              limit={showsData.limit}
              onPageChange={(p) => {
                setLoading(true);
                setTrackedPage(p);
              }}
            />
          </>
        )}
      </section>

      {/* Trending / Popular Shows Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-slate-100">Browse Shows</h2>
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
          <div className="text-sm text-slate-400">Loading {category} shows...</div>
        ) : discoverData.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
            No shows found yet. Try searching on the{" "}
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
                  marking={marking.has(`discover-${item.tmdb_id}`)}
                  watched={watchedDiscoverIds.has(item.tmdb_id)}
                  watchlistBusy={watchlistBusy.has(`discover-${item.tmdb_id}`)}
                  onMarkShortcut={(it) => setConfirmTarget({ kind: "discover", item: it })}
                  onToggleWatchlist={toggleDiscoverShowWatchlist}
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

      <ConfirmDialog
        open={confirmTarget !== null}
        title={
          confirmTarget &&
          confirmTarget.kind === "discover" &&
          (watchedDiscoverIds.has(confirmTarget.item.tmdb_id) ||
            confirmTarget.item.watched ||
            confirmTarget.item.watch_status === "completed" ||
            (confirmTarget.item.progress_percent ?? 0) >= 100)
            ? "Log full show rewatch?"
            : "Mark all episodes as watched?"
        }
        description={
          confirmTarget
            ? confirmTarget.kind === "discover" &&
              (watchedDiscoverIds.has(confirmTarget.item.tmdb_id) ||
                confirmTarget.item.watched ||
                confirmTarget.item.watch_status === "completed" ||
                (confirmTarget.item.progress_percent ?? 0) >= 100)
              ? `This will log another watch for every aired episode of "${confirmTarget.item.title}".`
              : `This will log every aired episode of "${
                  confirmTarget.kind === "tracked"
                    ? confirmTarget.name
                    : confirmTarget.item.title
                }" as watched.`
            : ""
        }
        confirmLabel={
          confirmTarget &&
          confirmTarget.kind === "discover" &&
          (watchedDiscoverIds.has(confirmTarget.item.tmdb_id) ||
            confirmTarget.item.watched ||
            confirmTarget.item.watch_status === "completed" ||
            (confirmTarget.item.progress_percent ?? 0) >= 100)
            ? "Log Rewatch"
            : "Mark All Watched"
        }
        loading={confirmBusy}
        onConfirm={executeMarkAllConfirmed}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
