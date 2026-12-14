"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  ArchiveRestore,
  CheckCircle2,
  Download,
  FileJson,
  Upload,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

interface BackupJob {
  job_id: string;
  kind: string;
  status: "queued" | "running" | "completed" | "failed";
  percent: number;
  total_movies: number;
  processed_movies: number;
  imported_movies: number;
  watchlisted_movies: number;
  total_shows: number;
  processed_shows: number;
  total_episodes: number;
  imported_episodes: number;
  watchlisted_shows: number;
  skipped_duplicates: number;
  not_found: string[];
  not_found_count: number;
  error: string | null;
  created_at: string;
  finished_at: string | null;
}

export default function BackupRestorePage() {
  const { user, loading: authLoading } = useAuth();
  const [tvtimeFiles, setTvtimeFiles] = useState<FileList | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [jsonFile, setJsonFile] = useState<File | null>(null);

  const [activeJob, setActiveJob] = useState<BackupJob | null>(null);
  const [recentJobs, setRecentJobs] = useState<BackupJob[]>([]);
  const [submittingTvTime, setSubmittingTvTime] = useState(false);
  const [submittingJson, setSubmittingJson] = useState(false);
  const [jsonResult, setJsonResult] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    fetch("/api/proxy/backup/jobs", { cache: "no-store" })
      .then(async (res) => {
        if (!active || !res.ok) return;
        const jobs = (await res.json()) as BackupJob[];
        setRecentJobs(jobs);
        const running = jobs.find((j) => j.status === "queued" || j.status === "running");
        if (running) setActiveJob(running);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const activeJobId = activeJob?.job_id ?? null;
  const activeJobRunning =
    activeJob?.status === "queued" || activeJob?.status === "running";

  useEffect(() => {
    if (!activeJobId || !activeJobRunning) {
      return;
    }
    const timer = setInterval(async () => {
      if (typeof document !== "undefined" && document.hidden) {
        return;
      }
      try {
        const res = await fetch(`/api/proxy/backup/jobs/${activeJobId}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const updated = (await res.json()) as BackupJob;
        setActiveJob(updated);
        if (updated.status === "completed" || updated.status === "failed") {
          setRecentJobs((prev) => [
            updated,
            ...prev.filter((j) => j.job_id !== updated.job_id),
          ]);
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [activeJobId, activeJobRunning]);

  async function handleTvTimeImport(e: FormEvent) {
    e.preventDefault();
    if (!tvtimeFiles || tvtimeFiles.length === 0) return;
    setError(null);
    setSubmittingTvTime(true);
    try {
      const form = new FormData();
      Array.from(tvtimeFiles).forEach((f) => form.append("files", f));
      form.append("skip_duplicates", skipDuplicates ? "true" : "false");

      const res = await fetch("/api/proxy/backup/import/tvtime", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.detail || "Failed to start TV Time import");
        return;
      }
      setActiveJob(data as BackupJob);
    } catch {
      setError("Network error while uploading backup files");
    } finally {
      setSubmittingTvTime(false);
    }
  }

  async function downloadBackup(url: string, fallbackName: string) {
    setError(null);
    try {
      const res = await fetch(url);
      if (!res.ok) {
        setError("Failed to export backup");
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const match = /filename="?([^"]+)"?/i.exec(cd);
      const filename = match ? match[1] : fallbackName;
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      setError("Network error while exporting backup");
    }
  }

  async function handleJsonImport(e: FormEvent) {
    e.preventDefault();
    if (!jsonFile) return;
    setError(null);
    setJsonResult(null);
    setSubmittingJson(true);
    try {
      const form = new FormData();
      form.append("file", jsonFile);
      const res = await fetch("/api/proxy/backup/import/json", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.detail || "Failed to restore JSON backup");
        return;
      }
      setJsonResult(data as Record<string, number>);
    } catch {
      setError("Network error while restoring JSON backup");
    } finally {
      setSubmittingJson(false);
    }
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Checking session...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <ArchiveRestore className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
        <h1 className="text-lg font-semibold text-slate-100">Sign in to Backup &amp; Restore</h1>
        <p className="mt-2 text-sm text-slate-400">
          Import TV Time CSV/ZIP backups or export your TrackIT library.
        </p>
        <Link
          href="/login?next=/settings/backup"
          className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Backup &amp; Restore</h1>
        <p className="text-sm text-slate-400">
          Import TV Time CSV/ZIP exports (compatible with Trakt&apos;s TV Time backup format), or
          export and restore full TrackIT JSON backups.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Export TrackIT JSON Section */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FileJson className="h-5 w-5 shrink-0 text-indigo-400" />
              <h2 className="text-base font-semibold text-slate-100">
                Export Full TrackIT Backup (JSON)
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Lossless backup including watch history, watchlist, ratings (1&ndash;10), and paused
              playback progress.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadBackup("/api/proxy/backup/export/json", "trackit-backup.json")
            }
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 sm:w-auto"
          >
            <Download className="h-4 w-4" />
            Download TrackIT JSON
          </button>
        </div>
      </section>

      {/* Import TV Time CSV / ZIP */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <Upload className="h-5 w-5 shrink-0 text-cyan-400" />
          <h2 className="text-lg font-semibold text-slate-100">Import TV Time Backup (CSV / ZIP)</h2>
        </div>
        <p className="mt-1 break-words text-xs text-slate-400">
          Select <code className="text-slate-300">tvtime-movies-*.csv</code>,{" "}
          <code className="text-slate-300">tvtime-series-episodes-*.csv</code>, or a{" "}
          <code className="text-slate-300">.zip</code> archive containing them. Watched items are
          logged with timestamps and rewatches; unwatched movies/shows are added to your watchlist.
        </p>

        <form onSubmit={handleTvTimeImport} className="mt-5 space-y-4">
          <input
            type="file"
            multiple
            accept=".csv,.zip"
            onChange={(e) => setTvtimeFiles(e.target.files)}
            className="block w-full min-w-0 max-w-full cursor-pointer overflow-hidden text-ellipsis rounded-xl border border-dashed border-slate-700 bg-slate-950 px-3 py-3.5 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500 sm:px-4 sm:py-4"
          />

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={skipDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
              className="h-4 w-4 shrink-0 rounded border-slate-700 bg-slate-950 text-indigo-600"
            />
            Skip duplicate plays already present in TrackIT
          </label>

          <button
            type="submit"
            disabled={submittingTvTime || !tvtimeFiles || tvtimeFiles.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50 sm:w-auto"
          >
            <Upload className="h-4 w-4" />
            {submittingTvTime ? "Uploading..." : "Start TV Time Import"}
          </button>
        </form>

        {activeJob && (
          <div className="mt-6 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-indigo-300">
                Job {activeJob.job_id.slice(0, 8)} &middot; {activeJob.status}
              </span>
              <span className="font-semibold text-slate-100">{activeJob.percent}%</span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  activeJob.status === "failed" ? "bg-rose-500" : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, activeJob.percent)}%` }}
              />
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                Movies: {activeJob.processed_movies}/{activeJob.total_movies} (
                {activeJob.imported_movies} logged, {activeJob.watchlisted_movies} watchlisted)
              </div>
              <div>
                Shows: {activeJob.processed_shows}/{activeJob.total_shows} (
                {activeJob.watchlisted_shows} watchlisted)
              </div>
              <div>Episodes logged: {activeJob.imported_episodes}</div>
              <div>Skipped duplicates: {activeJob.skipped_duplicates}</div>
            </div>

            {activeJob.error && (
              <p className="text-xs text-rose-400">Error: {activeJob.error}</p>
            )}

            {activeJob.not_found_count > 0 && (
              <details className="text-xs text-amber-300">
                <summary className="cursor-pointer font-medium">
                  {activeJob.not_found_count} items could not be matched on TMDB
                </summary>
                <ul className="mt-2 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5 text-slate-400">
                  {activeJob.not_found.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
      </section>

      {/* Restore TrackIT JSON */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <ArchiveRestore className="h-5 w-5 shrink-0 text-indigo-400" />
          <h2 className="text-lg font-semibold text-slate-100">Restore TrackIT JSON Backup</h2>
        </div>

        <form onSubmit={handleJsonImport} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => setJsonFile(e.target.files?.[0] ?? null)}
            className="w-full min-w-0 max-w-full flex-1 cursor-pointer overflow-hidden text-ellipsis rounded-xl border border-dashed border-slate-700 bg-slate-950 px-3 py-3 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white sm:px-4"
          />
          <button
            type="submit"
            disabled={submittingJson || !jsonFile}
            className="w-full rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 sm:w-auto"
          >
            {submittingJson ? "Restoring..." : "Restore JSON"}
          </button>
        </form>

        {jsonResult && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Restored {jsonResult.history} history entries, {jsonResult.watchlist} watchlist items,{" "}
            {jsonResult.ratings} ratings, and {jsonResult.playback} playback items.
          </div>
        )}
      </section>

      {recentJobs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Recent Import Jobs
          </h2>
          <div className="space-y-2">
            {recentJobs.map((job) => (
              <div
                key={job.job_id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-xs text-slate-300"
              >
                <span className="font-mono text-indigo-300">{job.job_id.slice(0, 8)}</span>
                <span className="capitalize">{job.status}</span>
                <span>
                  Movies: {job.imported_movies} logged / {job.watchlisted_movies} watchlisted
                </span>
                <span>Episodes: {job.imported_episodes} logged</span>
                <span>Skipped: {job.skipped_duplicates}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
