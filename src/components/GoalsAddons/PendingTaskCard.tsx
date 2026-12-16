import React, { useState } from "react";
import { Icon } from "@iconify/react";
import { AllTasks } from "../../types/PlanTypes";
import { formatDateOnly, formatDaysLeftLabel, getDaysLeft } from "../../utils/dateUtils";

interface PendingTaskCardProps {
  task: AllTasks;
  /** Task creation date in app (Asia/Dhaka) timezone, `YYYY-MM-DD`. */
  appDateISO: string;
  isBusy: boolean;
  onAddToToday: (task: AllTasks) => void;
  onDeleteTask: (taskId: string) => void;
}

const PendingTaskCard: React.FC<PendingTaskCardProps> = ({
  task,
  appDateISO,
  isBusy,
  onAddToToday,
  onDeleteTask,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const daysLeft = getDaysLeft(appDateISO);
  const overdueLabel =
    daysLeft !== null && daysLeft < 0 ? formatDaysLeftLabel(daysLeft) : null;

  return (
    <article
      className={`p-3.5 sm:p-4 rounded-xl border bg-white dark:bg-gray-800/90 transition-colors ${
        task.important
          ? "border-neutral-300 dark:border-neutral-600/70 bg-neutral-50/40 dark:bg-neutral-950/10"
          : "border-neutral-200 dark:border-neutral-900/50 hover:border-neutral-300 dark:hover:border-neutral-700/70"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium leading-snug break-words text-slate-900 dark:text-gray-100">
            {task.text}
          </p>
          {task.description && (
            <p className="mt-1 text-xs leading-relaxed break-words text-slate-600 dark:text-gray-400">
              {task.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-800 dark:bg-neutral-950/50 dark:text-neutral-300">
              <Icon icon="mdi:calendar-clock-outline" width={12} />
              <span>{formatDateOnly(appDateISO)}</span>
              {overdueLabel && <span>· {overdueLabel}</span>}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 dark:bg-gray-700/60 dark:text-gray-300">
              <Icon icon="mdi:history" width={12} />
              <span>Pending</span>
            </span>
            {task.important && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-700 dark:bg-neutral-950/50 dark:text-neutral-400">
                <Icon icon="mdi:star" width={12} />
                <span>Important</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex sm:flex-col items-stretch sm:items-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onAddToToday(task)}
            disabled={isBusy}
            className="px-3 py-2 text-xs font-medium rounded-lg bg-primary_one text-[color:var(--primary-contrast)] hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-1.5 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
          >
            <Icon icon="mdi:calendar-plus-outline" width={15} />
            <span>Add to Today&apos;s Todo</span>
          </button>

          {confirmingDelete ? (
            <div className="flex items-center gap-1.5" role="group" aria-label="Confirm deletion">
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium whitespace-nowrap">
                Delete permanently?
              </span>
              <button
                type="button"
                onClick={() => onDeleteTask(task.id)}
                disabled={isBusy}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-neutral-600 text-white hover:bg-neutral-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={isBusy}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-gray-700 text-slate-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-gray-700/70 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={isBusy}
              aria-label="Delete pending task"
              className="px-3 py-2 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-950/40 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
            >
              <Icon icon="mdi:delete-outline" width={15} />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default React.memo(PendingTaskCard);
