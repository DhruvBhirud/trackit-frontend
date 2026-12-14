"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Tv } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiError } from "@/lib/api/client";

export default function ActivateDevicePage() {
  const { user, loading } = useAuth();
  const [userCode, setUserCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent, approved: boolean) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{ status: string }>("/api/proxy/auth/device-activate", {
        method: "POST",
        body: JSON.stringify({ user_code: userCode, approved }),
      });
      setMessage(
        res.status === "authorized"
          ? "Device authorized! You can return to your player."
          : "Device authorization denied."
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to activate device");
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Checking session...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-7 text-center">
        <Tv className="mx-auto mb-3 h-10 w-10 text-indigo-400" />
        <h1 className="text-xl font-bold text-slate-100">Activate Device</h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in to link a media player or TV app with your activation code.
        </p>
        <Link
          href="/login?next=/activate"
          className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-7">
      <Tv className="mb-3 h-9 w-9 text-indigo-400" />
      <h1 className="text-xl font-bold text-slate-100">Activate Device</h1>
      <p className="mt-1 text-sm text-slate-400">
        Enter the code displayed on your media player or TV client.
      </p>

      {message && (
        <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={(e) => handleSubmit(e, true)} className="mt-5 space-y-4">
        <input
          type="text"
          required
          value={userCode}
          onChange={(e) => setUserCode(e.target.value.toUpperCase())}
          placeholder="ABCD1234"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-center font-mono text-lg tracking-widest text-slate-100 outline-none focus:border-indigo-500"
        />
        <div className="flex gap-3">
          <button
            type="submit"
            className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Authorize Device
          </button>
          <button
            type="button"
            onClick={(e) => handleSubmit(e, false)}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
          >
            Deny
          </button>
        </div>
      </form>
    </div>
  );
}
