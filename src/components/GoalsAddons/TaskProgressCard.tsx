import React from "react";

interface TaskProgressCardProps {
  periodLabel: string;
  total: number;
  completed: number;
  remaining: number;
  percentage: number;
}

const TaskProgressCard: React.FC<TaskProgressCardProps> = ({
  periodLabel,
  total,
  completed,
  remaining,
  percentage,
}) => {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <section
      aria-label={`${periodLabel} progress`}
      className="rounded-xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/80 p-4 sm:p-5 transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
        {/* Circular progress ring */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="relative w-20 h-20 flex items-center justify-center">
            <svg
              className="w-20 h-20 -rotate-90"
              viewBox="0 0 80 80"
              aria-hidden="true"
            >
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                strokeWidth="7"
                className="stroke-slate-100 dark:stroke-gray-700"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="stroke-primary_one transition-all duration-500 ease-out"
              />
            </svg>
            <span className="absolute text-base font-semibold tabular-nums text-slate-900 dark:text-white">
              {percentage}%
            </span>
          </div>

          <div className="sm:hidden">
            <p className="text-xs font-medium text-slate-500 dark:text-gray-400">
              {periodLabel} progress
            </p>
            <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              {completed} of {total} done
            </p>
          </div>
        </div>

        {/* Metrics & horizontal bar */}
        <div className="flex-1 min-w-0 space-y-3">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <div className="rounded-lg bg-slate-50 dark:bg-gray-900/60 px-3 py-2 border border-slate-100 dark:border-gray-700/60">
              <p className="text-xs text-slate-500 dark:text-gray-400">
                Total Tasks
              </p>
              <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {total}
              </p>
            </div>

            <div className="rounded-lg bg-neutral-50/70 dark:bg-neutral-950/30 px-3 py-2 border border-neutral-100 dark:border-neutral-900/40">
              <p className="text-xs text-neutral-700 dark:text-neutral-400">
                Completed
              </p>
              <p className="text-lg font-semibold tabular-nums text-neutral-700 dark:text-neutral-300">
                {completed}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-gray-900/60 px-3 py-2 border border-slate-100 dark:border-gray-700/60">
              <p className="text-xs text-slate-500 dark:text-gray-400">
                Remaining
              </p>
              <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {remaining}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-gray-400">
              <span>{periodLabel} completion</span>
              <span className="font-medium tabular-nums text-slate-700 dark:text-gray-200">
                {percentage}%
              </span>
            </div>
            <div
              className="h-2 w-full rounded-full bg-slate-100 dark:bg-gray-700 overflow-hidden"
              role="progressbar"
              aria-valuenow={percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${periodLabel} completion percentage`}
            >
              <div
                className="h-full rounded-full bg-primary_one transition-all duration-500 ease-out"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default React.memo(TaskProgressCard);
