import React from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import {
  Bookmark,
  getBookmarkCategory,
  getBookmarkDomain,
} from "../../types/BookmarksTypes";

interface BookmarksCardProps {
  bookmark: Bookmark;
  categories: string[];
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
  onMoveCategory: (category: string) => void;
}

const formatDate = (value?: string): string => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();
};

const BookmarksCard: React.FC<BookmarksCardProps> = ({
  bookmark,
  categories,
  onEdit,
  onDelete,
  onToggleFavorite,
  onMoveCategory,
}) => {
  const category = getBookmarkCategory(bookmark);
  const domain = getBookmarkDomain(bookmark.url);
  // Only render clickable links for http(s) URLs (legacy rows may predate validation)
  const openHref = /^https?:\/\//i.test(bookmark.url?.trim() ?? "")
    ? bookmark.url
    : undefined;
  const isFavorite = !!bookmark.favorite;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="group flex items-start gap-3 p-4 rounded-2xl bg-white dark:bg-gray-800/80 shadow-sm hover:shadow-md border border-gray-200 dark:border-gray-700 hover:border-primary_one/50 transition-all"
    >
      {/* Resource icon */}
      <span className="shrink-0 w-11 h-11 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center">
        <Icon icon="mdi:link-variant" className="text-2xl" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <a
            href={openHref}
            target="_blank"
            rel="noopener noreferrer"
            title={`Open ${bookmark.name}`}
            className="min-w-0 flex-1"
          >
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 truncate group-hover:text-primary_one transition-colors">
              {bookmark.name}
            </h3>
            <p className="text-xs text-gray-400 dark:text-gray-500 truncate flex items-center gap-1 mt-0.5">
              <Icon icon="mdi:web" className="shrink-0" />
              <span className="truncate">{domain}</span>
              {bookmark.createdAt && (
                <span className="shrink-0">· {formatDate(bookmark.createdAt)}</span>
              )}
            </p>
          </a>

          <button
            onClick={onToggleFavorite}
            aria-label={isFavorite ? `Remove ${bookmark.name} from favorites` : `Add ${bookmark.name} to favorites`}
            title={isFavorite ? "Remove from favorites" : "Add to favorites"}
            className="shrink-0 p-1 transition-transform hover:scale-110"
          >
            <Icon
              icon={isFavorite ? "mdi:star" : "mdi:star-outline"}
              className={`text-xl ${isFavorite ? "text-neutral-400" : "text-gray-300 dark:text-gray-600 hover:text-neutral-400"}`}
            />
          </button>
        </div>

        {bookmark.description && (
          <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mt-1.5">
            {bookmark.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-primary_one/10 text-primary_one">
            <Icon icon="mdi:folder-outline" />
            {category}
          </span>
          {(bookmark.tags ?? []).slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <a
            href={openHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary_one text-[color:var(--primary-contrast)] hover:opacity-90 transition-opacity"
          >
            <Icon icon="mdi:open-in-new" />
            Open
          </a>
          <select
            value={category}
            aria-label={`Move ${bookmark.name} to category`}
            title="Move to category"
            onChange={(e) => onMoveCategory(e.target.value)}
            className="text-xs px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-gray-200 outline-none cursor-pointer focus:border-primary_one"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="flex gap-1 ml-auto">
            <button
              onClick={onEdit}
              aria-label={`Edit ${bookmark.name}`}
              title="Edit"
              className="p-1.5 rounded-lg text-gray-400 hover:text-primary_one hover:bg-primary_one/10 transition-colors"
            >
              <Icon icon="mdi:pencil" className="text-lg" />
            </button>
            <button
              onClick={onDelete}
              aria-label={`Delete ${bookmark.name}`}
              title="Delete"
              className="p-1.5 rounded-lg text-gray-400 hover:text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-900/20 transition-colors"
            >
              <Icon icon="mdi:trash-can-outline" className="text-lg" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default BookmarksCard;
