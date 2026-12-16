import React, { useState } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { Icon } from "@iconify/react";
import { AllTasks } from "../../types/PlanTypes";

interface TaskItemCardProps {
  task: AllTasks;
  isBusy: boolean;
  onToggleComplete: (taskId: string) => void;
  onToggleImportant: (taskId: string) => void;
  onUpdateTask: (taskId: string, text: string, description: string) => void;
  onDeleteTask: (taskId: string) => void;
  onDragEndPersist: () => void;
}

const formatCreatedDate = (task: AllTasks): string | null => {
  if (task.createdAt) {
    const parsed = new Date(task.createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }
  // Fallback: derive creation timestamp from 24-char MongoDB ObjectId if present
  if (/^[a-f\d]{24}$/i.test(task.id)) {
    const timestamp = parseInt(task.id.substring(0, 8), 16) * 1000;
    const parsed = new Date(timestamp);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }
  return null;
};

const TaskItemCard: React.FC<TaskItemCardProps> = ({
  task,
  isBusy,
  onToggleComplete,
  onToggleImportant,
  onUpdateTask,
  onDeleteTask,
  onDragEndPersist,
}) => {
  const dragControls = useDragControls();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.text);
  const [editDescription, setEditDescription] = useState(
    task.description || ""
  );

  const createdLabel = formatCreatedDate(task);

  const startEditing = () => {
    setEditTitle(task.text);
    setEditDescription(task.description || "");
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditTitle(task.text);
    setEditDescription(task.description || "");
  };

  const saveEditing = () => {
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    onUpdateTask(task.id, trimmed, editDescription.trim());
    setIsEditing(false);
  };

  return (
    <Reorder.Item
      value={task}
      id={task.id}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragEndPersist}
      whileDrag={{
        scale: 1.015,
        boxShadow: "0 12px 28px -8px rgba(15, 23, 42, 0.18)",
        zIndex: 20,
      }}
      transition={{ duration: 0.18 }}
      className={`group relative flex items-start gap-2.5 sm:gap-3 p-3.5 sm:p-4 rounded-xl border bg-white dark:bg-gray-800/90 transition-colors select-none ${
        task.important
          ? "border-neutral-300 dark:border-neutral-600/70 bg-neutral-50/30 dark:bg-neutral-950/10"
          : "border-slate-200 dark:border-gray-700/80 hover:border-slate-300 dark:hover:border-gray-600"
      }`}
    >
      {/* Drag handle */}
      <button
        type="button"
        aria-label="Drag to reorder task"
        onPointerDown={(e) => dragControls.start(e)}
        className="mt-0.5 p-1 -ml-1 rounded-md text-slate-400 hover:text-slate-600 dark:text-gray-500 dark:hover:text-gray-300 hover:bg-slate-100 dark:hover:bg-gray-700/70 cursor-grab active:cursor-grabbing touch-none shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
        title="Drag to reorder"
      >
        <Icon icon="mdi:drag-vertical" width={18} />
      </button>

      {/* Completion checkbox */}
      <button
        type="button"
        onClick={() => onToggleComplete(task.id)}
        disabled={isBusy}
        aria-label={
          task.isCompleted ? "Mark task incomplete" : "Mark task complete"
        }
        aria-pressed={task.isCompleted}
        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one ${
          task.isCompleted
            ? "bg-neutral-500 border-neutral-500 text-white"
            : "border-slate-300 dark:border-gray-500 hover:border-neutral-500 dark:hover:border-neutral-400"
        }`}
      >
        {task.isCompleted && <Icon icon="mdi:check" width={14} />}
      </button>

      {/* Content / Edit form */}
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <div className="space-y-2">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveEditing();
                if (e.key === "Escape") cancelEditing();
              }}
              placeholder="Task title"
              autoFocus
              className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary_one"
            />
            <textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder="Optional description..."
              rows={2}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-slate-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary_one resize-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveEditing}
                disabled={isBusy || !editTitle.trim()}
                className="px-3 py-1 text-xs font-medium rounded-md bg-primary_one text-[color:var(--primary-contrast)] hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                Save
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className="px-3 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-gray-600 text-slate-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p
              className={`text-sm font-medium leading-snug break-words transition-colors ${
                task.isCompleted
                  ? "line-through text-slate-400 dark:text-gray-500"
                  : "text-slate-900 dark:text-gray-100"
              }`}
            >
              {task.text}
            </p>
            {task.description && (
              <p
                className={`mt-1 text-xs leading-relaxed break-words ${
                  task.isCompleted
                    ? "line-through text-slate-400/80 dark:text-gray-600"
                    : "text-slate-600 dark:text-gray-400"
                }`}
              >
                {task.description}
              </p>
            )}
            {createdLabel && (
              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-gray-500">
                <Icon icon="mdi:calendar-blank-outline" width={12} />
                <span>Added {createdLabel}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Action buttons */}
      {!isEditing && (
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleImportant(task.id)}
            disabled={isBusy}
            aria-label={
              task.important ? "Remove importance" : "Mark as important"
            }
            className={`p-1.5 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one ${
              task.important
                ? "text-neutral-500 hover:bg-neutral-100/70 dark:hover:bg-neutral-900/30"
                : "text-slate-400 hover:text-neutral-500 hover:bg-slate-100 dark:hover:bg-gray-700"
            }`}
            title={task.important ? "Important" : "Mark important"}
          >
            <Icon
              icon={task.important ? "mdi:star" : "mdi:star-outline"}
              width={18}
            />
          </button>

          <button
            type="button"
            onClick={startEditing}
            disabled={isBusy}
            aria-label="Edit task"
            className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-slate-100 dark:hover:bg-gray-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
            title="Edit task"
          >
            <Icon icon="mdi:pencil-outline" width={18} />
          </button>

          <button
            type="button"
            onClick={() => onDeleteTask(task.id)}
            disabled={isBusy}
            aria-label="Delete task"
            className="p-1.5 rounded-lg text-slate-400 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-950/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
            title="Delete task"
          >
            <Icon icon="mdi:delete-outline" width={18} />
          </button>
        </div>
      )}
    </Reorder.Item>
  );
};

export default React.memo(TaskItemCard);
