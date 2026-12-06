"use client";

import { Clock, UserCheck, UserPlus } from "lucide-react";

interface FollowButtonProps {
  isFollowing: boolean;
  followRequested: boolean;
  followsYou: boolean;
  busy?: boolean;
  fullWidthOnMobile?: boolean;
  compact?: boolean;
  onClick: () => void;
}

export function FollowButton({
  isFollowing,
  followRequested,
  followsYou,
  busy = false,
  fullWidthOnMobile = false,
  compact = false,
  onClick,
}: FollowButtonProps) {
  const sizeClasses = compact
    ? "px-2.5 py-1 text-[11px] rounded-lg"
    : "px-3 py-1.5 text-xs rounded-xl";
  const widthClasses = fullWidthOnMobile ? "w-full justify-center sm:w-auto" : "";

  let label = "Follow";
  let styleClasses = "bg-indigo-600 text-white hover:bg-indigo-500";
  let Icon = UserPlus;

  if (isFollowing) {
    label = "Following";
    styleClasses =
      "border border-slate-700 bg-slate-950 text-slate-200 hover:border-rose-500/50 hover:text-rose-300";
    Icon = UserCheck;
  } else if (followRequested) {
    label = "Requested";
    styleClasses =
      "border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:border-rose-500/50 hover:text-rose-300";
    Icon = Clock;
  } else if (followsYou) {
    label = "Follow Back";
    styleClasses = "bg-emerald-600 text-white hover:bg-emerald-500";
    Icon = UserPlus;
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-semibold transition disabled:opacity-50 ${sizeClasses} ${widthClasses} ${styleClasses}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {label}
    </button>
  );
}
