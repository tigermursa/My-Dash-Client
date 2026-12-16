import React from "react";
import { Reorder, useDragControls } from "framer-motion";
import { Icon } from "@iconify/react";
import {
  Skill,
  LearningStatus,
  getLearningStatus,
} from "../../types/SkillTypes";

export const STATUS_STYLES: Record<LearningStatus, string> = {
  planned:
    "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  learning:
    "bg-neutral-100 text-neutral-700 dark:bg-neutral-900/40 dark:text-neutral-300",
  completed:
    "bg-neutral-100 text-neutral-700 dark:bg-neutral-900/40 dark:text-neutral-300",
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Format a YYYY-MM-DD string without Date/timezone conversion. */
export const formatTargetDate = (value?: string | null): string => {
  if (!value) return "";
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return value;
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** Today as YYYY-MM-DD in local time, for lexicographic comparison with target dates. */
export const todayString = (): string => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

interface SkillGoalCardProps {
  skill: Skill;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: LearningStatus) => void;
  onMoveToMySkills: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDragEndPersist: () => void;
}

const SkillGoalCard: React.FC<SkillGoalCardProps> = ({
  skill,
  index,
  isFirst,
  isLast,
  onEdit,
  onDelete,
  onStatusChange,
  onMoveToMySkills,
  onMoveUp,
  onMoveDown,
  onDragEndPersist,
}) => {
  const controls = useDragControls();
  const status = getLearningStatus(skill);
  const isCompleted = status === "completed";
  const isOverdue =
    !isCompleted && !!skill.targetDate && skill.targetDate < todayString();

  return (
    <Reorder.Item
      value={skill}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEndPersist}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileDrag={{
        scale: 1.02,
        boxShadow: "0 16px 32px rgba(0,0,0,0.18)",
        zIndex: 10,
      }}
      className={`relative rounded-2xl border bg-white dark:bg-gray-800/80 p-4 shadow-sm transition-colors ${
        isCompleted
          ? "border-neutral-200 dark:border-neutral-800/60"
          : "border-gray-200 dark:border-gray-700 hover:border-primary_one/50"
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Drag handle */}
        <button
          type="button"
          aria-label={`Drag ${skill.skillName} to reorder`}
          title="Drag to reorder"
          className="shrink-0 mt-1 cursor-grab active:cursor-grabbing touch-none text-gray-300 hover:text-primary_one dark:text-gray-600 transition-colors"
          onPointerDown={(e) => controls.start(e)}
        >
          <Icon icon="mdi:drag-vertical" className="text-2xl" />
        </button>

        {/* Step indicator */}
        <span
          className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm ${
            isCompleted
              ? "bg-neutral-500 text-white"
              : "bg-gradient-to-br from-primary_one to-primary_one text-[color:var(--primary-contrast)]"
          }`}
          title={`Step ${index + 1} in your learning roadmap`}
        >
          {isCompleted ? <Icon icon="mdi:check" className="text-lg" /> : index + 1}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`font-semibold truncate dark:text-gray-100 ${
                isCompleted ? "line-through decoration-neutral-500/60" : ""
              }`}
            >
              {skill.skillName}
            </h3>
            {skill.category && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 capitalize">
                {skill.category}
              </span>
            )}
          </div>
          {skill.description && (
            <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">
              {skill.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            {skill.targetDate ? (
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
                  isOverdue
                    ? "bg-neutral-100 text-neutral-600 dark:bg-neutral-900/40 dark:text-neutral-300"
                    : "bg-primary_one/10 text-primary_one"
                }`}
              >
                <Icon icon="mdi:calendar-outline" />
                {formatTargetDate(skill.targetDate)}
                {isOverdue && " · Overdue"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500">
                <Icon icon="mdi:calendar-outline" /> No target date
              </span>
            )}

            {/* Status selector */}
            <select
              value={status}
              aria-label={`Status of ${skill.skillName}`}
              onChange={(e) => onStatusChange(e.target.value as LearningStatus)}
              className={`text-xs font-medium px-2 py-1 rounded-full border-0 outline-none cursor-pointer ${STATUS_STYLES[status]}`}
            >
              <option value="planned">Planned</option>
              <option value="learning">Learning</option>
              <option value="completed">Completed</option>
            </select>

            {isCompleted && (
              <button
                onClick={onMoveToMySkills}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-neutral-500 hover:bg-neutral-600 text-white transition-colors"
              >
                <Icon icon="mdi:arrow-right-circle-outline" />
                Move to My Skills
              </button>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="shrink-0 flex flex-col items-center gap-1">
          <div className="flex gap-1">
            <button
              onClick={onMoveUp}
              disabled={isFirst}
              aria-label={`Move ${skill.skillName} up`}
              className="p-1 rounded-md text-gray-400 hover:text-primary_one hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <Icon icon="mdi:chevron-up" className="text-lg" />
            </button>
            <button
              onClick={onMoveDown}
              disabled={isLast}
              aria-label={`Move ${skill.skillName} down`}
              className="p-1 rounded-md text-gray-400 hover:text-primary_one hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <Icon icon="mdi:chevron-down" className="text-lg" />
            </button>
          </div>
          <div className="flex gap-1">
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
      </div>
    </Reorder.Item>
  );
};

export default SkillGoalCard;
