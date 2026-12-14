"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bookmark, Check, CheckCheck, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import { apiFetch, PaginatedResponse, tmdbImageUrl, WatchlistItem } from "@/lib/api/client";
import { useBusySet } from "@/lib/hooks/useBusySet";

const WATCHLIST_LIMIT = 12;

export default function WatchlistPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<PaginatedResponse<WatchlistItem>>({
    items: [],
    total: 0,
    page: 1,
    limit: WATCHLIST_LIMIT,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [typeFilter, setTypeFilter] = useState<"all" | "movie" | "show">("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const busyItems = useBusySet<number>();
  const [confirmShowItem, setConfirmShowItem] = useState<WatchlistItem | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const buildUrl = useCallback(
    (p: number) => {
      const params = new URLSearchParams({
        page: String(p),
        limit: String(WATCHLIST_LIMIT),
      });
      if (typeFilter !== "all") params.set("item_type", typeFilter);
      return `/api/proxy/tracking/watchlist?${params.toString()}`;
    },
    [typeFilter]
  );

  const refreshList = useCallback(async () => {
    const refreshed = await apiFetch<PaginatedResponse<WatchlistItem>>(buildUrl(page));
    setData(refreshed);
  }, [buildUrl, page]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<PaginatedResponse<WatchlistItem>>(buildUrl(page))
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, buildUrl, page]);

  async function removeItem(id: number) {
    await apiFetch(`/api/proxy/tracking/watchlist/${id}`, { method: "DELETE" });
    await refreshList();
  }

  async function markMovieWatched(item: WatchlistItem) {
    if (!item.movie) return;
    busyItems.add(item.id);
    try {
      await apiFetch(`/api/proxy/tracking/movies/${item.movie.id}/watch`, { method: "POST" });
      await refreshList();
    } finally {
      busyItems.remove(item.id);
    }
  }

  async function confirmMarkShowWatched() {
    if (!confirmShowItem?.show) return;
    setConfirmBusy(true);
    try {
      await apiFetch(`/api/proxy/tracking/shows/${confirmShowItem.show.id}/watch`, {
        method: "POST",
      });
      setConfirmShowItem(null);
      await refreshList();
    } finally {
      setConfirmBusy(false);
    }
  }

  if (authLoading) {
    return <div className="py-12 text-center text-slate-400">Loading watchlist...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
        <Bookmark className="mx-auto mb-3 h-8 w-8 text-cyan-400" />
        <h1 className="text-lg font-semibold text-slate-100">Sign in to see your Watchlist</h1>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">
            Watchlist ({data.total.toLocaleString()})
          </h1>
          <p className="text-sm text-slate-400">
            Movies and shows queued up to watch next.
          </p>
        </div>

        <div className="flex gap-2">
          {(["all", "movie", "show"] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                setLoading(true);
                setPage(1);
                setTypeFilter(t);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                typeFilter === t
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {t === "all" ? "All" : t === "movie" ? "Movies" : "Shows"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400">Loading watchlist...</div>
      ) : data.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
          Your watchlist is empty. Browse{" "}
          <Link href="/search" className="text-indigo-400 underline">
            Discover
          </Link>{" "}
          to queue titles.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((item) => {
              const title = item.movie?.title || item.show?.name || `Item #${item.id}`;
              const poster = tmdbImageUrl(
                item.movie?.poster_path || item.show?.poster_path,
                "w185"
              );
              const href = item.movie
                ? `/movies/${item.movie.id}`
                : item.show
                ? `/shows/${item.show.id}`
                : "/dashboard";
              return (
                <div
                  key={item.id}
                  className="flex min-w-0 items-start gap-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:items-center sm:gap-4 sm:p-4"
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                        {item.item_type}
                      </span>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="-mr-1 -mt-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                        title="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <Link
                      href={href}
                      className="block truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                    >
                      {title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">Rank #{item.rank}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {item.movie && (
                        <button
                          onClick={() => markMovieWatched(item)}
                          disabled={busyItems.has(item.id)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <Check className="h-3 w-3 shrink-0" />
                          {busyItems.has(item.id) ? "Saving..." : "Mark Watched"}
                        </button>
                      )}
                      {item.show && (
                        <button
                          onClick={() => setConfirmShowItem(item)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          <CheckCheck className="h-3 w-3 shrink-0" />
                          Mark All
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            limit={data.limit}
            onPageChange={(p) => {
              setLoading(true);
              setPage(p);
            }}
          />
        </>
      )}

      <ConfirmDialog
        open={confirmShowItem !== null}
        title="Mark all episodes as watched?"
        description={
          confirmShowItem?.show
            ? `This will log all aired episodes of "${confirmShowItem.show.name}" as watched and remove it from your watchlist.`
            : ""
        }
        confirmLabel="Mark All Watched"
        loading={confirmBusy}
        onConfirm={confirmMarkShowWatched}
        onCancel={() => setConfirmShowItem(null)}
      />
    </div>
  );
}
