"use client";

import Link from "next/link";
import { Lock, UserX } from "lucide-react";
import { CommunityUserSummary } from "@/lib/api/client";
import { FollowButton } from "./FollowButton";

interface UserFollowCardProps {
  profile: CommunityUserSummary;
  isSelf: boolean;
  canFollow: boolean;
  busy?: boolean;
  onToggleFollow: (profile: CommunityUserSummary) => void;
  onAcceptRequest?: (username: string) => void;
  onDeclineRequest?: (username: string) => void;
  onRemoveFollower?: (profile: CommunityUserSummary) => void;
}

export function UserFollowCard({
  profile,
  isSelf,
  canFollow,
  busy = false,
  onToggleFollow,
  onAcceptRequest,
  onDeclineRequest,
  onRemoveFollower,
}: UserFollowCardProps) {
  const label = profile.display_name || profile.username;
  const initials = label.slice(0, 2).toUpperCase();

  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <Link href={`/u/${profile.username}`} className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600/20 text-sm font-bold text-indigo-300 ring-1 ring-indigo-500/30">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-slate-100 hover:text-indigo-300">
                {label}
              </p>
              {profile.is_private && (
                <span
                  title="Private account"
                  className="inline-flex items-center gap-0.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300"
                >
                  <Lock className="h-2.5 w-2.5" />
                  Private
                </span>
              )}
              {profile.follows_you && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                  Follows you
                </span>
              )}
            </div>
            <p className="truncate text-xs text-slate-400">@{profile.username}</p>
          </div>
        </Link>

        {isSelf ? (
          <span className="shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300">
            You
          </span>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5">
            {canFollow && (
              <FollowButton
                isFollowing={profile.is_following}
                followRequested={profile.follow_requested}
                followsYou={profile.follows_you}
                busy={busy}
                compact
                onClick={() => onToggleFollow(profile)}
              />
            )}
            {onRemoveFollower && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onRemoveFollower(profile)}
                title="Remove follower"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
              >
                <UserX className="h-3.5 w-3.5" />
                <span className="sr-only sm:not-sr-only">Remove</span>
              </button>
            )}
          </div>
        )}
      </div>

      {profile.incoming_request_pending && onAcceptRequest && onDeclineRequest && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs">
          <span className="text-indigo-200">Wants to follow you</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => onAcceptRequest(profile.username)}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              Accept
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDeclineRequest(profile.username)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {profile.can_view_library ? (
        <div className="grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2.5 text-center text-[11px]">
          <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
            <p className="font-semibold text-slate-100">
              {profile.shows_watching + profile.shows_completed}
            </p>
            <p className="text-slate-400">Shows</p>
          </div>
          <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
            <p className="font-semibold text-slate-100">{profile.movies_watched}</p>
            <p className="text-slate-400">Movies</p>
          </div>
          <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
            <p className="font-semibold text-slate-100">{profile.watchlist_count}</p>
            <p className="text-slate-400">Want</p>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-1.5 border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
          <Lock className="h-3.5 w-3.5" />
          <span>Private library</span>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          <strong className="text-slate-200">{profile.followers_count}</strong> followers &middot;{" "}
          <strong className="text-slate-200">{profile.following_count}</strong> following
        </span>
        <Link
          href={`/u/${profile.username}`}
          className="font-semibold text-indigo-400 hover:text-indigo-300"
        >
          View profile
        </Link>
      </div>
    </div>
  );
}
