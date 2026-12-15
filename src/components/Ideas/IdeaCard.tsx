import React from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import { Idea, getIdeaCategory } from "../../types/IdeaTypes";

interface IdeaCardProps {
  idea: Idea;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePin: () => void;
  onToggleArchive: () => void;
}

export const formatIdeaDate = (value?: string): string => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const IdeaCard: React.FC<IdeaCardProps> = ({
  idea,
  onEdit,
  onDelete,
  onTogglePin,
  onToggleArchive,
}) => {
  const category = getIdeaCategory(idea);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className={`group relative flex flex-col p-5 rounded-2xl bg-white dark:bg-gray-800/80 shadow-sm hover:shadow-md border transition-all ${
        idea.pinned
          ? "border-primary_one/60 ring-1 ring-primary_one/25"
          : "border-gray-200 dark:border-gray-700 hover:border-primary_one/50"
      }`}
    >
      <div className="flex items-start gap-2">
        <button onClick={onEdit} className="flex-1 min-w-0 text-left" title="Open idea">
          <h3 className="font-bold text-gray-900 dark:text-gray-100 truncate group-hover:text-primary_one transition-colors">
            {idea.title}
          </h3>
        </button>
        <div className="flex gap-0.5 shrink-0">
          <button
            onClick={onTogglePin}
            aria-label={idea.pinned ? `Unpin "${idea.title}"` : `Pin "${idea.title}"`}
            title={idea.pinned ? "Unpin" : "Pin to top"}
            className={`p-1.5 rounded-lg transition-colors ${
              idea.pinned
                ? "text-primary_one bg-primary_one/10"
                : "text-gray-400 hover:text-primary_one hover:bg-primary_one/10"
            }`}
          >
            <Icon
              icon={idea.pinned ? "mdi:pin" : "mdi:pin-outline"}
              className="text-lg"
            />
          </button>
          <button
            onClick={onEdit}
            aria-label={`Edit "${idea.title}"`}
            title="Edit"
            className="p-1.5 rounded-lg text-gray-400 hover:text-primary_one hover:bg-primary_one/10 transition-colors"
          >
            <Icon icon="mdi:pencil" className="text-lg" />
          </button>
          <button
            onClick={onToggleArchive}
            aria-label={idea.archived ? `Restore "${idea.title}"` : `Archive "${idea.title}"`}
            title={idea.archived ? "Restore to notebook" : "Archive"}
            className="p-1.5 rounded-lg text-gray-400 hover:text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-900/20 transition-colors"
          >
            <Icon
              icon={idea.archived ? "mdi:archive-arrow-up-outline" : "mdi:archive-outline"}
              className="text-lg"
            />
          </button>
          <button
            onClick={onDelete}
            aria-label={`Delete "${idea.title}"`}
            title="Delete"
            className="p-1.5 rounded-lg text-gray-400 hover:text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-900/20 transition-colors"
          >
            <Icon icon="mdi:trash-can-outline" className="text-lg" />
          </button>
        </div>
      </div>

      <button onClick={onEdit} className="text-left mt-1.5 flex-1" title="Open idea">
        {idea.content ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 whitespace-pre-line line-clamp-3">
            {idea.content}
          </p>
        ) : (
          <p className="text-sm text-gray-300 dark:text-gray-600 italic">
            No content yet — click to write…
          </p>
        )}
      </button>

      <div className="flex flex-wrap items-center gap-1.5 mt-3">
        {category && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-primary_one/10 text-primary_one">
            <Icon icon="mdi:folder-outline" />
            {category}
          </span>
        )}
        {(idea.tags ?? []).slice(0, 4).map((tag) => (
          <span
            key={tag}
            className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300"
          >
            #{tag}
          </span>
        ))}
        {idea.archived && (
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-300">
            Archived
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 text-[11px] text-gray-400 dark:text-gray-500">
        {idea.createdAt && (
          <span className="inline-flex items-center gap-1">
            <Icon icon="mdi:calendar-plus-outline" />
            {formatIdeaDate(idea.createdAt)}
          </span>
        )}
        {idea.updatedAt && idea.updatedAt !== idea.createdAt && (
          <span className="inline-flex items-center gap-1">
            <Icon icon="mdi:update" />
            Edited {formatIdeaDate(idea.updatedAt)}
          </span>
        )}
      </div>
    </motion.article>
  );
};

export default IdeaCard;
