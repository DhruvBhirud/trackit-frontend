"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, tmdbImageUrl, WatchlistItem } from "@/lib/api/client";

export default function WatchlistPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<WatchlistItem[]>("/api/proxy/tracking/watchlist")
      .then((data) => {
        if (active) setItems(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  async function removeItem(id: number) {
    await apiFetch(`/api/proxy/tracking/watchlist/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading watchlist...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <Bookmark className="mx-auto mb-3 h-8 w-8 text-cyan-400" />
        <h1 className="text-lg font-semibold text-white">Sign in to see your Watchlist</h1>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (loading) {
    return <div className="py-12 text-center text-slate-400">Loading watchlist...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Watchlist</h1>
        <p className="text-sm text-slate-400">
          Movies and shows queued up to watch next.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
          Your watchlist is empty. Browse{" "}
          <Link href="/search" className="text-indigo-400 underline">
            Discover
          </Link>{" "}
          to queue titles.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const title = item.movie?.title || item.show?.name || `Item #${item.id}`;
            const poster = tmdbImageUrl(
              item.movie?.poster_path || item.show?.poster_path,
              "w342"
            );
            const href = item.movie
              ? `/movies/${item.movie.id}`
              : item.show
              ? `/shows/${item.show.id}`
              : "/dashboard";
            return (
              <div
                key={item.id}
                className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
              >
                <Link
                  href={href}
                  className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-800"
                >
                  {poster ? (
                    <Image src={poster} alt={title} fill className="object-cover" sizes="64px" />
                  ) : null}
                </Link>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                    {item.item_type}
                  </span>
                  <Link
                    href={href}
                    className="block truncate text-sm font-semibold text-white hover:text-indigo-300"
                  >
                    {title}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">Rank #{item.rank}</p>
                </div>
                <button
                  onClick={() => removeItem(item.id)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                  title="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
