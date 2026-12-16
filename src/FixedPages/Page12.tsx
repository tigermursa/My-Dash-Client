import { resolveErrorMessage } from "../utils/apiError";
import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import {
  useGetAllBookmarks,
  useCreateBookmark,
  useUpdateBookmark,
  useDeleteBookmark,
  updateBookmark as updateBookmarkApi,
} from "../lib/bookmarkApi";
import useAuth from "../hooks/useAuth";
import {
  Bookmark,
  DEFAULT_BOOKMARK_CATEGORIES,
  FALLBACK_BOOKMARK_CATEGORY,
  getBookmarkCategory,
} from "../types/BookmarksTypes";
import BookmarksForm from "../components/Bookmark/BookmarkForm";
import BookmarksCard from "../components/Bookmark/BookmarkCard";
import ConfirmModal from "../components/Ui/ConfirmModal";
import { ListSkeleton } from "../components/Ui/Loader/Skeletons";

type SortKey = "recent" | "oldest" | "name-asc" | "name-desc";
type CategorySelection = string | "all" | "favorites";

const errorMessage = (err: unknown, fallback: string) =>
  resolveErrorMessage(err, fallback);

const categoriesStorageKey = (userId: string) =>
  `mydash:bookmark-categories:${userId}`;

const loadStoredCategories = (userId: string): string[] => {
  try {
    const raw = localStorage.getItem(categoriesStorageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every((c) => typeof c === "string")) {
        return parsed.length ? parsed : [...DEFAULT_BOOKMARK_CATEGORIES];
      }
    }
  } catch {
    /* fall through to defaults */
  }
  return [...DEFAULT_BOOKMARK_CATEGORIES];
};

const Bookmarks = () => {
  const { user } = useAuth();
  const userId = user?._id as string;

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedBookmark, setSelectedBookmark] = useState<Bookmark | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("recent");
  const [selection, setSelection] = useState<CategorySelection>("all");
  const [pendingDelete, setPendingDelete] = useState<Bookmark | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [categoryList, setCategoryList] = useState<string[]>(() =>
    userId ? loadStoredCategories(userId) : [...DEFAULT_BOOKMARK_CATEGORIES],
  );
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [pendingDeleteCategory, setPendingDeleteCategory] = useState<
    string | null
  >(null);
  const [busy, setBusy] = useState(false);

  // Fetch all bookmarks
  const { data, isLoading, isError, refetch } = useGetAllBookmarks(userId);
  const createMutation = useCreateBookmark();
  const updateMutation = useUpdateBookmark();
  const deleteMutation = useDeleteBookmark();

  const bookmarks: Bookmark[] = data || [];

  // Persist the user's category list (defaults + customs, minus deleted ones)
  useEffect(() => {
    if (userId) {
      try {
        localStorage.setItem(
          categoriesStorageKey(userId),
          JSON.stringify(categoryList),
        );
      } catch {
        /* storage unavailable */
      }
    }
  }, [categoryList, userId]);

  // All categories: user's list + any category already used by bookmarks
  const categories = useMemo(() => {
    const set = new Set<string>(categoryList);
    bookmarks.forEach((b) => set.add(getBookmarkCategory(b)));
    if (!set.has(FALLBACK_BOOKMARK_CATEGORY)) set.add(FALLBACK_BOOKMARK_CATEGORY);
    return [...set].sort((a, b) => {
      const def = (DEFAULT_BOOKMARK_CATEGORIES as readonly string[]).indexOf(a);
      const defB = (DEFAULT_BOOKMARK_CATEGORIES as readonly string[]).indexOf(b);
      if (def !== -1 && defB !== -1) return def - defB;
      if (def !== -1) return -1;
      if (defB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [categoryList, bookmarks]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    bookmarks.forEach((b) => {
      const c = getBookmarkCategory(b);
      counts.set(c, (counts.get(c) ?? 0) + 1);
    });
    return counts;
  }, [bookmarks]);

  const favoritesCount = useMemo(
    () => bookmarks.filter((b) => b.favorite).length,
    [bookmarks],
  );

  const recentlyAddedCount = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return bookmarks.filter(
      (b) => b.createdAt && new Date(b.createdAt).getTime() >= weekAgo,
    ).length;
  }, [bookmarks]);

  const visibleBookmarks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = bookmarks.filter((b) => {
      if (selection === "favorites" || showFavoritesOnly) {
        if (!b.favorite) return false;
      }
      if (selection !== "all" && selection !== "favorites") {
        if (getBookmarkCategory(b) !== selection) return false;
      }
      if (!q) return true;
      return [b.name, b.url, b.description, getBookmarkCategory(b), ...(b.tags ?? [])]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
    const byDate = (a: Bookmark, b: Bookmark) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
    switch (sortKey) {
      case "oldest":
        return [...filtered].sort((a, b) => -byDate(a, b));
      case "name-asc":
        return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
      case "name-desc":
        return [...filtered].sort((a, b) => b.name.localeCompare(a.name));
      default:
        return [...filtered].sort(byDate);
    }
  }, [bookmarks, selection, showFavoritesOnly, search, sortKey]);

  const ensureCategory = (name: string) => {
    const trimmed = name.trim();
    if (trimmed && !categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setCategoryList((prev) => [...prev, trimmed]);
    }
  };

  // Open modal for creating a new bookmark or updating an existing one.
  const openModal = (bookmark?: Bookmark) => {
    setSelectedBookmark(bookmark ?? null);
    setIsModalOpen(true);
  };

  // Handle form submission for create/update.
  const handleFormSubmit = async (formData: Bookmark) => {
    try {
      if (formData.category) ensureCategory(formData.category);
      if (selectedBookmark) {
        await updateMutation.mutateAsync({
          id: selectedBookmark._id!,
          data: formData,
        });
        toast.success("Bookmark updated successfully!");
      } else {
        await createMutation.mutateAsync(formData);
        toast.success("Bookmark added successfully!");
      }
      setIsModalOpen(false);
      setSelectedBookmark(null);
      refetch();
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to save bookmark."));
    }
  };

  // Handle deletion of a bookmark (after confirmation).
  const handleDeleteBookmark = async () => {
    if (!pendingDelete?._id) return;
    try {
      setDeleting(true);
      await deleteMutation.mutateAsync({ id: pendingDelete._id, userId });
      setPendingDelete(null);
      refetch();
      toast.success("Bookmark deleted successfully!");
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to delete bookmark."));
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleFavorite = async (bookmark: Bookmark) => {
    try {
      await updateMutation.mutateAsync({
        id: bookmark._id!,
        data: { ...bookmark, favorite: !bookmark.favorite },
      });
      refetch();
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to update bookmark."));
    }
  };

  const handleMoveCategory = async (bookmark: Bookmark, category: string) => {
    if (category === getBookmarkCategory(bookmark)) return;
    try {
      await updateMutation.mutateAsync({
        id: bookmark._id!,
        data: { ...bookmark, category },
      });
      toast.success(`Moved to ${category}`);
      refetch();
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to move bookmark."));
    }
  };

  const handleAddCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    if (categories.some((c) => c.toLowerCase() === name.toLowerCase())) {
      toast.error("A category with this name already exists.");
      return;
    }
    setCategoryList((prev) => [...prev, name]);
    setNewCategoryName("");
    setShowNewCategory(false);
    setSelection(name);
    toast.success(`Category "${name}" added`);
  };

  /** Reassign every bookmark from one category to another (used by rename/delete). */
  const reassignCategory = async (from: string, to: string) => {
    const targets = bookmarks.filter((b) => getBookmarkCategory(b) === from);
    await Promise.all(
      targets.map((b) =>
        updateBookmarkApi(b._id!, { ...b, userId, category: to }),
      ),
    );
  };

  const handleRenameCategory = async () => {
    const from = renamingCategory;
    const to = renameValue.trim();
    if (!from || !to) return;
    if (categories.some((c) => c.toLowerCase() === to.toLowerCase() && c !== from)) {
      toast.error("A category with this name already exists.");
      return;
    }
    try {
      setBusy(true);
      await reassignCategory(from, to);
      setCategoryList((prev) => [
        ...prev.filter((c) => c !== from),
        to,
      ]);
      if (selection === from) setSelection(to);
      setRenamingCategory(null);
      refetch();
      toast.success(`Category renamed to "${to}"`);
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to rename category."));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCategory = async () => {
    const category = pendingDeleteCategory;
    if (!category) return;
    try {
      setBusy(true);
      // Bookmarks are never deleted with a category — they move to "Other".
      await reassignCategory(category, FALLBACK_BOOKMARK_CATEGORY);
      setCategoryList((prev) => prev.filter((c) => c !== category));
      if (selection === category) setSelection("all");
      setPendingDeleteCategory(null);
      refetch();
      toast.success("Category deleted — its bookmarks were moved to Other.");
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to delete category."));
    } finally {
      setBusy(false);
    }
  };

  const stats = [
    {
      label: "Total Bookmarks",
      value: bookmarks.length,
      icon: "mdi:bookmark-multiple-outline",
      onClick: () => { setSelection("all"); setShowFavoritesOnly(false); },
      active: selection === "all" && !showFavoritesOnly,
    },
    {
      label: "Categories",
      value: categories.length,
      icon: "mdi:folder-multiple-outline",
      onClick: () => { setSelection("all"); setShowFavoritesOnly(false); },
      active: false,
    },
    {
      label: "Recently Added (7d)",
      value: recentlyAddedCount,
      icon: "mdi:clock-outline",
      onClick: () => { setSelection("all"); setShowFavoritesOnly(false); setSortKey("recent"); },
      active: false,
    },
    {
      label: "Favorites",
      value: favoritesCount,
      icon: "mdi:star",
      onClick: () => setShowFavoritesOnly((v) => !v),
      active: showFavoritesOnly,
    },
  ];

  const breadcrumbLabel =
    selection === "all"
      ? "All Bookmarks"
      : selection === "favorites"
        ? "Favorites"
        : selection;

  if (isLoading)
    return (
      <div className="h-full p-4 md:p-8 dark:bg-gray-900 bg-gray-100 mt-20 md:mt-10 lg:mt-0">
        <ListSkeleton rows={6} />
      </div>
    );

  return (
    <div className="h-full p-4 md:p-8 dark:bg-gray-900 bg-gray-100 mt-20 md:mt-10 lg:mt-0">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-white">
            <Icon icon="mdi:bookmark-multiple-outline" className="inline mr-2 text-primary_one" />
            Resource Library
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            All your saved links, organized like folders.
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary_one text-[color:var(--primary-contrast)] rounded-xl hover:opacity-90 transition-opacity"
          onClick={() => openModal()}
        >
          <Icon icon="mdi:plus" className="text-xl" />
          Add Bookmark
        </motion.button>
      </div>

      {isError ? (
        <div className="bg-neutral-100 dark:bg-neutral-900/30 text-neutral-600 dark:text-neutral-300 p-4 rounded-xl flex items-center justify-between gap-3">
          <span>Error fetching bookmarks. Please try again.</span>
          <button
            onClick={() => refetch()}
            className="shrink-0 px-3 py-1.5 bg-neutral-500 text-white rounded-lg text-sm"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Dashboard stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
            {stats.map((stat) => (
              <button
                key={stat.label}
                onClick={stat.onClick}
                className={`text-left rounded-2xl border p-4 flex items-center gap-3 shadow-sm transition-all ${
                  stat.active
                    ? "border-primary_one bg-primary_one/5 dark:bg-primary_one/10 ring-1 ring-primary_one/40"
                    : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 hover:border-primary_one/50"
                }`}
              >
                <span className="shrink-0 w-10 h-10 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center">
                  <Icon icon={stat.icon} className="text-xl" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xl font-bold dark:text-gray-100 leading-tight">
                    {stat.value}
                  </span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
                    {stat.label}
                  </span>
                </span>
              </button>
            ))}
          </div>

          {/* Category folders */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                Categories
              </h2>
              <button
                onClick={() => setShowNewCategory((v) => !v)}
                className="text-xs font-medium text-primary_one hover:underline flex items-center gap-1"
              >
                <Icon icon="mdi:folder-plus-outline" /> New category
              </button>
            </div>
            {showNewCategory && (
              <div className="flex gap-2 mb-3 max-w-sm">
                <input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddCategory()}
                  maxLength={60}
                  placeholder="Category name…"
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:border-primary_one"
                />
                <button
                  onClick={handleAddCategory}
                  className="px-3 py-2 rounded-xl bg-primary_one text-[color:var(--primary-contrast)] text-sm font-medium hover:opacity-90"
                >
                  Add
                </button>
              </div>
            )}
            <div className="flex gap-2.5 overflow-x-auto pb-2 -mx-1 px-1">
              {/* All bookmarks folder */}
              <button
                onClick={() => { setSelection("all"); setShowFavoritesOnly(false); }}
                className={`shrink-0 w-36 p-3 rounded-2xl border text-left transition-all ${
                  selection === "all" && !showFavoritesOnly
                    ? "border-primary_one bg-primary_one/10 ring-1 ring-primary_one/40"
                    : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 hover:border-primary_one/50"
                }`}
              >
                <Icon icon="mdi:folder-open-outline" className="text-3xl text-primary_one" />
                <p className="font-semibold text-sm dark:text-gray-100 truncate mt-1.5">
                  All Bookmarks
                </p>
                <p className="text-xs text-gray-400">{bookmarks.length} items</p>
              </button>
              {/* Favorites folder */}
              <button
                onClick={() => setShowFavoritesOnly((v) => !v)}
                className={`shrink-0 w-36 p-3 rounded-2xl border text-left transition-all ${
                  showFavoritesOnly
                    ? "border-neutral-400 bg-neutral-50 dark:bg-neutral-900/20 ring-1 ring-neutral-400/50"
                    : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 hover:border-neutral-400/60"
                }`}
              >
                <Icon icon="mdi:star" className="text-3xl text-neutral-400" />
                <p className="font-semibold text-sm dark:text-gray-100 truncate mt-1.5">
                  Favorites
                </p>
                <p className="text-xs text-gray-400">{favoritesCount} items</p>
              </button>
              {categories.map((category) => (
                <div
                  key={category}
                  className={`group relative shrink-0 w-36 p-3 rounded-2xl border text-left transition-all ${
                    selection === category && !showFavoritesOnly
                      ? "border-primary_one bg-primary_one/10 ring-1 ring-primary_one/40"
                      : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 hover:border-primary_one/50"
                  }`}
                >
                  <button
                    onClick={() => { setSelection(category); setShowFavoritesOnly(false); }}
                    className="w-full text-left"
                  >
                    <Icon icon="mdi:folder-outline" className="text-3xl text-primary_one" />
                    <p className="font-semibold text-sm dark:text-gray-100 truncate mt-1.5">
                      {category}
                    </p>
                    <p className="text-xs text-gray-400">
                      {categoryCounts.get(category) ?? 0} items
                    </p>
                  </button>
                  {category !== FALLBACK_BOOKMARK_CATEGORY && (
                    <div className="absolute top-2 right-2 flex gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        aria-label={`Rename category ${category}`}
                        title="Rename category"
                        onClick={() => {
                          setRenamingCategory(category);
                          setRenameValue(category);
                        }}
                        className="p-1 rounded-md text-gray-400 hover:text-primary_one hover:bg-white/70 dark:hover:bg-gray-700"
                      >
                        <Icon icon="mdi:pencil" className="text-sm" />
                      </button>
                      <button
                        aria-label={`Delete category ${category}`}
                        title="Delete category (bookmarks move to Other)"
                        onClick={() => setPendingDeleteCategory(category)}
                        className="p-1 rounded-md text-gray-400 hover:text-neutral-500 hover:bg-white/70 dark:hover:bg-gray-700"
                      >
                        <Icon icon="mdi:trash-can-outline" className="text-sm" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {renamingCategory && (
              <div className="flex gap-2 mt-2 max-w-sm">
                <input
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleRenameCategory()}
                  maxLength={60}
                  aria-label="New category name"
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:border-primary_one"
                />
                <button
                  onClick={handleRenameCategory}
                  disabled={busy}
                  className="px-3 py-2 rounded-xl bg-primary_one text-[color:var(--primary-contrast)] text-sm font-medium hover:opacity-90 disabled:opacity-50"
                >
                  Rename
                </button>
                <button
                  onClick={() => setRenamingCategory(null)}
                  className="px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 text-sm"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Breadcrumb + search + sort */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-sm shrink-0"
            >
              <button
                onClick={() => { setSelection("all"); setShowFavoritesOnly(false); }}
                className="text-gray-400 hover:text-primary_one flex items-center gap-1 transition-colors"
              >
                <Icon icon="mdi:home-outline" /> Home
              </button>
              <Icon icon="mdi:chevron-right" className="text-gray-300 dark:text-gray-600" />
              <span className="font-semibold dark:text-gray-100">
                {showFavoritesOnly && selection === "all"
                  ? "Favorites"
                  : breadcrumbLabel}
              </span>
              <span className="text-xs text-gray-400">
                ({visibleBookmarks.length}{" "}
                {visibleBookmarks.length === 1 ? "item" : "items"})
              </span>
            </nav>
            <div className="relative flex-1">
              <Icon
                icon="mdi:magnify"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, URL, description or tags…"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:border-primary_one"
              />
            </div>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Sort bookmarks"
              className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-200 outline-none focus:border-primary_one cursor-pointer"
            >
              <option value="recent">Recently added</option>
              <option value="oldest">Oldest first</option>
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
            </select>
          </div>

          {/* Bookmarks list */}
          {bookmarks.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500">
              <Icon icon="mdi:bookmark-outline" className="text-5xl mb-3 text-primary_one/50" />
              <p className="font-medium dark:text-gray-300">No bookmarks yet</p>
              <p className="text-sm mt-1">
                Click “Add Bookmark” to save your first link.
              </p>
            </div>
          ) : visibleBookmarks.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500">
              <Icon icon="mdi:folder-search-outline" className="text-5xl mb-3 text-primary_one/50" />
              <p className="font-medium dark:text-gray-300">Nothing found here</p>
              <button
                onClick={() => {
                  setSearch("");
                  setSelection("all");
                  setShowFavoritesOnly(false);
                }}
                className="mt-3 text-sm text-primary_one font-medium hover:underline"
              >
                Clear search & filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 sm:gap-4">
              <AnimatePresence>
                {visibleBookmarks.map((bookmark) => (
                  <BookmarksCard
                    key={bookmark._id}
                    bookmark={bookmark}
                    categories={categories}
                    onEdit={() => openModal(bookmark)}
                    onDelete={() => setPendingDelete(bookmark)}
                    onToggleFavorite={() => handleToggleFavorite(bookmark)}
                    onMoveCategory={(c) => handleMoveCategory(bookmark, c)}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </>
      )}

      {/* Modal Form */}
      <AnimatePresence>
        {isModalOpen && (
          <BookmarksForm
            isOpen={isModalOpen}
            initialValues={
              selectedBookmark ||
              {
                userId,
                name: "",
                url: "",
                category:
                  selection !== "all" && selection !== "favorites"
                    ? selection
                    : FALLBACK_BOOKMARK_CATEGORY,
              }
            }
            categories={categories}
            onSubmit={handleFormSubmit}
            onClose={() => {
              setIsModalOpen(false);
              setSelectedBookmark(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* Delete bookmark confirmation */}
      <AnimatePresence>
        {pendingDelete && (
          <ConfirmModal
            title="Delete bookmark?"
            message={`"${pendingDelete.name}" will be permanently removed.`}
            confirmLabel="Delete"
            busy={deleting}
            onCancel={() => setPendingDelete(null)}
            onConfirm={handleDeleteBookmark}
          />
        )}
      </AnimatePresence>

      {/* Delete category confirmation */}
      <AnimatePresence>
        {pendingDeleteCategory && (
          <ConfirmModal
            title="Delete category?"
            message={`The "${pendingDeleteCategory}" category will be removed. Its ${categoryCounts.get(pendingDeleteCategory) ?? 0} bookmark(s) will be moved to "${FALLBACK_BOOKMARK_CATEGORY}", not deleted.`}
            confirmLabel="Delete Category"
            busy={busy}
            onCancel={() => setPendingDeleteCategory(null)}
            onConfirm={handleDeleteCategory}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Bookmarks;
