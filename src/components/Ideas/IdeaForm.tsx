import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import { CreateIdea, Idea } from "../../types/IdeaTypes";

interface IdeaFormProps {
  initialValues?: Idea | null;
  categories: string[];
  defaultCategory?: string;
  userId: string;
  onSubmit: (data: CreateIdea) => Promise<void>;
  onClose: () => void;
}

interface Draft {
  title: string;
  content: string;
  category: string;
  tagsText: string;
  savedAt: number;
}

const draftKey = (userId: string, ideaId?: string) =>
  `mydash:idea-draft:${userId}:${ideaId ?? "new"}`;

const inputClass =
  "w-full px-4 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-600 focus:outline-none focus:border-primary_one";

const IdeaForm: React.FC<IdeaFormProps> = ({
  initialValues,
  categories,
  defaultCategory = "",
  userId,
  onSubmit,
  onClose,
}) => {
  const isEditing = !!initialValues?._id;
  const key = draftKey(userId, initialValues?._id);

  // Server values (the persisted idea), used to detect unsaved changes.
  const serverValues = useMemo(
    () => ({
      title: initialValues?.title ?? "",
      content: initialValues?.content ?? "",
      category: initialValues?.category?.trim() || defaultCategory || "",
      tagsText: (initialValues?.tags ?? []).join(", "),
    }),
    [initialValues, defaultCategory],
  );

  const [title, setTitle] = useState(serverValues.title);
  const [content, setContent] = useState(serverValues.content);
  const [category, setCategory] = useState(serverValues.category);
  const [tagsText, setTagsText] = useState(serverValues.tagsText);
  const [titleError, setTitleError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const mountedRef = useRef(false);

  // Restore a local draft (crash/close protection) once on open.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const draft = JSON.parse(raw) as Draft;
        if (
          draft.title !== serverValues.title ||
          draft.content !== serverValues.content ||
          draft.category !== serverValues.category ||
          draft.tagsText !== serverValues.tagsText
        ) {
          setTitle(draft.title ?? "");
          setContent(draft.content ?? "");
          setCategory(draft.category ?? "");
          setTagsText(draft.tagsText ?? "");
          setDraftSavedAt(draft.savedAt ?? null);
          setDraftRestored(true);
        }
      }
    } catch {
      /* ignore corrupt draft */
    }
    mountedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isDirty =
    title !== serverValues.title ||
    content !== serverValues.content ||
    category !== serverValues.category ||
    tagsText !== serverValues.tagsText;

  // Autosave a local draft (debounced) while writing — never loses text.
  useEffect(() => {
    if (!mountedRef.current) return;
    const timer = setTimeout(() => {
      try {
        const draft: Draft = { title, content, category, tagsText, savedAt: Date.now() };
        localStorage.setItem(key, JSON.stringify(draft));
        setDraftSavedAt(draft.savedAt);
      } catch {
        /* storage unavailable */
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [title, content, category, tagsText, key]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  };

  const attemptClose = () => {
    if (isDirty && !showDiscard) {
      setShowDiscard(true);
      return;
    }
    clearDraft();
    onClose();
  };

  const discardAndClose = () => {
    clearDraft();
    onClose();
  };

  const submit = async () => {
    if (!title.trim()) {
      setTitleError("An idea needs a title");
      return;
    }
    setTitleError("");
    try {
      setSaving(true);
      await onSubmit({
        userId,
        title: title.trim(),
        content: content.trim(),
        category: category.trim() || undefined,
        tags: tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 20),
        pinned: initialValues?.pinned ?? false,
        archived: initialValues?.archived ?? false,
      });
      clearDraft();
      onClose();
    } catch {
      // Parent shows the error toast; keep the editor (and draft) open.
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={attemptClose}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 10 }}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Editor header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5">
          <h2 className="text-xl font-bold dark:text-gray-100 flex items-center gap-2">
            <Icon icon="icons8:idea" className="text-primary_one text-2xl" />
            {isEditing ? "Edit Idea" : "New Idea"}
          </h2>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex text-xs text-gray-400 items-center gap-1">
              <Icon icon="mdi:cloud-check-outline" className="text-neutral-500" />
              {draftSavedAt
                ? `Draft saved ${new Date(draftSavedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : "Draft autosaves locally"}
            </span>
            <button
              onClick={attemptClose}
              aria-label="Close editor"
              className="text-gray-400 hover:text-primary_one transition-colors"
            >
              <Icon icon="mdi:close" className="text-2xl" />
            </button>
          </div>
        </div>

        {draftRestored && (
          <p className="mx-5 sm:mx-6 mt-3 text-xs px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-900/20 text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5">
            <Icon icon="mdi:history" />
            Restored your unsaved draft from this device.
          </p>
        )}

        {showDiscard && (
          <div className="mx-5 sm:mx-6 mt-3 px-3 py-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900/20 text-neutral-600 dark:text-neutral-300 text-sm">
            <p className="font-medium">You have unsaved changes.</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <button
                onClick={submit}
                disabled={saving}
                className="px-3 py-1.5 rounded-lg bg-primary_one text-[color:var(--primary-contrast)] text-xs font-semibold disabled:opacity-50"
              >
                Save idea
              </button>
              <button
                onClick={discardAndClose}
                className="px-3 py-1.5 rounded-lg bg-neutral-500 text-white text-xs font-semibold"
              >
                Discard changes
              </button>
              <button
                onClick={() => setShowDiscard(false)}
                className="px-3 py-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-900/30 text-xs font-medium"
              >
                Keep editing
              </button>
            </div>
          </div>
        )}

        <div className="px-5 sm:px-6 py-4 space-y-4">
          {/* Title */}
          <div>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value.slice(0, 200));
                setTitleError("");
              }}
              placeholder="Give your idea a title…"
              autoFocus
              maxLength={200}
              className={`w-full px-4 py-3 text-lg font-semibold rounded-xl bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border focus:outline-none ${
                titleError
                  ? "border-neutral-400"
                  : "border-gray-200 dark:border-gray-600 focus:border-primary_one"
              }`}
            />
            {titleError && (
              <p className="text-neutral-500 text-xs mt-1">{titleError}</p>
            )}
          </div>

          {/* Content */}
          <div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your idea… a quick thought or a full plan, either works."
              rows={12}
              className={`${inputClass} resize-y leading-relaxed min-h-[180px]`}
            />
            <p className="text-right text-[11px] text-gray-400 mt-1">
              {content.length} characters
            </p>
          </div>

          {/* Category + tags */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium dark:text-gray-300 mb-1.5">
                Category <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value.slice(0, 60))}
                placeholder="e.g. Business, Study, Personal…"
                list="idea-categories"
                maxLength={60}
                className={inputClass}
              />
              <datalist id="idea-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-sm font-medium dark:text-gray-300 mb-1.5">
                Tags <span className="text-gray-400 font-normal">(comma separated)</span>
              </label>
              <input
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="app, weekend, quick-win"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pb-5">
          <span className="text-xs text-gray-400 hidden sm:inline-flex items-center gap-1">
            <Icon icon="mdi:information-outline" />
            Saving keeps a local draft until it is stored.
          </span>
          <div className="flex gap-2 ml-auto">
            <button
              onClick={attemptClose}
              className="px-5 py-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-primary_one hover:opacity-90 text-[color:var(--primary-contrast)] font-medium transition-opacity flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <Icon icon="mdi:loading" className="animate-spin" />
              ) : (
                <Icon icon="mdi:check" className="text-lg" />
              )}
              {saving ? "Saving…" : isEditing ? "Save Changes" : "Save Idea"}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default IdeaForm;
