"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { Film, Flame, Search as SearchIcon, Tv, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DiscoverCard } from "@/components/DiscoverCard";
import { Pagination } from "@/components/Pagination";
import {
  apiFetch,
  ApiError,
  PaginatedResponse,
  SearchResult,
  toggleDiscoverWatchlistItem,
} from "@/lib/api/client";

const SECTION_LIMIT = 9;

function emptyPage(): PaginatedResponse<SearchResult> {
  return {
    items: [],
    total: 0,
    page: 1,
    limit: SECTION_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  };
}

function SearchContent({ urlQuery }: { urlQuery: string }) {
  const router = useRouter();

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [mediaType, setMediaType] = useState<"multi" | "tv" | "movie">("multi");
  const [category, setCategory] = useState<"trending" | "popular">("trending");

  const [tvPage, setTvPage] = useState(1);
  const [moviePage, setMoviePage] = useState(1);
  const [tvData, setTvData] = useState<PaginatedResponse<SearchResult>>(emptyPage);
  const [movieData, setMovieData] = useState<PaginatedResponse<SearchResult>>(emptyPage);
  const [loadingTv, setLoadingTv] = useState(true);
  const [loadingMovie, setLoadingMovie] = useState(true);

  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [markingKey, setMarkingKey] = useState<string | null>(null);
  const [watchlistBusyKey, setWatchlistBusyKey] = useState<string | null>(null);
  const [watchedKeys, setWatchedKeys] = useState<Set<string>>(new Set());
  const [confirmShow, setConfirmShow] = useState<SearchResult | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeQuery = urlQuery || null;
  const showTvSection = mediaType !== "movie";
  const showMoviesSection = mediaType !== "tv";
  const isSearchMode = activeQuery !== null;

  useEffect(() => {
    if (!showTvSection) return;
    let active = true;
    const url = activeQuery
      ? `/api/proxy/catalog/search?q=${encodeURIComponent(activeQuery)}&media_type=tv&page=${tvPage}&limit=${SECTION_LIMIT}`
      : `/api/proxy/catalog/discover?media_type=tv&category=${category}&page=${tvPage}&limit=${SECTION_LIMIT}`;
    apiFetch<PaginatedResponse<SearchResult>>(url)
      .then((data) => {
        if (active) setTvData(data);
      })
      .catch(() => {
        if (active) setTvData(emptyPage());
      })
      .finally(() => {
        if (active) setLoadingTv(false);
      });
    return () => {
      active = false;
    };
  }, [showTvSection, activeQuery, category, tvPage]);

  useEffect(() => {
    if (!showMoviesSection) return;
    let active = true;
    const url = activeQuery
      ? `/api/proxy/catalog/search?q=${encodeURIComponent(activeQuery)}&media_type=movie&page=${moviePage}&limit=${SECTION_LIMIT}`
      : `/api/proxy/catalog/discover?media_type=movie&category=${category}&page=${moviePage}&limit=${SECTION_LIMIT}`;
    apiFetch<PaginatedResponse<SearchResult>>(url)
      .then((data) => {
        if (active) setMovieData(data);
      })
      .catch(() => {
        if (active) setMovieData(emptyPage());
      })
      .finally(() => {
        if (active) setLoadingMovie(false);
      });
    return () => {
      active = false;
    };
  }, [showMoviesSection, activeQuery, category, moviePage]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = queryInput.trim();
    setError(null);
    setNotice(null);
    if (showTvSection) setLoadingTv(true);
    if (showMoviesSection) setLoadingMovie(true);
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  }

  function clearSearch() {
    setQueryInput("");
    setError(null);
    setNotice(null);
    if (showTvSection) setLoadingTv(true);
    if (showMoviesSection) setLoadingMovie(true);
    router.push("/search");
  }

  function updateItemLocalId(media: string, tmdbId: number, localId: number) {
    if (media === "movie") {
      setMovieData((prev) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.tmdb_id === tmdbId ? { ...x, local_id: localId } : x
        ),
      }));
    } else {
      setTvData((prev) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.tmdb_id === tmdbId ? { ...x, local_id: localId } : x
        ),
      }));
    }
  }

  async function importInPlace(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    setImportingKey(key);
    setError(null);
    setNotice(null);
    try {
      const endpoint =
        item.media_type === "movie"
          ? `/api/proxy/catalog/movies/${item.tmdb_id}/import`
          : `/api/proxy/catalog/shows/${item.tmdb_id}/import`;
      const imported = await apiFetch<{ id: number }>(endpoint, { method: "POST" });
      updateItemLocalId(item.media_type, item.tmdb_id, imported.id);
      setNotice(`Imported "${item.title}" to your library.`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to import titles from TMDB."
            : err.message
          : "Import failed"
      );
    } finally {
      setImportingKey(null);
    }
  }

  async function markMovieWatched(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    setMarkingKey(key);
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
      updateItemLocalId("movie", item.tmdb_id, localId);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setNotice(`Marked "${item.title}" as watched.`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark movies as watched."
            : err.message
          : "Failed to mark movie as watched"
      );
    } finally {
      setMarkingKey(null);
    }
  }

  async function confirmMarkShowAllWatched() {
    if (!confirmShow) return;
    const item = confirmShow;
    const key = `${item.media_type}-${item.tmdb_id}`;
    setConfirmBusy(true);
    setMarkingKey(key);
    setError(null);
    setNotice(null);
    try {
      let localId = item.local_id;
      if (!localId) {
        const imported = await apiFetch<{ id: number }>(
          `/api/proxy/catalog/shows/${item.tmdb_id}/import`,
          { method: "POST" }
        );
        localId = imported.id;
      }
      await apiFetch(`/api/proxy/tracking/shows/${localId}/watch`, { method: "POST" });
      updateItemLocalId("tv", item.tmdb_id, localId);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setNotice(`Marked all aired episodes of "${item.title}" as watched.`);
      setConfirmShow(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark shows as watched."
            : err.message
          : "Failed to mark show as watched"
      );
      setConfirmShow(null);
    } finally {
      setConfirmBusy(false);
      setMarkingKey(null);
    }
  }

  async function toggleWatchlist(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    setWatchlistBusyKey(key);
    setError(null);
    setNotice(null);
    try {
      const { localId, watchlistId } = await toggleDiscoverWatchlistItem(item);
      const patch = (prev: PaginatedResponse<SearchResult>) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.tmdb_id === item.tmdb_id ? { ...x, local_id: localId, watchlist_id: watchlistId } : x
        ),
      });
      if (item.media_type === "movie") setMovieData(patch);
      else setTvData(patch);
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
      setWatchlistBusyKey(null);
    }
  }

  const categoryLabel = category === "trending" ? "Trending" : "Popular";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Discover Movies &amp; Shows</h1>
        <p className="text-sm text-slate-400">
          Browse trending and popular titles or search TMDB to import and track.
        </p>
      </div>

      <form onSubmit={onSearch} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search Breaking Bad, Dune, Game of Thrones..."
            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-9 text-base text-white outline-none focus:border-indigo-500 sm:text-sm"
          />
          {queryInput && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              title="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <select
          value={mediaType}
          onChange={(e) => {
            const nextType = e.target.value as "multi" | "tv" | "movie";
            setTvPage(1);
            setMoviePage(1);
            if (nextType !== "movie") setLoadingTv(true);
            if (nextType !== "tv") setLoadingMovie(true);
            setMediaType(nextType);
          }}
          className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-base text-white outline-none focus:border-indigo-500 sm:text-sm"
        >
          <option value="multi">All (Movies &amp; Shows)</option>
          <option value="tv">TV Shows</option>
          <option value="movie">Movies</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
        >
          Search
        </button>
      </form>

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Flame className="h-5 w-5 shrink-0 text-amber-400" />
          <span className="break-words text-sm font-medium text-slate-300">
            {isSearchMode
              ? `Search results for "${activeQuery}"`
              : `Showing ${category.toLowerCase()} titles`}
          </span>
        </div>

        {isSearchMode ? (
          <button
            onClick={clearSearch}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Back to {category}
          </button>
        ) : (
          <div className="flex gap-2">
            {(["trending", "popular"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setTvPage(1);
                  setMoviePage(1);
                  if (showTvSection) setLoadingTv(true);
                  if (showMoviesSection) setLoadingMovie(true);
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
        )}
      </div>

      <div className="space-y-10">
        {showTvSection && (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Tv className="h-5 w-5 text-indigo-400" />
                <h2 className="text-lg font-semibold text-white">
                  {isSearchMode ? "TV Shows" : `${categoryLabel} TV Shows`}
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                {tvData.total.toLocaleString()} titles
              </span>
            </div>
            {loadingTv ? (
              <div className="text-sm text-slate-400">Loading TV shows...</div>
            ) : tvData.items.length === 0 ? (
              <p className="text-sm text-slate-400">No TV shows found.</p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tvData.items.map((item) => {
                    const key = `${item.media_type}-${item.tmdb_id}`;
                    return (
                      <DiscoverCard
                        key={key}
                        item={item}
                        showTypeBadge
                        importing={importingKey === key}
                        marking={markingKey === key}
                        watched={watchedKeys.has(key)}
                        watchlistBusy={watchlistBusyKey === key}
                        onImport={importInPlace}
                        onMarkShortcut={(it) => setConfirmShow(it)}
                        onToggleWatchlist={toggleWatchlist}
                      />
                    );
                  })}
                </div>
                <Pagination
                  page={tvData.page}
                  pages={tvData.pages}
                  total={tvData.total}
                  limit={tvData.limit}
                  onPageChange={(p) => {
                    setLoadingTv(true);
                    setTvPage(p);
                  }}
                />
              </>
            )}
          </section>
        )}

        {showMoviesSection && (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Film className="h-5 w-5 text-cyan-400" />
                <h2 className="text-lg font-semibold text-white">
                  {isSearchMode ? "Movies" : `${categoryLabel} Movies`}
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                {movieData.total.toLocaleString()} titles
              </span>
            </div>
            {loadingMovie ? (
              <div className="text-sm text-slate-400">Loading movies...</div>
            ) : movieData.items.length === 0 ? (
              <p className="text-sm text-slate-400">No movies found.</p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {movieData.items.map((item) => {
                    const key = `${item.media_type}-${item.tmdb_id}`;
                    return (
                      <DiscoverCard
                        key={key}
                        item={item}
                        showTypeBadge
                        importing={importingKey === key}
                        marking={markingKey === key}
                        watched={watchedKeys.has(key)}
                        watchlistBusy={watchlistBusyKey === key}
                        onImport={importInPlace}
                        onMarkShortcut={markMovieWatched}
                        onToggleWatchlist={toggleWatchlist}
                      />
                    );
                  })}
                </div>
                <Pagination
                  page={movieData.page}
                  pages={movieData.pages}
                  total={movieData.total}
                  limit={movieData.limit}
                  onPageChange={(p) => {
                    setLoadingMovie(true);
                    setMoviePage(p);
                  }}
                />
              </>
            )}
          </section>
        )}
      </div>

      <ConfirmDialog
        open={confirmShow !== null}
        title="Mark all episodes as watched?"
        description={
          confirmShow
            ? `This will import "${confirmShow.title}" (if needed) and mark all aired episodes as watched.`
            : ""
        }
        confirmLabel="Mark All Watched"
        loading={confirmBusy}
        onConfirm={confirmMarkShowAllWatched}
        onCancel={() => setConfirmShow(null)}
      />
    </div>
  );
}

function SearchPageWithParams() {
  const searchParams = useSearchParams();
  const urlQuery = (searchParams.get("q") || "").trim();
  return <SearchContent key={urlQuery} urlQuery={urlQuery} />;
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-slate-400">Loading Discover...</div>}>
      <SearchPageWithParams />
    </Suspense>
  );
}
