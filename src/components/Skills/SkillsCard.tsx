import React from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import { Skill } from "../../types/SkillTypes";

interface SkillCardProps {
  skill: Skill;
  onEdit: () => void;
  onDelete: () => void;
}

const SkillCard: React.FC<SkillCardProps> = ({ skill, onEdit, onDelete }) => {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      className="group relative rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 p-4 shadow-sm hover:shadow-md hover:border-primary_one/50 transition-all"
    >
      <div className="flex items-start gap-3">
        <span className="shrink-0 mt-0.5 w-9 h-9 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center">
          <Icon icon="mdi:check-decagram" className="text-xl" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold dark:text-gray-100 truncate">
            {skill.skillName}
          </h3>
          {skill.description && (
            <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">
              {skill.description}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {skill.category && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 capitalize">
                {skill.category}
              </span>
            )}
            {skill.level && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-primary_one/10 text-primary_one capitalize">
                {skill.level}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-1 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <button
            onClick={onEdit}
            aria-label={`Edit ${skill.skillName}`}
            className="p-1.5 rounded-lg text-gray-400 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <Icon icon="ph:pencil-simple-line" className="text-lg" />
          </button>
          <button
            onClick={onDelete}
            aria-label={`Delete ${skill.skillName}`}
            className="p-1.5 rounded-lg text-gray-400 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <Icon icon="ph:trash-simple" className="text-lg" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default SkillCard;
