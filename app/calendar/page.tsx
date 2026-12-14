"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  Tv,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  ApiError,
  CalendarResponse,
  tmdbImageUrl,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

function localTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysIso(iso: string, delta: number): string {
  const base = new Date(`${iso}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + delta);
  return base.toISOString().slice(0, 10);
}

function formatDayHeading(iso: string, todayIso: string): string {
  if (iso === todayIso) return "Today";
  if (iso === addDaysIso(todayIso, 1)) return "Tomorrow";
  if (iso === addDaysIso(todayIso, -1)) return "Yesterday";
  const parsed = new Date(`${iso}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export default function CalendarPage() {
  const { user, loading: authLoading } = useAuth();
  const todayIso = useMemo(() => localTodayIso(), []);

  const [startDate, setStartDate] = useState<string>(() => localTodayIso());
  const [days, setDays] = useState<number>(14);
  const [typeFilter, setTypeFilter] = useState<"all" | "episodes" | "movies">("all");
  const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const busyEpisodes = useBusySet<number>();

  const loadCalendar = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const data = await apiFetch<CalendarResponse>(
        `/api/proxy/calendar?start_date=${startDate}&days=${days}`
      );
      setCalendar(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load airing calendar");
    } finally {
      setLoading(false);
    }
  }, [user, startDate, days]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<CalendarResponse>(
      `/api/proxy/calendar?start_date=${startDate}&days=${days}`
    )
      .then((data) => {
        if (active) {
          setCalendar(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Failed to load airing calendar");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, startDate, days]);

  async function markEpisodeWatched(episodeId: number) {
    busyEpisodes.add(episodeId);
    setError(null);
    try {
      await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
        method: "POST",
      });
      await loadCalendar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to mark episode watched");
    } finally {
      busyEpisodes.remove(episodeId);
    }
  }

  function buildPublicFeedUrl(): string | null {
    if (!calendar?.feed_path) return null;
    const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
    if (apiBase) {
      return `${apiBase}${calendar.feed_path}`;
    }
    if (typeof window !== "undefined") {
      const proxied = calendar.feed_path.replace(/^\/api\/v1\//, "/api/proxy/");
      return `${window.location.origin}${proxied}`;
    }
    return calendar.feed_path;
  }

  async function copyFeedUrl() {
    const url = buildPublicFeedUrl();
    if (!url || typeof navigator === "undefined" || !navigator.clipboard) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const visibleDays = useMemo(() => {
    if (!calendar) return [];
    return calendar.dates
      .map((day) => ({
        ...day,
        episodes: typeFilter === "movies" ? [] : day.episodes,
        movies: typeFilter === "episodes" ? [] : day.movies,
      }))
      .filter((day) => day.episodes.length > 0 || day.movies.length > 0);
  }, [calendar, typeFilter]);

  const publicFeedUrl = buildPublicFeedUrl();

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-slate-100">Personal Airing Calendar</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Upcoming &amp; recent episodes from your tracked and watchlisted shows, plus watchlisted movie releases.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setStartDate((prev) => addDaysIso(prev, -7));
              }}
              title="Previous 7 days"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setStartDate(todayIso);
              }}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                startDate === todayIso
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setStartDate((prev) => addDaysIso(prev, 7));
              }}
              title="Next 7 days"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {authLoading ? (
        <div className="text-sm text-slate-400">Checking session...</div>
      ) : !user ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">
          <Link href="/login?next=/calendar" className="font-semibold text-indigo-400 underline">
            Sign in
          </Link>{" "}
          to view your personal airing calendar and subscribe in Apple/Google Calendar.
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Range:</span>
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setDays(d);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    days === d
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {d} days
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setStartDate(addDaysIso(todayIso, -3));
                  setDays(17);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  startDate === addDaysIso(todayIso, -3) && days === 17
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Recent + Upcoming
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All (${(calendar?.total_episodes ?? 0) + (calendar?.total_movies ?? 0)})` },
                  { id: "episodes", label: `Episodes (${calendar?.total_episodes ?? 0})` },
                  { id: "movies", label: `Movies (${calendar?.total_movies ?? 0})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    typeFilter === tab.id
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {publicFeedUrl && (
            <div className="flex flex-col gap-3 rounded-2xl border border-indigo-500/25 bg-indigo-950/20 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-indigo-300">
                  Apple / Google Calendar Sync (.ics)
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-400">{publicFeedUrl}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={copyFeedUrl}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? "Copied!" : "Copy Feed URL"}
                </button>
                <a
                  href={publicFeedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .ics
                </a>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-sm text-slate-400">Loading your airing schedule...</div>
          ) : visibleDays.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
              No episodes or watchlisted movie releases between{" "}
              <span className="font-semibold text-slate-200">{calendar?.start_date}</span> and{" "}
              <span className="font-semibold text-slate-200">{calendar?.end_date}</span>.
            </div>
          ) : (
            <div className="space-y-6">
              {visibleDays.map((day) => {
                const heading = formatDayHeading(day.date, todayIso);
                const isToday = day.date === todayIso;
                return (
                  <section key={day.date} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-base font-bold ${
                            isToday ? "text-emerald-400" : "text-slate-100"
                          }`}
                        >
                          {heading}
                        </span>
                        <span className="text-xs text-slate-400">{day.date}</span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {day.episodes.length + day.movies.length} item
                        {day.episodes.length + day.movies.length === 1 ? "" : "s"}
                      </span>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {day.episodes.map(({ show, episode, watched, air_date }) => {
                        const poster = tmdbImageUrl(show.poster_path, "w185");
                        const canMark = air_date <= todayIso;
                        const isBusy = busyEpisodes.has(episode.id);
                        return (
                          <div
                            key={`ep-${episode.id}`}
                            className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3"
                          >
                            <Link
                              href={`/shows/${show.id}`}
                              className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                            >
                              {poster ? (
                                <Image
                                  src={poster}
                                  alt={show.name}
                                  fill
                                  className="object-cover"
                                  sizes="56px"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                                  TV
                                </div>
                              )}
                            </Link>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-400">
                                <Tv className="h-3 w-3 shrink-0" />
                                <span>
                                  S{episode.season_number}E{episode.episode_number}
                                </span>
                                {watched && (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                    Watched
                                  </span>
                                )}
                              </div>
                              <Link
                                href={`/shows/${show.id}`}
                                className="mt-0.5 block truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                              >
                                {show.name}
                              </Link>
                              <p className="truncate text-xs text-slate-300">{episode.name}</p>
                            </div>

                            {!watched && canMark && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => markEpisodeWatched(episode.id)}
                                title="Mark episode watched"
                                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {isBusy ? "..." : "Watch"}
                              </button>
                            )}
                          </div>
                        );
                      })}

                      {day.movies.map(({ movie, watched }) => {
                        const poster = tmdbImageUrl(movie.poster_path, "w185");
                        return (
                          <div
                            key={`movie-${movie.id}`}
                            className="flex items-center gap-3 rounded-2xl border border-cyan-500/25 bg-slate-900/70 p-3"
                          >
                            <Link
                              href={`/movies/${movie.id}`}
                              className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-800"
                            >
                              {poster ? (
                                <Image
                                  src={poster}
                                  alt={movie.title}
                                  fill
                                  className="object-cover"
                                  sizes="56px"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                                  Movie
                                </div>
                              )}
                            </Link>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-400">
                                <Film className="h-3 w-3 shrink-0" />
                                <span>Movie Release</span>
                                {watched && (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                    Watched
                                  </span>
                                )}
                              </div>
                              <Link
                                href={`/movies/${movie.id}`}
                                className="mt-0.5 block truncate text-sm font-semibold text-slate-100 hover:text-cyan-300"
                              >
                                {movie.title}
                              </Link>
                              <p className="text-xs text-slate-400">From your watchlist</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
