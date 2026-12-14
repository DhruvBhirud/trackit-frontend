"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Check, Globe, ListPlus, Lock, Plus, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, ApiError, CustomListSummary } from "@/lib/api/client";

interface AddToListButtonProps {
  itemType: "movie" | "show";
  localId?: number | null;
  tmdbId?: number;
  title: string;
  variant?: "default" | "compact" | "micro";
  onImported?: (localId: number) => void;
}

export function AddToListButton({
  itemType,
  localId,
  tmdbId,
  title,
  variant = "default",
  onImported,
}: AddToListButtonProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [resolvedId, setResolvedId] = useState<number | null>(localId ?? null);
  const [lists, setLists] = useState<CustomListSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyListIds, setBusyListIds] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newPublic, setNewPublic] = useState(true);
  const [creating, setCreating] = useState(false);

  if (!user) return null;

  async function ensureLocalId(): Promise<number> {
    if (resolvedId) return resolvedId;
    if (localId) {
      setResolvedId(localId);
      return localId;
    }
    if (!tmdbId) {
      throw new Error("Missing media identifier");
    }
    const endpoint =
      itemType === "movie"
        ? `/api/proxy/catalog/import/movie/${tmdbId}`
        : `/api/proxy/catalog/import/show/${tmdbId}`;
    const imported = await apiFetch<{ id: number }>(endpoint, { method: "POST" });
    setResolvedId(imported.id);
    onImported?.(imported.id);
    return imported.id;
  }

  async function openModal() {
    setOpen(true);
    setError(null);
    setLoading(true);
    try {
      const targetId = await ensureLocalId();
      const data = await apiFetch<CustomListSummary[]>(
        `/api/proxy/lists?item_type=${itemType}&item_id=${targetId}`
      );
      setLists(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load your lists");
    } finally {
      setLoading(false);
    }
  }

  async function toggleListMembership(list: CustomListSummary) {
    if (!resolvedId || busyListIds.has(list.id)) return;
    setError(null);
    setBusyListIds((prev) => new Set(prev).add(list.id));
    try {
      if (list.contains_item) {
        await apiFetch(
          `/api/proxy/lists/${list.id}/items/by-media?item_type=${itemType}&item_id=${resolvedId}`,
          { method: "DELETE" }
        );
        setLists((prev) =>
          prev.map((l) =>
            l.id === list.id
              ? { ...l, contains_item: false, items_count: Math.max(0, l.items_count - 1) }
              : l
          )
        );
      } else {
        await apiFetch(`/api/proxy/lists/${list.id}/items`, {
          method: "POST",
          body: JSON.stringify({ item_type: itemType, item_id: resolvedId }),
        });
        setLists((prev) =>
          prev.map((l) =>
            l.id === list.id
              ? { ...l, contains_item: true, items_count: l.items_count + 1 }
              : l
          )
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update list");
    } finally {
      setBusyListIds((prev) => {
        const next = new Set(prev);
        next.delete(list.id);
        return next;
      });
    }
  }

  async function createAndAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || creating) return;
    setError(null);
    setCreating(true);
    try {
      const targetId = await ensureLocalId();
      const created = await apiFetch<CustomListSummary>("/api/proxy/lists", {
        method: "POST",
        body: JSON.stringify({
          name: trimmed,
          is_public: newPublic,
        }),
      });
      await apiFetch(`/api/proxy/lists/${created.id}/items`, {
        method: "POST",
        body: JSON.stringify({ item_type: itemType, item_id: targetId }),
      });
      setLists((prev) => [{ ...created, contains_item: true, items_count: 1 }, ...prev]);
      setNewName("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create list");
    } finally {
      setCreating(false);
    }
  }

  const buttonClass =
    variant === "micro"
      ? "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-200 transition hover:border-indigo-500/50 hover:text-indigo-300"
      : variant === "compact"
        ? "inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-500/50 hover:text-indigo-300"
        : "inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-500/50 hover:bg-slate-800 sm:w-auto sm:py-2";

  return (
    <>
      <button type="button" onClick={openModal} className={buttonClass} title="Add to custom list">
        <ListPlus
          className={
            variant === "micro"
              ? "h-3 w-3 text-indigo-400"
              : variant === "compact"
                ? "h-3.5 w-3.5 text-indigo-400"
                : "h-4 w-4 text-indigo-400"
          }
        />
        <span>{variant === "default" ? "Add to List" : "List"}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-100">Add to Custom List</h3>
                <p className="truncate text-xs text-slate-400">{title}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
              {loading ? (
                <div className="py-6 text-center text-xs text-slate-400">Loading your lists...</div>
              ) : lists.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                  You don&apos;t have any custom lists yet. Create one below!
                </div>
              ) : (
                lists.map((list) => {
                  const busy = busyListIds.has(list.id);
                  return (
                    <button
                      key={list.id}
                      type="button"
                      disabled={busy}
                      onClick={() => toggleListMembership(list)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-60 ${
                        list.contains_item
                          ? "border-indigo-500/60 bg-indigo-500/15"
                          : "border-slate-800 bg-slate-950/70 hover:border-slate-700 hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-slate-100">
                            {list.name}
                          </span>
                          {list.is_public ? (
                            <Globe className="h-3 w-3 shrink-0 text-emerald-400" />
                          ) : (
                            <Lock className="h-3 w-3 shrink-0 text-amber-400" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {list.items_count} {list.items_count === 1 ? "item" : "items"}
                        </p>
                      </div>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                          list.contains_item
                            ? "border-indigo-500 bg-indigo-600 text-white"
                            : "border-slate-700 bg-slate-900 text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <form
              onSubmit={createAndAdd}
              className="mt-4 space-y-2 border-t border-slate-800 pt-4"
            >
              <label className="block text-xs font-medium text-slate-300">
                Create a new list &amp; add
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Weekend Watchlist"
                  maxLength={150}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500 sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={creating || !newName.trim()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {creating ? "Adding..." : "Create"}
                </button>
              </div>
              <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newPublic}
                    onChange={(e) => setNewPublic(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
                  />
                  <span>Public list (visible on your profile)</span>
                </label>
                <Link
                  href="/lists"
                  onClick={() => setOpen(false)}
                  className="font-medium text-indigo-400 hover:text-indigo-300"
                >
                  Manage Lists
                </Link>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
