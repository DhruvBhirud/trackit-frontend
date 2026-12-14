"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, Globe, PlayCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetchCached,
  tmdbImageUrl,
  WatchProviderItem,
  WatchProviders,
} from "@/lib/api/client";

const REGION_STORAGE_KEY = "trackit_watch_region";
const COMMON_REGIONS = ["US", "IN", "GB", "CA", "AU", "DE", "FR", "JP"];

function detectInitialRegion(): string {
  if (typeof window === "undefined") return "US";
  const saved = window.localStorage.getItem(REGION_STORAGE_KEY);
  if (saved && /^[A-Za-z]{2}$/.test(saved)) {
    return saved.toUpperCase();
  }
  const locale = window.navigator.language || "";
  const match = /-([A-Za-z]{2})\b/.exec(locale);
  if (match) {
    return match[1].toUpperCase();
  }
  return "US";
}

const PROVIDER_SEARCH_RULES: [RegExp, (q: string) => string][] = [
  [/\bnetflix\b/, (q) => `https://www.netflix.com/search?q=${q}`],
  [/hotstar/, (q) => `https://www.hotstar.com/in/explore?search_query=${q}`],
  [/jiocinema/, (q) => `https://www.jiocinema.com/search/${q}`],
  [/prime video|amazon video|amazon prime/, (q) => `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`],
  [/apple tv/, (q) => `https://tv.apple.com/search?term=${q}`],
  [/\bdisney/, (q) => `https://www.disneyplus.com/search?q=${q}`],
  [/^(?:hbo )?max(?:\b|\s)/, (q) => `https://play.max.com/search?q=${q}`],
  [/\bhulu\b/, (q) => `https://www.hulu.com/search?q=${q}`],
  [/\bparamount/, () => "https://www.paramountplus.com/search/"],
  [/\bpeacock\b/, (q) => `https://www.peacocktv.com/search?q=${q}`],
  [/\bcrunchyroll\b/, (q) => `https://www.crunchyroll.com/search?q=${q}`],
  [/google play/, (q) => `https://play.google.com/store/search?q=${q}&c=movies`],
  [/\byoutube\b/, (q) => `https://www.youtube.com/results?search_query=${q}`],
  [/sony\s?liv/, (q) => `https://www.sonyliv.com/search?q=${q}`],
  [/\bzee5\b/, (q) => `https://www.zee5.com/search?q=${q}`],
  [/\bmubi\b/, (q) => `https://mubi.com/en/search?query=${q}`],
  [/\btubi\b/, (q) => `https://tubitv.com/search/${q}`],
];

function resolveProviderUrl(
  providerName: string,
  title: string,
  fallbackLink: string | null
): string | null {
  const normalized = providerName.trim().toLowerCase();
  const encodedTitle = encodeURIComponent(title.trim());
  if (encodedTitle) {
    for (const [pattern, buildUrl] of PROVIDER_SEARCH_RULES) {
      if (pattern.test(normalized)) {
        return buildUrl(encodedTitle);
      }
    }
  }
  return fallbackLink;
}

interface WhereToWatchProps {
  mediaType: "movie" | "tv";
  localId: number;
  title: string;
}

export function WhereToWatch({ mediaType, localId, title }: WhereToWatchProps) {
  const { user } = useAuth();
  const [regionOverride, setRegionOverride] = useState<string | null>(null);
  const [data, setData] = useState<WatchProviders | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);

  const region = regionOverride ?? data?.region ?? user?.watch_region ?? "US";
  const subscribedIds = useMemo(
    () => new Set((user?.streaming_subscriptions ?? []).map((s) => s.provider_id)),
    [user?.streaming_subscriptions]
  );

  const regionNames = useMemo(() => {
    try {
      return new Intl.DisplayNames(["en"], { type: "region" });
    } catch {
      return null;
    }
  }, []);

  function formatRegionLabel(code: string): string {
    const label = regionNames?.of(code);
    return label && label !== code ? `${code} — ${label}` : code;
  }

  useEffect(() => {
    let active = true;
    const targetRegion = regionOverride ?? detectInitialRegion();
    const path =
      mediaType === "movie"
        ? `/api/proxy/catalog/movies/${localId}/watch-providers?region=${encodeURIComponent(targetRegion)}`
        : `/api/proxy/catalog/shows/${localId}/watch-providers?region=${encodeURIComponent(targetRegion)}`;

    apiFetchCached<WatchProviders>(path, 300_000)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(false);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mediaType, localId, regionOverride]);

  function handleRegionChange(nextRegion: string) {
    const code = nextRegion.toUpperCase();
    setLoading(true);
    setRegionOverride(code);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(REGION_STORAGE_KEY, code);
    }
  }

  const regionOptions = useMemo(() => {
    const set = new Set<string>([region, ...COMMON_REGIONS, ...(data?.available_regions ?? [])]);
    return Array.from(set).sort();
  }, [region, data?.available_regions]);

  const buckets: { key: keyof Pick<WatchProviders, "flatrate" | "free" | "ads" | "rent" | "buy">; label: string }[] = [
    { key: "flatrate", label: "Stream" },
    { key: "free", label: "Free" },
    { key: "ads", label: "With Ads" },
    { key: "rent", label: "Rent" },
    { key: "buy", label: "Buy" },
  ];

  const populatedBuckets = data
    ? buckets
        .map((b) => ({ ...b, items: data[b.key] as WatchProviderItem[] }))
        .filter((b) => b.items.length > 0)
    : [];

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-800/80 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <PlayCircle className="h-5 w-5 shrink-0 text-indigo-400" />
          <div>
            <h2 className="text-base font-semibold text-slate-100">Where to Watch</h2>
            <p className="text-xs text-slate-400">
              Streaming, rent, and purchase availability via TMDB &amp; JustWatch
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300">
          <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="sr-only">Country or region</span>
          <select
            value={region}
            onChange={(e) => handleRegionChange(e.target.value)}
            aria-label="Streaming region"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-base text-slate-100 outline-none focus:border-indigo-500 sm:w-52 sm:text-xs"
          >
            {regionOptions.map((code) => (
              <option key={code} value={code}>
                {formatRegionLabel(code)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="flex gap-2.5">
            <div className="h-10 w-28 animate-pulse rounded-xl bg-slate-800" />
            <div className="h-10 w-28 animate-pulse rounded-xl bg-slate-800" />
          </div>
        ) : error ? (
          <p className="text-xs text-slate-400">
            Streaming availability is currently unavailable. Check that{" "}
            <code className="text-slate-300">TMDB_API_KEY</code> is configured on the backend.
          </p>
        ) : populatedBuckets.length === 0 ? (
          <div className="space-y-2 text-xs text-slate-400">
            <p>No streaming, rent, or buy providers listed in {formatRegionLabel(region)}.</p>
            {data && data.available_regions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Available in:</span>
                {data.available_regions.slice(0, 6).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleRegionChange(code)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-indigo-300 hover:bg-slate-800"
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {populatedBuckets.map((bucket) => (
              <div key={bucket.key} className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {bucket.label}
                </p>
                <div className="flex flex-wrap gap-2">
                  {bucket.items.map((provider) => {
                    const logo = tmdbImageUrl(provider.logo_path, "w92");
                    const href = resolveProviderUrl(
                      provider.provider_name,
                      title,
                      data?.link ?? null
                    );
                    const isSubscribed = subscribedIds.has(provider.provider_id);
                    const content = (
                      <>
                        {logo ? (
                          <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                            <Image
                              src={logo}
                              alt={provider.provider_name}
                              fill
                              className="object-cover"
                              sizes="28px"
                            />
                          </div>
                        ) : null}
                        <span className="text-xs font-medium text-slate-200">
                          {provider.provider_name}
                        </span>
                        {isSubscribed && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <Check className="h-2.5 w-2.5" />
                            Plan
                          </span>
                        )}
                        {href ? (
                          <ExternalLink className="h-3 w-3 shrink-0 text-slate-400 transition group-hover:text-indigo-300" />
                        ) : null}
                      </>
                    );

                    const cardClasses = isSubscribed
                      ? "border-emerald-500/50 bg-emerald-500/10 hover:border-emerald-400/70"
                      : "border-slate-800 bg-slate-950/80 hover:border-indigo-500/50 hover:bg-slate-800/80";

                    return href ? (
                      <a
                        key={`${bucket.key}-${provider.provider_id}`}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Open ${title} on ${provider.provider_name}`}
                        className={`group flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition ${cardClasses}`}
                      >
                        {content}
                      </a>
                    ) : (
                      <div
                        key={`${bucket.key}-${provider.provider_id}`}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${cardClasses}`}
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {data?.link && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
          <span>Watch options powered by JustWatch</span>
          <a
            href={data.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-indigo-400 hover:text-indigo-300"
          >
            View links on TMDB
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </section>
  );
}
