"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import {
  Activity,
  Bell,
  Bookmark,
  CheckCircle2,
  Film,
  RefreshCw,
  Search,
  Settings,
  Tv,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FollowButton } from "@/components/FollowButton";
import { Pagination } from "@/components/Pagination";
import { UserFollowCard } from "@/components/UserFollowCard";
import {
  apiFetch,
  ApiError,
  CommunityFeedItem,
  CommunityNotification,
  CommunityUserSummary,
  FollowStatus,
  NotificationPage,
  PaginatedResponse,
  ReleaseSyncResult,
  RemoveFollowerResponse,
  tmdbImageUrl,
  UnreadCounts,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

const PAGE_LIMIT = 18;

function emptyPage<T>(): PaginatedResponse<T> {
  return {
    items: [],
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  };
}

function formatActivityTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CommunityContent({ initialTab }: { initialTab: string | null }) {
  const { user, loading: authLoading } = useAuth();

  const [tab, setTab] = useState<"feed" | "people" | "notifications">(() =>
    initialTab === "notifications" ? "notifications" : "people"
  );
  const [userInitiatedTab, setUserInitiatedTab] = useState(initialTab !== null);

  const [peopleFilter, setPeopleFilter] = useState<"all" | "following" | "followers">("all");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [peoplePage, setPeoplePage] = useState(1);
  const [usersData, setUsersData] = useState<PaginatedResponse<CommunityUserSummary>>(emptyPage);
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [feedPage, setFeedPage] = useState(1);
  const [feedData, setFeedData] = useState<PaginatedResponse<CommunityFeedItem>>(emptyPage);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const [requestsData, setRequestsData] = useState<PaginatedResponse<CommunityUserSummary>>(
    emptyPage
  );
  const [notifPage, setNotifPage] = useState(1);
  const [notifs, setNotifs] = useState<CommunityNotification[]>([]);
  const [notifTotal, setNotifTotal] = useState(0);
  const [notifPages, setNotifPages] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);

  const followBusy = useBusySet<string>();
  const [confirmRemoveFollower, setConfirmRemoveFollower] =
    useState<CommunityUserSummary | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveTab = !userInitiatedTab && user ? "feed" : tab;

  useEffect(() => {
    if (authLoading || !user) return;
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
  }, [authLoading, user]);

  useEffect(() => {
    if (authLoading || effectiveTab !== "people") return;
    let active = true;
    const params = new URLSearchParams({
      filter: peopleFilter,
      page: String(peoplePage),
      limit: String(PAGE_LIMIT),
    });
    if (activeSearch) params.set("q", activeSearch);
    apiFetch<PaginatedResponse<CommunityUserSummary>>(
      `/api/proxy/community/users?${params.toString()}`
    )
      .then((data) => {
        if (!active) return;
        setUsersData(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load members");
        setUsersData(emptyPage());
      })
      .finally(() => {
        if (active) setLoadingUsers(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, effectiveTab, peopleFilter, peoplePage, activeSearch]);

  useEffect(() => {
    if (authLoading || effectiveTab !== "feed" || !user) return;
    let active = true;
    apiFetch<PaginatedResponse<CommunityFeedItem>>(
      `/api/proxy/community/feed?page=${feedPage}&limit=${PAGE_LIMIT}`
    )
      .then((data) => {
        if (!active) return;
        setFeedData(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load following feed");
        setFeedData(emptyPage());
      })
      .finally(() => {
        if (active) setLoadingFeed(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, effectiveTab, user, feedPage]);

  useEffect(() => {
    if (authLoading || effectiveTab !== "notifications" || !user) return;
    let active = true;
    Promise.all([
      apiFetch<PaginatedResponse<CommunityUserSummary>>(
        "/api/proxy/community/follow-requests?page=1&limit=20"
      ),
      apiFetch<NotificationPage>(
        `/api/proxy/community/notifications?page=${notifPage}&limit=${PAGE_LIMIT}`
      ),
    ])
      .then(([reqRes, notifRes]) => {
        if (!active) return;
        setRequestsData(reqRes);
        setNotifs(notifRes.items);
        setNotifTotal(notifRes.total);
        setNotifPages(notifRes.pages);
        setUnreadCount(notifRes.unread_count);
        setPendingRequestsCount(notifRes.pending_requests_count);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load notifications");
      })
      .finally(() => {
        if (active) setLoadingNotifs(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, effectiveTab, user, notifPage]);

  function switchTab(next: "feed" | "people" | "notifications") {
    setUserInitiatedTab(true);
    setTab(next);
    if (next === "feed" && user) setLoadingFeed(true);
    if (next === "people") setLoadingUsers(true);
    if (next === "notifications" && user) setLoadingNotifs(true);
  }

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setLoadingUsers(true);
    setPeoplePage(1);
    setActiveSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setLoadingUsers(true);
    setPeoplePage(1);
    setActiveSearch("");
  }

  function patchSummaryFollow(
    item: CommunityUserSummary,
    res: FollowStatus
  ): CommunityUserSummary {
    return {
      ...item,
      is_following: res.following,
      follow_requested: res.requested,
      followers_count: res.followers_count,
      following_count: res.following_count,
    };
  }

  async function toggleFollow(profile: CommunityUserSummary) {
    if (!user) return;
    setError(null);
    followBusy.add(profile.username);
    try {
      const activeOrPending = profile.is_following || profile.follow_requested;
      const status = await apiFetch<FollowStatus>(
        `/api/proxy/community/users/${encodeURIComponent(profile.username)}/follow`,
        { method: activeOrPending ? "DELETE" : "POST" }
      );
      setUsersData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.username === profile.username ? patchSummaryFollow(item, status) : item
        ),
      }));
      setNotifs((prev) =>
        prev.map((n) =>
          n.actor && n.actor.username === profile.username
            ? { ...n, actor: patchSummaryFollow(n.actor, status) }
            : n
        )
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update follow status");
    } finally {
      followBusy.remove(profile.username);
    }
  }

  async function refreshNotificationsView() {
    const [reqRes, notifRes] = await Promise.all([
      apiFetch<PaginatedResponse<CommunityUserSummary>>(
        "/api/proxy/community/follow-requests?page=1&limit=20"
      ),
      apiFetch<NotificationPage>(
        `/api/proxy/community/notifications?page=${notifPage}&limit=${PAGE_LIMIT}`
      ),
    ]);
    setRequestsData(reqRes);
    setNotifs(notifRes.items);
    setNotifTotal(notifRes.total);
    setNotifPages(notifRes.pages);
    setUnreadCount(notifRes.unread_count);
    setPendingRequestsCount(notifRes.pending_requests_count);
  }

  async function acceptRequest(username: string) {
    setError(null);
    followBusy.add(username);
    try {
      await apiFetch<FollowStatus>(
        `/api/proxy/community/follow-requests/${encodeURIComponent(username)}/accept`,
        { method: "POST" }
      );
      await refreshNotificationsView();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to accept follow request");
    } finally {
      followBusy.remove(username);
    }
  }

  async function declineRequest(username: string) {
    setError(null);
    followBusy.add(username);
    try {
      await apiFetch(
        `/api/proxy/community/follow-requests/${encodeURIComponent(username)}/decline`,
        { method: "POST" }
      );
      await refreshNotificationsView();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to decline follow request");
    } finally {
      followBusy.remove(username);
    }
  }

  async function markAllRead() {
    const counts = await apiFetch<UnreadCounts>("/api/proxy/community/notifications/read", {
      method: "POST",
    });
    setUnreadCount(counts.unread_count);
    setPendingRequestsCount(counts.pending_requests_count);
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  async function syncReleasesNow() {
    setError(null);
    setLoadingNotifs(true);
    try {
      await apiFetch<ReleaseSyncResult>("/api/proxy/community/notifications/sync-releases", {
        method: "POST",
      });
      await refreshNotificationsView();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to check releases");
    } finally {
      setLoadingNotifs(false);
    }
  }

  async function executeRemoveFollower() {
    if (!confirmRemoveFollower) return;
    const target = confirmRemoveFollower;
    setError(null);
    setRemoveBusy(true);
    try {
      await apiFetch<RemoveFollowerResponse>(
        `/api/proxy/community/followers/${encodeURIComponent(target.username)}`,
        { method: "DELETE" }
      );
      setUsersData((prev) => ({
        ...prev,
        total: Math.max(0, prev.total - 1),
        items: prev.items.filter((item) => item.username !== target.username),
      }));
      setConfirmRemoveFollower(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to remove follower");
      setConfirmRemoveFollower(null);
    } finally {
      setRemoveBusy(false);
    }
  }

  const badgeTotal = Math.max(unreadCount, pendingRequestsCount);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Community</h1>
          <p className="text-sm text-slate-400">
            Follow friends, approve requests, and see their watched movies, shows, and watchlists.
          </p>
        </div>

        {user && (
          <Link
            href={`/u/${user.username}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 sm:w-auto"
          >
            <UserIcon className="h-4 w-4 text-indigo-400" />
            My Public Profile
          </Link>
        )}
      </div>

      {/* Main Tabs */}
      <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto border-b border-slate-800/80 pb-3">
        {user && (
          <button
            type="button"
            onClick={() => switchTab("feed")}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
              effectiveTab === "feed"
                ? "bg-indigo-600 text-white"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Activity className="h-4 w-4" />
            Following Activity
          </button>
        )}
        <button
          type="button"
          onClick={() => switchTab("people")}
          className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
            effectiveTab === "people"
              ? "bg-indigo-600 text-white"
              : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          Discover People
        </button>
        {user && (
          <button
            type="button"
            onClick={() => switchTab("notifications")}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
              effectiveTab === "notifications"
                ? "bg-indigo-600 text-white"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Bell className="h-4 w-4" />
            Notifications &amp; Requests
            {badgeTotal > 0 && (
              <span className="rounded-full bg-indigo-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {badgeTotal}
              </span>
            )}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {effectiveTab === "feed" && user ? (
        loadingFeed ? (
          <div className="py-10 text-center text-sm text-slate-400">
            Loading activity from people you follow...
          </div>
        ) : feedData.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center">
            <Users className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
            <p className="text-sm font-medium text-slate-100">Your following feed is quiet</p>
            <p className="mt-1 text-xs text-slate-400">
              Follow members to see the movies, episodes, and watchlist titles they add.
            </p>
            <button
              type="button"
              onClick={() => switchTab("people")}
              className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Find People to Follow
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
              {feedData.items.map((ev, idx) => {
                const isMovie = ev.movie !== null;
                const poster = tmdbImageUrl(
                  ev.movie?.poster_path || ev.show?.poster_path,
                  "w185"
                );
                const targetHref = ev.movie
                  ? `/movies/${ev.movie.id}`
                  : ev.show
                  ? `/shows/${ev.show.id}`
                  : "/dashboard";
                const titleText = ev.movie?.title || ev.show?.name || "Title";
                const actorName = ev.user.display_name || ev.user.username;
                const isWant =
                  ev.activity_type === "want_to_watch_movie" ||
                  ev.activity_type === "want_to_watch_show";

                return (
                  <div
                    key={`${ev.activity_type}-${ev.user.id}-${ev.timestamp}-${idx}`}
                    className="flex items-start gap-3 p-3.5 hover:bg-slate-800/30 sm:items-center sm:gap-4 sm:p-4"
                  >
                    <Link
                      href={targetHref}
                      className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-800"
                    >
                      {poster ? (
                        <Image
                          src={poster}
                          alt={titleText}
                          fill
                          className="object-cover"
                          sizes="44px"
                        />
                      ) : null}
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
                        <Link
                          href={`/u/${ev.user.username}`}
                          className="font-semibold text-slate-100 hover:text-indigo-300"
                        >
                          {actorName}
                        </Link>
                        <span className="text-slate-500">@{ev.user.username}</span>
                        <span>&middot;</span>
                        {isWant ? (
                          <span className="inline-flex items-center gap-1 text-cyan-300">
                            <Bookmark className="h-3 w-3" />
                            wants to watch
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            watched
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={targetHref}
                          className="truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                        >
                          {titleText}
                        </Link>
                        {ev.episode && (
                          <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[11px] font-medium text-indigo-300">
                            S{ev.episode.season_number}E{ev.episode.episode_number} &middot;{" "}
                            {ev.episode.name}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          {isMovie ? (
                            <Film className="h-3 w-3 text-cyan-400" />
                          ) : (
                            <Tv className="h-3 w-3 text-indigo-400" />
                          )}
                          {isMovie ? "Movie" : "Show"}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500">
                        {formatActivityTime(ev.timestamp)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              page={feedData.page}
              pages={feedData.pages}
              total={feedData.total}
              limit={feedData.limit}
              onPageChange={(p) => {
                setLoadingFeed(true);
                setFeedPage(p);
              }}
            />
          </div>
        )
      ) : effectiveTab === "notifications" && user ? (
        loadingNotifs ? (
          <div className="py-10 text-center text-sm text-slate-400">Loading notifications...</div>
        ) : (
          <div className="space-y-8">
            {requestsData.items.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-base font-semibold text-slate-100">
                  Pending Follow Requests ({requestsData.total})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {requestsData.items.map((member) => (
                    <UserFollowCard
                      key={member.id}
                      profile={member}
                      isSelf={false}
                      canFollow
                      busy={followBusy.has(member.username)}
                      onToggleFollow={toggleFollow}
                      onAcceptRequest={acceptRequest}
                      onDeclineRequest={declineRequest}
                    />
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-100">Notifications</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={syncReleasesNow}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
                    Check Releases
                  </button>
                  <Link
                    href="/settings/notifications"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-400" />
                    Settings
                  </Link>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-800"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>
              </div>

              {notifs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  No notifications yet.
                </div>
              ) : (
                <>
                  <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
                    {notifs.map((n) => {
                      if (n.type === "episode_aired" || n.type === "movie_released") {
                        const isEpisode = n.type === "episode_aired";
                        const poster = tmdbImageUrl(
                          isEpisode ? n.show?.poster_path : n.movie?.poster_path,
                          "w185"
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
                          <div
                            key={n.id}
                            className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                              n.is_read ? "" : "bg-indigo-500/5"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <Link
                                href={href}
                                className="relative h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-800"
                              >
                                {poster ? (
                                  <Image
                                    src={poster}
                                    alt=""
                                    fill
                                    className="object-cover"
                                    sizes="40px"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-slate-500">
                                    {isEpisode ? (
                                      <Tv className="h-4 w-4" />
                                    ) : (
                                      <Film className="h-4 w-4" />
                                    )}
                                  </div>
                                )}
                              </Link>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                      isEpisode
                                        ? "bg-indigo-500/20 text-indigo-300"
                                        : "bg-cyan-500/20 text-cyan-300"
                                    }`}
                                  >
                                    {isEpisode ? "New Episode" : "Movie Release"}
                                  </span>
                                  {n.release_date && (
                                    <span className="text-xs text-slate-400">
                                      {n.release_date}
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm text-slate-200">
                                  <Link
                                    href={href}
                                    className="font-semibold text-slate-100 hover:text-indigo-300"
                                  >
                                    {isEpisode
                                      ? `${n.show?.name ?? "Show"} ${epCode}`
                                      : n.movie?.title ?? "Movie"}
                                  </Link>{" "}
                                  {isEpisode
                                    ? n.episode?.name
                                      ? `— "${n.episode.name}" aired`
                                      : "aired a new episode."
                                    : "released on your Watchlist."}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {formatActivityTime(n.created_at)}
                                </p>
                              </div>
                            </div>

                            <Link
                              href={href}
                              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                            >
                              {isEpisode ? "Open Show" : "Open Movie"}
                            </Link>
                          </div>
                        );
                      }

                      const actor = n.actor;
                      const actorName = actor ? actor.display_name || actor.username : "Member";
                      const busy = actor ? followBusy.has(actor.username) : false;
                      return (
                        <div
                          key={n.id}
                          className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                            n.is_read ? "" : "bg-indigo-500/5"
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm text-slate-200">
                              {actor ? (
                                <Link
                                  href={`/u/${actor.username}`}
                                  className="font-semibold text-slate-100 hover:text-indigo-300"
                                >
                                  {actorName}{" "}
                                  <span className="font-normal text-slate-400">
                                    (@{actor.username})
                                  </span>
                                </Link>
                              ) : (
                                <span className="font-semibold text-slate-100">Member</span>
                              )}{" "}
                              {n.type === "follow_request"
                                ? "requested to follow your private profile."
                                : n.type === "follow_request_accepted"
                                ? "accepted your follow request."
                                : "started following you."}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatActivityTime(n.created_at)}
                            </p>
                          </div>

                          {actor && (
                            <div className="flex shrink-0 items-center gap-2">
                              {n.type === "follow_request" && actor.incoming_request_pending ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => acceptRequest(actor.username)}
                                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                                  >
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => declineRequest(actor.username)}
                                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                                  >
                                    Decline
                                  </button>
                                </>
                              ) : (
                                <FollowButton
                                  isFollowing={actor.is_following}
                                  followRequested={actor.follow_requested}
                                  followsYou={actor.follows_you}
                                  busy={busy}
                                  onClick={() => toggleFollow(actor)}
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <Pagination
                    page={notifPage}
                    pages={notifPages}
                    total={notifTotal}
                    limit={PAGE_LIMIT}
                    onPageChange={(p) => {
                      setLoadingNotifs(true);
                      setNotifPage(p);
                    }}
                  />
                </>
              )}
            </section>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <form onSubmit={onSearchSubmit} className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by @username or name..."
                className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pl-9 pr-8 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-xs"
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

            {user && (
              <div className="flex flex-wrap gap-1.5">
                {(["all", "following", "followers"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setLoadingUsers(true);
                      setPeoplePage(1);
                      setPeopleFilter(mode);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                      peopleFilter === mode
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {mode === "all" ? "All Members" : mode}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loadingUsers ? (
            <div className="py-10 text-center text-sm text-slate-400">Loading members...</div>
          ) : usersData.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
              No community members matched.
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {usersData.items.map((member) => (
                  <UserFollowCard
                    key={member.id}
                    profile={member}
                    isSelf={user?.username === member.username}
                    canFollow={Boolean(user)}
                    busy={followBusy.has(member.username)}
                    onToggleFollow={toggleFollow}
                    onAcceptRequest={acceptRequest}
                    onDeclineRequest={declineRequest}
                    onRemoveFollower={
                      peopleFilter === "followers"
                        ? (p) => setConfirmRemoveFollower(p)
                        : undefined
                    }
                  />
                ))}
              </div>

              <Pagination
                page={usersData.page}
                pages={usersData.pages}
                total={usersData.total}
                limit={usersData.limit}
                onPageChange={(p) => {
                  setLoadingUsers(true);
                  setPeoplePage(p);
                }}
              />
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmRemoveFollower !== null}
        title="Remove follower?"
        description={
          confirmRemoveFollower
            ? `@${confirmRemoveFollower.username} will be removed from your followers and will no longer see your private library or activity.`
            : ""
        }
        confirmLabel="Remove Follower"
        confirmTone="danger"
        loading={removeBusy}
        onConfirm={executeRemoveFollower}
        onCancel={() => setConfirmRemoveFollower(null)}
      />
    </div>
  );
}

function CommunityWithParams() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  return <CommunityContent key={initialTab || "default"} initialTab={initialTab} />;
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-slate-400">Loading Community...</div>}>
      <CommunityWithParams />
    </Suspense>
  );
}
