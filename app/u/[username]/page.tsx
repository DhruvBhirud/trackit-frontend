"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  Bell,
  Bookmark,
  Check,
  Film,
  Globe,
  KeyRound,
  ListOrdered,
  Lock,
  Search,
  Star,
  Tv,
  UserCheck,
  UserPlus,
  Users,
  UserX,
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
  CommunityUserSummary,
  CustomListSummary,
  FollowStatus,
  PaginatedResponse,
  PublicUserMovie,
  PublicUserShow,
  RemoveFollowerResponse,
  tmdbImageUrl,
  User,
  WatchlistItem,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

type ProfileTab = "shows" | "movies" | "watchlist" | "lists" | "followers" | "following";

const PAGE_LIMIT = 12;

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

export default function UserProfilePage() {
  const params = useParams<{ username: string }>();
  const rawUsername = decodeURIComponent(params.username || "");
  const { user: viewer, refresh: refreshAuth } = useAuth();

  const [profile, setProfile] = useState<CommunityUserSummary | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [followBusy, setFollowBusy] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);

  const [tab, setTab] = useState<ProfileTab>("shows");
  const [error, setError] = useState<string | null>(null);

  // Shows state
  const [showStatus, setShowStatus] = useState<
    "all" | "watching" | "completed" | "plan_to_watch"
  >("all");
  const [showSearchInput, setShowSearchInput] = useState("");
  const [showActiveSearch, setShowActiveSearch] = useState("");
  const [showsPage, setShowsPage] = useState(1);
  const [showsData, setShowsData] = useState<PaginatedResponse<PublicUserShow>>(emptyPage);
  const [loadingShows, setLoadingShows] = useState(true);

  // Movies state
  const [movieSearchInput, setMovieSearchInput] = useState("");
  const [movieActiveSearch, setMovieActiveSearch] = useState("");
  const [moviesPage, setMoviesPage] = useState(1);
  const [moviesData, setMoviesData] = useState<PaginatedResponse<PublicUserMovie>>(emptyPage);
  const [loadingMovies, setLoadingMovies] = useState(false);

  // Watchlist ("Want to Watch") state
  const [wlFilter, setWlFilter] = useState<"all" | "movie" | "show">("all");
  const [wlPage, setWlPage] = useState(1);
  const [wlData, setWlData] = useState<PaginatedResponse<WatchlistItem>>(emptyPage);
  const [loadingWl, setLoadingWl] = useState(false);

  // Lists state
  const [userLists, setUserLists] = useState<CustomListSummary[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);

  // Followers / Following state
  const [followersPage, setFollowersPage] = useState(1);
  const [followersData, setFollowersData] = useState<PaginatedResponse<CommunityUserSummary>>(
    emptyPage
  );
  const [loadingFollowers, setLoadingFollowers] = useState(false);

  const [followingPage, setFollowingPage] = useState(1);
  const [followingData, setFollowingData] = useState<PaginatedResponse<CommunityUserSummary>>(
    emptyPage
  );
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const cardBusy = useBusySet<string>();
  const [confirmRemoveFollower, setConfirmRemoveFollower] =
    useState<CommunityUserSummary | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<CommunityUserSummary>(
      `/api/proxy/community/users/${encodeURIComponent(rawUsername)}`
    )
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch(() => {
        if (active) setProfile(null);
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, [rawUsername]);

  const canViewLibrary = profile?.can_view_library ?? false;

  useEffect(() => {
    if (tab !== "shows" || !profile || !canViewLibrary) return;
    let active = true;
    const sp = new URLSearchParams({ page: String(showsPage), limit: String(PAGE_LIMIT) });
    if (showStatus !== "all") sp.set("status", showStatus);
    if (showActiveSearch) sp.set("q", showActiveSearch);
    apiFetch<PaginatedResponse<PublicUserShow>>(
      `/api/proxy/community/users/${encodeURIComponent(profile.username)}/shows?${sp.toString()}`
    )
      .then((res) => {
        if (active) setShowsData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingShows(false);
      });
    return () => {
      active = false;
    };
  }, [tab, profile, canViewLibrary, showsPage, showStatus, showActiveSearch]);

  useEffect(() => {
    if (tab !== "movies" || !profile || !canViewLibrary) return;
    let active = true;
    const sp = new URLSearchParams({ page: String(moviesPage), limit: String(PAGE_LIMIT) });
    if (movieActiveSearch) sp.set("q", movieActiveSearch);
    apiFetch<PaginatedResponse<PublicUserMovie>>(
      `/api/proxy/community/users/${encodeURIComponent(profile.username)}/movies?${sp.toString()}`
    )
      .then((res) => {
        if (active) setMoviesData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMovies(false);
      });
    return () => {
      active = false;
    };
  }, [tab, profile, canViewLibrary, moviesPage, movieActiveSearch]);

  useEffect(() => {
    if (tab !== "watchlist" || !profile || !canViewLibrary) return;
    let active = true;
    const sp = new URLSearchParams({ page: String(wlPage), limit: String(PAGE_LIMIT) });
    if (wlFilter !== "all") sp.set("item_type", wlFilter);
    apiFetch<PaginatedResponse<WatchlistItem>>(
      `/api/proxy/community/users/${encodeURIComponent(profile.username)}/watchlist?${sp.toString()}`
    )
      .then((res) => {
        if (active) setWlData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingWl(false);
      });
    return () => {
      active = false;
    };
  }, [tab, profile, canViewLibrary, wlPage, wlFilter]);

  useEffect(() => {
    if (tab !== "lists" || !profile || !canViewLibrary) return;
    let active = true;
    apiFetch<CustomListSummary[]>(
      `/api/proxy/lists/users/${encodeURIComponent(profile.username)}`
    )
      .then((res) => {
        if (active) setUserLists(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingLists(false);
      });
    return () => {
      active = false;
    };
  }, [tab, profile, canViewLibrary]);

  useEffect(() => {
    if (tab !== "followers" || !profile || !canViewLibrary) return;
    let active = true;
    apiFetch<PaginatedResponse<CommunityUserSummary>>(
      `/api/proxy/community/users/${encodeURIComponent(profile.username)}/followers?page=${followersPage}&limit=${PAGE_LIMIT}`
    )
      .then((res) => {
        if (active) setFollowersData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingFollowers(false);
      });
    return () => {
      active = false;
    };
  }, [tab, profile, canViewLibrary, followersPage]);

  useEffect(() => {
    if (tab !== "following" || !profile || !canViewLibrary) return;
    let active = true;
    apiFetch<PaginatedResponse<CommunityUserSummary>>(
      `/api/proxy/community/users/${encodeURIComponent(profile.username)}/following?page=${followingPage}&limit=${PAGE_LIMIT}`
    )
      .then((res) => {
        if (active) setFollowingData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingFollowing(false);
      });
    return () => {
      active = false;
    };
  }, [tab, profile, canViewLibrary, followingPage]);

  function openTab(next: ProfileTab) {
    setTab(next);
    if (next === "shows") setLoadingShows(true);
    if (next === "movies") setLoadingMovies(true);
    if (next === "watchlist") setLoadingWl(true);
    if (next === "lists") setLoadingLists(true);
    if (next === "followers") setLoadingFollowers(true);
    if (next === "following") setLoadingFollowing(true);
  }

  async function toggleProfileFollow() {
    if (!profile || !viewer) return;
    setError(null);
    setFollowBusy(true);
    try {
      const activeOrPending = profile.is_following || profile.follow_requested;
      const status = await apiFetch<FollowStatus>(
        `/api/proxy/community/users/${encodeURIComponent(profile.username)}/follow`,
        { method: activeOrPending ? "DELETE" : "POST" }
      );
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              is_following: status.following,
              follow_requested: status.requested,
              followers_count: status.followers_count,
              following_count: status.following_count,
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update follow status");
    } finally {
      setFollowBusy(false);
    }
  }

  async function acceptIncomingRequest() {
    if (!profile) return;
    setError(null);
    setFollowBusy(true);
    try {
      await apiFetch<FollowStatus>(
        `/api/proxy/community/follow-requests/${encodeURIComponent(profile.username)}/accept`,
        { method: "POST" }
      );
      const refreshed = await apiFetch<CommunityUserSummary>(
        `/api/proxy/community/users/${encodeURIComponent(profile.username)}`
      );
      setProfile(refreshed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to accept follow request");
    } finally {
      setFollowBusy(false);
    }
  }

  async function declineIncomingRequest() {
    if (!profile) return;
    setError(null);
    setFollowBusy(true);
    try {
      await apiFetch(
        `/api/proxy/community/follow-requests/${encodeURIComponent(profile.username)}/decline`,
        { method: "POST" }
      );
      const refreshed = await apiFetch<CommunityUserSummary>(
        `/api/proxy/community/users/${encodeURIComponent(profile.username)}`
      );
      setProfile(refreshed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to decline follow request");
    } finally {
      setFollowBusy(false);
    }
  }

  async function togglePrivacy() {
    if (!profile) return;
    setError(null);
    setPrivacyBusy(true);
    try {
      const updatedUser = await apiFetch<User>("/api/proxy/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ is_private: !profile.is_private }),
      });
      await refreshAuth();
      const refreshed = await apiFetch<CommunityUserSummary>(
        `/api/proxy/community/users/${encodeURIComponent(updatedUser.username)}`
      );
      setProfile(refreshed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update privacy");
    } finally {
      setPrivacyBusy(false);
    }
  }

  async function toggleCardFollow(target: CommunityUserSummary) {
    if (!viewer) return;
    cardBusy.add(target.username);
    try {
      const activeOrPending = target.is_following || target.follow_requested;
      const status = await apiFetch<FollowStatus>(
        `/api/proxy/community/users/${encodeURIComponent(target.username)}/follow`,
        { method: activeOrPending ? "DELETE" : "POST" }
      );
      const patch = (list: CommunityUserSummary[]) =>
        list.map((u) =>
          u.username === target.username
            ? {
                ...u,
                is_following: status.following,
                follow_requested: status.requested,
                followers_count: status.followers_count,
                following_count: status.following_count,
              }
            : u
        );
      setFollowersData((prev) => ({ ...prev, items: patch(prev.items) }));
      setFollowingData((prev) => ({ ...prev, items: patch(prev.items) }));
    } finally {
      cardBusy.remove(target.username);
    }
  }

  async function executeRemoveFollower() {
    if (!confirmRemoveFollower || !profile) return;
    const target = confirmRemoveFollower;
    setError(null);
    setRemoveBusy(true);
    try {
      const res = await apiFetch<RemoveFollowerResponse>(
        `/api/proxy/community/followers/${encodeURIComponent(target.username)}`,
        { method: "DELETE" }
      );
      if (target.username === profile.username) {
        setProfile((prev) => (prev ? { ...prev, follows_you: false } : prev));
      } else if (isSelf) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                followers_count: res.followers_count,
                following_count: res.following_count,
              }
            : prev
        );
      }
      setFollowersData((prev) => ({
        ...prev,
        total: Math.max(0, prev.total - 1),
        items: prev.items.filter((m) => m.username !== target.username),
      }));
      setConfirmRemoveFollower(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to remove follower");
      setConfirmRemoveFollower(null);
    } finally {
      setRemoveBusy(false);
    }
  }

  function submitShowSearch(e: FormEvent) {
    e.preventDefault();
    setLoadingShows(true);
    setShowsPage(1);
    setShowActiveSearch(showSearchInput.trim());
  }

  function submitMovieSearch(e: FormEvent) {
    e.preventDefault();
    setLoadingMovies(true);
    setMoviesPage(1);
    setMovieActiveSearch(movieSearchInput.trim());
  }

  if (loadingProfile) {
    return <div className="py-12 text-center text-slate-400">Loading profile...</div>;
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
        <Users className="mx-auto mb-3 h-8 w-8 text-slate-500" />
        <h1 className="text-lg font-semibold text-slate-100">Member not found</h1>
        <Link
          href="/community"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Community
        </Link>
      </div>
    );
  }

  const isSelf = viewer?.username === profile.username;
  const displayName = profile.display_name || profile.username;
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      {/* Profile Header */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-600/20 text-lg font-bold text-indigo-300 ring-1 ring-indigo-500/40 sm:h-16 sm:w-16">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold text-slate-100 sm:text-2xl">
                  {displayName}
                </h1>
                {profile.is_private ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    <Lock className="h-3 w-3 text-amber-400" />
                    Private
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    <Globe className="h-3 w-3 text-emerald-400" />
                    Public
                  </span>
                )}
                {profile.follows_you && (
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    Follows you
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-400">@{profile.username}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {isSelf ? (
              <>
                <button
                  type="button"
                  disabled={privacyBusy}
                  onClick={togglePrivacy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 sm:w-auto"
                >
                  {profile.is_private ? (
                    <>
                      <Lock className="h-3.5 w-3.5 text-amber-400" />
                      {privacyBusy ? "Updating..." : "Private Profile (Switch to Public)"}
                    </>
                  ) : (
                    <>
                      <Globe className="h-3.5 w-3.5 text-emerald-400" />
                      {privacyBusy ? "Updating..." : "Public Profile (Switch to Private)"}
                    </>
                  )}
                </button>
                <Link
                  href="/settings/tmdb"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 sm:w-auto"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                  TMDB Key
                </Link>
                <Link
                  href="/settings/notifications"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 sm:w-auto"
                >
                  <Bell className="h-3.5 w-3.5 text-cyan-400" />
                  Alerts
                </Link>
                <Link
                  href="/settings/subscriptions"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 sm:w-auto"
                >
                  <Tv className="h-3.5 w-3.5 text-emerald-400" />
                  Subscriptions
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 sm:w-auto"
                >
                  My Library
                </Link>
              </>
            ) : viewer ? (
              <>
                <FollowButton
                  isFollowing={profile.is_following}
                  followRequested={profile.follow_requested}
                  followsYou={profile.follows_you}
                  busy={followBusy}
                  fullWidthOnMobile
                  onClick={toggleProfileFollow}
                />
                {profile.follows_you && (
                  <button
                    type="button"
                    disabled={followBusy || removeBusy}
                    onClick={() => setConfirmRemoveFollower(profile)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50 sm:w-auto"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    Remove Follower
                  </button>
                )}
              </>
            ) : (
              <Link
                href={`/login?next=/u/${encodeURIComponent(profile.username)}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 sm:w-auto"
              >
                <UserPlus className="h-4 w-4" />
                Sign in to Follow
              </Link>
            )}
          </div>
        </div>

        {/* Incoming Follow Request Banner */}
        {profile.incoming_request_pending && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-3 sm:flex-row sm:items-center">
            <p className="text-xs font-medium text-indigo-200">
              <strong className="text-slate-100">@{profile.username}</strong> requested to follow your
              private account. Accept to let them see your shows and follow them back.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={followBusy}
                onClick={acceptIncomingRequest}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                Accept
              </button>
              <button
                type="button"
                disabled={followBusy}
                onClick={declineIncomingRequest}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {/* Summary Counters / Quick Tab Switchers */}
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-800 pt-4 sm:grid-cols-5">
          <button
            type="button"
            disabled={!profile.can_view_library}
            onClick={() => openTab("shows")}
            className="rounded-xl bg-slate-950/70 p-2.5 text-left transition hover:bg-slate-800/80 disabled:opacity-60"
          >
            <p className="text-base font-bold text-slate-100">
              {profile.can_view_library
                ? profile.shows_watching + profile.shows_completed
                : "—"}
            </p>
            <p className="text-xs text-slate-400">Shows</p>
          </button>
          <button
            type="button"
            disabled={!profile.can_view_library}
            onClick={() => openTab("movies")}
            className="rounded-xl bg-slate-950/70 p-2.5 text-left transition hover:bg-slate-800/80 disabled:opacity-60"
          >
            <p className="text-base font-bold text-slate-100">
              {profile.can_view_library ? profile.movies_watched : "—"}
            </p>
            <p className="text-xs text-slate-400">Movies</p>
          </button>
          <button
            type="button"
            disabled={!profile.can_view_library}
            onClick={() => openTab("watchlist")}
            className="rounded-xl bg-slate-950/70 p-2.5 text-left transition hover:bg-slate-800/80 disabled:opacity-60"
          >
            <p className="text-base font-bold text-slate-100">
              {profile.can_view_library ? profile.watchlist_count : "—"}
            </p>
            <p className="text-xs text-slate-400">Want to Watch</p>
          </button>
          <button
            type="button"
            disabled={!profile.can_view_library}
            onClick={() => openTab("followers")}
            className="rounded-xl bg-slate-950/70 p-2.5 text-left transition hover:bg-slate-800/80 disabled:opacity-60"
          >
            <p className="text-base font-bold text-slate-100">{profile.followers_count}</p>
            <p className="text-xs text-slate-400">Followers</p>
          </button>
          <button
            type="button"
            disabled={!profile.can_view_library}
            onClick={() => openTab("following")}
            className="col-span-2 rounded-xl bg-slate-950/70 p-2.5 text-left transition hover:bg-slate-800/80 disabled:opacity-60 sm:col-span-1"
          >
            <p className="text-base font-bold text-slate-100">{profile.following_count}</p>
            <p className="text-xs text-slate-400">Following</p>
          </button>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {!profile.can_view_library ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
          <Lock className="mx-auto mb-3 h-9 w-9 text-amber-400" />
          <h2 className="text-base font-semibold text-slate-100">This Account Is Private</h2>
          <p className="mt-1 text-sm text-slate-400">
            {profile.follow_requested
              ? `Your follow request to @${profile.username} is pending approval.`
              : `Follow @${profile.username} to request access to their watched shows, movies, and watchlist.`}
          </p>
        </div>
      ) : (
        <>
          {/* Profile Tabs */}
          <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto border-b border-slate-800/80 pb-3">
            {(
              [
                { id: "shows", label: "Shows", icon: Tv },
                { id: "movies", label: "Movies", icon: Film },
                { id: "watchlist", label: "Want to Watch", icon: Bookmark },
                { id: "lists", label: "Lists", icon: ListOrdered },
                { id: "followers", label: "Followers", icon: Users },
                { id: "following", label: "Following", icon: UserCheck },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    tab === item.id
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Shows Tab */}
          {tab === "shows" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <form onSubmit={submitShowSearch} className="relative w-full sm:w-56">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={showSearchInput}
                    onChange={(e) => setShowSearchInput(e.target.value)}
                    placeholder="Filter shows..."
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-7 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-xs"
                  />
                  {(showSearchInput || showActiveSearch) && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowSearchInput("");
                        setShowActiveSearch("");
                        setShowsPage(1);
                        setLoadingShows(true);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </form>

                <div className="flex flex-wrap gap-1.5">
                  {(["all", "watching", "completed", "plan_to_watch"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setLoadingShows(true);
                        setShowsPage(1);
                        setShowStatus(st);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition ${
                        showStatus === st
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {st.replaceAll("_", " ")}
                    </button>
                  ))}
                </div>
              </div>

              {loadingShows ? (
                <div className="py-8 text-sm text-slate-400">Loading shows...</div>
              ) : showsData.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  No shows found for this user.
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {showsData.items.map((item) => {
                      const poster = tmdbImageUrl(item.show.poster_path, "w342");
                      return (
                        <div
                          key={item.show.id}
                          className="flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:gap-4 sm:p-4"
                        >
                          <Link
                            href={`/shows/${item.show.id}`}
                            className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                          >
                            {poster ? (
                              <Image
                                src={poster}
                                alt={item.show.name}
                                fill
                                className="object-cover"
                                sizes="80px"
                              />
                            ) : null}
                          </Link>
                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <Link
                                  href={`/shows/${item.show.id}`}
                                  className="truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                                >
                                  {item.show.name}
                                </Link>
                                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-medium text-slate-300">
                                  {item.progress_percent}%
                                </span>
                              </div>
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-emerald-500"
                                  style={{ width: `${Math.min(100, item.progress_percent)}%` }}
                                />
                              </div>
                              <p className="mt-1.5 text-xs text-slate-400">
                                {item.episodes_watched} / {item.aired_episodes} aired episodes
                              </p>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] capitalize text-slate-300">
                                {item.status.replaceAll("_", " ")}
                              </span>
                              {item.rating !== null && item.rating !== undefined && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                                  <Star className="h-3 w-3" />
                                  {item.rating}/10
                                </span>
                              )}
                            </div>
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
                      setLoadingShows(true);
                      setShowsPage(p);
                    }}
                  />
                </>
              )}
            </div>
          )}

          {/* Movies Tab */}
          {tab === "movies" && (
            <div className="space-y-4">
              <form onSubmit={submitMovieSearch} className="relative w-full sm:w-56">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={movieSearchInput}
                  onChange={(e) => setMovieSearchInput(e.target.value)}
                  placeholder="Filter watched movies..."
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-7 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-xs"
                />
                {(movieSearchInput || movieActiveSearch) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMovieSearchInput("");
                      setMovieActiveSearch("");
                      setMoviesPage(1);
                      setLoadingMovies(true);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>

              {loadingMovies ? (
                <div className="py-8 text-sm text-slate-400">Loading movies...</div>
              ) : moviesData.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  No watched movies yet.
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {moviesData.items.map(({ movie, plays, rating }) => {
                      const poster = tmdbImageUrl(movie.poster_path, "w342");
                      return (
                        <div
                          key={movie.id}
                          className="flex min-w-0 gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:gap-4 sm:p-4"
                        >
                          <Link
                            href={`/movies/${movie.id}`}
                            className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                          >
                            {poster ? (
                              <Image
                                src={poster}
                                alt={movie.title}
                                fill
                                className="object-cover"
                                sizes="80px"
                              />
                            ) : null}
                          </Link>
                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div>
                              <Link
                                href={`/movies/${movie.id}`}
                                className="block truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                              >
                                {movie.title}
                              </Link>
                              <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-400">
                                {movie.year && <span>{movie.year}</span>}
                                {movie.runtime && <span>&middot; {movie.runtime}m</span>}
                              </div>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-300">
                                <Check className="h-3 w-3" />
                                {plays}x watched
                              </span>
                              {rating !== null && rating !== undefined && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
                                  <Star className="h-3 w-3" />
                                  {rating}/10
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <Pagination
                    page={moviesData.page}
                    pages={moviesData.pages}
                    total={moviesData.total}
                    limit={moviesData.limit}
                    onPageChange={(p) => {
                      setLoadingMovies(true);
                      setMoviesPage(p);
                    }}
                  />
                </>
              )}
            </div>
          )}

          {/* Want to Watch Tab */}
          {tab === "watchlist" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(["all", "movie", "show"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setLoadingWl(true);
                      setWlPage(1);
                      setWlFilter(t);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                      wlFilter === t
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {t === "all" ? "All" : t === "movie" ? "Movies" : "Shows"}
                  </button>
                ))}
              </div>

              {loadingWl ? (
                <div className="py-8 text-sm text-slate-400">Loading watchlist...</div>
              ) : wlData.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  Nothing marked as want to watch yet.
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {wlData.items.map((item) => {
                      const title = item.movie?.title || item.show?.name || `Item #${item.id}`;
                      const poster = tmdbImageUrl(
                        item.movie?.poster_path || item.show?.poster_path,
                        "w342"
                      );
                      const href = item.movie
                        ? `/movies/${item.movie.id}`
                        : item.show
                        ? `/shows/${item.show.id}`
                        : "/dashboard";
                      return (
                        <Link
                          key={item.id}
                          href={href}
                          className="flex min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 transition hover:border-indigo-500/40 sm:gap-4 sm:p-4"
                        >
                          <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                            {poster ? (
                              <Image
                                src={poster}
                                alt={title}
                                fill
                                className="object-cover"
                                sizes="64px"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                              {item.item_type}
                            </span>
                            <p className="truncate text-sm font-semibold text-slate-100">{title}</p>
                            <p className="mt-1 text-xs text-slate-400">Wants to watch</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>

                  <Pagination
                    page={wlData.page}
                    pages={wlData.pages}
                    total={wlData.total}
                    limit={wlData.limit}
                    onPageChange={(p) => {
                      setLoadingWl(true);
                      setWlPage(p);
                    }}
                  />
                </>
              )}
            </div>
          )}

          {/* Lists Tab */}
          {tab === "lists" && (
            <div className="space-y-4">
              {isSelf && (
                <div className="flex justify-end">
                  <Link
                    href="/lists"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <ListOrdered className="h-3.5 w-3.5" />
                    Manage My Lists
                  </Link>
                </div>
              )}

              {loadingLists ? (
                <div className="py-8 text-sm text-slate-400">Loading custom lists...</div>
              ) : userLists.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  {isSelf
                    ? "You haven't created any custom lists yet."
                    : `@${profile.username} hasn't shared any public lists yet.`}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {userLists.map((list) => (
                    <Link
                      key={list.id}
                      href={`/lists/${list.id}`}
                      className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-indigo-500/40"
                    >
                      <div>
                        <div className="mb-3 grid h-24 grid-cols-4 gap-1.5 overflow-hidden rounded-xl bg-slate-950/70 p-1.5">
                          {[0, 1, 2, 3].map((idx) => {
                            const img = tmdbImageUrl(list.preview_posters[idx], "w185");
                            return (
                              <div
                                key={idx}
                                className="relative h-full overflow-hidden rounded-lg bg-slate-800/70"
                              >
                                {img ? (
                                  <Image
                                    src={img}
                                    alt=""
                                    fill
                                    className="object-cover"
                                    sizes="80px"
                                  />
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate text-sm font-semibold text-slate-100">
                            {list.name}
                          </h3>
                          {list.is_public ? (
                            <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          )}
                        </div>
                        {list.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                            {list.description}
                          </p>
                        )}
                      </div>
                      <p className="mt-3 text-xs font-medium text-indigo-400">
                        {list.items_count} {list.items_count === 1 ? "title" : "titles"}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Followers Tab */}
          {tab === "followers" && (
            <div className="space-y-4">
              {loadingFollowers ? (
                <div className="py-8 text-sm text-slate-400">Loading followers...</div>
              ) : followersData.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  No followers yet.
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {followersData.items.map((member) => (
                      <UserFollowCard
                        key={member.id}
                        profile={member}
                        isSelf={viewer?.username === member.username}
                        canFollow={Boolean(viewer)}
                        busy={cardBusy.has(member.username)}
                        onToggleFollow={toggleCardFollow}
                        onRemoveFollower={
                          isSelf ? (m) => setConfirmRemoveFollower(m) : undefined
                        }
                      />
                    ))}
                  </div>
                  <Pagination
                    page={followersData.page}
                    pages={followersData.pages}
                    total={followersData.total}
                    limit={followersData.limit}
                    onPageChange={(p) => {
                      setLoadingFollowers(true);
                      setFollowersPage(p);
                    }}
                  />
                </>
              )}
            </div>
          )}

          {/* Following Tab */}
          {tab === "following" && (
            <div className="space-y-4">
              {loadingFollowing ? (
                <div className="py-8 text-sm text-slate-400">Loading following...</div>
              ) : followingData.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                  Not following anyone yet.
                </div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {followingData.items.map((member) => (
                      <UserFollowCard
                        key={member.id}
                        profile={member}
                        isSelf={viewer?.username === member.username}
                        canFollow={Boolean(viewer)}
                        busy={cardBusy.has(member.username)}
                        onToggleFollow={toggleCardFollow}
                        onRemoveFollower={
                          isSelf ? (m) => setConfirmRemoveFollower(m) : undefined
                        }
                      />
                    ))}
                  </div>
                  <Pagination
                    page={followingData.page}
                    pages={followingData.pages}
                    total={followingData.total}
                    limit={followingData.limit}
                    onPageChange={(p) => {
                      setLoadingFollowing(true);
                      setFollowingPage(p);
                    }}
                  />
                </>
              )}
            </div>
          )}
        </>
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
