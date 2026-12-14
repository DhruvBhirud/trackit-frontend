"use client";

import { useState } from "react";
import { AlertTriangle, Eye, EyeOff, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { apiFetch, ApiError, ContentSuitability } from "@/lib/api/client";

interface ContentSuitabilityPanelProps {
  mediaType: "movie" | "show";
  itemId: number;
  season?: number;
  episode?: number;
  region?: string;
  compact?: boolean;
}

export function ContentSuitabilityPanel({
  mediaType,
  itemId,
  season,
  episode,
  region = "US",
  compact = false,
}: ContentSuitabilityPanelProps) {
  const [data, setData] = useState<ContentSuitability | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function revealOrToggle() {
    if (revealed) {
      setRevealed(false);
      return;
    }
    if (data) {
      setRevealed(true);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const seg = mediaType === "movie" ? "movies" : "shows";
      const params = new URLSearchParams({ region });
      if (mediaType === "show" && season !== undefined && episode !== undefined) {
        params.set("season", String(season));
        params.set("episode", String(episode));
      }
      const res = await apiFetch<ContentSuitability>(
        `/api/proxy/catalog/${seg}/${itemId}/suitability?${params.toString()}`
      );
      setData(res);
      setRevealed(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load content warnings");
      setRevealed(true);
    } finally {
      setLoading(false);
    }
  }

  const verdictStyle = (() => {
    switch (data?.verdict) {
      case "safe":
        return {
          wrap: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
          badge: "bg-emerald-500/20 text-emerald-300",
          Icon: ShieldCheck,
        };
      case "unsafe":
        return {
          wrap: "border-rose-500/40 bg-rose-500/10 text-rose-200",
          badge: "bg-rose-500/20 text-rose-300",
          Icon: ShieldAlert,
        };
      case "caution":
        return {
          wrap: "border-amber-500/40 bg-amber-500/10 text-amber-200",
          badge: "bg-amber-500/20 text-amber-300",
          Icon: AlertTriangle,
        };
      default:
        return {
          wrap: "border-slate-700 bg-slate-900/70 text-slate-300",
          badge: "bg-slate-800 text-slate-300",
          Icon: ShieldQuestion,
        };
    }
  })();

  if (compact) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={revealOrToggle}
          disabled={loading}
          title="Reveal parent-safe rating & content warnings"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-500/50 hover:text-amber-200 disabled:opacity-50"
        >
          {revealed ? (
            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
          )}
          <span>{loading ? "Checking..." : revealed ? "Hide Warnings" : "Warnings"}</span>
        </button>

        {revealed && (
          <div className={`rounded-xl border p-3 text-xs ${verdictStyle.wrap}`}>
            {error ? (
              <p className="text-rose-300">{error}</p>
            ) : data ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <verdictStyle.Icon className="h-4 w-4 shrink-0" />
                  <span className="font-semibold">{data.verdict_label}</span>
                  {data.certification && (
                    <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold">
                      {data.certification_country} · {data.certification}
                    </span>
                  )}
                  {data.sources.length > 0 && (
                    <span className="text-[10px] opacity-75">
                      via {data.sources.map((s) => (s === "dtdd" ? "DoesTheDogDie" : "TMDB")).join(" + ")}
                    </span>
                  )}
                </div>
                {data.warnings.length === 0 ? (
                  <p className="text-[11px] opacity-80">
                    No nudity, gore, or trigger warnings flagged for this episode.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {data.warnings.map((w) => (
                      <span
                        key={`${w.source}-${w.category}`}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          w.severity === "severe"
                            ? "bg-rose-500/20 text-rose-200"
                            : w.severity === "moderate"
                              ? "bg-amber-500/20 text-amber-200"
                              : "bg-slate-800 text-slate-200"
                        }`}
                      >
                        {w.label}
                        {w.yes_votes > 0 && (
                          <span className="opacity-75">
                            ({w.yes_votes} yes / {w.no_votes} no)
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
            <ShieldCheck className="h-4 w-4 text-amber-400" />
            Parent-Safe &amp; Content Warnings
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Check age certification and nudity/gore/trigger alerts on demand without spoiling
            unexpectedly.
          </p>
        </div>

        <button
          type="button"
          onClick={revealOrToggle}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-slate-100 disabled:opacity-50"
        >
          {revealed ? (
            <>
              <EyeOff className="h-3.5 w-3.5 text-slate-400" />
              Hide Details
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-amber-400" />
              {loading ? "Checking Sources..." : "Reveal Suitability & Warnings"}
            </>
          )}
        </button>
      </div>

      {revealed && (
        <div className={`mt-4 rounded-xl border p-4 ${verdictStyle.wrap}`}>
          {error ? (
            <p className="text-xs text-rose-300">{error}</p>
          ) : data ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <verdictStyle.Icon className="h-5 w-5 shrink-0" />
                  <span className="text-sm font-bold">{data.verdict_label}</span>
                  {data.certification && (
                    <span className="rounded-md bg-black/30 px-2 py-0.5 text-xs font-semibold">
                      {data.certification_country} · {data.certification}
                    </span>
                  )}
                </div>
                {data.sources.length > 0 && (
                  <span className="text-[11px] opacity-80">
                    Sources:{" "}
                    {data.sources
                      .map((s) => (s === "dtdd" ? "DoesTheDogDie" : "TMDB"))
                      .join(" + ")}
                  </span>
                )}
              </div>

              {data.warnings.length === 0 ? (
                <p className="text-xs opacity-85">
                  No major nudity, sexual content, gore, or trigger warnings reported.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {data.warnings.map((w) => (
                    <div
                      key={`${w.source}-${w.category}`}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        w.severity === "severe"
                          ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
                          : w.severity === "moderate"
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                            : "border-slate-700 bg-slate-900/80 text-slate-200"
                      }`}
                    >
                      <span>{w.label}</span>
                      {w.yes_votes > 0 && (
                        <span className="text-[11px] opacity-75">
                          ({w.yes_votes} yes / {w.no_votes} no)
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
