import { useState } from "react";
import Calendar from "react-calendar";
import { Icon } from "@iconify/react";
import { motion, AnimatePresence } from "framer-motion";
import "react-calendar/dist/Calendar.css";
import "./MiniCalender.css";

type ValuePiece = Date | null;
type Value = ValuePiece | [ValuePiece, ValuePiece];

interface MiniCalendarProps {
  defaultExpanded?: boolean;
}

const MiniCalendar = ({ defaultExpanded = true }: MiniCalendarProps) => {
  const [date, setDate] = useState<Value>(new Date());
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);

  const today = new Date();
  const todayLabel = today.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="mini-calendar rounded-2xl border border-gray-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/60 shadow-sm overflow-hidden transition-colors">
      {/* Collapsible Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-gray-700/60">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="flex items-center gap-2 text-left group focus:outline-none"
        >
          <span className="p-1.5 rounded-lg bg-primary_one/10 text-primary_one">
            <Icon icon="mdi:calendar-month-outline" className="text-base" />
          </span>
          <div>
            <p className="text-xs font-semibold text-gray-800 dark:text-gray-100 leading-tight">
              Calendar
            </p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-tight">
              {todayLabel}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1">
          {isExpanded && (
            <button
              type="button"
              onClick={() => setDate(new Date())}
              className="px-2 py-1 text-[11px] font-medium rounded-md text-primary_one hover:bg-primary_one/10 transition-colors"
              title="Jump to today"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Collapse calendar" : "Expand calendar"}
            className="p-1 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/70 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
          >
            <Icon
              icon={isExpanded ? "mdi:chevron-up" : "mdi:chevron-down"}
              className="text-lg"
            />
          </button>
        </div>
      </div>

      {/* Collapsible Calendar Body */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="p-2.5">
              <Calendar
                value={date}
                onChange={setDate as (value: Value) => void}
                className="custom-calendar"
                tileClassName={({ date: tileDate }: { date: Date }) => {
                  const now = new Date();
                  if (
                    tileDate.getFullYear() === now.getFullYear() &&
                    tileDate.getMonth() === now.getMonth() &&
                    tileDate.getDate() === now.getDate()
                  ) {
                    return "today-circle";
                  }
                  if (tileDate.getDay() === 5) return "red-day";
                  return "calendar-day";
                }}
                formatMonthYear={(locale, d) =>
                  d.toLocaleDateString(locale, {
                    month: "long",
                    year: "numeric",
                  })
                }
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MiniCalendar;
