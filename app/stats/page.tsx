"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  Calendar,
  Clock,
  Film,
  Flame,
  Sparkles,
  Star,
  Tv,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  MonthlyWatchStat,
  NamedStatBucket,
  tmdbImageUrl,
  UserStats,
  YearlyStats,
} from "@/lib/api/client";

function formatHours(minutes: number): string {
  const hrs = minutes / 60;
  if (hrs >= 10) return `${Math.round(hrs)}h`;
  return `${hrs.toFixed(1)}h`;
}

function formatDurationLong(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

export default function StatsPage() {
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [yearly, setYearly] = useState<YearlyStats | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [chartScope, setChartScope] = useState<"year" | "lifetime">("year");
  const [loading, setLoading] = useState(true);
  const [loadingYear, setLoadingYear] = useState(true);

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

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<YearlyStats>(`/api/proxy/stats/me/year/${selectedYear}`)
      .then((data) => {
        if (active) setYearly(data);
      })
      .catch(() => {
        if (active) setYearly(null);
      })
      .finally(() => {
        if (active) setLoadingYear(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, selectedYear]);

  function pickYear(year: number) {
    if (year === selectedYear) return;
    setLoadingYear(true);
    setSelectedYear(year);
  }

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

  const availableYears =
    (yearly?.available_years.length ? yearly.available_years : stats.available_years) ?? [
      selectedYear,
    ];

  const cards = [
    {
      label: "Total Watch Time",
      value: formatDurationLong(stats.total_watch_minutes),
      icon: Clock,
      color: "text-indigo-400",
    },
    {
      label: "Episodes Watched",
      value: stats.episodes_watched.toLocaleString(),
      icon: Tv,
      color: "text-emerald-400",
    },
    {
      label: "Movies Watched",
      value: stats.movies_watched.toLocaleString(),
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
      value: stats.ratings_count.toLocaleString(),
      icon: Star,
      color: "text-amber-400",
    },
  ];

  const monthlyData: MonthlyWatchStat[] =
    chartScope === "year" && yearly
      ? yearly.monthly_watch_time
      : stats.monthly_watch_time ?? [];
  const genreData: NamedStatBucket[] =
    chartScope === "year" && yearly ? yearly.top_genres : stats.top_genres ?? [];
  const decadeData: NamedStatBucket[] =
    chartScope === "year" && yearly ? yearly.release_decades : stats.release_decades ?? [];

  const maxMonthMinutes = Math.max(1, ...monthlyData.map((m) => m.watch_minutes));
  const maxGenreCount = Math.max(1, ...genreData.map((g) => g.count));
  const maxDecadeCount = Math.max(1, ...decadeData.map((d) => d.count));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Your Watch Stats</h1>
        <p className="text-sm text-slate-400">
          Lifetime totals, monthly watch activity, favorite genres, decades, and Year-in-Review.
        </p>
      </div>

      {/* Lifetime KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <Icon className={`mb-2.5 h-5 w-5 ${card.color}`} />
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-white">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Year-in-Review Spotlight */}
      <section className="space-y-4 rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/40 via-slate-900/80 to-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-400" />
              <h2 className="text-lg font-bold text-white">
                {selectedYear} Year in Review
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Highlights, streaks, and most-watched movies &amp; shows for {selectedYear}.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => pickYear(yr)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedYear === yr
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        {loadingYear ? (
          <div className="py-8 text-center text-sm text-slate-400">
            Building {selectedYear} summary...
          </div>
        ) : !yearly ? (
          <div className="py-6 text-sm text-slate-400">
            Unable to load {selectedYear} stats.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {yearly.year} Watch Time
                </p>
                <p className="mt-1 text-xl font-bold text-white">
                  {formatDurationLong(yearly.total_watch_minutes)}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {yearly.movies_watched} movies &middot; {yearly.episodes_watched} episodes
                </p>
              </div>

              <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                  Active Days
                </p>
                <p className="mt-1 text-xl font-bold text-white">{yearly.active_days} days</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {yearly.unique_shows_watched} distinct shows tracked
                </p>
              </div>

              <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  Longest Streak
                </p>
                <p className="mt-1 text-xl font-bold text-white">
                  {yearly.longest_streak_days}{" "}
                  {yearly.longest_streak_days === 1 ? "day" : "days"}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">Consecutive days watching</p>
              </div>

              <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  <Award className="h-3.5 w-3.5 text-emerald-400" />
                  Peak Month
                </p>
                <p className="mt-1 text-xl font-bold text-white">
                  {yearly.top_month ? yearly.top_month.label : "—"}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {yearly.top_month
                    ? `${formatDurationLong(yearly.top_month.watch_minutes)} logged`
                    : "No activity recorded"}
                </p>
              </div>
            </div>

            {(yearly.top_shows.length > 0 || yearly.top_movies.length > 0) && (
              <div className="grid gap-4 lg:grid-cols-2">
                {yearly.top_shows.length > 0 && (
                  <div className="space-y-2.5 rounded-xl border border-slate-800/80 bg-slate-950/50 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                      Top Shows of {yearly.year}
                    </h3>
                    <div className="space-y-2">
                      {yearly.top_shows.map((item, idx) => {
                        const poster = tmdbImageUrl(item.poster_path, "w92");
                        return (
                          <Link
                            key={item.local_id}
                            href={`/shows/${item.local_id}`}
                            className="flex items-center gap-3 rounded-lg p-1.5 transition hover:bg-slate-800/60"
                          >
                            <span className="w-4 text-xs font-bold text-slate-500">
                              #{idx + 1}
                            </span>
                            <div className="relative h-11 w-8 shrink-0 overflow-hidden rounded bg-slate-800">
                              {poster ? (
                                <Image
                                  src={poster}
                                  alt={item.title}
                                  fill
                                  className="object-cover"
                                  sizes="32px"
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-white">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {item.plays} episodes &middot; {formatHours(item.watch_minutes)}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {yearly.top_movies.length > 0 && (
                  <div className="space-y-2.5 rounded-xl border border-slate-800/80 bg-slate-950/50 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      Top Movies of {yearly.year}
                    </h3>
                    <div className="space-y-2">
                      {yearly.top_movies.map((item, idx) => {
                        const poster = tmdbImageUrl(item.poster_path, "w92");
                        return (
                          <Link
                            key={item.local_id}
                            href={`/movies/${item.local_id}`}
                            className="flex items-center gap-3 rounded-lg p-1.5 transition hover:bg-slate-800/60"
                          >
                            <span className="w-4 text-xs font-bold text-slate-500">
                              #{idx + 1}
                            </span>
                            <div className="relative h-11 w-8 shrink-0 overflow-hidden rounded bg-slate-800">
                              {poster ? (
                                <Image
                                  src={poster}
                                  alt={item.title}
                                  fill
                                  className="object-cover"
                                  sizes="32px"
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-white">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {item.plays} {item.plays === 1 ? "play" : "plays"} &middot;{" "}
                                {formatHours(item.watch_minutes)}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Breakdown Scope Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Visual Breakdown</h2>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setChartScope("year")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              chartScope === "year"
                ? "bg-indigo-600 text-white"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {selectedYear} Only
          </button>
          <button
            type="button"
            onClick={() => setChartScope("lifetime")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              chartScope === "lifetime"
                ? "bg-indigo-600 text-white"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            All Time (Last 12m)
          </button>
        </div>
      </div>

      {/* Monthly Watch Time Chart */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Monthly Watch Time</h3>
            <p className="text-xs text-slate-400">
              Hours watched per month (
              {chartScope === "year" ? `${selectedYear}` : "rolling 12 months"})
            </p>
          </div>
        </div>

        {monthlyData.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">No watch activity yet.</p>
        ) : (
          <div className="grid h-48 grid-cols-12 items-end gap-1.5 sm:gap-2.5">
            {monthlyData.map((m) => {
              const pct =
                m.watch_minutes > 0
                  ? Math.max(8, Math.round((m.watch_minutes / maxMonthMinutes) * 100))
                  : 0;
              return (
                <div
                  key={m.month}
                  title={`${m.label}: ${formatDurationLong(m.watch_minutes)} (${m.movies_count} movies, ${m.episodes_count} episodes)`}
                  className="group flex h-full flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-[10px] font-medium text-slate-400 opacity-0 transition group-hover:opacity-100">
                    {m.watch_minutes > 0 ? formatHours(m.watch_minutes) : "0h"}
                  </span>
                  <div className="flex w-full flex-1 items-end rounded-t-md bg-slate-950/60 px-0.5 pt-2">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        m.watch_minutes > 0
                          ? "bg-gradient-to-t from-indigo-600 to-cyan-400 group-hover:from-indigo-500 group-hover:to-cyan-300"
                          : "bg-slate-800/50"
                      }`}
                      style={{ height: m.watch_minutes > 0 ? `${pct}%` : "4px" }}
                    />
                  </div>
                  <span className="max-w-full truncate text-[10px] font-medium text-slate-400">
                    {m.label.slice(0, 3)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Top Genres & Release Decades */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-white">Top Genres</h3>
          <p className="mb-4 text-xs text-slate-400">
            Most-watched genres by plays &amp; hours
          </p>
          {genreData.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No genre data available for this period yet.
            </p>
          ) : (
            <div className="space-y-3">
              {genreData.map((g) => {
                const widthPct = Math.max(8, Math.round((g.count / maxGenreCount) * 100));
                return (
                  <div key={g.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{g.name}</span>
                      <span className="text-slate-400">
                        {g.count} plays &middot; {formatHours(g.watch_minutes)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h3 className="text-sm font-semibold text-white">Release Decades</h3>
          <p className="mb-4 text-xs text-slate-400">
            Distribution by original release decade
          </p>
          {decadeData.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No decade breakdown available for this period yet.
            </p>
          ) : (
            <div className="space-y-3">
              {decadeData.map((d) => {
                const widthPct = Math.max(8, Math.round((d.count / maxDecadeCount) * 100));
                return (
                  <div key={d.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-200">{d.name}</span>
                      <span className="text-slate-400">
                        {d.count} plays &middot; {formatHours(d.watch_minutes)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
