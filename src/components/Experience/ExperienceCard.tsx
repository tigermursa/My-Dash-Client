import React, { useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import { Experience } from "../../types/ExperienceType";
import {
  formatDateOnly,
  formatDayDiffLabel,
  formatDurationParts,
  getDaysLeft,
  getDurationParts,
  getExperienceStatus,
  getReferenceDate,
  type ExperienceStatus,
} from "../../utils/dateUtils";

interface ExperienceCardProps {
  experience: Experience;
  onEdit: (experience: Experience) => void;
  onDelete: (id: string) => void;
}

const STATUS_META: Record<
  ExperienceStatus,
  { label: string; badge: string; dot: string; rail: string }
> = {
  ongoing: {
    label: "Ongoing",
    badge:
      "bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-1 ring-neutral-500/25",
    dot: "bg-neutral-500",
    rail: "bg-neutral-500",
  },
  upcoming: {
    label: "Upcoming",
    badge:
      "bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-1 ring-neutral-500/25",
    dot: "bg-neutral-500",
    rail: "bg-neutral-500",
  },
  past: {
    label: "Completed",
    badge:
      "bg-slate-500/10 text-slate-600 dark:text-slate-400 ring-1 ring-slate-500/25",
    dot: "bg-slate-400",
    rail: "bg-slate-300 dark:bg-slate-600",
  },
};

const ExperienceCard: React.FC<ExperienceCardProps> = ({
  experience,
  onEdit,
  onDelete,
}) => {
  const status = useMemo(
    () => getExperienceStatus(experience),
    [experience]
  );

  // End of the measurement window: today while running, end date once finished.
  const referenceDate = useMemo(
    () => getReferenceDate(experience),
    [experience]
  );

  // Exact calendar duration (never negative, multi-day safe).
  const duration = useMemo(
    () => getDurationParts(experience.startDate, referenceDate),
    [experience.startDate, referenceDate]
  );
  const durationLabel = useMemo(() => formatDurationParts(duration), [duration]);

  // Human readable relative label ("Started 5 days ago", "3 days left", ...).
  const relativeLabel = useMemo(() => {
    if (status === "upcoming") {
      const days = getDaysLeft(experience.startDate);
      return days === null ? "" : formatDayDiffLabel(days);
    }
    const anchor =
      status === "past" ? referenceDate || experience.startDate : experience.startDate;
    const days = getDaysLeft(anchor);
    if (days === null) return "";
    if (days > 0) return formatDayDiffLabel(days);
    const verb = status === "past" ? "Ended" : "Started";
    return days === 0
      ? `${verb} today`
      : `${verb} ${formatDayDiffLabel(days).toLowerCase()}`;
  }, [status, experience, referenceDate]);

  const meta = STATUS_META[status];
  const isCurrentCompany =
    experience.isCurrent || status === "ongoing";
  const isPresent = experience.isCurrent;

  const handleEdit = useCallback(() => onEdit(experience), [onEdit, experience]);
  const handleDelete = useCallback(
    () => experience._id && onDelete(experience._id),
    [experience._id, onDelete]
  );

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      aria-current={isCurrentCompany ? "true" : undefined}
      className={`group relative overflow-hidden rounded-2xl border shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${
        isCurrentCompany
          ? "border-primary_one/60 bg-gradient-to-br from-primary_one/10 via-white to-white ring-2 ring-primary_one/25 hover:border-primary_one dark:from-primary_one/15 dark:via-gray-800 dark:to-gray-800/70"
          : "border-gray-200/80 bg-white hover:border-primary_one/40 dark:border-white/10 dark:bg-gray-800/70 dark:hover:border-primary_one/40"
      }`}
    >
      {/* Status rail */}
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 ${isCurrentCompany ? "w-1.5" : "w-1"} ${meta.rail} transition-all duration-300 group-hover:w-2`}
      />
      {/* Timeline dot */}
      <span
        aria-hidden
        className={`absolute left-0 top-8 hidden h-3 w-3 -translate-x-1/2 rounded-full ring-4 ring-white sm:block dark:ring-gray-800 ${
          isCurrentCompany ? "bg-primary_one" : meta.dot
        }`}
      />

      <div className="flex flex-col gap-4 p-5 pl-6 sm:flex-row sm:items-start">
        {/* Icon */}
        <div
          className={`hidden h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ring-1 sm:flex ${
            isCurrentCompany
              ? "bg-primary_one text-[color:var(--primary-contrast)] shadow-sm ring-primary_one"
              : "bg-primary_one/10 text-primary_one ring-primary_one/20"
          }`}
        >
          <Icon icon="mdi:office-building-outline" className="text-2xl" />
        </div>

        {/* Main content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3
              className={`truncate font-semibold text-gray-900 dark:text-white ${
                isCurrentCompany ? "text-xl" : "text-lg"
              }`}
            >
              {experience.companyName}
            </h3>
            {isCurrentCompany ? (
              <span className="inline-flex animate-pulse items-center gap-1.5 rounded-full bg-neutral-500 px-2.5 py-0.5 text-xs font-bold text-white shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                {isPresent ? "Currently Working · Present" : "Present"}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>
            )}
          </div>

          <p
            className={`mt-0.5 ${
              isCurrentCompany
                ? "text-base font-semibold text-primary_one"
                : "text-sm text-gray-500 dark:text-gray-400"
            }`}
          >
            {experience.position}
          </p>

          {/* Dates */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 px-2.5 py-1 font-medium text-gray-700 ring-1 ring-gray-200/70 dark:bg-white/5 dark:text-gray-200 dark:ring-white/10">
              <Icon
                icon="mdi:calendar-blank-outline"
                className="text-base text-primary_one"
              />
              {formatDateOnly(experience.startDate)}
            </span>
            <Icon
              icon="mdi:arrow-right"
              className="text-gray-300 dark:text-gray-600"
            />
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 px-2.5 py-1 font-medium text-gray-700 ring-1 ring-gray-200/70 dark:bg-white/5 dark:text-gray-200 dark:ring-white/10">
              <Icon
                icon={
                  experience.isCurrent
                    ? "mdi:briefcase-check-outline"
                    : "mdi:calendar-check-outline"
                }
                className="text-base text-primary_one"
              />
              {experience.isCurrent
                ? "Present"
                : experience.endDate
                ? formatDateOnly(experience.endDate)
                : "—"}
            </span>
          </div>

          {/* Duration + relative label */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary_one/10 px-3 py-1 text-sm font-semibold text-primary_one">
              <Icon icon="mdi:clock-outline" className="text-base" />
              {durationLabel}
            </span>
            {relativeLabel && (
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {relativeLabel}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 sm:flex-col sm:items-end">
          <div className="flex gap-2 transition-opacity duration-200 sm:opacity-70 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <button
              type="button"
              onClick={handleEdit}
              aria-label={`Edit ${experience.companyName}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:border-primary_one hover:text-primary_one dark:border-white/10 dark:bg-white/5 dark:text-gray-300 dark:hover:text-primary_one"
            >
              <Icon icon="mdi:pencil-outline" className="text-lg" />
              Edit
            </button>
            <button
              type="button"
              onClick={handleDelete}
              aria-label={`Delete ${experience.companyName}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:border-neutral-400 hover:text-neutral-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-300 dark:hover:border-neutral-400/60 dark:hover:text-neutral-400"
            >
              <Icon icon="mdi:trash-can-outline" className="text-lg" />
              Delete
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
};

export default React.memo(ExperienceCard);
