"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Bell, Film, Tv } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiError, User } from "@/lib/api/client";

export default function NotificationSettingsPage() {
  const { user, loading: authLoading, setUserDirect } = useAuth();
  const [savingKey, setSavingKey] = useState<"episodes" | "movies" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function togglePreference(
    field: "notify_new_episodes" | "notify_movie_releases",
    nextValue: boolean
  ) {
    if (!user || savingKey) return;
    setError(null);
    setNotice(null);
    setSavingKey(field === "notify_new_episodes" ? "episodes" : "movies");
    try {
      const updated = await apiFetch<User>("/api/proxy/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ [field]: nextValue }),
      });
      setUserDirect(updated);
      setNotice("Notification preferences updated.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to update notification preferences"
      );
    } finally {
      setSavingKey(null);
    }
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading settings...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <Bell className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
        <h1 className="text-lg font-semibold text-slate-100">
          Sign in to manage notification settings
        </h1>
        <Link
          href="/login?next=/settings/notifications"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const notifyEpisodes = user.notify_new_episodes ?? true;
  const notifyMovies = user.notify_movie_releases ?? true;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <Bell className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-slate-100">Notification Settings</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Control in-app alerts when tracked shows air new episodes or watchlisted movies release.
          </p>
        </div>
        <Link
          href="/community?tab=notifications"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Notifications
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {notice}
        </div>
      )}

      <section className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900/70">
        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Tv className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">New Episode Alerts</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Notify you when an episode airs for a show you are tracking or want to watch
                (excludes dropped shows).
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifyEpisodes}
            disabled={savingKey !== null}
            onClick={() => togglePreference("notify_new_episodes", !notifyEpisodes)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
              notifyEpisodes ? "bg-indigo-600" : "bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                notifyEpisodes ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Film className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Movie Release Alerts</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Notify you when a movie in your Watchlist reaches its theatrical or digital release
                date.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifyMovies}
            disabled={savingKey !== null}
            onClick={() => togglePreference("notify_movie_releases", !notifyMovies)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
              notifyMovies ? "bg-indigo-600" : "bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                notifyMovies ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </section>
    </div>
  );
}
