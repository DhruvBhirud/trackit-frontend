"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { KeyRound, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Pagination } from "@/components/Pagination";
import {
  apiFetch,
  ApiError,
  OAuthClient,
  OAuthClientCreated,
  PaginatedResponse,
} from "@/lib/api/client";

export default function ApiAppsPage() {
  const { user, loading: authLoading } = useAuth();
  const [appsData, setAppsData] = useState<PaginatedResponse<OAuthClient>>({
    items: [],
    total: 0,
    page: 1,
    limit: 20,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [page, setPage] = useState(1);
  const [createdSecret, setCreatedSecret] = useState<OAuthClientCreated | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [redirectUri, setRedirectUri] = useState("urn:ietf:wg:oauth:2.0:oob");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<PaginatedResponse<OAuthClient>>(
        `/api/proxy/auth/oauth-apps?page=${page}&limit=20`
      );
      setAppsData(data);
    } finally {
      setLoading(false);
    }
  }, [user, page]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<PaginatedResponse<OAuthClient>>(
      `/api/proxy/auth/oauth-apps?page=${page}&limit=20`
    )
      .then((data) => {
        if (active) setAppsData(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, page]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreatedSecret(null);
    try {
      const uris = redirectUri
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiFetch<OAuthClientCreated>("/api/proxy/auth/oauth-apps", {
        method: "POST",
        body: JSON.stringify({ name, description, redirect_uris: uris }),
      });
      setCreatedSecret(res);
      setName("");
      setDescription("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create API app");
    }
  }

  async function deleteApp(clientId: string) {
    await apiFetch(`/api/proxy/auth/oauth-apps/${clientId}`, { method: "DELETE" });
    await load();
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading API apps...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <KeyRound className="mx-auto mb-3 h-8 w-8 text-amber-400" />
        <h1 className="text-lg font-semibold text-slate-100">Sign in to manage API Apps</h1>
        <Link
          href="/login?next=/settings/api-apps"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading API apps...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Your API Apps</h1>
          <p className="text-sm text-slate-400">
            Create OAuth 2.0 client credentials for media-center plugins, scrobblers, and importers.
          </p>
        </div>
        <Link
          href="/activate"
          className="inline-flex w-full items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 sm:w-auto"
        >
          Activate a Device Code
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs text-slate-300 sm:p-5">
        <p className="font-semibold text-slate-100">API Connection Info</p>
        <p className="mt-1 break-words leading-relaxed text-slate-400">
          Base URL: <code className="break-all text-indigo-300">{apiBase}</code> &middot; Required header:{" "}
          <code className="text-indigo-300">trakt-api-version: 2</code> &amp;{" "}
          <code className="text-indigo-300">trakt-api-key: &lt;client_id&gt;</code>
        </p>
      </div>

      {createdSecret && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm sm:p-5">
          <p className="font-semibold text-emerald-300">
            App &ldquo;{createdSecret.name}&rdquo; created — copy your Client Secret now!
          </p>
          <p className="mt-1 text-xs text-emerald-200/80">
            For security, the secret is only shown once.
          </p>
          <div className="mt-3 space-y-1 font-mono text-xs text-slate-100">
            <p className="break-all">Client ID: {createdSecret.client_id}</p>
            <p className="break-all">Client Secret: {createdSecret.client_secret}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={onCreate}
          className="min-w-0 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6"
        >
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
            <Plus className="h-4 w-4 text-indigo-400" />
            New Application
          </h2>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">App Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Plex Scrobbler"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Redirect URIs (comma or newline separated)
            </label>
            <textarea
              rows={2}
              required
              value={redirectUri}
              onChange={(e) => setRedirectUri(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-base text-slate-100 outline-none focus:border-indigo-500 sm:text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 sm:w-auto"
          >
            Create API App
          </button>
        </form>

        <div className="min-w-0 space-y-3">
          <h2 className="text-base font-semibold text-slate-100">
            Registered Apps ({appsData.total})
          </h2>
          {appsData.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
              No API apps registered yet.
            </div>
          ) : (
            <>
              {appsData.items.map((app) => (
                <div
                  key={app.client_id}
                  className="flex min-w-0 items-start justify-between gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold text-slate-100">{app.name}</p>
                    {app.description && (
                      <p className="text-xs text-slate-400">{app.description}</p>
                    )}
                    <p className="truncate font-mono text-xs text-indigo-300">
                      client_id: {app.client_id}
                    </p>
                    <p className="truncate font-mono text-[11px] text-slate-500">
                      redirects: {app.redirect_uris.join(", ")}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteApp(app.client_id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                    title="Delete app"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <Pagination
                page={appsData.page}
                pages={appsData.pages}
                total={appsData.total}
                limit={appsData.limit}
                onPageChange={(p) => setPage(p)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
