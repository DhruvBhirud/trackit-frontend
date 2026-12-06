"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Download, Search as SearchIcon } from "lucide-react";
import { apiFetch, ApiError, SearchResult, tmdbImageUrl } from "@/lib/api/client";

export default function SearchPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [mediaType, setMediaType] = useState<"multi" | "tv" | "movie">("multi");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<SearchResult[]>(
        `/api/proxy/catalog/search?q=${encodeURIComponent(query.trim())}&media_type=${mediaType}`
      );
      setResults(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  async function openOrImport(item: SearchResult) {
    if (item.local_id) {
      router.push(item.media_type === "movie" ? `/movies/${item.local_id}` : `/shows/${item.local_id}`);
      return;
    }
    setImportingId(item.tmdb_id);
    setError(null);
    try {
      const endpoint =
        item.media_type === "movie"
          ? `/api/proxy/catalog/movies/${item.tmdb_id}/import`
          : `/api/proxy/catalog/shows/${item.tmdb_id}/import`;
      const imported = await apiFetch<{ id: number }>(endpoint, { method: "POST" });
      router.push(item.media_type === "movie" ? `/movies/${imported.id}` : `/shows/${imported.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to import titles from TMDB."
            : err.message
          : "Import failed"
      );
    } finally {
      setImportingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Discover Movies &amp; Shows</h1>
        <p className="text-sm text-slate-400">
          Search TMDB catalog and import titles to track episodes, watchlists, and ratings.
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
            className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={mediaType}
          onChange={(e) => setMediaType(e.target.value as "multi" | "tv" | "movie")}
          className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
        >
          <option value="multi">All</option>
          <option value="tv">TV Shows</option>
          <option value="movie">Movies</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((item) => {
          const poster = tmdbImageUrl(item.poster_path, "w342");
          return (
            <div
              key={`${item.media_type}-${item.tmdb_id}`}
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
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                      {item.media_type === "tv" ? "Show" : "Movie"}
                    </span>
                    {item.year && <span className="text-xs text-slate-400">{item.year}</span>}
                  </div>
                  <h2 className="mt-1 truncate text-sm font-semibold text-white">{item.title}</h2>
                  <p className="mt-1 line-clamp-3 text-xs text-slate-400">{item.overview}</p>
                </div>

                <button
                  onClick={() => openOrImport(item)}
                  disabled={importingId === item.tmdb_id}
                  className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {importingId === item.tmdb_id
                    ? "Importing..."
                    : item.local_id
                    ? "View Details"
                    : "Import & Track"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
