"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Bookmark, CalendarClock, Check, CheckCheck, Eye, EyeOff, Layers, ListChecks, RotateCcw, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AddToListButton } from "@/components/AddToListButton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ContentSuitabilityPanel } from "@/components/ContentSuitabilityPanel";
import { Pagination } from "@/components/Pagination";
import { RatingBar } from "@/components/RatingBar";
import { TitleExtrasSection } from "@/components/TitleExtrasSection";
import { WhereToWatch } from "@/components/WhereToWatch";
import {
  apiFetch,
  apiFetchCached,
  ApiError,
  Episode,
  parseTitleRouteId,
  ShowDetail,
  ShowProgress,
  tmdbImageUrl,
} from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

const EPISODES_PER_PAGE = 24;

interface CatchUpTarget {
  ep: Episode;
  priorInSeasonCount: number;
  previousSeasonsCount: number;
}

type UnwatchTarget =
  | { kind: "season"; seasonId: number; label: string }
  | { kind: "show"; showName: string };

export default function ShowDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const { localId: paramLocalId, tmdbId: paramTmdbId } = parseTitleRouteId(params.id);

  const hasValidRouteId = Boolean(paramLocalId || paramTmdbId);
  const [show, setShow] = useState<ShowDetail | null>(null);
  const [progress, setProgress] = useState<ShowProgress | null>(null);
  const [watchedEpisodeIds, setWatchedEpisodeIds] = useState<Set<number>>(new Set());
  const [activeSeason, setActiveSeason] = useState<number>(1);
  const [episodePage, setEpisodePage] = useState<number>(1);
  const [loading, setLoading] = useState(hasValidRouteId);
  const [loadError, setLoadError] = useState<string | null>(
    hasValidRouteId ? null : "Invalid show identifier."
  );
  const [busy, setBusy] = useState(false);
  const busyEpisodes = useBusySet<number>();
  const [actionError, setActionError] = useState<string | null>(null);
  const [catchUpTarget, setCatchUpTarget] = useState<CatchUpTarget | null>(null);
  const [unwatchTarget, setUnwatchTarget] = useState<UnwatchTarget | null>(null);
  const [backdateEp, setBackdateEp] = useState<Episode | null>(null);
  const [backdateValue, setBackdateValue] = useState("");

  const resolvedShowId = show?.id ?? paramLocalId;

  const refreshProgress = useCallback(async () => {
    if (!user || !resolvedShowId) return;
    const prog = await apiFetch<ShowProgress>(
      `/api/proxy/tracking/shows/${resolvedShowId}/progress`
    );
    setProgress(prog);
    setWatchedEpisodeIds(new Set(prog.watched_episode_ids || []));
  }, [resolvedShowId, user]);

  useEffect(() => {
    if (!paramLocalId && !paramTmdbId) return;
    let active = true;
    const endpoint = paramTmdbId
      ? `/api/proxy/catalog/tmdb/shows/${paramTmdbId}`
      : `/api/proxy/catalog/shows/${paramLocalId}`;
    apiFetchCached<ShowDetail>(endpoint, 120_000)
      .then((showData) => {
        if (!active) return;
        setShow(showData);
        const nonSpecial = showData.seasons.filter((s) => s.tmdb_season_number > 0);
        if (nonSpecial.length > 0) {
          setActiveSeason((prev) =>
            showData.seasons.some((s) => s.tmdb_season_number === prev)
              ? prev
              : nonSpecial[0].tmdb_season_number
          );
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof ApiError ? err.message : "Failed to load show.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [paramLocalId, paramTmdbId]);

  useEffect(() => {
    if (!user || !resolvedShowId) return;
    let active = true;
    apiFetch<ShowProgress>(`/api/proxy/tracking/shows/${resolvedShowId}/progress`)
      .then((prog) => {
        if (!active) return;
        setProgress(prog);
        setWatchedEpisodeIds(new Set(prog.watched_episode_ids || []));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [resolvedShowId, user]);

  useEffect(() => {
    if (!catchUpTarget) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) {
        setCatchUpTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [catchUpTarget, busy]);

  async function watchEpisode(
    episodeId: number,
    markPreviousInSeason: boolean,
    markPreviousSeasons: boolean,
    customWatchedAtIso?: string
  ) {
    setActionError(null);
    const isBulkCatchUp = markPreviousInSeason || markPreviousSeasons;
    if (isBulkCatchUp) {
      setBusy(true);
    } else {
      busyEpisodes.add(episodeId);
    }
    try {
      await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
        method: "POST",
        body: JSON.stringify({
          mark_previous_in_season: markPreviousInSeason,
          mark_previous_seasons: markPreviousSeasons,
          ...(customWatchedAtIso ? { watched_at: customWatchedAtIso } : {}),
        }),
      });
      setCatchUpTarget(null);
      setBackdateEp(null);
      await refreshProgress();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to mark episode watched");
    } finally {
      if (isBulkCatchUp) {
        setBusy(false);
      } else {
        busyEpisodes.remove(episodeId);
      }
    }
  }

  function openEpisodeBackdate(ep: Episode) {
    const tzOffsetMs = new Date().getTimezoneOffset() * 60_000;
    setBackdateValue(new Date(Date.now() - tzOffsetMs).toISOString().slice(0, 16));
    setBackdateEp(ep);
  }

  function submitEpisodeBackdate(e: FormEvent) {
    e.preventDefault();
    if (!backdateEp || !backdateValue) return;
    const parsed = new Date(backdateValue);
    if (Number.isNaN(parsed.getTime())) {
      setActionError("Please enter a valid date and time.");
      return;
    }
    void watchEpisode(backdateEp.id, false, false, parsed.toISOString());
  }

  async function unwatchEpisode(episodeId: number) {
    setActionError(null);
    busyEpisodes.add(episodeId);
    try {
      await apiFetch(`/api/proxy/tracking/episodes/${episodeId}/watch`, {
        method: "DELETE",
      });
      await refreshProgress();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to unwatch episode");
    } finally {
      busyEpisodes.remove(episodeId);
    }
  }

  async function handleEpisodeWatchClick(ep: Episode) {
    const isWatched = watchedEpisodeIds.has(ep.id);
    if (isWatched) {
      await watchEpisode(ep.id, false, false);
      return;
    }

    if (!show) {
      await watchEpisode(ep.id, false, false);
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const isEligible = (candidate: Episode) =>
      !candidate.air_date || candidate.air_date <= todayStr;

    let priorInSeasonCount = 0;
    let previousSeasonsCount = 0;
    for (const s of show.seasons) {
      if (s.tmdb_season_number === ep.season_number) {
        for (const cand of s.episodes) {
          if (
            cand.episode_number < ep.episode_number &&
            isEligible(cand) &&
            !watchedEpisodeIds.has(cand.id)
          ) {
            priorInSeasonCount += 1;
          }
        }
      } else if (s.tmdb_season_number > 0 && s.tmdb_season_number < ep.season_number) {
        for (const cand of s.episodes) {
          if (isEligible(cand) && !watchedEpisodeIds.has(cand.id)) {
            previousSeasonsCount += 1;
          }
        }
      }
    }

    if (priorInSeasonCount === 0 && previousSeasonsCount === 0) {
      await watchEpisode(ep.id, false, false);
      return;
    }

    setCatchUpTarget({
      ep,
      priorInSeasonCount,
      previousSeasonsCount,
    });
  }

  async function markSeasonWatched(seasonId: number, rewatch = false) {
    setActionError(null);
    setBusy(true);
    try {
      await apiFetch(`/api/proxy/tracking/seasons/${seasonId}/watch`, {
        method: "POST",
        body: JSON.stringify({ rewatch }),
      });
      await refreshProgress();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to mark season watched");
    } finally {
      setBusy(false);
    }
  }

  async function executeConfirmedUnwatch() {
    if (!unwatchTarget) return;
    setActionError(null);
    setBusy(true);
    try {
      const endpoint =
        unwatchTarget.kind === "season"
          ? `/api/proxy/tracking/seasons/${unwatchTarget.seasonId}/watch`
          : `/api/proxy/tracking/shows/${resolvedShowId}/watch`;
      await apiFetch(endpoint, { method: "DELETE" });
      await refreshProgress();
      setUnwatchTarget(null);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to remove watch history"
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleHidden() {
    if (!show) return;
    setActionError(null);
    setBusy(true);
    try {
      const nextHidden = !progress?.hidden;
      await apiFetch(`/api/proxy/tracking/shows/${show.id}/hide`, {
        method: nextHidden ? "POST" : "DELETE",
      });
      await refreshProgress();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to update show visibility");
    } finally {
      setBusy(false);
    }
  }

  async function toggleWatchlist() {
    if (!show) return;
    setActionError(null);
    setBusy(true);
    try {
      if (progress?.watchlist_id) {
        await apiFetch(`/api/proxy/tracking/watchlist/${progress.watchlist_id}`, {
          method: "DELETE",
        });
      } else {
        await apiFetch("/api/proxy/tracking/watchlist", {
          method: "POST",
          body: JSON.stringify({ item_type: "show", item_id: show.id }),
        });
      }
      await refreshProgress();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Failed to update watchlist");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading show...</div>;
  }
  if (!show) {
    return (
      <div className="py-12 text-center text-slate-400">
        {loadError ?? "Show not found."}
      </div>
    );
  }

  const poster = tmdbImageUrl(show.poster_path, "w500");
  const currentSeason = show.seasons.find((s) => s.tmdb_season_number === activeSeason);
  const seasonEpisodes = currentSeason?.episodes ?? [];
  const totalEpPages = Math.ceil(seasonEpisodes.length / EPISODES_PER_PAGE);
  const safeEpPage = Math.min(episodePage, Math.max(1, totalEpPages));
  const pagedEpisodes = seasonEpisodes.slice(
    (safeEpPage - 1) * EPISODES_PER_PAGE,
    safeEpPage * EPISODES_PER_PAGE
  );

  function getEpisodePlays(episodeId: number): number {
    const mapPlays = progress?.episode_plays?.[String(episodeId)];
    if (typeof mapPlays === "number" && mapPlays > 0) return mapPlays;
    return watchedEpisodeIds.has(episodeId) ? 1 : 0;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const eligibleSeasonEps = seasonEpisodes.filter(
    (ep) => !ep.air_date || ep.air_date <= todayIso
  );
  const seasonUnwatchedCount = eligibleSeasonEps.filter(
    (ep) => getEpisodePlays(ep.id) === 0
  ).length;
  const seasonHasAnyWatched = eligibleSeasonEps.some((ep) => getEpisodePlays(ep.id) > 0);
  const seasonAnyWatched = seasonEpisodes.some((ep) => getEpisodePlays(ep.id) > 0);
  const seasonAllWatched = eligibleSeasonEps.length > 0 && seasonUnwatchedCount === 0;
  const minSeasonPlays = seasonAllWatched
    ? Math.min(...eligibleSeasonEps.map((ep) => getEpisodePlays(ep.id)))
    : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6 md:flex-row">
        <div className="relative mx-auto h-64 w-44 shrink-0 overflow-hidden rounded-xl bg-slate-800 sm:h-72 sm:w-48 md:mx-0">
          {poster ? (
            <Image src={poster} alt={show.name} fill priority className="object-cover" sizes="192px" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              No poster
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-100 sm:text-3xl">{show.name}</h1>
              {show.year && (
                <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-sm text-slate-300">
                  {show.year}
                </span>
              )}
              {show.status && (
                <span className="rounded-lg border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300">
                  {show.status}
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{show.overview}</p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
              <span>TMDB: {show.tmdb_id}</span>
              {show.imdb_id && <span>IMDB: {show.imdb_id}</span>}
              {show.tvdb_id && <span>TVDB: {show.tvdb_id}</span>}
            </div>
          </div>

          {user && (
            <div className="space-y-4">
              {progress && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      {progress.episodes_watched} / {progress.aired_episodes} aired episodes watched
                    </span>
                    <span className="font-semibold text-emerald-400">
                      {progress.progress_percent}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, progress.progress_percent)}%` }}
                    />
                  </div>
                </div>
              )}

              {actionError && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {actionError}
                </p>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={toggleWatchlist}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 sm:w-auto"
                >
                  <Bookmark className="h-3.5 w-3.5 text-cyan-400" />
                  {progress?.watchlist_id ? "Remove from Watchlist" : "Add to Watchlist"}
                </button>
                <AddToListButton
                  itemType="show"
                  localId={show.id}
                  tmdbId={show.tmdb_id}
                  title={show.name}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={toggleHidden}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold disabled:opacity-50 sm:w-auto ${
                    progress?.hidden
                      ? "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                      : "border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-500/50 hover:text-amber-200"
                  }`}
                >
                  {progress?.hidden ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-amber-300" />
                      Restore to Up Next
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                      Drop / Hide Show
                    </>
                  )}
                </button>
                {watchedEpisodeIds.size > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setUnwatchTarget({ kind: "show", showName: show.name })
                    }
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 disabled:opacity-50 sm:w-auto"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                    Unwatch All Seasons
                  </button>
                )}
                <RatingBar
                  itemType="show"
                  itemId={show.id}
                  currentRating={progress?.rating}
                  onUpdated={(nextRating) => {
                    setProgress((prev) => (prev ? { ...prev, rating: nextRating } : prev));
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <ContentSuitabilityPanel mediaType="show" itemId={show.id} />

      <WhereToWatch mediaType="tv" localId={show.id} title={show.name} />

      <TitleExtrasSection
        mediaType="tv"
        cast={show.cast}
        crew={show.crew}
        trailers={show.trailers}
        similar={show.similar}
      />

      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
            {show.seasons.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setActiveSeason(s.tmdb_season_number);
                  setEpisodePage(1);
                }}
                className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeSeason === s.tmdb_season_number
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                {s.tmdb_season_number === 0 ? "Specials" : `Season ${s.tmdb_season_number}`}
              </button>
            ))}
          </div>

          {user && currentSeason && (
            <div className="flex flex-wrap items-center gap-2">
              {!seasonAllWatched && (
                <button
                  type="button"
                  onClick={() => markSeasonWatched(currentSeason.id, false)}
                  disabled={busy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <CheckCheck className="h-4 w-4" />
                  Mark Season Watched
                </button>
              )}

              {seasonAllWatched ? (
                <button
                  type="button"
                  onClick={() => markSeasonWatched(currentSeason.id, true)}
                  disabled={busy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {`Watched (${minSeasonPlays}x) — Log Rewatch`}
                </button>
              ) : seasonHasAnyWatched ? (
                <button
                  type="button"
                  onClick={() => markSeasonWatched(currentSeason.id, true)}
                  disabled={busy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-indigo-400" />
                  Rewatch Season
                </button>
              ) : null}

              {seasonAnyWatched && (
                <button
                  type="button"
                  onClick={() =>
                    setUnwatchTarget({
                      kind: "season",
                      seasonId: currentSeason.id,
                      label:
                        currentSeason.name || `Season ${currentSeason.tmdb_season_number}`,
                    })
                  }
                  disabled={busy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                  Unwatch Season
                </button>
              )}
            </div>
          )}
        </div>

        {currentSeason && (
          <>
            <div className="divide-y divide-slate-800 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
              {pagedEpisodes.map((ep) => {
                const plays = getEpisodePlays(ep.id);
                const watched = plays > 0;
                const epBusy = busy || busyEpisodes.has(ep.id);
                return (
                  <div
                    key={ep.id}
                    className="flex flex-col gap-2.5 px-3.5 py-3 hover:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-3.5"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-100">
                            <span className="mr-2 font-mono text-indigo-400">
                              E{String(ep.episode_number).padStart(2, "0")}
                            </span>
                            {ep.name}
                          </p>
                          {watched && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                              <Check className="h-3 w-3" />
                              {plays}x watched
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                          {ep.air_date || "TBA"} {ep.runtime ? `· ${ep.runtime}m` : ""}
                          {ep.overview ? ` — ${ep.overview}` : ""}
                        </p>
                      </div>
                      <ContentSuitabilityPanel
                        mediaType="show"
                        itemId={show.id}
                        season={ep.season_number}
                        episode={ep.episode_number}
                        compact
                      />
                    </div>

                    {user && (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {watched ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEpisodeWatchClick(ep)}
                              disabled={epBusy}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-indigo-600 hover:text-white disabled:opacity-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              + Log Rewatch
                            </button>
                            <button
                              type="button"
                              onClick={() => unwatchEpisode(ep.id)}
                              disabled={epBusy}
                              className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
                            >
                              Unwatch
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleEpisodeWatchClick(ep)}
                            disabled={epBusy}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-indigo-600 hover:text-white disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Watch
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEpisodeBackdate(ep)}
                          disabled={epBusy}
                          title="Log play with custom date"
                          className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-slate-100 disabled:opacity-50"
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <Pagination
              page={safeEpPage}
              pages={totalEpPages}
              total={seasonEpisodes.length}
              limit={EPISODES_PER_PAGE}
              onPageChange={(p) => setEpisodePage(p)}
            />
          </>
        )}
      </div>

      {backdateEp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!busy && !busyEpisodes.has(backdateEp.id)) setBackdateEp(null);
          }}
        >
          <form
            onSubmit={submitEpisodeBackdate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-slate-100">
              Log S{backdateEp.season_number}E{backdateEp.episode_number} with Custom Date
            </h3>
            <p className="mt-1 text-xs text-slate-400">{backdateEp.name}</p>
            <div className="mt-4 space-y-3">
              <input
                type="datetime-local"
                required
                value={backdateValue}
                onChange={(e) => setBackdateValue(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
              {backdateEp.air_date && (
                <button
                  type="button"
                  onClick={() => setBackdateValue(`${backdateEp.air_date!.slice(0, 10)}T20:00`)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
                >
                  Use Air Date ({backdateEp.air_date})
                </button>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBackdateEp(null)}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyEpisodes.has(backdateEp.id)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {busyEpisodes.has(backdateEp.id) ? "Saving..." : "Log Play"}
              </button>
            </div>
          </form>
        </div>
      )}

      {catchUpTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!busy) setCatchUpTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-100">
              Mark S{catchUpTarget.ep.season_number}E{catchUpTarget.ep.episode_number} as watched
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              &ldquo;{catchUpTarget.ep.name}&rdquo; has earlier unwatched episodes. Choose what to
              mark as watched:
            </p>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => watchEpisode(catchUpTarget.ep.id, false, false)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-left text-xs font-semibold text-slate-200 transition hover:border-indigo-500/60 hover:bg-slate-800 disabled:opacity-50"
              >
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                  Only S{catchUpTarget.ep.season_number}E{catchUpTarget.ep.episode_number}
                </span>
                <span className="shrink-0 text-[11px] font-normal text-slate-400">1 episode</span>
              </button>

              {catchUpTarget.priorInSeasonCount > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => watchEpisode(catchUpTarget.ep.id, true, false)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl bg-indigo-600 px-4 py-3 text-left text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  <span className="flex items-center gap-2">
                    <ListChecks className="h-4 w-4 shrink-0" />
                    Mark previous episodes in Season {catchUpTarget.ep.season_number} too
                  </span>
                  <span className="shrink-0 text-[11px] font-normal text-indigo-100">
                    {catchUpTarget.priorInSeasonCount + 1} episodes
                  </span>
                </button>
              )}

              {catchUpTarget.previousSeasonsCount > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    watchEpisode(
                      catchUpTarget.ep.id,
                      catchUpTarget.priorInSeasonCount > 0,
                      true
                    )
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-left text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  <span className="flex items-center gap-2">
                    <Layers className="h-4 w-4 shrink-0" />
                    {catchUpTarget.priorInSeasonCount > 0
                      ? `Mark previous in Season ${catchUpTarget.ep.season_number} + all previous seasons`
                      : "Mark all episodes in previous season(s) too"}
                  </span>
                  <span className="shrink-0 text-[11px] font-normal text-emerald-100">
                    {catchUpTarget.priorInSeasonCount + catchUpTarget.previousSeasonsCount + 1} episodes
                  </span>
                </button>
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => setCatchUpTarget(null)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(unwatchTarget)}
        title={
          unwatchTarget?.kind === "season"
            ? `Unwatch ${unwatchTarget.label}?`
            : "Unwatch all episodes across all seasons?"
        }
        description={
          unwatchTarget?.kind === "season"
            ? `This will remove all watch history entries for episodes in ${unwatchTarget.label}.`
            : `This will remove all watch history entries across every season of ${unwatchTarget?.kind === "show" ? unwatchTarget.showName : "this show"}.`
        }
        confirmLabel={
          unwatchTarget?.kind === "season" ? "Unwatch Season" : "Unwatch All Seasons"
        }
        confirmTone="danger"
        loading={busy}
        onConfirm={executeConfirmedUnwatch}
        onCancel={() => {
          if (!busy) setUnwatchTarget(null);
        }}
      />
    </div>
  );
}
