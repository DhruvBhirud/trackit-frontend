"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Download, Film, Flame, Search as SearchIcon, Tv, X } from "lucide-react";
import { Pagination } from "@/components/Pagination";
import {
  apiFetch,
  ApiError,
  PaginatedResponse,
  SearchResult,
  tmdbImageUrl,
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

export default function SearchPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"multi" | "tv" | "movie">("multi");
  const [category, setCategory] = useState<"trending" | "popular">("trending");

  const [tvPage, setTvPage] = useState(1);
  const [moviePage, setMoviePage] = useState(1);
  const [tvData, setTvData] = useState<PaginatedResponse<SearchResult>>(emptyPage);
  const [movieData, setMovieData] = useState<PaginatedResponse<SearchResult>>(emptyPage);
  const [loadingTv, setLoadingTv] = useState(true);
  const [loadingMovie, setLoadingMovie] = useState(true);

  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    const trimmed = query.trim();
    setError(null);
    setTvPage(1);
    setMoviePage(1);
    if (showTvSection) setLoadingTv(true);
    if (showMoviesSection) setLoadingMovie(true);
    setActiveQuery(trimmed || null);
  }

  function clearSearch() {
    setQuery("");
    setError(null);
    setTvPage(1);
    setMoviePage(1);
    if (showTvSection) setLoadingTv(true);
    if (showMoviesSection) setLoadingMovie(true);
    setActiveQuery(null);
  }

  async function openOrImport(item: SearchResult) {
    if (item.local_id) {
      router.push(
        item.media_type === "movie" ? `/movies/${item.local_id}` : `/shows/${item.local_id}`
      );
      return;
    }
    const key = `${item.media_type}-${item.tmdb_id}`;
    setImportingKey(key);
    setError(null);
    try {
      const endpoint =
        item.media_type === "movie"
          ? `/api/proxy/catalog/movies/${item.tmdb_id}/import`
          : `/api/proxy/catalog/shows/${item.tmdb_id}/import`;
      const imported = await apiFetch<{ id: number }>(endpoint, { method: "POST" });
      router.push(
        item.media_type === "movie" ? `/movies/${imported.id}` : `/shows/${imported.id}`
      );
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

  const categoryLabel = category === "trending" ? "Trending" : "Popular";

  function renderCard(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    const poster = tmdbImageUrl(item.poster_path, "w342");
    return (
      <div
        key={key}
        className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
      >
        <div className="relative h-32 w-22 shrink-0 overflow-hidden rounded-xl bg-slate-800">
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
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  item.media_type === "tv"
                    ? "bg-indigo-500/15 text-indigo-300"
                    : "bg-cyan-500/15 text-cyan-300"
                }`}
              >
                {item.media_type === "tv" ? "Show" : "Movie"}
              </span>
              {item.year && <span className="text-xs text-slate-400">{item.year}</span>}
            </div>
            <h3 className="mt-1 truncate text-sm font-semibold text-white">{item.title}</h3>
            <p className="mt-1 line-clamp-3 text-xs text-slate-400">{item.overview}</p>
          </div>

          <button
            onClick={() => openOrImport(item)}
            disabled={importingKey === key}
            className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {importingKey === key
              ? "Importing..."
              : item.local_id
              ? "View Details"
              : "Import & Track"}
          </button>
        </div>
      </div>
    );
  }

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
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Breaking Bad, Dune, Game of Thrones..."
            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-9 text-sm text-white outline-none focus:border-indigo-500"
          />
          {query && (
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
          className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flame className="h-5 w-5 text-amber-400" />
          <span className="text-sm font-medium text-slate-300">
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
                  {tvData.items.map(renderCard)}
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
                  {movieData.items.map(renderCard)}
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
    </div>
  );
}
