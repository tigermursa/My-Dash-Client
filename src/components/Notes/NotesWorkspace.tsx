import { toastApiError } from "../../utils/apiError";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import useAuth from "../../hooks/useAuth";
import {
  getNoteById,
  updateNote,
  useCreateNote,
  useDeleteNote,
  useGetAllNotes,
} from "../../lib/notesApi";
import {
  Note,
  NoteDraft,
  NoteSummary,
  emptyDrawing,
  stripHtml,
} from "../../types/NoteTypes";
import RichTextEditor from "./RichTextEditor";
import DrawingBoard from "./DrawingBoard";
import ConfirmModal from "../Ui/ConfirmModal";
import { SkeletonBar } from "../Ui/Loader/Skeletons";

/** Compact sidebar-shaped placeholder while notes load. */
const NotesListSkeleton: React.FC = () => (
  <div className="space-y-2" role="status" aria-label="Loading notes">
    {Array.from({ length: 5 }).map((_, i) => (
      <div
        key={i}
        className="ds-shell-border space-y-2 rounded-xl border bg-white/70 p-3 dark:bg-gray-900/50"
      >
        <SkeletonBar className="h-4 w-3/4" />
        <SkeletonBar className="h-3 w-full" />
        <SkeletonBar className="h-3 w-1/3" />
      </div>
    ))}
  </div>
);

type Filter = "all" | "text" | "drawing" | "pinned";
type Sort = "updated" | "newest" | "oldest" | "title";
type Tab = "text" | "draw";
type SaveStatus = "saved" | "unsaved" | "saving" | "error";

const draftFromNote = (note: Note): NoteDraft => ({
  title: note.title ?? "",
  description: note.description ?? "",
  content: note.content ?? "",
  tags: note.tags ?? [],
  pinned: !!note.pinned,
  drawing: note.drawing ?? emptyDrawing(),
});

const buildPayload = (draft: NoteDraft) => ({
  title: draft.title.trim() || "Untitled note",
  description: draft.description,
  content: draft.content,
  tags: draft.tags,
  pinned: draft.pinned,
  drawing: draft.drawing,
});

const fmtDate = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso))
    : "—";

const typeBadge = (note: NoteSummary) => {
  if (note.noteType === "drawing")
    return { label: "Drawing", icon: "mdi:pen-draw" };
  if (note.noteType === "mixed")
    return { label: "Text + Drawing", icon: "mdi:notebook-edit-outline" };
  return { label: "Text", icon: "mdi:text-box-outline" };
};

const NotesWorkspace: React.FC = () => {
  const { user } = useAuth();
  const userId = user?._id ?? "";
  const queryClient = useQueryClient();

  const { data: notes = [], isLoading, isError } = useGetAllNotes(userId);
  const createMutation = useCreateNote();
  const deleteMutation = useDeleteNote();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("updated");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("text");
  // Desktop sidebar: animated collapse, preference persisted.
  // Mobile sidebar: slide-out drawer, ephemeral (not persisted).
  const [desktopOpen, setDesktopOpen] = useState<boolean>(
    () => localStorage.getItem("mydash:notes-sidebar") !== "collapsed",
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia("(min-width: 1024px)").matches,
  );

  useEffect(() => {
    localStorage.setItem(
      "mydash:notes-sidebar",
      desktopOpen ? "open" : "collapsed",
    );
  }, [desktopOpen]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  /** Panel toggle in the editor header: collapses on desktop, drawer on mobile. */
  const toggleSidebar = useCallback(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setDesktopOpen((o) => !o);
    } else {
      setMobileOpen((o) => !o);
    }
  }, []);

  const sidebarEffectiveOpen = isDesktop ? desktopOpen : mobileOpen;
  const [deleting, setDeleting] = useState<NoteSummary | null>(null);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const [draft, setDraft] = useState<NoteDraft | null>(null);
  const [tagsText, setTagsText] = useState("");
  const [draftForId, setDraftForId] = useState<string | null>(null);

  const draftRef = useRef<NoteDraft | null>(null);
  draftRef.current = draft;
  const activeIdRef = useRef<string | null>(null);
  const savedSnapshotRef = useRef("");
  const saveTimerRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const dirtyRef = useRef(false);
  /** Tab to open next note with (set on create/select, consumed on load). */
  const pendingTabRef = useRef<Tab | null>(null);

  // Restore last-opened note for this user.
  useEffect(() => {
    if (!userId || selectedId) return;
    const last = localStorage.getItem(`mydash:notes-last:${userId}`);
    if (last) setSelectedId(last);
  }, [userId, selectedId]);

  // Full note (incl. drawing) for the selected summary row.
  const [fullNote, setFullNote] = useState<Note | null>(null);
  const [fullLoading, setFullLoading] = useState(false);
  useEffect(() => {
    if (!selectedId || !userId) {
      setFullNote(null);
      return;
    }
    let cancelled = false;
    setFullLoading(true);
    getNoteById(userId, selectedId)
      .then((note) => {
        if (!cancelled) setFullNote(note);
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load that note.");
      })
      .finally(() => {
        if (!cancelled) setFullLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, userId]);

  // Initialise the editor draft from the loaded note, restoring a newer
  // local backup if one exists (protects against a tab closing mid-save).
  useEffect(() => {
    if (!fullNote || fullNote._id !== selectedId) return;
    let initial = draftFromNote(fullNote);
    let restored = false;
    try {
      const raw = localStorage.getItem(
        `mydash:note-draft:${userId}:${fullNote._id}`,
      );
      if (raw) {
        const parsed = JSON.parse(raw) as { draft: NoteDraft; ts: number };
        const serverTs = fullNote.updatedAt
          ? new Date(fullNote.updatedAt).getTime()
          : 0;
        if (
          parsed.ts > serverTs &&
          JSON.stringify(buildPayload(parsed.draft)) !==
            JSON.stringify(buildPayload(initial))
        ) {
          initial = parsed.draft;
          restored = true;
        }
      }
    } catch {
      /* ignore corrupt backup */
    }
    setDraft(initial);
    setTagsText(initial.tags.join(", "));
    setDraftForId(fullNote._id);
    activeIdRef.current = fullNote._id;
    savedSnapshotRef.current = JSON.stringify(buildPayload(draftFromNote(fullNote)));
    dirtyRef.current = restored;
    setStatus(restored ? "unsaved" : "saved");
    if (pendingTabRef.current) {
      setTab(pendingTabRef.current);
      pendingTabRef.current = null;
    } else {
      setTab(fullNote.noteType === "drawing" ? "draw" : "text");
    }
  }, [fullNote, selectedId, userId]);

  const saveNow = useCallback(
    async (keepalive = false): Promise<boolean> => {
      const id = activeIdRef.current;
      const current = draftRef.current;
      if (!id || !current || !userId) return true;
      const payload = buildPayload(current);
      const json = JSON.stringify(payload);
      if (json === savedSnapshotRef.current) return true;
      if (savingRef.current && !keepalive) return true; // in-flight save covers latest via loop below
      savingRef.current = true;
      if (!keepalive) setStatus("saving");
      try {
        await updateNote(userId, id, payload, keepalive);
        savedSnapshotRef.current = json;
        dirtyRef.current =
          JSON.stringify(buildPayload(draftRef.current!)) !== json;
        if (!keepalive) {
          setLastSavedAt(new Date());
          try {
            localStorage.removeItem(`mydash:note-draft:${userId}:${id}`);
          } catch {
            /* storage unavailable */
          }
          queryClient.invalidateQueries({ queryKey: ["notes", userId] });
          setStatus(dirtyRef.current ? "unsaved" : "saved");
        }
        return true;
      } catch (error) {
        console.error("Autosave failed:", error);
        if (!keepalive) setStatus("error");
        return false;
      } finally {
        savingRef.current = false;
      }
    },
    [userId, queryClient],
  );
  const saveNowRef = useRef(saveNow);
  saveNowRef.current = saveNow;

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveNowRef.current().then((ok) => {
        // Edits arrived while saving: loop once more until clean.
        if (ok && dirtyRef.current) void saveNowRef.current();
      });
    }, 800);
  }, []);

  // Draft changed → local backup (fast, survives tab close) + debounced autosave.
  useEffect(() => {
    if (!draft || !draftForId || draftForId !== selectedId) return;
    const json = JSON.stringify(buildPayload(draft));
    dirtyRef.current = json !== savedSnapshotRef.current;
    if (!dirtyRef.current) {
      setStatus((s) => (s === "error" ? s : "saved"));
      return;
    }
    setStatus((s) => (s === "saving" ? s : "unsaved"));
    try {
      localStorage.setItem(
        `mydash:note-draft:${userId}:${draftForId}`,
        JSON.stringify({ draft, ts: Date.now() }),
      );
    } catch {
      /* storage unavailable */
    }
    scheduleSave();
  }, [draft, draftForId, selectedId, userId, scheduleSave]);

  // Best-effort flush when the tab is closed/refreshed with unsaved edits.
  useEffect(() => {
    const flush = () => {
      if (dirtyRef.current) void saveNowRef.current(true);
    };
    window.addEventListener("beforeunload", flush);
    return () => window.removeEventListener("beforeunload", flush);
  }, []);

  useEffect(
    () => () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    },
    [],
  );

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = notes.filter((n) => {
      if (filter === "text" && !(n.noteType === "text" || n.noteType === "mixed"))
        return false;
      if (
        filter === "drawing" &&
        !(n.noteType === "drawing" || n.noteType === "mixed")
      )
        return false;
      if (filter === "pinned" && !n.pinned) return false;
      if (!q) return true;
      const haystack = [
        n.title,
        n.description ?? "",
        stripHtml(n.content),
        (n.tags ?? []).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
    const byDate = (a: NoteSummary, b: NoteSummary, key: "createdAt" | "updatedAt") =>
      new Date(a[key] ?? 0).getTime() - new Date(b[key] ?? 0).getTime();
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "newest":
          return byDate(b, a, "createdAt");
        case "oldest":
          return byDate(a, b, "createdAt");
        case "title":
          return a.title.localeCompare(b.title);
        default: // recently updated, pinned first
          if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
          return byDate(b, a, "updatedAt");
      }
    });
  }, [notes, search, filter, sort]);

  /** Flush pending edits, then switch notes. */
  const selectNote = async (id: string) => {
    if (id === selectedId) {
      setMobileOpen(false);
      return;
    }
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    // Wait out any in-flight save, then flush remaining edits before switching.
    while (savingRef.current)
      await new Promise((r) => window.setTimeout(r, 100));
    if (dirtyRef.current) await saveNow();
    const summary = notes.find((n) => n._id === id);
    pendingTabRef.current =
      summary?.noteType === "drawing" ? "draw" : "text";
    setSelectedId(id);
    activeIdRef.current = id;
    setDraft(null);
    setDraftForId(null);
    setMobileOpen(false);
    if (userId) localStorage.setItem(`mydash:notes-last:${userId}`, id);
  };

  const createNote = async (kind: "text" | "drawing") => {
    if (!userId) return;
    if (dirtyRef.current) await saveNow();
    try {
      const note = await createMutation.mutateAsync({
        userId,
        payload: {
          title: kind === "drawing" ? "Untitled drawing" : "Untitled note",
          content: "",
          drawing: emptyDrawing(),
          tags: [],
          pinned: false,
        },
      });
      queryClient.invalidateQueries({ queryKey: ["notes", userId] });
      pendingTabRef.current = kind === "drawing" ? "draw" : "text";
      setSelectedId(note._id);
      activeIdRef.current = note._id;
      setDraft(null);
      setDraftForId(null);
      setTab(kind === "drawing" ? "draw" : "text");
      setMobileOpen(false);
      localStorage.setItem(`mydash:notes-last:${userId}`, note._id);
    } catch (error) {
      toastApiError(error, "Failed to create note.");
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const wasActive = deleting._id === selectedId;
    try {
      await deleteMutation.mutateAsync({ userId, id: deleting._id });
      toast.success("Note deleted.");
      try {
        localStorage.removeItem(`mydash:note-draft:${userId}:${deleting._id}`);
      } catch {
        /* ignore */
      }
      if (wasActive) {
        setSelectedId(null);
        activeIdRef.current = null;
        setDraft(null);
        setDraftForId(null);
        setFullNote(null);
      }
    } catch (error) {
      toastApiError(error, "Failed to delete note.");
    } finally {
      setDeleting(null);
    }
  };

  const patchDraft = (patch: Partial<NoteDraft>) =>
    setDraft((d) => (d ? { ...d, ...patch } : d));

  const statusLabel = {
    saved: lastSavedAt ? `Saved ${lastSavedAt.toLocaleTimeString()}` : "Saved",
    unsaved: "Unsaved changes…",
    saving: "Saving…",
    error: "Save failed",
  }[status];

  const activeSummary = notes.find((n) => n._id === selectedId);

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {/* ---------- Sidebar: list / search / sort ----------
          Desktop: inline panel, width-animated collapse (pref persisted).
          Mobile: fixed slide-out drawer behind a backdrop. */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close notes panel"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}
      <aside
        aria-hidden={!sidebarEffectiveOpen}
        className={`fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] shrink-0 overflow-hidden border-r border-gray-200 bg-white shadow-2xl transition-all duration-300 ease-in-out dark:border-gray-700/70 dark:bg-gray-950 lg:static lg:z-auto lg:h-auto lg:max-w-none lg:shadow-none ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${desktopOpen ? "lg:w-72" : "lg:w-0 lg:border-r-0"} ${
          mobileOpen ? "pointer-events-auto" : "pointer-events-none"
        } ${desktopOpen ? "lg:pointer-events-auto" : "lg:pointer-events-none"}`}
      >
        <div className="flex h-full w-80 max-w-[85vw] flex-col lg:w-72">
        <div className="flex flex-col gap-2 p-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Icon
                icon="mdi:magnify"
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes…"
                className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-8 text-sm text-gray-900 outline-none focus:border-primary_one dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                aria-label="Search notes"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label="Clear search"
                >
                  <Icon icon="mdi:close" />
                </button>
              )}
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-xl border border-gray-200 bg-white px-2 py-2 text-sm text-gray-700 outline-none focus:border-primary_one dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              aria-label="Sort notes"
              title="Sort notes"
            >
              <option value="updated">Recently updated</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>

          <div className="flex gap-1.5" role="tablist" aria-label="Filter notes">
            {(
              [
                ["all", "All Notes"],
                ["text", "Text"],
                ["drawing", "Drawing"],
                ["pinned", "Pinned"],
              ] as [Filter, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                onClick={() => setFilter(value)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  filter === value
                    ? "bg-primary_one text-[color:var(--primary-contrast)]"
                    : "bg-gray-100 text-gray-600 hover:bg-primary_one/10 hover:text-primary_one dark:bg-gray-800 dark:text-gray-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {user?.isDemo && (
            <p
              role="note"
              className="rounded-xl border border-primary_one/30 bg-primary_one/5 px-3 py-2 text-xs text-gray-600 dark:text-gray-300"
            >
              Demo Mode allows one active note. You can create either a text
              note or a drawing note.
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void createNote("text")}
              disabled={createMutation.isPending}
              className="ds-btn-primary flex-1 !py-2 text-sm disabled:opacity-50"
            >
              <Icon icon="mdi:note-plus-outline" /> Text note
            </button>
            <button
              type="button"
              onClick={() => void createNote("drawing")}
              disabled={createMutation.isPending}
              className="ds-btn-ghost flex-1 !py-2 text-sm disabled:opacity-50"
            >
              <Icon icon="mdi:pen-draw" /> Drawing
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {isLoading ? (
            <div className="py-2">{/* sidebar list skeleton */}<NotesListSkeleton /></div>
          ) : isError ? (
            <p className="py-8 text-center text-sm text-neutral-500">
              Failed to load notes. Please refresh.
            </p>
          ) : visibleNotes.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-400">
              <Icon icon="mdi:notebook-outline" className="mx-auto mb-2 text-3xl" />
              {notes.length === 0
                ? "No notes yet. Create a text or drawing note to begin."
                : "No notes match your search/filter."}
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {visibleNotes.map((note) => {
                const badge = typeBadge(note);
                const excerpt = stripHtml(note.content).slice(0, 90);
                return (
                  <li key={note._id}>
                    <div
                      className={`group relative rounded-xl border px-3 py-2.5 transition ${
                        note._id === selectedId
                          ? "border-primary_one bg-primary_one/10"
                          : "border-transparent hover:border-gray-200 hover:bg-gray-50 dark:hover:border-gray-700 dark:hover:bg-gray-800/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void selectNote(note._id)}
                        className="block w-full text-left"
                      >
                        <span className="flex items-start gap-1.5 font-semibold text-gray-900 dark:text-gray-50">
                          <span className="line-clamp-1 flex-1">
                            {note.title || "Untitled note"}
                          </span>
                          {note.pinned && (
                            <Icon
                              icon="mdi:pin"
                              className="mt-0.5 shrink-0 text-primary_one"
                            />
                          )}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                          <Icon icon={badge.icon} />
                          {badge.label}
                          {note.strokeCount > 0 && ` · ${note.strokeCount} strokes`}
                          <span className="ml-auto">
                            {fmtDate(note.updatedAt)}
                          </span>
                        </span>
                        {excerpt && (
                          <span className="mt-1 line-clamp-2 block text-xs text-gray-500 dark:text-gray-400">
                            {excerpt}
                          </span>
                        )}
                        {(note.tags ?? []).length > 0 && (
                          <span className="mt-1.5 flex flex-wrap gap-1">
                            {note.tags!.map((t) => (
                              <span
                                key={t}
                                className="rounded-full bg-primary_one/10 px-2 py-0.5 text-[10px] font-semibold text-primary_one"
                              >
                                {t}
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                      <span className="absolute right-2 top-2 hidden gap-0.5 group-hover:flex">
                        <button
                          type="button"
                          title={note.pinned ? "Unpin" : "Pin"}
                          aria-label={note.pinned ? "Unpin note" : "Pin note"}
                          onClick={() => {
                            if (note._id === selectedId && draft) {
                              patchDraft({ pinned: !note.pinned });
                            } else {
                              void updateNote(userId, note._id, {
                                pinned: !note.pinned,
                              })
                                .then(() =>
                                  queryClient.invalidateQueries({
                                    queryKey: ["notes", userId],
                                  }),
                                )
                                .catch((error) => toastApiError(error, "Failed to update pin."));
                            }
                          }}
                          className="rounded-md bg-white/90 p-1 text-gray-500 shadow-sm hover:text-primary_one dark:bg-gray-800"
                        >
                          <Icon icon={note.pinned ? "mdi:pin-off" : "mdi:pin-outline"} />
                        </button>
                        <button
                          type="button"
                          title="Delete note"
                          aria-label="Delete note"
                          onClick={() => setDeleting(note)}
                          className="rounded-md bg-white/90 p-1 text-gray-500 shadow-sm hover:text-neutral-500 dark:bg-gray-800"
                        >
                          <Icon icon="mdi:trash-can-outline" />
                        </button>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        </div>
      </aside>

      {/* ---------- Editor pane ---------- */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {!selectedId ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            {!sidebarEffectiveOpen && (
              <button
                type="button"
                onClick={toggleSidebar}
                className="ds-btn-ghost mb-2"
              >
                <Icon icon="mdi:format-list-bulleted" /> Browse notes
              </button>
            )}
            <span className="text-5xl text-primary_one">
              <Icon icon="mdi:notebook-edit-outline" />
            </span>
            <h2 className="ds-page-title">Your personal notebook</h2>
            <p className="max-w-sm text-sm text-gray-500 dark:text-gray-400">
              Write rich-text notes, sketch ideas on the drawing board, or mix
              both in one note. Everything autosaves.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => void createNote("text")}
                className="ds-btn-primary"
              >
                <Icon icon="mdi:note-plus-outline" /> New text note
              </button>
              <button
                type="button"
                onClick={() => void createNote("drawing")}
                className="ds-btn-ghost"
              >
                <Icon icon="mdi:pen-draw" /> New drawing note
              </button>
            </div>
          </div>
        ) : fullLoading || !draft || draftForId !== selectedId ? (
          <p className="flex flex-1 items-center justify-center gap-2 text-sm text-gray-400">
            <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
            note…
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-gray-200 px-3 py-2.5 dark:border-gray-700/70">
              <button
                type="button"
                onClick={toggleSidebar}
                className="rounded-lg p-1.5 text-gray-500 transition hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-300"
                aria-label={sidebarEffectiveOpen ? "Collapse notes panel" : "Expand notes panel"}
                title={sidebarEffectiveOpen ? "Collapse notes panel" : "Expand notes panel"}
              >
                <Icon
                  icon={
                    sidebarEffectiveOpen
                      ? "mdi:chevron-double-left"
                      : "mdi:chevron-double-right"
                  }
                  className="text-xl"
                />
              </button>
              <input
                value={draft.title}
                onChange={(e) => patchDraft({ title: e.target.value })}
                placeholder="Note title"
                className="min-w-40 flex-1 bg-transparent text-lg font-bold text-gray-950 outline-none placeholder:text-gray-400 dark:text-white"
                aria-label="Note title"
              />
              <span
                className={`flex items-center gap-1 text-xs font-medium ${
                  status === "error"
                    ? "text-neutral-500"
                    : status === "saved"
                      ? "text-neutral-600 dark:text-neutral-400"
                      : "text-gray-400"
                }`}
              >
                <Icon
                  icon={
                    status === "saving"
                      ? "mdi:loading"
                      : status === "error"
                        ? "mdi:alert-circle-outline"
                        : status === "saved"
                          ? "mdi:check-circle-outline"
                          : "mdi:clock-outline"
                  }
                  className={status === "saving" ? "animate-spin" : ""}
                />
                {statusLabel}
                {status === "error" && (
                  <button
                    type="button"
                    onClick={() => void saveNow()}
                    className="font-semibold text-primary_one hover:underline"
                  >
                    Retry
                  </button>
                )}
              </span>
              <button
                type="button"
                title={draft.pinned ? "Unpin" : "Pin"}
                aria-label="Toggle pin"
                onClick={() => patchDraft({ pinned: !draft.pinned })}
                className={`rounded-lg p-2 transition ${
                  draft.pinned
                    ? "bg-primary_one text-[color:var(--primary-contrast)]"
                    : "text-gray-500 hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-300"
                }`}
              >
                <Icon icon={draft.pinned ? "mdi:pin" : "mdi:pin-outline"} className="text-lg" />
              </button>
              {activeSummary && (
                <button
                  type="button"
                  title="Delete note"
                  aria-label="Delete note"
                  onClick={() => setDeleting(activeSummary)}
                  className="rounded-lg p-2 text-gray-500 transition hover:bg-neutral-500/10 hover:text-neutral-500 dark:text-gray-300"
                >
                  <Icon icon="mdi:trash-can-outline" className="text-lg" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 pt-2 text-xs text-gray-500 dark:text-gray-400">
              <span>
                Created {fmtDate(activeSummary?.createdAt ?? fullNote?.createdAt)}
              </span>
              <span>
                Updated {fmtDate(activeSummary?.updatedAt ?? fullNote?.updatedAt)}
              </span>
              <input
                value={draft.description}
                onChange={(e) => patchDraft({ description: e.target.value })}
                placeholder="Short description (optional)"
                className="min-w-44 flex-1 bg-transparent py-1 outline-none placeholder:text-gray-400 focus:border-b focus:border-primary_one"
                aria-label="Note description"
              />
              <input
                value={tagsText}
                onChange={(e) => {
                  setTagsText(e.target.value);
                  patchDraft({
                    tags: e.target.value
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean)
                      .slice(0, 20),
                  });
                }}
                placeholder="Tags, comma separated"
                className="min-w-44 flex-1 bg-transparent py-1 outline-none placeholder:text-gray-400 focus:border-b focus:border-primary_one"
                aria-label="Note tags"
              />
            </div>

            <div className="flex gap-1 px-3 pt-2" role="tablist" aria-label="Note sections">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "text"}
                onClick={() => setTab("text")}
                className={`flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-sm font-semibold transition ${
                  tab === "text"
                    ? "bg-primary_one/10 text-primary_one"
                    : "text-gray-500 hover:text-primary_one dark:text-gray-400"
                }`}
              >
                <Icon icon="mdi:text-box-outline" /> Text
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "draw"}
                onClick={() => setTab("draw")}
                className={`flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-sm font-semibold transition ${
                  tab === "draw"
                    ? "bg-primary_one/10 text-primary_one"
                    : "text-gray-500 hover:text-primary_one dark:text-gray-400"
                }`}
              >
                <Icon icon="mdi:pen-draw" /> Drawing
                {draft.drawing.elements.length > 0 && (
                  <span className="rounded-full bg-primary_one px-1.5 text-[10px] font-bold text-[color:var(--primary-contrast)]">
                    {draft.drawing.elements.length}
                  </span>
                )}
              </button>
            </div>

            <div className="min-h-0 flex-1 px-2 pb-2 sm:px-3 sm:pb-3">
              {tab === "text" ? (
                <div className="ds-shell-border flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border bg-white dark:bg-gray-900">
                  <RichTextEditor
                    value={draft.content}
                    onChange={(html) => patchDraft({ content: html })}
                  />
                </div>
              ) : (
                <DrawingBoard
                  key={selectedId}
                  value={draft.drawing}
                  onChange={(drawing) => patchDraft({ drawing })}
                />
              )}
            </div>
          </>
        )}
      </div>

      {deleting && (
        <ConfirmModal
          title="Delete this note?"
          message={`“${deleting.title || "Untitled note"}” will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete"
          busy={deleteMutation.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => void handleDelete()}
        />
      )}
    </div>
  );
};

export default NotesWorkspace;
