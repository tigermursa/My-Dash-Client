import React from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import { DateEvent } from "../../types/EventTypes";
import {
  formatDaysLeftLabel,
  getDaysLeft,
  parseDateOnly,
} from "../../utils/dateUtils";

interface DateEventCardProps {
  event: DateEvent;
  onEdit: () => void;
  onDelete: () => void;
}

const EventCard: React.FC<DateEventCardProps> = ({
  event,
  onEdit,
  onDelete,
}) => {
  const eventDate = parseDateOnly(event.eventDate);
  const daysLeft = getDaysLeft(event.eventDate);
  const isValidDate = !Number.isNaN(eventDate.getTime()) && daysLeft !== null;

  const isToday = daysLeft === 0;
  const isTomorrow = daysLeft === 1;
  const isPast = daysLeft !== null && daysLeft < 0;

  const badgeStyle = isToday
    ? "bg-neutral-100 text-neutral-700 dark:bg-neutral-900/50 dark:text-neutral-300"
    : isTomorrow
    ? "bg-neutral-100 text-neutral-700 dark:bg-neutral-900/50 dark:text-neutral-300"
    : isPast
    ? "bg-gray-100 text-gray-600 dark:bg-gray-700/70 dark:text-gray-400"
    : "bg-primary_one/10 text-primary_one";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      whileHover={{ y: -2 }}
      className={`group w-full p-5 rounded-2xl bg-white dark:bg-gray-800/80 shadow-sm hover:shadow-md transition-all border ${
        isToday
          ? "border-neutral-400/70 dark:border-neutral-500/60"
          : "border-gray-200 dark:border-gray-700/80 hover:border-primary_one/60 dark:hover:border-primary_one/60"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        {/* Date Pill */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex flex-col items-center justify-center w-14 h-14 rounded-xl bg-primary_one/10 text-primary_one shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-wider leading-none">
              {isValidDate
                ? eventDate.toLocaleString("en-US", { month: "short" })
                : "---"}
            </span>
            <span className="text-2xl font-extrabold leading-tight">
              {isValidDate ? eventDate.getDate() : "--"}
            </span>
          </div>

          <div className="min-w-0">
            <h3
              title={event.eventName}
              className="text-base font-bold text-gray-900 dark:text-white truncate"
            >
              {event.eventName}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {isValidDate
                ? eventDate.toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })
                : event.eventDate}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${event.eventName}`}
            className="p-1.5 hover:bg-primary_one/15 rounded-lg transition-colors text-gray-500 hover:text-primary_one dark:text-gray-400"
          >
            <Icon icon="mdi:pencil-outline" className="text-lg" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${event.eventName}`}
            className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-900/30 rounded-lg transition-colors text-gray-500 hover:text-neutral-500 dark:text-gray-400"
          >
            <Icon icon="mdi:trash-can-outline" className="text-lg" />
          </button>
        </div>
      </div>

      {/* Footer Countdown */}
      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${badgeStyle}`}
        >
          <Icon
            icon={
              isToday
                ? "mdi:calendar-check"
                : isPast
                ? "mdi:history"
                : "mdi:clock-outline"
            }
            className="text-sm"
          />
          {isValidDate ? formatDaysLeftLabel(daysLeft!) : "Invalid date"}
        </span>

        {isToday && (
          <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
            0 days left
          </span>
        )}
      </div>
    </motion.div>
  );
};

export default EventCard;
