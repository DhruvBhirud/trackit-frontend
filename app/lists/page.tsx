"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowRight,
  Globe,
  ListOrdered,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { apiFetch, ApiError, CustomListSummary, tmdbImageUrl } from "@/lib/api/client";

export default function ListsPage() {
  const { user, loading: authLoading } = useAuth();
  const [lists, setLists] = useState<CustomListSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form state
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [savingCreate, setSavingCreate] = useState(false);

  // Edit state
  const [editing, setEditing] = useState<CustomListSummary | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPublic, setEditPublic] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<CustomListSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<CustomListSummary[]>("/api/proxy/lists")
      .then((data) => {
        if (active) {
          setLists(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Failed to load lists");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || savingCreate) return;
    setError(null);
    setNotice(null);
    setSavingCreate(true);
    try {
      const created = await apiFetch<CustomListSummary>("/api/proxy/lists", {
        method: "POST",
        body: JSON.stringify({
          name: trimmed,
          description: description.trim() || null,
          is_public: isPublic,
        }),
      });
      setLists((prev) => [created, ...prev]);
      setName("");
      setDescription("");
      setIsPublic(true);
      setCreateOpen(false);
      setNotice(`Created "${created.name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create list");
    } finally {
      setSavingCreate(false);
    }
  }

  function startEdit(list: CustomListSummary) {
    setEditing(list);
    setEditName(list.name);
    setEditDescription(list.description ?? "");
    setEditPublic(list.is_public);
    setError(null);
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editing || !editName.trim() || savingEdit) return;
    setError(null);
    setNotice(null);
    setSavingEdit(true);
    try {
      const updated = await apiFetch<CustomListSummary>(`/api/proxy/lists/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim() || null,
          is_public: editPublic,
        }),
      });
      setLists((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      setEditing(null);
      setNotice(`Updated "${updated.name}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update list");
    } finally {
      setSavingEdit(false);
    }
  }

  async function togglePrivacy(list: CustomListSummary) {
    if (togglingIds.has(list.id)) return;
    setError(null);
    setTogglingIds((prev) => new Set(prev).add(list.id));
    try {
      const updated = await apiFetch<CustomListSummary>(`/api/proxy/lists/${list.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_public: !list.is_public }),
      });
      setLists((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update visibility");
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(list.id);
        return next;
      });
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setError(null);
    setNotice(null);
    setDeleting(true);
    try {
      await apiFetch(`/api/proxy/lists/${deleteTarget.id}`, { method: "DELETE" });
      setLists((prev) => prev.filter((l) => l.id !== deleteTarget.id));
      setNotice(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete list");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <ListOrdered className="h-6 w-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-slate-100">Custom Lists</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Organize themed collections like watch orders, weekend picks, or all-time favorites.
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={() => setCreateOpen((v) => !v)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 sm:w-auto"
          >
            {createOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {createOpen ? "Cancel" : "New List"}
          </button>
        )}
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

      {createOpen && user && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-indigo-500/30 bg-slate-900/80 p-5"
        >
          <h2 className="text-base font-semibold text-slate-100">Create a Custom List</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">List Name</label>
              <input
                type="text"
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. MCU Chronological Order"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Description (optional)
              </label>
              <input
                type="text"
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notes or theme for this list..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
              />
              <span>Public list (others can view it on your profile)</span>
            </label>
            <button
              type="submit"
              disabled={savingCreate || !name.trim()}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {savingCreate ? "Creating..." : "Create List"}
            </button>
          </div>
        </form>
      )}

      {authLoading ? (
        <div className="text-sm text-slate-400">Checking session...</div>
      ) : !user ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">
          <Link href="/login?next=/lists" className="font-semibold text-indigo-400 underline">
            Sign in
          </Link>{" "}
          to create, reorder, and share custom movie &amp; show lists.
        </div>
      ) : loading ? (
        <div className="text-sm text-slate-400">Loading your custom lists...</div>
      ) : lists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center">
          <p className="text-sm font-medium text-slate-300">No custom lists yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Create your first list here or use the &ldquo;Add to List&rdquo; button on any movie or
            show.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {lists.map((list) => (
            <div
              key={list.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-slate-700"
            >
              <div>
                {/* Poster preview strip */}
                <Link
                  href={`/lists/${list.id}`}
                  className="mb-3 grid h-28 grid-cols-4 gap-1.5 overflow-hidden rounded-xl bg-slate-950/70 p-1.5"
                >
                  {[0, 1, 2, 3].map((idx) => {
                    const posterPath = list.preview_posters[idx];
                    const img = tmdbImageUrl(posterPath, "w185");
                    return (
                      <div
                        key={idx}
                        className="relative h-full overflow-hidden rounded-lg bg-slate-800/70"
                      >
                        {img ? (
                          <Image
                            src={img}
                            alt=""
                            fill
                            className="object-cover"
                            sizes="96px"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[10px] text-slate-600">
                            {idx === 0 && list.items_count === 0 ? "Empty" : ""}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </Link>

                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/lists/${list.id}`}
                    className="truncate text-base font-semibold text-slate-100 hover:text-indigo-300"
                  >
                    {list.name}
                  </Link>
                  <button
                    type="button"
                    disabled={togglingIds.has(list.id)}
                    onClick={() => togglePrivacy(list)}
                    title={list.is_public ? "Public (click to make private)" : "Private (click to make public)"}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                  >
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
                  </button>
                </div>

                {list.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">{list.description}</p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                <span className="text-xs font-medium text-slate-400">
                  {list.items_count} {list.items_count === 1 ? "title" : "titles"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startEdit(list)}
                    className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    title="Edit list"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(list)}
                    className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:border-rose-500/50 hover:text-rose-300"
                    title="Delete list"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <Link
                    href={`/lists/${list.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleEditSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Edit List</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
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
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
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
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit || !editName.trim()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete custom list?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" (${deleteTarget.items_count} items) will be permanently deleted.`
            : ""
        }
        confirmLabel="Delete List"
        confirmTone="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
