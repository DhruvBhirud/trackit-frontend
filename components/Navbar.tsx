"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ArchiveRestore,
  ArrowRight,
  BarChart3,
  Bell,
  Bookmark,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ExternalLink,
  Film,
  History,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Search,
  Settings,
  Sun,
  Tv,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import {
  apiFetch,
  ApiError,
  CommunityNotification,
  FollowStatus,
  NotificationPage,
  PaginatedResponse,
  SearchResult,
  titleDetailHref,
  tmdbImageUrl,
  toggleDiscoverWatchlistItem,
  UnreadCounts,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";
import { useAuth } from "./AuthProvider";
import { ConfirmDialog } from "./ConfirmDialog";
import { FollowButton } from "./FollowButton";
import { ThemeMode, useTheme } from "./ThemeProvider";

const primaryNavItems = [
  { href: "/dashboard", label: "My Shows", icon: LayoutDashboard },
  { href: "/movies", label: "Movies", icon: Film },
  { href: "/search", label: "Discover", icon: Search },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/community", label: "Community", icon: Users },
];

const moreNavItems = [
  { href: "/lists", label: "Custom Lists", icon: ListOrdered },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/history", label: "Watch History", icon: History },
  { href: "/stats", label: "Watch Stats", icon: BarChart3 },
  { href: "/settings/backup", label: "Backup & Restore", icon: ArchiveRestore },
  { href: "/settings/api-apps", label: "API Apps", icon: KeyRound },
  { href: "/settings/tmdb", label: "TMDB API Key", icon: Settings },
  { href: "/settings/subscriptions", label: "Subscriptions", icon: Tv },
  { href: "/settings/notifications", label: "Notification Settings", icon: Bell },
  { href: "/settings/appearance", label: "Theme & Appearance", icon: Palette },
  { href: "/activate", label: "Activate Device", icon: Tv },
];

const themeChoices: { mode: ThemeMode; label: string; icon: typeof Moon }[] = [
  { mode: "dark", label: "Dark", icon: Moon },
  { mode: "light", label: "Light", icon: Sun },
  { mode: "system", label: "Auto", icon: Monitor },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { themeMode, setThemeMode } = useTheme();

  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [totalResults, setTotalResults] = useState(0);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const marking = useBusySet<string>();
  const watchlistBusy = useBusySet<string>();
  const [watchedKeys, setWatchedKeys] = useState<Set<string>>(new Set());
  const [confirmShow, setConfirmShow] = useState<SearchResult | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<CommunityNotification[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const notifBusy = useBusySet<string>();

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const moreContainerRef = useRef<HTMLDivElement | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const lastUnreadPollRef = useRef<{ userId: number | null; at: number }>({
    userId: null,
    at: 0,
  });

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

  // Poll unread notification/request counts when signed in (throttled across navigations)
  useEffect(() => {
    if (!user) {
      lastUnreadPollRef.current = { userId: null, at: 0 };
      return;
    }
    const now = Date.now();
    const sameUser = lastUnreadPollRef.current.userId === user.id;
    if (sameUser && now - lastUnreadPollRef.current.at < 30_000) {
      return;
    }
    lastUnreadPollRef.current = { userId: user.id, at: now };
    let active = true;
    apiFetch<UnreadCounts>("/api/proxy/community/notifications/unread-count")
      .then((res) => {
        if (!active) return;
        setUnreadCount(res.unread_count);
        setPendingRequestsCount(res.pending_requests_count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, pathname]);

  // Fetch notifications when bell popover is opened
  useEffect(() => {
    if (!user || !notifOpen) return;
    let active = true;
    apiFetch<NotificationPage>("/api/proxy/community/notifications?page=1&limit=10")
      .then((res) => {
        if (!active) return;
        setNotifs(res.items);
        setUnreadCount(res.unread_count);
        setPendingRequestsCount(res.pending_requests_count);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingNotifs(false);
      });
    return () => {
      active = false;
    };
  }, [user, notifOpen]);

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    if (!dropdownOpen && !moreOpen && !notifOpen) return;
    function onMouseDown(e: MouseEvent) {
      if (confirmShow) return;
      const target = e.target as Node;
      if (
        dropdownOpen &&
        searchContainerRef.current &&
        !searchContainerRef.current.contains(target)
      ) {
        setDropdownOpen(false);
      }
      if (
        moreOpen &&
        moreContainerRef.current &&
        !moreContainerRef.current.contains(target)
      ) {
        setMoreOpen(false);
      }
      if (
        notifOpen &&
        notifContainerRef.current &&
        !notifContainerRef.current.contains(target)
      ) {
        setNotifOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !confirmShow) {
        setDropdownOpen(false);
        setMoreOpen(false);
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dropdownOpen, moreOpen, notifOpen, confirmShow]);

  async function markAllNotificationsRead() {
    try {
      const counts = await apiFetch<UnreadCounts>("/api/proxy/community/notifications/read", {
        method: "POST",
      });
      setUnreadCount(counts.unread_count);
      setPendingRequestsCount(counts.pending_requests_count);
      setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore
    }
  }

  async function acceptNotifRequest(username: string) {
    notifBusy.add(username);
    try {
      await apiFetch<FollowStatus>(
        `/api/proxy/community/follow-requests/${encodeURIComponent(username)}/accept`,
        { method: "POST" }
      );
      const refreshed = await apiFetch<NotificationPage>(
        "/api/proxy/community/notifications?page=1&limit=10"
      );
      setNotifs(refreshed.items);
      setUnreadCount(refreshed.unread_count);
      setPendingRequestsCount(refreshed.pending_requests_count);
    } finally {
      notifBusy.remove(username);
    }
  }

  async function declineNotifRequest(username: string) {
    notifBusy.add(username);
    try {
      await apiFetch(
        `/api/proxy/community/follow-requests/${encodeURIComponent(username)}/decline`,
        { method: "POST" }
      );
      const refreshed = await apiFetch<NotificationPage>(
        "/api/proxy/community/notifications?page=1&limit=10"
      );
      setNotifs(refreshed.items);
      setUnreadCount(refreshed.unread_count);
      setPendingRequestsCount(refreshed.pending_requests_count);
    } finally {
      notifBusy.remove(username);
    }
  }

  async function toggleNotifFollow(username: string, currentlyFollowing: boolean) {
    notifBusy.add(username);
    try {
      const res = await apiFetch<FollowStatus>(
        `/api/proxy/community/users/${encodeURIComponent(username)}/follow`,
        { method: currentlyFollowing ? "DELETE" : "POST" }
      );
      setNotifs((prev) =>
        prev.map((n) =>
          n.actor && n.actor.username === username
            ? {
                ...n,
                actor: {
                  ...n.actor,
                  is_following: res.following,
                  follow_requested: res.requested,
                  followers_count: res.followers_count,
                  following_count: res.following_count,
                },
              }
            : n
        )
      );
    } finally {
      notifBusy.remove(username);
    }
  }

  function onSubmitSearch(e: FormEvent) {
    e.preventDefault();
    setDropdownOpen(true);
    setActionNotice(null);
    void runInlineSearch(searchQuery);
  }

  function updateWatchedResult(mediaType: string, tmdbId: number, localId: number, isShow: boolean) {
    setResults((prev) =>
      prev.map((x) => {
        if (x.media_type !== mediaType || x.tmdb_id !== tmdbId) return x;
        if (isShow) {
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
        }
        return {
          ...x,
          local_id: localId,
          watchlist_id: null,
          watched: true,
          plays: (x.plays ?? 0) + 1,
          progress_percent: 100,
          watch_status: "completed",
        };
      })
    );
  }

  async function markMovieWatched(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    const alreadyWatched = Boolean(watchedKeys.has(key) || item.watched || (item.plays ?? 0) > 0);
    marking.add(key);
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
      updateWatchedResult("movie", item.tmdb_id, localId, false);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setActionNotice(
        alreadyWatched
          ? `Logged rewatch for "${item.title}".`
          : `Marked "${item.title}" as watched.`
      );
    } catch (err) {
      setSearchError(
        err instanceof ApiError
          ? err.status === 401
            ? "Please sign in to mark movies as watched."
            : err.message
          : "Failed to mark movie watched"
      );
    } finally {
      marking.remove(key);
    }
  }

  async function confirmMarkShowWatched() {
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
      await apiFetch(`/api/proxy/tracking/shows/${localId}/watch`, {
        method: "POST",
        body: isCompleted ? JSON.stringify({ rewatch: true }) : undefined,
      });
      updateWatchedResult("tv", item.tmdb_id, localId, true);
      setWatchedKeys((prev) => new Set(prev).add(key));
      setActionNotice(
        isCompleted
          ? `Logged full rewatch of "${item.title}".`
          : `Marked all aired episodes of "${item.title}" as watched.`
      );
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
      marking.remove(key);
    }
  }

  async function toggleSearchWatchlist(item: SearchResult) {
    const key = `${item.media_type}-${item.tmdb_id}`;
    watchlistBusy.add(key);
    setSearchError(null);
    setActionNotice(null);
    try {
      const { localId, watchlistId } = await toggleDiscoverWatchlistItem(item);
      setResults((prev) =>
        prev.map((x) =>
          x.media_type === item.media_type && x.tmdb_id === item.tmdb_id
            ? { ...x, local_id: localId, watchlist_id: watchlistId }
            : x
        )
      );
      setActionNotice(
        watchlistId
          ? `Added "${item.title}" to your watchlist.`
          : `Removed "${item.title}" from your watchlist.`
      );
    } catch (err) {
      setSearchError(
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

  const discoverHref = searchQuery.trim()
    ? `/search?q=${encodeURIComponent(searchQuery.trim())}`
    : "/search";

  const isMoreActive =
    moreNavItems.some(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) || (user ? pathname === `/u/${user.username}` : false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2.5 gap-y-2.5 px-3.5 py-2.5 sm:flex-nowrap sm:gap-x-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-3 xl:gap-4">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-bold tracking-tight text-slate-100 sm:text-lg"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
                <Tv className="h-4 w-4" />
              </span>
              <span>
                Track<span className="text-indigo-400">IT</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1">
              {primaryNavItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition xl:px-2.5 xl:text-[13px] ${
                      active
                        ? "bg-indigo-500/15 text-indigo-300"
                        : "text-slate-300 hover:bg-slate-800/70 hover:text-slate-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}

              <Link
                href="/stats"
                className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition xl:flex ${
                  pathname === "/stats"
                    ? "bg-indigo-500/15 text-indigo-300"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-slate-100"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                Stats
              </Link>

              <div ref={moreContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMoreOpen((prev) => !prev)}
                  className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition xl:px-2.5 xl:text-[13px] ${
                    moreOpen || isMoreActive
                      ? "bg-indigo-500/15 text-indigo-300"
                      : "text-slate-300 hover:bg-slate-800/70 hover:text-slate-100"
                  }`}
                >
                  <span>More</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                </button>

                {moreOpen && (
                  <div className="absolute left-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl">
                    {user && (
                      <Link
                        href={`/u/${user.username}`}
                        onClick={() => setMoreOpen(false)}
                        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
                          pathname === `/u/${user.username}`
                            ? "bg-indigo-500/15 text-indigo-300"
                            : "text-slate-200 hover:bg-slate-800"
                        }`}
                      >
                        <UserIcon className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                        My Public Profile
                      </Link>
                    )}
                    {moreNavItems.map((item) => {
                      const Icon = item.icon;
                      const active =
                        pathname === item.href || pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMoreOpen(false)}
                          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
                            item.href === "/stats" ? "xl:hidden " : ""
                          }${
                            active
                              ? "bg-indigo-500/15 text-indigo-300"
                              : "text-slate-200 hover:bg-slate-800"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {item.label}
                        </Link>
                      );
                    })}
                    <div className="mt-1.5 border-t border-slate-800 pt-1.5">
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Theme
                      </p>
                      <div className="grid grid-cols-3 gap-1 px-1 pb-0.5">
                        {themeChoices.map((choice) => {
                          const Icon = choice.icon;
                          const selected = themeMode === choice.mode;
                          return (
                            <button
                              key={choice.mode}
                              type="button"
                              onClick={() => setThemeMode(choice.mode)}
                              className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                                selected
                                  ? "bg-indigo-600 text-white"
                                  : "text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                              }`}
                            >
                              <Icon className="h-3 w-3 shrink-0" />
                              <span>{choice.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Universal Search Bar + Inline Results Card */}
          <div
            ref={searchContainerRef}
            className="relative order-last w-full sm:order-none sm:ml-auto sm:w-auto"
          >
            <form onSubmit={onSubmitSearch} className="flex w-full items-stretch">
              <div className="relative flex-1 sm:flex-initial">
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
                  placeholder="Search titles or categories..."
                  className="w-full rounded-l-lg border border-r-0 border-slate-700 bg-slate-900 py-1.5 pl-8 pr-7 text-base text-slate-100 placeholder-slate-400 outline-none focus:border-indigo-500 sm:w-44 sm:pl-7 sm:pr-6 sm:text-xs md:w-52 lg:w-32 xl:w-44"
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
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-100"
                    title="Clear"
                  >
                    <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-r-lg border border-indigo-600 bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 sm:px-2.5"
                title="Search movies & shows"
              >
                <Search className="h-3.5 w-3.5 shrink-0" />
              </button>
            </form>

            {dropdownOpen && (
              <div className="absolute inset-x-0 top-full z-50 mt-2 flex max-h-[68vh] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl sm:inset-x-auto sm:right-0 sm:w-[23rem] md:w-[28rem] lg:w-[30rem]">
                <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5 sm:px-4">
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
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                    title="Close"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {(searchError || actionNotice) && (
                  <div className="border-b border-slate-800 px-3.5 py-2 text-xs sm:px-4">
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
                      const poster = tmdbImageUrl(item.poster_path, "w185");
                      const isMovie = item.media_type === "movie";
                      const moviePlays = isMovie
                        ? Math.max(item.plays ?? 0, watchedKeys.has(key) ? 1 : 0)
                        : 0;
                      const showPct = !isMovie
                        ? Math.max(0, Math.min(100, watchedKeys.has(key) ? 100 : (item.progress_percent ?? 0)))
                        : 0;
                      const isCompleted = isMovie
                        ? Boolean(watchedKeys.has(key) || item.watched || moviePlays > 0)
                        : Boolean(
                            watchedKeys.has(key) ||
                              item.watched ||
                              item.watch_status === "completed" ||
                              showPct >= 100
                          );
                      const showStarted = !isMovie && (isCompleted || (item.episodes_watched ?? 0) > 0 || showPct > 0);
                      const detailHref = titleDetailHref(
                        isMovie ? "movie" : "tv",
                        item.local_id,
                        item.tmdb_id
                      );

                      return (
                        <div
                          key={key}
                          className="flex items-start gap-3 px-3.5 py-2.5 hover:bg-slate-800/40 sm:items-center sm:px-4 sm:py-3"
                        >
                          <Link
                            href={detailHref}
                            onClick={() => setDropdownOpen(false)}
                            className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-slate-800"
                          >
                            {poster ? (
                              <Image
                                src={poster}
                                alt={item.title}
                                fill
                                className="object-cover"
                                sizes="40px"
                              />
                            ) : null}
                          </Link>

                          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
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
                                    {Math.round(showPct)}%
                                  </span>
                                )}
                              </div>
                              <Link
                                href={detailHref}
                                onClick={() => setDropdownOpen(false)}
                                className="mt-0.5 block truncate text-xs font-semibold text-slate-100 hover:text-indigo-300"
                              >
                                {item.title}
                              </Link>
                              {showStarted && (
                                <div className="mt-1 flex items-center gap-2">
                                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                                    <div
                                      className={`h-full rounded-full ${
                                        isCompleted ? "bg-emerald-500" : "bg-indigo-500"
                                      }`}
                                      style={{ width: `${Math.max(5, showPct)}%` }}
                                    />
                                  </div>
                                  {(item.aired_episodes ?? 0) > 0 && (
                                    <span className="shrink-0 text-[10px] text-slate-400">
                                      {isCompleted ? item.aired_episodes : (item.episodes_watched ?? 0)}/{item.aired_episodes}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <Link
                                href={detailHref}
                                onClick={() => setDropdownOpen(false)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                              >
                                <ExternalLink className="h-3 w-3" />
                                View
                              </Link>

                              <button
                                type="button"
                                onClick={() => toggleSearchWatchlist(item)}
                                disabled={marking.has(key) || watchlistBusy.has(key)}
                                title={
                                  item.watchlist_id
                                    ? "Remove from watchlist"
                                    : "Add to watchlist"
                                }
                                className={`inline-flex items-center rounded-md border px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                                  item.watchlist_id
                                    ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
                                }`}
                              >
                                <Bookmark
                                  className={`h-3 w-3 ${
                                    item.watchlist_id ? "fill-cyan-300" : ""
                                  }`}
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  item.media_type === "movie"
                                    ? markMovieWatched(item)
                                    : setConfirmShow(item)
                                }
                                disabled={marking.has(key)}
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                                  isCompleted
                                    ? "border border-emerald-500/40 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30"
                                    : "bg-emerald-600 text-white hover:bg-emerald-500"
                                }`}
                              >
                                {isCompleted ? (
                                  <>
                                    <RotateCcw className="h-3 w-3" />
                                    {marking.has(key) ? "..." : "Rewatch"}
                                  </>
                                ) : item.media_type === "movie" ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    {marking.has(key) ? "..." : "Watch"}
                                  </>
                                ) : (
                                  <>
                                    <CheckCheck className="h-3 w-3" />
                                    {marking.has(key) ? "..." : "Mark All"}
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Card Footer: Open in Discover Page */}
                <div className="border-t border-slate-800 bg-slate-950/90 px-3.5 py-2.5 sm:px-4">
                  <Link
                    href={discoverHref}
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center justify-between gap-2 text-xs font-semibold text-indigo-400 transition hover:text-indigo-300"
                  >
                    <span className="truncate">
                      {searchQuery.trim()
                        ? `Open "${searchQuery.trim()}" in Discover page`
                        : "Open Discover page"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {loading ? (
              <div className="h-8 w-20 animate-pulse rounded-lg bg-slate-800" />
            ) : user ? (
              <div className="flex shrink-0 items-center gap-2">
                {/* Notifications Bell */}
                <div ref={notifContainerRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      if (!notifOpen) setLoadingNotifs(true);
                      setNotifOpen((prev) => !prev);
                    }}
                    title="Notifications & follow requests"
                    className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                  >
                    <Bell className="h-4 w-4" />
                    {(unreadCount > 0 || pendingRequestsCount > 0) && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-500 px-1 text-[10px] font-bold text-white">
                        {Math.min(99, Math.max(unreadCount, pendingRequestsCount))}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="fixed inset-x-3 top-14 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
                      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
                        <span className="text-xs font-semibold text-slate-100">Notifications</span>
                        <div className="flex items-center gap-2">
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllNotificationsRead}
                              className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                            >
                              Mark all read
                            </button>
                          )}
                          <Link
                            href="/settings/notifications"
                            onClick={() => setNotifOpen(false)}
                            title="Notification settings"
                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                          >
                            <Settings className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setNotifOpen(false)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 divide-y divide-slate-800/80 overflow-y-auto">
                        {loadingNotifs ? (
                          <div className="p-5 text-center text-xs text-slate-400">
                            Loading notifications...
                          </div>
                        ) : notifs.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-400">
                            No notifications yet.
                          </div>
                        ) : (
                          notifs.map((n) => {
                            if (n.type === "episode_aired" || n.type === "movie_released") {
                              const isEpisode = n.type === "episode_aired";
                              const poster = tmdbImageUrl(
                                isEpisode ? n.show?.poster_path : n.movie?.poster_path,
                                "w92"
                              );
                              const href = isEpisode && n.show
                                ? `/shows/${n.show.id}`
                                : n.movie
                                  ? `/movies/${n.movie.id}`
                                  : "/calendar";
                              const epCode = n.episode
                                ? `S${String(n.episode.season_number).padStart(2, "0")}E${String(n.episode.episode_number).padStart(2, "0")}`
                                : "";
                              return (
                                <Link
                                  key={n.id}
                                  href={href}
                                  onClick={() => setNotifOpen(false)}
                                  className={`flex items-start gap-3 px-4 py-3 transition hover:bg-slate-800/50 ${
                                    n.is_read ? "" : "bg-indigo-500/5"
                                  }`}
                                >
                                  <div className="relative h-12 w-8 shrink-0 overflow-hidden rounded bg-slate-800">
                                    {poster ? (
                                      <Image
                                        src={poster}
                                        alt=""
                                        fill
                                        className="object-cover"
                                        sizes="32px"
                                      />
                                    ) : (
                                      <div className="flex h-full items-center justify-center text-slate-500">
                                        {isEpisode ? (
                                          <Tv className="h-3.5 w-3.5" />
                                        ) : (
                                          <Film className="h-3.5 w-3.5" />
                                        )}
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1 text-xs leading-relaxed text-slate-300">
                                    <p className="font-semibold text-slate-100">
                                      {isEpisode
                                        ? `${n.show?.name ?? "Show"} · ${epCode}`
                                        : n.movie?.title ?? "Watchlisted Movie"}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-400">
                                      {isEpisode
                                        ? `New episode${n.episode?.name ? `: ${n.episode.name}` : " aired"}`
                                        : "Released from your Watchlist"}
                                    </p>
                                  </div>
                                  {!n.is_read && (
                                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-400" />
                                  )}
                                </Link>
                              );
                            }

                            const actor = n.actor;
                            const actorName = actor
                              ? actor.display_name || actor.username
                              : "Someone";
                            const busy = actor ? notifBusy.has(actor.username) : false;

                            return (
                              <div
                                key={n.id}
                                className={`space-y-2 px-4 py-3 ${
                                  n.is_read ? "" : "bg-indigo-500/5"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 text-xs leading-relaxed text-slate-300">
                                    {actor ? (
                                      <Link
                                        href={`/u/${actor.username}`}
                                        onClick={() => setNotifOpen(false)}
                                        className="font-semibold text-slate-100 hover:text-indigo-300"
                                      >
                                        {actorName}
                                      </Link>
                                    ) : (
                                      <span className="font-semibold text-slate-100">Member</span>
                                    )}{" "}
                                    {n.type === "follow_request"
                                      ? "requested to follow you."
                                      : n.type === "follow_request_accepted"
                                      ? "accepted your follow request."
                                      : "started following you."}
                                  </div>
                                  {!n.is_read && (
                                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-400" />
                                  )}
                                </div>

                                {actor && n.type === "follow_request" && actor.incoming_request_pending && (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => acceptNotifRequest(actor.username)}
                                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => declineNotifRequest(actor.username)}
                                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                )}

                                {actor &&
                                  (n.type === "new_follower" ||
                                    n.type === "follow_request_accepted") && (
                                    <div>
                                      <FollowButton
                                        isFollowing={actor.is_following}
                                        followRequested={actor.follow_requested}
                                        followsYou={actor.follows_you}
                                        busy={busy}
                                        compact
                                        onClick={() =>
                                          toggleNotifFollow(
                                            actor.username,
                                            actor.is_following || actor.follow_requested
                                          )
                                        }
                                      />
                                    </div>
                                  )}
                              </div>
                            );
                          })
                        )}
                      </div>

                      <div className="border-t border-slate-800 bg-slate-950/90 px-4 py-2.5">
                        <Link
                          href="/community?tab=notifications"
                          onClick={() => setNotifOpen(false)}
                          className="flex items-center justify-between text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                        >
                          <span>All notifications &amp; requests</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href={`/u/${user.username}`}
                  className="hidden max-w-[110px] truncate whitespace-nowrap text-xs text-slate-300 hover:text-indigo-300 xl:inline"
                >
                  @{user.username}
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 sm:px-3"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <Link
                  href="/login"
                  className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-slate-300 transition hover:text-slate-100 sm:px-2.5"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 sm:px-3"
                >
                  <Film className="h-3.5 w-3.5 shrink-0" />
                  Get started
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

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
            ? confirmShow.watched ||
              confirmShow.watch_status === "completed" ||
              (confirmShow.progress_percent ?? 0) >= 100 ||
              watchedKeys.has(`${confirmShow.media_type}-${confirmShow.tmdb_id}`)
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
        onConfirm={confirmMarkShowWatched}
        onCancel={() => setConfirmShow(null)}
      />
    </>
  );
}
