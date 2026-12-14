"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiError, User } from "@/lib/api/client";

interface TmdbTestResult {
  valid: boolean;
  detail: string;
}

export default function TmdbSettingsPage() {
  const { user, loading: authLoading, setUserDirect } = useAuth();
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<TmdbTestResult | null>(null);

  async function saveKey(e: FormEvent) {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    if (!cleaned) {
      setError("Enter a TMDB API Key or Read Access Token before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    setTestResult(null);
    try {
      const updated = await apiFetch<User>("/api/proxy/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ tmdb_api_key: cleaned }),
      });
      setUserDirect(updated);
      setApiKeyInput("");
      setNotice("Custom TMDB API key saved. Your requests will use it automatically.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save TMDB API key");
    } finally {
      setSaving(false);
    }
  }

  async function removeKey() {
    setRemoving(true);
    setError(null);
    setNotice(null);
    setTestResult(null);
    try {
      const updated = await apiFetch<User>("/api/proxy/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ tmdb_api_key: null }),
      });
      setUserDirect(updated);
      setApiKeyInput("");
      setNotice("Removed custom key. Reverted to server default TMDB API key.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to remove TMDB API key");
    } finally {
      setRemoving(false);
    }
  }

  async function testKey() {
    const cleaned = apiKeyInput.trim();
    setTesting(true);
    setError(null);
    setTestResult(null);
    try {
      const res = await apiFetch<TmdbTestResult>("/api/proxy/auth/me/tmdb-test", {
        method: "POST",
        body: JSON.stringify({ api_key: cleaned || null }),
      });
      setTestResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to test TMDB API key");
    } finally {
      setTesting(false);
    }
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading TMDB settings...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <KeyRound className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
        <h1 className="text-lg font-semibold text-slate-100">Sign in to manage TMDB API settings</h1>
        <Link
          href="/login?next=/settings/tmdb"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const hasCustom = Boolean(user.has_custom_tmdb_api_key);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">TMDB API Key</h1>
        <p className="mt-1 text-sm text-slate-400">
          Use your own TMDB API Key or Read Access Token to offload requests from the shared server key.
        </p>
      </div>

      {/* Status Banner */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 ${
          hasCustom
            ? "border-emerald-500/30 bg-emerald-500/5"
            : "border-slate-800 bg-slate-900/70"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              className={`h-5 w-5 shrink-0 ${
                hasCustom ? "text-emerald-400" : "text-slate-400"
              }`}
            />
            <div>
              <p className="text-sm font-semibold text-slate-100">
                {hasCustom
                  ? "Active: Your Custom TMDB API Key"
                  : "Active: Server Default TMDB Key"}
              </p>
              <p className="text-xs text-slate-400">
                {hasCustom
                  ? `Stored key ${user.tmdb_api_key_masked || "••••"} — automatically falls back to the server default key if it expires or fails.`
                  : "No personal key configured. Add one below if you want dedicated TMDB quota."}
              </p>
            </div>
          </div>

          {hasCustom && (
            <button
              type="button"
              disabled={removing || saving}
              onClick={removeKey}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {removing ? "Removing..." : "Use Default Key"}
            </button>
          )}
        </div>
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
      {testResult && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            testResult.valid
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/40 bg-amber-500/10 text-amber-300"
          }`}
        >
          {testResult.valid ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{testResult.detail}</span>
        </div>
      )}

      {/* Save / Update Form */}
      <form
        onSubmit={saveKey}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6"
      >
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            {hasCustom ? "Replace Custom TMDB Key / Token" : "TMDB API Key or Read Access Token"}
          </label>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                hasCustom
                  ? `Saved: ${user.tmdb_api_key_masked || "••••"} (paste new key to replace)`
                  : "Paste TMDB v3 API key or v4 Bearer token..."
              }
              autoComplete="off"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-3.5 pr-10 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
              title={showKey ? "Hide key" : "Show key"}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            Your key is encrypted on the server and never exposed in full after saving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving || removing}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? "Saving..." : hasCustom ? "Update Key" : "Save Custom Key"}
          </button>

          <button
            type="button"
            disabled={testing || (!apiKeyInput.trim() && !hasCustom)}
            onClick={testKey}
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
          >
            {testing
              ? "Testing..."
              : apiKeyInput.trim()
                ? "Test Entered Key"
                : "Test Saved Key"}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 text-xs leading-relaxed text-slate-400 sm:p-5">
        <p className="font-semibold text-slate-200">How fallback works</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>When signed in with a custom key, TrackIT sends your TMDB requests using your key.</li>
          <li>
            If your key expires, is revoked, hits a rate limit, or fails, TrackIT automatically falls back to the main server key so your search and imports keep working.
          </li>
          <li>
            You can generate a free personal key anytime in your{" "}
            <a
              href="https://www.themoviedb.org/settings/api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-400 underline hover:text-indigo-300"
            >
              TMDB Account API Settings
            </a>
            .
          </li>
        </ul>
      </div>
    </div>
  );
}
