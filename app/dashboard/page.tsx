"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Plus, Tv } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, MyShowItem, tmdbImageUrl } from "@/lib/api/client";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [shows, setShows] = useState<MyShowItem[]>([]);
  const [filter, setFilter] = useState<"all" | "watching" | "completed" | "plan_to_watch">("all");
  const [loading, setLoading] = useState(true);
  const [busyEpisodeId, setBusyEpisodeId] = useState<number | null>(null);

  const loadShows = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<MyShowItem[]>("/api/proxy/tracking/my-shows");
      setShows(data);
    } catch {
      setShows([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<MyShowItem[]>("/api/proxy/tracking/my-shows")
      .then((data) => {
        if (active) setShows(data);
      })
      .catch(() => {
        if (active) setShows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  async function markNextWatched(episodeId: number) {
    setBusyEpisodeId(episodeId);
    try {
      await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
        method: "POST",
      });
      await loadShows();
    } finally {
      setBusyEpisodeId(null);
    }
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading your shows...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <Tv className="mx-auto mb-3 h-10 w-10 text-indigo-400" />
        <h1 className="text-xl font-semibold text-white">Sign in to view My Shows</h1>
        <p className="mt-2 text-sm text-slate-400">
          Track episodes, see your progress percentage, and jump straight into your next episode.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading your shows...</div>;
  }

  const filtered = shows.filter((item) =>
    filter === "all" ? true : item.progress.status === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">My Shows &amp; Up Next</h1>
          <p className="text-sm text-slate-400">
            Progress is computed from aired episodes watched.
          </p>
        </div>
        <Link
          href="/search"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Add Show
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "watching", "completed", "plan_to_watch"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
              filter === tab
                ? "bg-indigo-600 text-white"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {tab.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center">
          <p className="text-sm text-slate-400">
            No shows tracked here yet. Search and import a show to start tracking episodes.
          </p>
          <Link
            href="/search"
            className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Discover Shows
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map(({ show, progress }) => {
            const poster = tmdbImageUrl(show.poster_path, "w342");
            const nextEp = progress.next_episode;
            return (
              <div
                key={show.id}
                className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
              >
                <Link
                  href={`/shows/${show.id}`}
                  className="relative h-32 w-22 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                >
                  {poster ? (
                    <Image
                      src={poster}
                      alt={show.name}
                      fill
                      className="object-cover"
                      sizes="88px"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-500">
                      No image
                    </div>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/shows/${show.id}`}
                        className="truncate text-base font-semibold text-white hover:text-indigo-300"
                      >
                        {show.name}
                      </Link>
                      <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300">
                        {progress.progress_percent}%
                      </span>
                    </div>

                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${Math.min(100, progress.progress_percent)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {progress.episodes_watched} / {progress.aired_episodes} aired episodes
                    </p>
                  </div>

                  {nextEp ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-400">
                          Up Next &middot; S{nextEp.season_number}E{nextEp.episode_number}
                        </p>
                        <p className="truncate text-xs text-slate-200">{nextEp.name}</p>
                      </div>
                      <button
                        onClick={() => markNextWatched(nextEp.id)}
                        disabled={busyEpisodeId === nextEp.id}
                        title="Mark watched"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
                      All aired episodes watched
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
