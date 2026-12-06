"use client";

import { useState } from "react";
import { Star, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api/client";

interface RatingBarProps {
  itemType: "movie" | "show" | "season" | "episode";
  itemId: number;
  currentRating: number | null | undefined;
  onUpdated: (nextRating: number | null) => Promise<void> | void;
}

export function RatingBar({
  itemType,
  itemId,
  currentRating,
  onUpdated,
}: RatingBarProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function selectRating(num: number) {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      if (currentRating === num) {
        await apiFetch(
          `/api/proxy/tracking/ratings?item_type=${encodeURIComponent(itemType)}&item_id=${itemId}`,
          { method: "DELETE" }
        );
        await onUpdated(null);
      } else {
        const res = await apiFetch<{ rating: number }>("/api/proxy/tracking/ratings", {
          method: "POST",
          body: JSON.stringify({ item_type: itemType, item_id: itemId, rating: num }),
        });
        await onUpdated(res.rating);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save rating");
    } finally {
      setBusy(false);
    }
  }

  async function clearRating() {
    if (busy || !currentRating) return;
    setError(null);
    setBusy(true);
    try {
      await apiFetch(
        `/api/proxy/tracking/ratings?item_type=${encodeURIComponent(itemType)}&item_id=${itemId}`,
        { method: "DELETE" }
      );
      await onUpdated(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to clear rating");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 sm:justify-start sm:py-1.5">
        <div className="flex items-center gap-1.5">
          <Star
            className={`h-3.5 w-3.5 shrink-0 ${
              currentRating ? "fill-amber-400 text-amber-400" : "text-amber-400"
            }`}
          />
          <span className="text-xs font-medium text-slate-300">
            {currentRating ? `${currentRating}/10` : "Rate:"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
            const active = currentRating === num;
            return (
              <button
                key={num}
                type="button"
                disabled={busy}
                onClick={() => selectRating(num)}
                title={active ? `Clear rating (${num}/10)` : `Rate ${num}/10`}
                className={`min-w-[26px] rounded-md px-1.5 py-1 text-center text-xs font-semibold transition disabled:opacity-50 sm:min-w-[24px] sm:py-0.5 ${
                  active
                    ? "bg-amber-500 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-amber-500/20 hover:text-amber-300"
                }`}
              >
                {num}
              </button>
            );
          })}

          {currentRating ? (
            <button
              type="button"
              disabled={busy}
              onClick={clearRating}
              title="Clear rating"
              className="ml-1 inline-flex items-center rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {error && <p className="text-xs text-rose-300">{error}</p>}
    </div>
  );
}
