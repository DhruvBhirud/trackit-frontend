"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ArchiveRestore,
  ArrowRight,
  BarChart3,
  Bookmark,
  Check,
  CheckCheck,
  Download,
  ExternalLink,
  Film,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Search,
  Tv,
  X,
} from "lucide-react";
import {
  apiFetch,
  ApiError,
  PaginatedResponse,
  SearchResult,
  tmdbImageUrl,
} from "@/lib/api/client";
import { useAuth } from "./AuthProvider";
import { ConfirmDialog } from "./ConfirmDialog";

const navItems = [
  { href: "/dashboard", label: "My Shows", icon: LayoutDashboard },
  { href: "/movies", label: "Movies", icon: Film },
  { href: "/search", label: "Discover", icon: Search },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/settings/backup", label: "Backup", icon: ArchiveRestore },
  { href: "/settings/api-apps", label: "API Apps", icon: KeyRound },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [totalResults, setTotalResults] = useState(0);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [markingKey, setMarkingKey] = useState<string | null>(null);
  const [watchedKeys, setWatchedKeys] = useState<Set<string>>(new Set());
  const [confirmShow, setConfirmShow] = useState<SearchResult | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  async function runInlineSearch(q: string) {
    const trimmed = q.trim();
    if (!trimmed) {
      setResults([]);
      setTotalResults(0);
      setSearchError(null);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const data = await apiFetch<PaginatedResponse<SearchResult>>(
        `/api/proxy/catalog/search?q=${encodeURIComponent(trimmed)}&media_type=multi&page=1&limit=8`
      );
      setResults(data.items);
      setTotalResults(data.total);
    } catch (err) {
      setSearchError(err instanceof ApiError ? err.message : "Search failed");
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  // Debounced live search when typing >= 2 chars
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!dropdownOpen || trimmed.length < 2) return;
    const timer = setTimeout(() => {
      void runInlineSearch(trimmed);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, dropdownOpen]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!dropdownOpen) return;
    function onMouseDown(e: MouseEvent) {
      if (confirmShow) return;
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !confirmShow) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dropdownOpen, confirmShow]);

  function onSubmitSearch(e: FormEvent) {
    e.preventDefault();
    setDropdownOpen(true);
    setActionNotice(null);
    void runInlineSearch(searchQuery);
  }

  function updateLocalId(mediaType: string, tmdbId: number, localId: number) {
    setResults((prev) =>
      prev.map((x) =>
        x.media_type === mediaType && x.tmdb_id === tmdbId ? { ...x, local_id: localId } : x
      )
    );
  }

  async function importInPlace(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    setImportingKey(key);
    setSearchError(null);
    setActionNotice(null);
    try {
      const endpoint =
        item.media_type === "movie"
          ? `/api/proxy/catalog/movies/${item.tmdb_id}/import`
          : `/api/proxy/catalog/shows/${item.tmdb_id}/import`;
      const imported = await apiFetch<{ id: number }>(endpoint, { method: "POST" });
      updateLocalId(item.media_type, item.tmdb_id, imported.id);
      setActionNotice(`Imported "${item.title}" to your library.`);
    } catch (err) {
      setSearchError(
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
    setSearchError(null);
    setActionNotice(null);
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
      updateLocalId("movie", item.tmdb_id, localId);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setActionNotice(`Marked "${item.title}" as watched.`);
    } catch (err) {
      setSearchError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark movies as watched."
            : err.message
          : "Failed to mark movie watched"
      );
    } finally {
      setMarkingKey(null);
    }
  }

  async function confirmMarkShowWatched() {
    if (!confirmShow) return;
    const item = confirmShow;
    const key = `${item.media_type}-${item.tmdb_id}`;
    setConfirmBusy(true);
    setMarkingKey(key);
    setSearchError(null);
    setActionNotice(null);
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
      updateLocalId("tv", item.tmdb_id, localId);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setActionNotice(`Marked all aired episodes of "${item.title}" as watched.`);
      setConfirmShow(null);
    } catch (err) {
      setSearchError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark shows as watched."
            : err.message
          : "Failed to mark show watched"
      );
      setConfirmShow(null);
    } finally {
      setConfirmBusy(false);
      setMarkingKey(null);
    }
  }

  const discoverHref = searchQuery.trim()
    ? `/search?q=${encodeURIComponent(searchQuery.trim())}`
    : "/search";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 whitespace-nowrap text-lg font-bold tracking-tight text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
                <Tv className="h-4 w-4" />
              </span>
              <span>
                Track<span className="text-indigo-400">IT</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${
                      active
                        ? "bg-indigo-500/15 text-indigo-300"
                        : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Universal Search Bar + Inline Results Card */}
            <div ref={searchContainerRef} className="relative">
              <form onSubmit={onSubmitSearch} className="flex items-center">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => {
                      if (searchQuery.trim() || results.length > 0) {
                        setDropdownOpen(true);
                      }
                    }}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim().length >= 2) {
                        setDropdownOpen(true);
                      }
                    }}
                    placeholder="Search shows & movies..."
                    className="w-32 rounded-l-lg border border-r-0 border-slate-700 bg-slate-900 py-1.5 pl-8 pr-6 text-xs text-white placeholder-slate-400 outline-none focus:border-indigo-500 sm:w-40 xl:w-48"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setResults([]);
                        setTotalResults(0);
                        setSearchError(null);
                        setActionNotice(null);
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      title="Clear"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-r-lg border border-indigo-600 bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                  title="Search movies & shows"
                >
                  <Search className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xl:inline">Search</span>
                </button>
              </form>

              {dropdownOpen && (
                <div className="fixed inset-x-4 top-16 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[30rem]">
                  <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
                    <span className="text-xs font-semibold text-slate-300">
                      {searching
                        ? "Searching TMDB..."
                        : searchQuery.trim()
                        ? `Results (${totalResults.toLocaleString()})`
                        : "Type to search movies & shows"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDropdownOpen(false)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                      title="Close"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {(searchError || actionNotice) && (
                    <div className="border-b border-slate-800 px-4 py-2 text-xs">
                      {searchError && <p className="text-rose-300">{searchError}</p>}
                      {actionNotice && <p className="text-emerald-300">{actionNotice}</p>}
                    </div>
                  )}

                  <div className="flex-1 divide-y divide-slate-800/80 overflow-y-auto">
                    {searching && results.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">Searching...</div>
                    ) : results.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        {searchQuery.trim()
                          ? `No matches found for "${searchQuery.trim()}".`
                          : "Enter a movie or TV show title and press Search."}
                      </div>
                    ) : (
                      results.map((item) => {
                        const key = `${item.media_type}-${item.tmdb_id}`;
                        const poster = tmdbImageUrl(item.poster_path, "w342");
                        const watched = watchedKeys.has(key);
                        const detailHref = item.local_id
                          ? item.media_type === "movie"
                            ? `/movies/${item.local_id}`
                            : `/shows/${item.local_id}`
                          : null;

                        return (
                          <div
                            key={key}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-slate-800/40"
                          >
                            <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-slate-800">
                              {poster ? (
                                <Image
                                  src={poster}
                                  alt={item.title}
                                  fill
                                  className="object-cover"
                                  sizes="40px"
                                />
                              ) : null}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                    item.media_type === "tv"
                                      ? "bg-indigo-500/15 text-indigo-300"
                                      : "bg-cyan-500/15 text-cyan-300"
                                  }`}
                                >
                                  {item.media_type === "tv" ? "Show" : "Movie"}
                                </span>
                                {item.year && (
                                  <span className="text-[11px] text-slate-400">{item.year}</span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-xs font-semibold text-white">
                                {item.title}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {detailHref ? (
                                <Link
                                  href={detailHref}
                                  onClick={() => setDropdownOpen(false)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  View
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => importInPlace(item)}
                                  disabled={importingKey === key || markingKey === key}
                                  className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
                                >
                                  <Download className="h-3 w-3" />
                                  {importingKey === key ? "..." : "Import"}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  item.media_type === "movie"
                                    ? markMovieWatched(item)
                                    : setConfirmShow(item)
                                }
                                disabled={importingKey === key || markingKey === key}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                                  watched
                                    ? "border border-emerald-500/40 bg-emerald-600/20 text-emerald-300"
                                    : "bg-emerald-600 text-white hover:bg-emerald-500"
                                }`}
                              >
                                {item.media_type === "movie" ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    {markingKey === key ? "..." : watched ? "Watched" : "Watch"}
                                  </>
                                ) : (
                                  <>
                                    <CheckCheck className="h-3 w-3" />
                                    {markingKey === key ? "..." : watched ? "All" : "Mark All"}
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Card Footer: Open in Discover Page */}
                  <div className="border-t border-slate-800 bg-slate-950/90 px-4 py-2.5">
                    <Link
                      href={discoverHref}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center justify-between text-xs font-semibold text-indigo-400 transition hover:text-indigo-300"
                    >
                      <span>
                        {searchQuery.trim()
                          ? `Open "${searchQuery.trim()}" in Discover page`
                          : "Open Discover page"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {loading ? (
              <div className="h-8 w-20 animate-pulse rounded-lg bg-slate-800" />
            ) : user ? (
              <div className="flex shrink-0 items-center gap-2.5">
                <span className="hidden whitespace-nowrap text-xs text-slate-300 xl:inline">
                  @{user.username}
                </span>
                <button
                  onClick={handleLogout}
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/login"
                  className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
                >
                  <Film className="h-3.5 w-3.5 shrink-0" />
                  Get started
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Tablet / Mobile nav */}
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-800/70 px-4 py-2 lg:hidden">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-indigo-500/15 text-indigo-300"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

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
        onConfirm={confirmMarkShowWatched}
        onCancel={() => setConfirmShow(null)}
      />
    </>
  );
}
