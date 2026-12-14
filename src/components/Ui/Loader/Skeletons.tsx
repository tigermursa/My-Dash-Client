/**
 * Theme-aware skeleton placeholders that mirror real page structure.
 * Uses `motion-safe:animate-pulse` so reduced-motion users get a static
 * placeholder instead of a flashing one. Surfaces use the same gray tokens
 * as cards in both light and dark mode.
 */
import React from "react";

export const SkeletonBar: React.FC<{
  className?: string;
  style?: React.CSSProperties;
}> = ({ className = "h-4", style }) => (
  <div
    aria-hidden
    style={style}
    className={`rounded-lg bg-slate-200 motion-safe:animate-pulse dark:bg-slate-700/60 ${className}`}
  />
);

/** Generic stacked rows (task lists, note lists, bookmarks). */
export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="space-y-3" role="status" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="ds-shell-border flex items-center gap-3 rounded-2xl border bg-white/70 p-4 dark:bg-gray-900/50"
      >
        <SkeletonBar className="h-10 w-10 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2">
          <SkeletonBar className="h-4 w-1/2" />
          <SkeletonBar className="h-3 w-2/3" />
        </div>
        <SkeletonBar className="h-8 w-16 shrink-0 rounded-lg" />
      </div>
    ))}
  </div>
);

/** Grid of cards (skills, projects, jobs). */
export const CardsSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div
    className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    role="status"
    aria-label="Loading"
  >
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="ds-shell-border space-y-3 rounded-2xl border bg-white/70 p-5 dark:bg-gray-900/50"
      >
        <div className="flex items-center gap-3">
          <SkeletonBar className="h-11 w-11 rounded-xl" />
          <div className="flex-1 space-y-2">
            <SkeletonBar className="h-4 w-3/4" />
            <SkeletonBar className="h-3 w-1/2" />
          </div>
        </div>
        <SkeletonBar className="h-3 w-full" />
        <SkeletonBar className="h-3 w-5/6" />
        <SkeletonBar className="h-8 w-24 rounded-lg" />
      </div>
    ))}
  </div>
);

/** Table-shaped placeholder (ledger/transactions). */
export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div
    className="ds-shell-border overflow-hidden rounded-2xl border bg-white/70 dark:bg-gray-900/50"
    role="status"
    aria-label="Loading"
  >
    <div className="flex gap-4 border-b border-slate-200 p-4 dark:border-gray-800">
      <SkeletonBar className="h-4 flex-1" />
      <SkeletonBar className="h-4 w-24" />
      <SkeletonBar className="h-4 w-24" />
      <SkeletonBar className="h-4 w-20" />
    </div>
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="flex items-center gap-4 border-b border-slate-100 p-4 last:border-0 dark:border-gray-800/60"
      >
        <SkeletonBar className="h-4 flex-1" />
        <SkeletonBar className="h-4 w-24" />
        <SkeletonBar className="h-4 w-24" />
        <SkeletonBar className="h-4 w-20" />
      </div>
    ))}
  </div>
);

/** Dashboard-shaped placeholder: title, stat cards, chart + list panels. */
export const DashboardSkeleton: React.FC = () => (
  <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-6" role="status" aria-label="Loading">
    <div className="space-y-2">
      <SkeletonBar className="h-8 w-56" />
      <SkeletonBar className="h-4 w-80 max-w-full" />
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="ds-shell-border space-y-3 rounded-2xl border bg-white/70 p-5 dark:bg-gray-900/50"
        >
          <SkeletonBar className="h-9 w-9 rounded-xl" />
          <SkeletonBar className="h-6 w-20" />
          <SkeletonBar className="h-3 w-28" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      <div className="ds-shell-border rounded-2xl border bg-white/70 p-5 dark:bg-gray-900/50 xl:col-span-3">
        <SkeletonBar className="mb-4 h-4 w-40" />
        <div className="flex h-44 items-end gap-2">
          {[55, 80, 40, 90, 65, 100, 70].map((h, i) => (
            <SkeletonBar
              key={i}
              className="flex-1 rounded-t-lg"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
      <div className="ds-shell-border rounded-2xl border bg-white/70 p-5 dark:bg-gray-900/50 xl:col-span-2">
        <SkeletonBar className="mb-4 h-4 w-32" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBar key={i} className="h-9 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  </div>
);
