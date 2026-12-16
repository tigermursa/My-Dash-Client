import { resolveErrorMessage } from "../utils/apiError";
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import useAuth from "../hooks/useAuth";
import {
  useGetAllIdeas,
  useCreateIdea,
  useUpdateIdea,
  useDeleteIdea,
} from "../lib/ideaApi";
import { Idea, getIdeaCategory } from "../types/IdeaTypes";
import IdeaCard from "../components/Ideas/IdeaCard";
import IdeaForm from "../components/Ideas/IdeaForm";
import ConfirmModal from "../components/Ui/ConfirmModal";
import Loader from "../components/Ui/Loader/Loader";

type ViewFilter = "active" | "archived";
type SortKey = "newest" | "oldest" | "updated" | "title";

const errorMessage = (err: unknown, fallback: string) =>
  resolveErrorMessage(err, fallback);

const Page14 = () => {
  const { user } = useAuth();
  const userId = user?._id as string;

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingIdea, setEditingIdea] = useState<Idea | null>(null);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [view, setView] = useState<ViewFilter>("active");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Idea | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { data, isLoading, isError, refetch } = useGetAllIdeas(userId);
  const createMutation = useCreateIdea();
  const updateMutation = useUpdateIdea();
  const deleteMutation = useDeleteIdea();

  const ideas: Idea[] = data || [];

  const categories = useMemo(() => {
    const set = new Set<string>();
    ideas.forEach((i) => {
      const c = getIdeaCategory(i);
      if (c) set.add(c);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [ideas]);

  const activeIdeas = useMemo(() => ideas.filter((i) => !i.archived), [ideas]);
  const archivedIdeas = useMemo(() => ideas.filter((i) => i.archived), [ideas]);
  const pinnedCount = useMemo(
    () => ideas.filter((i) => i.pinned && !i.archived).length,
    [ideas],
  );

  const visibleIdeas = useMemo(() => {
    const q = search.trim().toLowerCase();
    const pool = view === "archived" ? archivedIdeas : activeIdeas;
    const filtered = pool.filter((idea) => {
      if (pinnedOnly && !idea.pinned) return false;
      if (
        categoryFilter !== "all" &&
        getIdeaCategory(idea) !== categoryFilter
      )
        return false;
      if (!q) return true;
      return [idea.title, idea.content, idea.category, ...(idea.tags ?? [])]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });

    const byNewest = (a: Idea, b: Idea) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
    const byUpdated = (a: Idea, b: Idea) =>
      String(b.updatedAt ?? b.createdAt ?? "").localeCompare(
        String(a.updatedAt ?? a.createdAt ?? ""),
      );

    const sorted = [...filtered];
    switch (sortKey) {
      case "newest":
        sorted.sort(byNewest);
        break;
      case "oldest":
        sorted.sort((a, b) => -byNewest(a, b));
        break;
      case "title":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        sorted.sort(byUpdated);
    }
    // Pinned ideas float to the top of the active notebook.
    if (view === "active" && !pinnedOnly) {
      sorted.sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false));
    }
    return sorted;
  }, [view, activeIdeas, archivedIdeas, pinnedOnly, categoryFilter, search, sortKey]);

  const pinnedIdeas = useMemo(
    () => visibleIdeas.filter((i) => i.pinned),
    [visibleIdeas],
  );
  const otherIdeas = useMemo(
    () => visibleIdeas.filter((i) => !i.pinned),
    [visibleIdeas],
  );
  const showPinnedSection =
    view === "active" && pinnedIdeas.length > 0 && otherIdeas.length > 0;

  const openCreate = () => {
    setEditingIdea(null);
    setIsEditorOpen(true);
  };

  const openEdit = (idea: Idea) => {
    setEditingIdea(idea);
    setIsEditorOpen(true);
  };

  const handleSubmit = async (data: Parameters<typeof createMutation.mutateAsync>[0]) => {
    try {
      if (editingIdea?._id) {
        await updateMutation.mutateAsync({ id: editingIdea._id, data });
        toast.success("Idea updated successfully!");
      } else {
        await createMutation.mutateAsync(data);
        toast.success("Idea saved to your notebook!");
      }
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to save idea."));
      throw err;
    }
  };

  const patchIdea = async (
    idea: Idea,
    patch: Partial<Idea>,
    successMessage: string,
  ) => {
    try {
      await updateMutation.mutateAsync({
        id: idea._id!,
        data: { ...idea, ...patch, userId },
      });
      toast.success(successMessage);
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to update idea."));
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete?._id) return;
    try {
      setDeleting(true);
      await deleteMutation.mutateAsync({ id: pendingDelete._id, userId });
      setPendingDelete(null);
      toast.success("Idea deleted successfully!");
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to delete idea."));
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("all");
    setPinnedOnly(false);
  };

  const renderCard = (idea: Idea) => (
    <IdeaCard
      key={idea._id}
      idea={idea}
      onEdit={() => openEdit(idea)}
      onDelete={() => setPendingDelete(idea)}
      onTogglePin={() =>
        patchIdea(
          idea,
          { pinned: !idea.pinned },
          idea.pinned ? "Idea unpinned" : "Idea pinned to top",
        )
      }
      onToggleArchive={() =>
        patchIdea(
          idea,
          { archived: !idea.archived, pinned: idea.archived ? idea.pinned : false },
          idea.archived ? "Idea restored to notebook" : "Idea archived",
        )
      }
    />
  );

  if (isLoading)
    return (
      <div className="min-h-[50vh] flex items-center justify-center dark:bg-gray-900 mt-16 md:mt-10 lg:mt-0">
        <Loader />
      </div>
    );

  return (
    <div className="h-full p-4 md:p-8 dark:bg-gray-900 mt-16 md:mt-10 lg:mt-0">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-primary_one to-primary_one bg-clip-text text-transparent">
              <Icon icon="icons8:idea" className="inline mr-2 text-primary_one" />
              Idea Notebook
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Capture ideas as they come — pin the important ones, archive the rest.
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={openCreate}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary_one text-[color:var(--primary-contrast)] rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-primary_one/20"
          >
            <Icon icon="mdi:plus" className="text-xl" />
            New Idea
          </motion.button>
        </div>

        {isError ? (
          <div className="bg-neutral-100 dark:bg-neutral-900/30 text-neutral-600 dark:text-neutral-300 p-4 rounded-xl flex items-center justify-between gap-3">
            <span>Error loading your ideas. Please try again.</span>
            <button
              onClick={() => refetch()}
              className="shrink-0 px-3 py-1.5 bg-neutral-500 text-white rounded-lg text-sm"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* View tabs + counts */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <button
                onClick={() => setView("active")}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-1.5 ${
                  view === "active"
                    ? "bg-primary_one text-[color:var(--primary-contrast)] shadow"
                    : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-primary_one/60"
                }`}
              >
                <Icon icon="mdi:notebook-outline" />
                Notebook ({activeIdeas.length})
              </button>
              <button
                onClick={() => setPinnedOnly((v) => !v)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-1.5 ${
                  pinnedOnly
                    ? "bg-primary_one text-[color:var(--primary-contrast)] shadow"
                    : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-primary_one/60"
                }`}
              >
                <Icon icon={pinnedOnly ? "mdi:pin" : "mdi:pin-outline"} />
                Pinned ({pinnedCount})
              </button>
              <button
                onClick={() => setView("archived")}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-1.5 ${
                  view === "archived"
                    ? "bg-primary_one text-[color:var(--primary-contrast)] shadow"
                    : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-primary_one/60"
                }`}
              >
                <Icon icon="mdi:archive-outline" />
                Archived ({archivedIdeas.length})
              </button>
            </div>

            {/* Search / category / sort */}
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center mb-6">
              <div className="relative flex-1">
                <Icon
                  icon="mdi:magnify"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ideas by title, content or tags…"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:border-primary_one"
                />
              </div>
              {categories.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setCategoryFilter("all")}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                      categoryFilter === "all"
                        ? "bg-primary_one text-[color:var(--primary-contrast)] shadow"
                        : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-primary_one/60"
                    }`}
                  >
                    All categories
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCategoryFilter(c)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                        categoryFilter === c
                          ? "bg-primary_one text-[color:var(--primary-contrast)] shadow"
                          : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-primary_one/60"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sort ideas"
                className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-200 outline-none focus:border-primary_one cursor-pointer"
              >
                <option value="updated">Recently updated</option>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>

            {/* Ideas */}
            {ideas.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 text-center">
                <Icon icon="icons8:idea" className="text-6xl mb-3 text-primary_one/50" />
                <p className="font-medium dark:text-gray-300 text-lg">
                  No ideas yet — capture your first one
                </p>
                <p className="text-sm mt-1 max-w-sm">
                  Every big idea starts as a quick note. Write it down now,
                  organize it later.
                </p>
                <button
                  onClick={openCreate}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-primary_one text-[color:var(--primary-contrast)] font-medium hover:opacity-90 transition-opacity flex items-center gap-2"
                >
                  <Icon icon="mdi:plus" /> New Idea
                </button>
              </div>
            ) : visibleIdeas.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500">
                <Icon icon="mdi:notebook-outline" className="text-5xl mb-3 text-primary_one/50" />
                <p className="font-medium dark:text-gray-300">
                  {view === "archived"
                    ? "No archived ideas"
                    : "No ideas match your filters"}
                </p>
                {(search || categoryFilter !== "all" || pinnedOnly) && (
                  <button
                    onClick={clearFilters}
                    className="mt-3 text-sm text-primary_one font-medium hover:underline"
                  >
                    Clear search & filters
                  </button>
                )}
              </div>
            ) : showPinnedSection ? (
              <>
                <h2 className="text-sm font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <Icon icon="mdi:pin" className="text-primary_one" /> Pinned
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                  <AnimatePresence>
                    {pinnedIdeas.map(renderCard)}
                  </AnimatePresence>
                </div>
                <h2 className="text-sm font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-3">
                  All Ideas
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  <AnimatePresence>
                    {otherIdeas.map(renderCard)}
                  </AnimatePresence>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <AnimatePresence>{visibleIdeas.map(renderCard)}</AnimatePresence>
              </div>
            )}
          </>
        )}

        {/* Editor modal */}
        <AnimatePresence>
          {isEditorOpen && (
            <IdeaForm
              initialValues={editingIdea}
              categories={categories}
              defaultCategory={
                categoryFilter !== "all" ? categoryFilter : ""
              }
              userId={userId}
              onSubmit={handleSubmit}
              onClose={() => {
                setIsEditorOpen(false);
                setEditingIdea(null);
              }}
            />
          )}
        </AnimatePresence>

        {/* Delete confirmation */}
        <AnimatePresence>
          {pendingDelete && (
            <ConfirmModal
              title="Delete idea?"
              message={`"${pendingDelete.title}" will be permanently removed.`}
              confirmLabel="Delete"
              busy={deleting}
              onCancel={() => setPendingDelete(null)}
              onConfirm={handleDelete}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Page14;
