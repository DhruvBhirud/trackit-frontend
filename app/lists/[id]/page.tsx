"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Film,
  Globe,
  Lock,
  Pencil,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  apiFetch,
  ApiError,
  CustomListDetail,
  CustomListSummary,
  tmdbImageUrl,
} from "@/lib/api/client";

export default function ListDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const listId = params.id;

  const [list, setList] = useState<CustomListDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [removingItemIds, setRemovingItemIds] = useState<Set<number>>(new Set());

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPublic, setEditPublic] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingList, setDeletingList] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<CustomListDetail>(`/api/proxy/lists/${listId}`)
      .then((data) => {
        if (active) {
          setList(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Failed to load list details"
          );
          setList(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [listId]);

  const isOwner = Boolean(user && list && user.username === list.owner_username);

  function openEditModal() {
    if (!list) return;
    setEditName(list.name);
    setEditDesc(list.description ?? "");
    setEditPublic(list.is_public);
    setEditOpen(true);
  }

  async function saveMetadata(e: FormEvent) {
    e.preventDefault();
    if (!list || !editName.trim() || savingEdit) return;
    setError(null);
    setNotice(null);
    setSavingEdit(true);
    try {
      const updated = await apiFetch<CustomListSummary>(`/api/proxy/lists/${list.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim() || null,
          is_public: editPublic,
        }),
      });
      setList((prev) => (prev ? { ...prev, ...updated } : prev));
      setEditOpen(false);
      setNotice("List details updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update list");
    } finally {
      setSavingEdit(false);
    }
  }

  async function moveItem(index: number, delta: -1 | 1) {
    if (!list || reordering) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= list.items.length) return;
    const reordered = [...list.items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const previousItems = list.items;
    setList({ ...list, items: reordered });
    setReordering(true);
    setError(null);
    try {
      const updated = await apiFetch<CustomListDetail>(
        `/api/proxy/lists/${list.id}/reorder`,
        {
          method: "PUT",
          body: JSON.stringify({ item_ids: reordered.map((x) => x.id) }),
        }
      );
      setList(updated);
    } catch (err) {
      setList({ ...list, items: previousItems });
      setError(err instanceof ApiError ? err.message : "Failed to reorder items");
    } finally {
      setReordering(false);
    }
  }

  async function removeItem(itemId: number) {
    if (!list || removingItemIds.has(itemId)) return;
    setError(null);
    setNotice(null);
    setRemovingItemIds((prev) => new Set(prev).add(itemId));
    try {
      await apiFetch(`/api/proxy/lists/${list.id}/items/${itemId}`, {
        method: "DELETE",
      });
      setList((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.filter((x) => x.id !== itemId),
              items_count: Math.max(0, prev.items_count - 1),
            }
          : prev
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to remove item");
    } finally {
      setRemovingItemIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  }

  async function deleteList() {
    if (!list || deletingList) return;
    setDeletingList(true);
    setError(null);
    try {
      await apiFetch(`/api/proxy/lists/${list.id}`, { method: "DELETE" });
      router.push("/lists");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete list");
      setDeletingList(false);
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading list...</div>;
  }

  if (!list) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
        <p className="text-base font-semibold text-slate-100">{error ?? "List not found"}</p>
        <Link
          href="/lists"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Lists
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={isOwner ? "/lists" : `/u/${list.owner_username}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {isOwner ? "All My Lists" : `Back to @${list.owner_username}`}
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-100">{list.name}</h1>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                {list.is_public ? (
                  <>
                    <Globe className="h-3 w-3 text-emerald-400" />
                    Public
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3 text-amber-400" />
                    Private
                  </>
                )}
              </span>
            </div>
            {list.description && (
              <p className="text-sm leading-relaxed text-slate-300">{list.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span>
                Curated by{" "}
                <Link
                  href={`/u/${list.owner_username}`}
                  className="font-medium text-indigo-400 hover:text-indigo-300"
                >
                  @{list.owner_username}
                </Link>
              </span>
              <span>&middot;</span>
              <span>
                {list.items.length} {list.items.length === 1 ? "title" : "titles"}
              </span>
            </div>
          </div>

          {isOwner && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={openEditModal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <Pencil className="h-3.5 w-3.5 text-indigo-400" />
                Edit List
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/40"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                Delete
              </button>
            </div>
          )}
        </div>
      </section>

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

      {list.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
          This list has no movies or shows yet. Use &ldquo;Add to List&rdquo; on any movie or show
          card to add items here.
        </div>
      ) : (
        <div className="space-y-3">
          {list.items.map((item, idx) => {
            const isMovie = item.item_type === "movie";
            const media = isMovie ? item.movie : item.show;
            const titleText = isMovie
              ? item.movie?.title ?? "Untitled Movie"
              : item.show?.name ?? "Untitled Show";
            const poster = tmdbImageUrl(media?.poster_path, "w185");
            const href = media
              ? isMovie
                ? `/movies/${media.id}`
                : `/shows/${media.id}`
              : "/lists";

            return (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:gap-4"
              >
                <span className="w-6 shrink-0 text-center text-xs font-bold text-slate-500">
                  #{idx + 1}
                </span>

                <Link
                  href={href}
                  className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-800"
                >
                  {poster ? (
                    <Image
                      src={poster}
                      alt={titleText}
                      fill
                      className="object-cover"
                      sizes="56px"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                      N/A
                    </div>
                  )}
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300">
                      {isMovie ? (
                        <Film className="h-2.5 w-2.5 text-cyan-400" />
                      ) : (
                        <Tv className="h-2.5 w-2.5 text-indigo-400" />
                      )}
                      {item.item_type}
                    </span>
                    {media?.year && <span className="text-xs text-slate-400">{media.year}</span>}
                  </div>
                  <Link
                    href={href}
                    className="mt-1 block truncate text-sm font-semibold text-slate-100 hover:text-indigo-300"
                  >
                    {titleText}
                  </Link>
                  {item.notes && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">{item.notes}</p>
                  )}
                </div>

                {isOwner && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0 || reordering}
                      onClick={() => moveItem(idx, -1)}
                      title="Move up"
                      className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === list.items.length - 1 || reordering}
                      onClick={() => moveItem(idx, 1)}
                      title="Move down"
                      className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={removingItemIds.has(item.id)}
                      onClick={() => removeItem(item.id)}
                      title="Remove from list"
                      className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={saveMetadata}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Edit List Details</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">List Name</label>
              <input
                type="text"
                required
                maxLength={150}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Description</label>
              <textarea
                rows={3}
                maxLength={2000}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={editPublic}
                onChange={(e) => setEditPublic(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
              />
              <span>Public list</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit || !editName.trim()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {savingEdit ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete custom list?"
        description={`"${list.name}" will be permanently deleted.`}
        confirmLabel="Delete List"
        confirmTone="danger"
        loading={deletingList}
        onConfirm={deleteList}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
