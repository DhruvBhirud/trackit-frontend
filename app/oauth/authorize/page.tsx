"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiError } from "@/lib/api/client";

function OAuthAuthorizeContent() {
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clientId = searchParams.get("client_id") || "";
  const redirectUri = searchParams.get("redirect_uri") || "";
  const state = searchParams.get("state");
  const scope = searchParams.get("scope") || "public";
  const appName = searchParams.get("app_name") || clientId;

  async function decide(approved: boolean) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ status: string; code: string | null; state: string | null }>(
        "/api/proxy/auth/oauth-consent",
        {
          method: "POST",
          body: JSON.stringify({
            client_id: clientId,
            redirect_uri: redirectUri,
            state,
            scope,
            approved,
          }),
        }
      );
      if (!redirectUri) return;
      const target = new URL(redirectUri);
      if (approved && res.code) {
        target.searchParams.set("code", res.code);
      } else {
        target.searchParams.set("error", "access_denied");
      }
      if (state) target.searchParams.set("state", state);
      window.location.href = target.toString();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Authorization failed");
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Checking session...</div>;
  }

  if (!user) {
    const returnUrl = `/oauth/authorize?${searchParams.toString()}`;
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-7 text-center">
        <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-indigo-400" />
        <h1 className="text-xl font-bold text-slate-100">Sign in to authorize {appName}</h1>
        <p className="mt-2 text-sm text-slate-400">
          You must sign in to grant this application access to your TrackIT library.
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(returnUrl)}`}
          className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Sign in to continue
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-7">
      <ShieldCheck className="mb-3 h-10 w-10 text-indigo-400" />
      <h1 className="text-xl font-bold text-slate-100">Authorize Application</h1>
      <p className="mt-2 break-words text-sm text-slate-300">
        <strong className="text-slate-100">{appName}</strong> wants access to your TrackIT account
        (<span className="text-indigo-300">@{user.username}</span>).
      </p>
      <p className="mt-2 break-all font-mono text-xs text-slate-400">Scope: {scope}</p>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="mt-6 flex gap-3">
        <button
          onClick={() => decide(true)}
          disabled={submitting}
          className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          Approve
        </button>
        <button
          onClick={() => decide(false)}
          disabled={submitting}
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          Deny
        </button>
      </div>
    </div>
  );
}

export default function OAuthAuthorizePage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-slate-400">Loading...</div>}>
      <OAuthAuthorizeContent />
    </Suspense>
  );
}
