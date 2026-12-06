"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  Activity,
  Bookmark,
  CheckCircle2,
  Film,
  Search,
  Tv,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Pagination } from "@/components/Pagination";
import { UserFollowCard } from "@/components/UserFollowCard";
import {
  apiFetch,
  ApiError,
  CommunityFeedItem,
  CommunityUserSummary,
  FollowStatus,
  PaginatedResponse,
  tmdbImageUrl,
} from "@/lib/api/client";

const PAGE_LIMIT = 18;

function emptyUsersPage(): PaginatedResponse<CommunityUserSummary> {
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

function emptyFeedPage(): PaginatedResponse<CommunityFeedItem> {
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

export default function CommunityPage() {
  const { user, loading: authLoading } = useAuth();

  const [tab, setTab] = useState<"feed" | "people">("people");
  const [userInitiatedTab, setUserInitiatedTab] = useState(false);

  const [peopleFilter, setPeopleFilter] = useState<"all" | "following" | "followers">("all");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [peoplePage, setPeoplePage] = useState(1);
  const [usersData, setUsersData] = useState<PaginatedResponse<CommunityUserSummary>>(
    emptyUsersPage
  );
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [feedPage, setFeedPage] = useState(1);
  const [feedData, setFeedData] = useState<PaginatedResponse<CommunityFeedItem>>(emptyFeedPage);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const [followBusyUsername, setFollowBusyUsername] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveTab = !userInitiatedTab && user ? "feed" : tab;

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
        setUsersData(emptyUsersPage());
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
        setFeedData(emptyFeedPage());
      })
      .finally(() => {
        if (active) setLoadingFeed(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, effectiveTab, user, feedPage]);

  function switchTab(next: "feed" | "people") {
    setUserInitiatedTab(true);
    setTab(next);
    if (next === "feed" && user) {
      setLoadingFeed(true);
    } else if (next === "people") {
      setLoadingUsers(true);
    }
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

  async function toggleFollow(profile: CommunityUserSummary) {
    if (!user) return;
    setError(null);
    setFollowBusyUsername(profile.username);
    try {
      const status = await apiFetch<FollowStatus>(
        `/api/proxy/community/users/${encodeURIComponent(profile.username)}/follow`,
        { method: profile.is_following ? "DELETE" : "POST" }
      );
      setUsersData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.username === profile.username
            ? {
                ...item,
                is_following: status.following,
                followers_count: status.followers_count,
                following_count: status.following_count,
              }
            : item
        ),
      }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update follow status");
    } finally {
      setFollowBusyUsername(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Community</h1>
          <p className="text-sm text-slate-400">
            Follow friends, browse their watched movies and shows, and see what they want to watch.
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
      <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
        {user && (
          <button
            type="button"
            onClick={() => switchTab("feed")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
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
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            effectiveTab === "people"
              ? "bg-indigo-600 text-white"
              : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          Discover People
        </button>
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
            <p className="text-sm font-medium text-white">Your following feed is quiet</p>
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
                  "w342"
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
                          className="font-semibold text-white hover:text-indigo-300"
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
                          className="truncate text-sm font-semibold text-white hover:text-indigo-300"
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
                className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pl-9 pr-8 text-base text-white outline-none focus:border-indigo-500 sm:text-xs"
              />
              {(searchInput || activeSearch) && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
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
                    busy={followBusyUsername === member.username}
                    onToggleFollow={toggleFollow}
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
    </div>
  );
}
