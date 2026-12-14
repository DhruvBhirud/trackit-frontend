"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Globe, Search, Tv2, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  apiFetchCached,
  ApiError,
  StreamingSubscription,
  tmdbImageUrl,
  User,
  WatchProviderItem,
} from "@/lib/api/client";

const REGIONS = [
  { code: "US", label: "US — United States" },
  { code: "IN", label: "IN — India" },
  { code: "GB", label: "GB — United Kingdom" },
  { code: "CA", label: "CA — Canada" },
  { code: "AU", label: "AU — Australia" },
  { code: "DE", label: "DE — Germany" },
  { code: "FR", label: "FR — France" },
  { code: "JP", label: "JP — Japan" },
];

export default function SubscriptionSettingsPage() {
  const { user, loading: authLoading, setUserDirect } = useAuth();
  const [regionOverride, setRegionOverride] = useState<string | null>(null);
  const [draftSubs, setDraftSubs] = useState<StreamingSubscription[] | null>(null);
  const [providers, setProviders] = useState<WatchProviderItem[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeRegion = regionOverride ?? user?.watch_region ?? "US";
  const selectedSubs = useMemo(
    () => draftSubs ?? user?.streaming_subscriptions ?? [],
    [draftSubs, user?.streaming_subscriptions]
  );

  useEffect(() => {
    let active = true;
    apiFetchCached<WatchProviderItem[]>(
      `/api/proxy/catalog/providers?region=${encodeURIComponent(activeRegion)}`,
      300_000
    )
      .then((list) => {
        if (active) setProviders(list);
      })
      .catch(() => {
        if (active) setProviders([]);
      })
      .finally(() => {
        if (active) setLoadingProviders(false);
      });
    return () => {
      active = false;
    };
  }, [activeRegion]);

  const selectedIds = useMemo(
    () => new Set(selectedSubs.map((s) => s.provider_id)),
    [selectedSubs]
  );

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter((p) => p.provider_name.toLowerCase().includes(q));
  }, [providers, search]);

  function toggleProvider(item: WatchProviderItem | StreamingSubscription) {
    setError(null);
    setNotice(null);
    const exists = selectedIds.has(item.provider_id);
    if (exists) {
      setDraftSubs(selectedSubs.filter((s) => s.provider_id !== item.provider_id));
    } else {
      setDraftSubs([
        ...selectedSubs,
        {
          provider_id: item.provider_id,
          provider_name: item.provider_name,
          logo_path: item.logo_path,
        },
      ]);
    }
  }

  async function savePreferences() {
    if (!user || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiFetch<User>("/api/proxy/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          watch_region: activeRegion,
          streaming_subscriptions: selectedSubs,
        }),
      });
      setUserDirect(updated);
      setDraftSubs(null);
      setRegionOverride(null);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("trackit_watch_region", activeRegion);
      }
      setNotice("Streaming subscriptions saved.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to save streaming subscriptions"
      );
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading settings...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <Tv2 className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
        <h1 className="text-lg font-semibold text-slate-100">
          Sign in to manage your Streaming Subscriptions
        </h1>
        <Link
          href="/login?next=/settings/subscriptions"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const hasChanges =
    draftSubs !== null || (regionOverride !== null && regionOverride !== user.watch_region);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <Tv2 className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-slate-100">Streaming Subscriptions</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Select services you subscribe to (Netflix, JioHotstar, Prime Video, etc.) to filter
            Discover results and highlight available options.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Discover
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={savePreferences}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            {saving ? "Saving..." : hasChanges ? "Save Subscriptions" : "Save"}
          </button>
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

      {/* Selected subscriptions summary */}
      <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-100">
            Your Active Subscriptions ({selectedSubs.length})
          </h2>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <Globe className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={activeRegion}
              onChange={(e) => {
                setLoadingProviders(true);
                setRegionOverride(e.target.value);
              }}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-indigo-500"
            >
              {REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {selectedSubs.length === 0 ? (
          <p className="text-xs text-slate-400">
            No services selected yet. Tap providers below to add them to your plan.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {selectedSubs.map((sub) => {
              const logo = tmdbImageUrl(sub.logo_path, "w92");
              return (
                <button
                  key={sub.provider_id}
                  type="button"
                  onClick={() => toggleProvider(sub)}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                >
                  {logo && (
                    <span className="relative h-5 w-5 overflow-hidden rounded">
                      <Image src={logo} alt="" fill className="object-cover" sizes="20px" />
                    </span>
                  )}
                  <span>{sub.provider_name}</span>
                  <X className="h-3.5 w-3.5 opacity-80" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Catalog Picker */}
      <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Available Streaming Services ({activeRegion})
            </h2>
            <p className="text-xs text-slate-400">
              Select all services included in your household plans.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Netflix, Hotstar, Prime..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-7 text-sm text-slate-100 outline-none focus:border-indigo-500 sm:text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {loadingProviders ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Loading regional streaming providers...
          </div>
        ) : filteredProviders.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No streaming providers matched &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {filteredProviders.map((provider) => {
              const selected = selectedIds.has(provider.provider_id);
              const logo = tmdbImageUrl(provider.logo_path, "w92");
              return (
                <button
                  key={provider.provider_id}
                  type="button"
                  onClick={() => toggleProvider(provider)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    selected
                      ? "border-indigo-500 bg-indigo-500/20 text-white"
                      : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-800/70"
                  }`}
                >
                  <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                    {logo ? (
                      <Image
                        src={logo}
                        alt={provider.provider_name}
                        fill
                        className="object-cover"
                        sizes="32px"
                      />
                    ) : null}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                    {provider.provider_name}
                  </span>
                  {selected && <Check className="h-4 w-4 shrink-0 text-indigo-300" />}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
