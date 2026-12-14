"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Film,
  Flame,
  Search as SearchIcon,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tv,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DiscoverCard } from "@/components/DiscoverCard";
import { Pagination } from "@/components/Pagination";
import {
  apiFetch,
  apiFetchCached,
  ApiError,
  CatalogGenres,
  PaginatedResponse,
  SearchResult,
  toggleDiscoverWatchlistItem,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

const SECTION_LIMIT = 9;

const COUNTRY_OPTIONS = [
  { code: "IN", label: "India" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "KR", label: "South Korea" },
  { code: "JP", label: "Japan" },
  { code: "FR", label: "France" },
  { code: "ES", label: "Spain" },
  { code: "DE", label: "Germany" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
];

const THEME_OPTIONS = [
  { value: "holiday", label: "Holiday" },
  { value: "christmas", label: "Christmas" },
  { value: "halloween", label: "Halloween" },
  { value: "independence day", label: "Independence Day" },
  { value: "patriotic", label: "Patriotic" },
  { value: "superhero", label: "Superhero" },
  { value: "time travel", label: "Time Travel" },
  { value: "true crime", label: "True Crime" },
  { value: "heist", label: "Heist" },
  { value: "zombie", label: "Zombie" },
];

const QUICK_CATEGORY_CHIPS = [
  "Upcoming movies",
  "Horror movies",
  "Holiday movies",
  "Independence Day movies India",
  "Korean thriller shows",
  "Hindi comedy movies",
  "Sci-Fi",
];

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
  const { user } = useAuth();

  const [queryInput, setQueryInput] = useState(urlQuery);
  const [mediaType, setMediaType] = useState<"multi" | "tv" | "movie">("multi");
  const [category, setCategory] = useState<"trending" | "popular" | "top_rated" | "upcoming">(
    "trending"
  );
  const [genres, setGenres] = useState<CatalogGenres>({ movie: [], tv: [] });
  const [selectedGenre, setSelectedGenre] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedTheme, setSelectedTheme] = useState("");
  const [selectedSort, setSelectedSort] = useState<
    "" | "popular" | "top_rated" | "newest" | "soonest"
  >("");
  const [parentSafeOnly, setParentSafeOnly] = useState(false);
  const [mySubscriptionsOnly, setMySubscriptionsOnly] = useState(false);

  const [tvPage, setTvPage] = useState(1);
  const [moviePage, setMoviePage] = useState(1);
  const [upcomingPage, setUpcomingPage] = useState(1);
  const [tvData, setTvData] = useState<PaginatedResponse<SearchResult>>(emptyPage);
  const [movieData, setMovieData] = useState<PaginatedResponse<SearchResult>>(emptyPage);
  const [upcomingData, setUpcomingData] = useState<PaginatedResponse<SearchResult>>(emptyPage);
  const [loadingTv, setLoadingTv] = useState(true);
  const [loadingMovie, setLoadingMovie] = useState(true);
  const [loadingUpcoming, setLoadingUpcoming] = useState(true);

  const marking = useBusySet<string>();
  const watchlistBusy = useBusySet<string>();
  const [watchedKeys, setWatchedKeys] = useState<Set<string>>(new Set());
  const [confirmShow, setConfirmShow] = useState<SearchResult | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeQuery = urlQuery || null;
  const showTvSection = mediaType !== "movie";
  const showMoviesSection = mediaType !== "tv";
  const isSearchMode = activeQuery !== null;
  const hasBrowseFilters = Boolean(
    selectedGenre ||
      selectedCountry ||
      selectedTheme ||
      selectedSort ||
      parentSafeOnly ||
      mySubscriptionsOnly
  );

  useEffect(() => {
    let active = true;
    apiFetchCached<CatalogGenres>("/api/proxy/catalog/genres", 600_000)
      .then((data) => {
        if (active) setGenres(data);
      })
      .catch(() => {
        // Keep empty list if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  function buildDiscoverUrl(type: "tv" | "movie", pageNum: number) {
    const params = new URLSearchParams({
      media_type: type,
      category,
      page: String(pageNum),
      limit: String(SECTION_LIMIT),
    });
    if (selectedGenre) params.set("genre", selectedGenre);
    if (selectedCountry) params.set("country", selectedCountry);
    if (selectedTheme) params.set("theme", selectedTheme);
    if (selectedSort) params.set("sort", selectedSort);
    if (parentSafeOnly) params.set("parent_safe", "true");
    if (mySubscriptionsOnly) params.set("my_subscriptions", "true");
    return `/api/proxy/catalog/discover?${params.toString()}`;
  }

  useEffect(() => {
    if (!showTvSection) return;
    let active = true;
    const url = activeQuery
      ? `/api/proxy/catalog/search?q=${encodeURIComponent(activeQuery)}&media_type=tv&page=${tvPage}&limit=${SECTION_LIMIT}`
      : buildDiscoverUrl("tv", tvPage);
    apiFetchCached<PaginatedResponse<SearchResult>>(url, 60_000)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    showTvSection,
    activeQuery,
    category,
    tvPage,
    selectedGenre,
    selectedCountry,
    selectedTheme,
    selectedSort,
    parentSafeOnly,
    mySubscriptionsOnly,
  ]);

  useEffect(() => {
    if (!showMoviesSection) return;
    let active = true;
    const url = activeQuery
      ? `/api/proxy/catalog/search?q=${encodeURIComponent(activeQuery)}&media_type=movie&page=${moviePage}&limit=${SECTION_LIMIT}`
      : buildDiscoverUrl("movie", moviePage);
    apiFetchCached<PaginatedResponse<SearchResult>>(url, 60_000)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    showMoviesSection,
    activeQuery,
    category,
    moviePage,
    selectedGenre,
    selectedCountry,
    selectedTheme,
    selectedSort,
    parentSafeOnly,
    mySubscriptionsOnly,
  ]);

  const showDedicatedUpcoming = !isSearchMode && category !== "upcoming";

  useEffect(() => {
    if (!showDedicatedUpcoming) return;
    let active = true;
    const params = new URLSearchParams({
      media_type: mediaType === "multi" ? "all" : mediaType,
      category: "upcoming",
      page: String(upcomingPage),
      limit: String(SECTION_LIMIT),
    });
    if (selectedGenre) params.set("genre", selectedGenre);
    if (selectedCountry) params.set("country", selectedCountry);
    if (selectedTheme) params.set("theme", selectedTheme);
    if (selectedSort === "soonest") params.set("sort", "soonest");
    if (parentSafeOnly) params.set("parent_safe", "true");
    if (mySubscriptionsOnly) params.set("my_subscriptions", "true");

    apiFetchCached<PaginatedResponse<SearchResult>>(
      `/api/proxy/catalog/discover?${params.toString()}`,
      60_000
    )
      .then((data) => {
        if (active) setUpcomingData(data);
      })
      .catch(() => {
        if (active) setUpcomingData(emptyPage());
      })
      .finally(() => {
        if (active) setLoadingUpcoming(false);
      });
    return () => {
      active = false;
    };
  }, [
    showDedicatedUpcoming,
    mediaType,
    upcomingPage,
    selectedGenre,
    selectedCountry,
    selectedTheme,
    selectedSort,
    parentSafeOnly,
    mySubscriptionsOnly,
  ]);

  function resetBrowsePagesAndLoading() {
    setTvPage(1);
    setMoviePage(1);
    setUpcomingPage(1);
    if (showTvSection) setLoadingTv(true);
    if (showMoviesSection) setLoadingMovie(true);
    setLoadingUpcoming(true);
  }

  function clearBrowseFilters() {
    setSelectedGenre("");
    setSelectedCountry("");
    setSelectedTheme("");
    setSelectedSort("");
    setParentSafeOnly(false);
    setMySubscriptionsOnly(false);
    resetBrowsePagesAndLoading();
  }

  function runQuickSearch(chipQuery: string) {
    setQueryInput(chipQuery);
    setError(null);
    setNotice(null);
    resetBrowsePagesAndLoading();
    router.push(`/search?q=${encodeURIComponent(chipQuery)}`);
  }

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

  function updateItemWatchedState(media: string, tmdbId: number, localId: number) {
    const patch = (prev: PaginatedResponse<SearchResult>) => ({
      ...prev,
      items: prev.items.map((x) => {
        if (x.media_type !== media || x.tmdb_id !== tmdbId) return x;
        if (media === "movie") {
          return {
            ...x,
            local_id: localId,
            watchlist_id: null,
            watched: true,
            plays: (x.plays ?? 0) + 1,
            progress_percent: 100,
            watch_status: "completed",
          };
        }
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
    });
    if (media === "movie") {
      setMovieData(patch);
    } else {
      setTvData(patch);
    }
    setUpcomingData(patch);
  }

  async function markMovieWatched(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    const alreadyWatched = Boolean(watchedKeys.has(key) || item.watched || (item.plays ?? 0) > 0);
    marking.add(key);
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
      updateItemWatchedState("movie", item.tmdb_id, localId);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setNotice(
        alreadyWatched
          ? `Logged rewatch for "${item.title}".`
          : `Marked "${item.title}" as watched.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark movies as watched."
            : err.message
          : "Failed to mark movie as watched"
      );
    } finally {
      marking.remove(key);
    }
  }

  async function confirmMarkShowAllWatched() {
    if (!confirmShow) return;
    const item = confirmShow;
    const key = `${item.media_type}-${item.tmdb_id}`;
    const isCompleted = Boolean(
      watchedKeys.has(key) ||
        item.watched ||
        item.watch_status === "completed" ||
        (item.progress_percent ?? 0) >= 100
    );
    setConfirmBusy(true);
    marking.add(key);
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
      await apiFetch(`/api/proxy/tracking/shows/${localId}/watch`, {
        method: "POST",
        body: isCompleted ? JSON.stringify({ rewatch: true }) : undefined,
      });
      updateItemWatchedState("tv", item.tmdb_id, localId);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setNotice(
        isCompleted
          ? `Logged full rewatch of "${item.title}".`
          : `Marked all aired episodes of "${item.title}" as watched.`
      );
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
      marking.remove(key);
    }
  }

  async function toggleWatchlist(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    watchlistBusy.add(key);
    setError(null);
    setNotice(null);
    try {
      const { localId, watchlistId } = await toggleDiscoverWatchlistItem(item);
      const patch = (prev: PaginatedResponse<SearchResult>) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.media_type === item.media_type && x.tmdb_id === item.tmdb_id
            ? { ...x, local_id: localId, watchlist_id: watchlistId }
            : x
        ),
      });
      if (item.media_type === "movie") setMovieData(patch);
      else setTvData(patch);
      setUpcomingData(patch);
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
      watchlistBusy.remove(key);
    }
  }

  const genreOptions = (() => {
    const rawList =
      mediaType === "movie"
        ? genres.movie
        : mediaType === "tv"
          ? genres.tv
          : [...genres.movie, ...genres.tv];
    const seen = new Set<string>();
    const names: string[] = [];
    for (const g of rawList) {
      if (!seen.has(g.name)) {
        seen.add(g.name);
        names.push(g.name);
      }
    }
    return names.sort((a, b) => a.localeCompare(b));
  })();

  const categoryLabel = hasBrowseFilters
    ? "Filtered"
    : category === "trending"
      ? "Trending"
      : category === "top_rated"
        ? "Top Rated"
        : category === "upcoming"
          ? "Upcoming"
          : "Popular";

  const activeFilterSummary = [
    selectedGenre,
    selectedCountry ? COUNTRY_OPTIONS.find((c) => c.code === selectedCountry)?.label : "",
    selectedTheme ? THEME_OPTIONS.find((t) => t.value === selectedTheme)?.label : "",
    selectedSort ? selectedSort.replace("_", " ") : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const hideEmptyTvInSearch =
    isSearchMode &&
    mediaType === "multi" &&
    !loadingTv &&
    !loadingMovie &&
    tvData.total === 0 &&
    movieData.total > 0;
  const hideEmptyMoviesInSearch =
    isSearchMode &&
    mediaType === "multi" &&
    !loadingTv &&
    !loadingMovie &&
    movieData.total === 0 &&
    tvData.total > 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Discover Movies &amp; Shows</h1>
        <p className="text-sm text-slate-400">
          Search by title or category (like holiday movies, horror, or Indian cinema), or filter TMDB below.
        </p>
      </div>

      <div className="space-y-3">
        <form onSubmit={onSearch} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search Breaking Bad, horror movies, holiday, independence day movies india..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-9 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-sm"
            />
            {queryInput && (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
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
            className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-sm"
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

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            Try:
          </span>
          {QUICK_CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => runQuickSearch(chip)}
              className={`rounded-full border px-2.5 py-1 text-xs transition ${
                activeQuery?.toLowerCase() === chip.toLowerCase()
                  ? "border-indigo-500 bg-indigo-600/20 text-indigo-200"
                  : "border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:text-slate-100"
              }`}
            >
              {chip}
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

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Flame className="h-5 w-5 shrink-0 text-amber-400" />
            <span className="break-words text-sm font-medium text-slate-300">
              {isSearchMode
                ? `Search results for "${activeQuery}"`
                : hasBrowseFilters
                  ? `Discover filters: ${activeFilterSummary}`
                  : `Showing ${category.replace("_", " ")} titles`}
            </span>
          </div>

          {isSearchMode ? (
            <button
              onClick={clearSearch}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Back to browse
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "trending", label: "Trending" },
                  { id: "popular", label: "Popular" },
                  { id: "top_rated", label: "Top Rated" },
                  { id: "upcoming", label: "Upcoming" },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    resetBrowsePagesAndLoading();
                    setCategory(cat.id);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    category === cat.id && !selectedSort
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {!isSearchMode && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
              Filters
            </span>

            <select
              aria-label="Filter by genre"
              value={selectedGenre}
              onChange={(e) => {
                resetBrowsePagesAndLoading();
                setSelectedGenre(e.target.value);
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
            >
              <option value="">All Genres</option>
              {genreOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by country"
              value={selectedCountry}
              onChange={(e) => {
                resetBrowsePagesAndLoading();
                setSelectedCountry(e.target.value);
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
            >
              <option value="">All Countries</option>
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by theme"
              value={selectedTheme}
              onChange={(e) => {
                resetBrowsePagesAndLoading();
                setSelectedTheme(e.target.value);
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
            >
              <option value="">All Themes</option>
              {THEME_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

              <select
                aria-label="Sort discover results"
                value={selectedSort}
                onChange={(e) => {
                  resetBrowsePagesAndLoading();
                  setSelectedSort(
                    e.target.value as "" | "popular" | "top_rated" | "newest" | "soonest"
                  );
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="">Default Order</option>
                <option value="popular">Most Popular</option>
                <option value="top_rated">Highest Rated</option>
                <option value="newest">Newest Releases</option>
                <option value="soonest">Release Date (Soonest)</option>
              </select>

            <button
              type="button"
              onClick={() => {
                resetBrowsePagesAndLoading();
                setParentSafeOnly((v) => !v);
              }}
              aria-pressed={parentSafeOnly}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                parentSafeOnly
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Parent-Safe Only
            </button>

            {user && (user.streaming_subscriptions?.length ?? 0) > 0 ? (
              <button
                type="button"
                onClick={() => {
                  resetBrowsePagesAndLoading();
                  setMySubscriptionsOnly((v) => !v);
                }}
                aria-pressed={mySubscriptionsOnly}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  mySubscriptionsOnly
                    ? "border-indigo-500/60 bg-indigo-500/20 text-indigo-200"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                My Subscriptions ({user.streaming_subscriptions?.length})
              </button>
            ) : user ? (
              <Link
                href="/settings/subscriptions"
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:border-indigo-500/50 hover:text-indigo-300"
              >
                + Add Subscriptions
              </Link>
            ) : null}

            {hasBrowseFilters && (
              <button
                type="button"
                onClick={clearBrowseFilters}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700 hover:text-slate-100"
              >
                <X className="h-3 w-3" />
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>

      <div className="space-y-10">
        {showDedicatedUpcoming && (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-amber-400" />
                <h2 className="text-lg font-semibold text-slate-100">
                  Upcoming Movies &amp; Shows
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                {upcomingData.total.toLocaleString()} upcoming
              </span>
            </div>
            {loadingUpcoming ? (
              <div className="text-sm text-slate-400">Loading upcoming releases...</div>
            ) : upcomingData.items.length === 0 ? (
              <p className="text-sm text-slate-400">
                No upcoming releases matched these filters.
              </p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {upcomingData.items.map((item) => {
                    const key = `${item.media_type}-${item.tmdb_id}`;
                    return (
                      <DiscoverCard
                        key={`upcoming-${key}`}
                        item={item}
                        showTypeBadge
                        showReleaseDate
                        marking={marking.has(key)}
                        watched={watchedKeys.has(key)}
                        watchlistBusy={watchlistBusy.has(key)}
                        onToggleWatchlist={toggleWatchlist}
                      />
                    );
                  })}
                </div>
                <Pagination
                  page={upcomingData.page}
                  pages={upcomingData.pages}
                  total={upcomingData.total}
                  limit={upcomingData.limit}
                  onPageChange={(p) => {
                    setLoadingUpcoming(true);
                    setUpcomingPage(p);
                  }}
                />
              </>
            )}
          </section>
        )}

        {showTvSection && !hideEmptyTvInSearch && (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Tv className="h-5 w-5 text-indigo-400" />
                <h2 className="text-lg font-semibold text-slate-100">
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
                        showReleaseDate={category === "upcoming"}
                        marking={marking.has(key)}
                        watched={watchedKeys.has(key)}
                        watchlistBusy={watchlistBusy.has(key)}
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

        {showMoviesSection && !hideEmptyMoviesInSearch && (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Film className="h-5 w-5 text-cyan-400" />
                <h2 className="text-lg font-semibold text-slate-100">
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
                        showReleaseDate={category === "upcoming"}
                        marking={marking.has(key)}
                        watched={watchedKeys.has(key)}
                        watchlistBusy={watchlistBusy.has(key)}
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
        title={
          confirmShow &&
          (watchedKeys.has(`${confirmShow.media_type}-${confirmShow.tmdb_id}`) ||
            confirmShow.watched ||
            confirmShow.watch_status === "completed" ||
            (confirmShow.progress_percent ?? 0) >= 100)
            ? "Log full show rewatch?"
            : "Mark all episodes as watched?"
        }
        description={
          confirmShow
            ? watchedKeys.has(`${confirmShow.media_type}-${confirmShow.tmdb_id}`) ||
              confirmShow.watched ||
              confirmShow.watch_status === "completed" ||
              (confirmShow.progress_percent ?? 0) >= 100
              ? `This will log another watch for every aired episode of "${confirmShow.title}".`
              : `This will import "${confirmShow.title}" (if needed) and mark all aired episodes as watched.`
            : ""
        }
        confirmLabel={
          confirmShow &&
          (watchedKeys.has(`${confirmShow.media_type}-${confirmShow.tmdb_id}`) ||
            confirmShow.watched ||
            confirmShow.watch_status === "completed" ||
            (confirmShow.progress_percent ?? 0) >= 100)
            ? "Log Rewatch"
            : "Mark All Watched"
        }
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
