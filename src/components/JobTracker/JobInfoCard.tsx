import React from "react";
import { Icon } from "@iconify/react";
import { motion } from "framer-motion";
import {
  JobApplication,
  ApplicationStatus,
  InterestLevel,
  APPLICATION_STATUSES,
  getStatusLabel,
} from "../../types/JobsTypes";
import { fadeIn } from "../../utils/motions";

interface JobInfoCardProps {
  job: JobApplication;
  onEdit: (job: JobApplication) => void;
  onDelete: (jobId: string) => void;
  onView: (job: JobApplication) => void;
  onStatusChange: (job: JobApplication, status: ApplicationStatus) => void;
}

export const getStatusColor = (status: ApplicationStatus) => {
  switch (status) {
    case "rejected":
      return "bg-neutral-100 text-neutral-800 dark:bg-neutral-900/40 dark:text-neutral-200";
    case "interview":
      return "bg-neutral-100 text-neutral-800 dark:bg-neutral-900/40 dark:text-neutral-200";
    case "offer":
      return "bg-neutral-100 text-neutral-800 dark:bg-neutral-900/40 dark:text-neutral-200";
    case "no_response":
      return "bg-neutral-100 text-neutral-800 dark:bg-neutral-900/40 dark:text-neutral-200";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200";
  }
};

/** Format an ISO/date string as e.g. "12 Dec 2026" from its YYYY-MM-DD part (no TZ shift). */
export const formatAppliedDate = (value?: string): string => {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  const MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  if (!y || !m || !d || m < 1 || m > 12) return value;
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

const JobInfoCard: React.FC<JobInfoCardProps> = ({
  job,
  onEdit,
  onDelete,
  onView,
  onStatusChange,
}) => {
  const renderInterestStars = (level?: InterestLevel) =>
    Array.from({ length: 5 }).map((_, i) => (
      <Icon
        key={i}
        icon={i < (level ?? 0) ? "mdi:star" : "mdi:star-outline"}
        className={`text-base ${i < (level ?? 0) ? "text-neutral-400" : "text-gray-300 dark:text-gray-600"}`}
      />
    ));

  return (
    <motion.div
      layout
      variants={fadeIn("up", 0.1)}
      className="group bg-white dark:bg-gray-800/80 p-5 rounded-2xl shadow-sm hover:shadow-md border border-gray-200 dark:border-gray-700 hover:border-primary_one/50 transition-all flex flex-col"
    >
      <div className="flex justify-between items-start gap-2">
        <button
          onClick={() => onView(job)}
          className="text-left min-w-0"
          title="View details"
        >
          <h2 className="text-lg font-bold dark:text-gray-100 truncate group-hover:text-primary_one transition-colors">
            {job?.company}
          </h2>
          <p className="text-gray-600 dark:text-gray-300 truncate">
            {job?.position}
          </p>
        </button>
        <div className="flex gap-1 shrink-0">
          <button
            onClick={() => onEdit(job)}
            aria-label={`Edit ${job?.company} application`}
            className="p-1.5 rounded-lg text-gray-400 hover:text-primary_one hover:bg-primary_one/10 transition-colors"
          >
            <Icon icon="mdi:pencil" className="text-lg" />
          </button>
          <button
            onClick={() => job._id && onDelete(job._id)}
            aria-label={`Delete ${job?.company} application`}
            className="p-1.5 rounded-lg text-gray-400 hover:text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-900/20 transition-colors"
          >
            <Icon icon="mdi:trash" className="text-lg" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-3">
        <span
          className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${getStatusColor(job?.status)}`}
        >
          {getStatusLabel(job?.status)}
        </span>
        {job?.type && (
          <span className="text-xs px-2.5 py-1 bg-primary_one/10 text-primary_one rounded-full capitalize">
            {job.type}
          </span>
        )}
        {job?.easyApply && (
          <span className="text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300 rounded-full inline-flex items-center gap-1">
            <Icon icon="mdi:lightning-bolt-outline" /> Easy Apply
          </span>
        )}
      </div>

      <div className="space-y-1.5 mt-3 text-sm flex-1">
        {job?.location && (
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
            <Icon icon="mdi:map-marker" className="text-gray-400 shrink-0" />
            <span className="truncate">{job.location}</span>
          </div>
        )}
        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
          <Icon icon="mdi:clock-outline" className="text-gray-400 shrink-0" />
          <span>Applied: {formatAppliedDate(job?.appliedDate)}</span>
        </div>
        {job?.salary && (
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
            <Icon icon="mdi:cash" className="text-gray-400 shrink-0" />
            <span className="truncate">{job.salary}</span>
          </div>
        )}
        {job?.skills && (
          <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
            {job.skills}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100 dark:border-gray-700">
        <div className="flex" title={`Interest: ${job?.interest ?? 0}/5`}>
          {renderInterestStars(job?.interest)}
        </div>
        <select
          value={job?.status}
          aria-label={`Change status for ${job?.company}`}
          onChange={(e) =>
            onStatusChange(job, e.target.value as ApplicationStatus)
          }
          className="text-xs font-medium px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 outline-none cursor-pointer focus:border-primary_one"
        >
          {APPLICATION_STATUSES.filter((s) => s.value !== "all").map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
    </motion.div>
  );
};

export default JobInfoCard;
