"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarChart3, Clock, Film, Star, Tv } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, UserStats } from "@/lib/api/client";

export default function StatsPage() {
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<UserStats>("/api/proxy/stats/me")
      .then((data) => {
        if (active) setStats(data);
      })
      .catch(() => {
        if (active) setStats(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading stats...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <BarChart3 className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
        <h1 className="text-lg font-semibold text-white">Sign in to view your Stats</h1>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading stats...</div>;
  }

  if (!stats) {
    return <div className="py-12 text-center text-slate-400">Unable to load stats.</div>;
  }

  const hours = Math.floor(stats.total_watch_minutes / 60);
  const mins = stats.total_watch_minutes % 60;

  const cards = [
    {
      label: "Total Watch Time",
      value: `${hours}h ${mins}m`,
      icon: Clock,
      color: "text-indigo-400",
    },
    {
      label: "Episodes Watched",
      value: String(stats.episodes_watched),
      icon: Tv,
      color: "text-emerald-400",
    },
    {
      label: "Movies Watched",
      value: String(stats.movies_watched),
      icon: Film,
      color: "text-cyan-400",
    },
    {
      label: "Shows Completed",
      value: `${stats.shows_completed} (${stats.shows_watching} watching)`,
      icon: BarChart3,
      color: "text-purple-400",
    },
    {
      label: "Ratings Submitted",
      value: String(stats.ratings_count),
      icon: Star,
      color: "text-amber-400",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Your Watch Stats</h1>
        <p className="text-sm text-slate-400">
          Lifetime summary across movies, episodes, and ratings.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
            >
              <Icon className={`mb-3 h-6 w-6 ${card.color}`} />
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-white">{card.value}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
