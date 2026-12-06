"use client";

import Link from "next/link";
import { UserCheck, UserPlus } from "lucide-react";
import { CommunityUserSummary } from "@/lib/api/client";

interface UserFollowCardProps {
  profile: CommunityUserSummary;
  isSelf: boolean;
  canFollow: boolean;
  busy?: boolean;
  onToggleFollow: (profile: CommunityUserSummary) => void;
}

export function UserFollowCard({
  profile,
  isSelf,
  canFollow,
  busy = false,
  onToggleFollow,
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
              <p className="truncate text-sm font-semibold text-white hover:text-indigo-300">
                {label}
              </p>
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
        ) : canFollow ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onToggleFollow(profile)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
              profile.is_following
                ? "border border-slate-700 bg-slate-950 text-slate-200 hover:border-rose-500/50 hover:text-rose-300"
                : "bg-indigo-600 text-white hover:bg-indigo-500"
            }`}
          >
            {profile.is_following ? (
              <>
                <UserCheck className="h-3.5 w-3.5" />
                Following
              </>
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5" />
                Follow
              </>
            )}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2.5 text-center text-[11px]">
        <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
          <p className="font-semibold text-white">
            {profile.shows_watching + profile.shows_completed}
          </p>
          <p className="text-slate-400">Shows</p>
        </div>
        <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
          <p className="font-semibold text-white">{profile.movies_watched}</p>
          <p className="text-slate-400">Movies</p>
        </div>
        <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
          <p className="font-semibold text-white">{profile.watchlist_count}</p>
          <p className="text-slate-400">Want</p>
        </div>
      </div>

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
