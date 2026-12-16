import { toastApiError } from "../../utils/apiError";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { motion } from "framer-motion";
import { useSalahRecord, useUpdateSalahPrayer } from "../../lib/salahApi";
import {
  PRAYERS,
  PrayerName,
  PrayerStatus,
  emptyPrayers,
  formatDisplayDate,
  shiftDateString,
  todayString,
} from "../../types/SalahTypes";
import SalahCalendar from "./SalahCalendar";

const STATUS_META: Record<
  PrayerStatus,
  { label: string; pill: string; card: string; tile: string }
> = {
  prayed: {
    label: "Prayed",
    pill: "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 pd:bg-neutral-100 pd:text-neutral-950",
    // White/light completion state in both themes (dark text on light card).
    card: "border-emerald-300 bg-white shadow-sm dark:border-emerald-500/50 dark:bg-slate-100 dark:text-gray-900 pd:border-neutral-600 pd:bg-neutral-900 pd:text-neutral-50",
    tile: "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-glow pd:from-neutral-100 pd:to-neutral-300 pd:text-neutral-950",
  },
  missed: {
    label: "Missed",
    pill: "bg-red-500/15 text-red-700 dark:bg-red-900/40 dark:text-red-300 pd:bg-neutral-800 pd:text-neutral-300",
    card: "border-red-300 bg-red-50 shadow-sm dark:border-red-500/50 dark:bg-red-950/40 pd:border-neutral-700 pd:bg-neutral-950 pd:text-neutral-300",
    tile: "bg-gradient-to-br from-red-400 to-red-600 text-white shadow-glow pd:from-neutral-500 pd:to-neutral-700 pd:text-white",
  },
  not_marked: {
    label: "Not marked",
    pill: "bg-gray-500/10 text-gray-500 dark:bg-white/10 dark:text-gray-400",
    card: "border-gray-200 bg-white/70 dark:border-gray-700/70 dark:bg-gray-900/50",
    tile: "bg-primary_one/10 text-primary_one",
  },
};

type View = "daily" | "calendar";

const SalahTracker: React.FC = () => {
  const today = todayString();
  const [date, setDate] = useState(today);
  const [view, setView] = useState<View>("daily");
  const isToday = date === today;
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [view]);

  const { data: record, isLoading, isError, error } = useSalahRecord(date);
  const updateMutation = useUpdateSalahPrayer();

  const prayers = record?.prayers ?? emptyPrayers();
  const counts = useMemo(() => {
    const values = Object.values(prayers);
    return {
      prayed: values.filter((s) => s === "prayed").length,
      missed: values.filter((s) => s === "missed").length,
      notMarked: values.filter((s) => s === "not_marked").length,
    };
  }, [prayers]);
  const progress = Math.round((counts.prayed / 5) * 100);

  // Progress ring geometry
  const R = 36;
  const CIRC = 2 * Math.PI * R;

  // In-flight guard per (date, prayer): rapid double-taps on the same
  // prayer are ignored, but other prayers stay fully responsive.
  const inFlightRef = useRef<Set<string>>(new Set());
  const pendingPrayer =
    updateMutation.isPending ? updateMutation.variables?.prayer : undefined;
  const pendingKey =
    updateMutation.isPending && updateMutation.variables
      ? `${updateMutation.variables.date}:${updateMutation.variables.prayer}`
      : null;

  const setStatus = (prayer: PrayerName, status: PrayerStatus) => {
    const key = `${date}:${prayer}`;
    if (inFlightRef.current.has(key)) return;
    // Tapping the active state again resets that prayer to not_marked.
    const next: PrayerStatus =
      prayers[prayer] === status ? "not_marked" : status;
    inFlightRef.current.add(key);
    updateMutation.mutate(
      { date, prayer, status: next },
      {
        onError: (error) =>
          toastApiError(error, "Failed to save. Please try again."),
        onSettled: () => {
          inFlightRef.current.delete(key);
        },
      },
    );
  };

  const actionBtn = (active: boolean, kind: "prayed" | "missed") =>
    `flex min-h-11 touch-manipulation items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold transition-all duration-150 active:scale-[0.94] ${
      active
        ? kind === "prayed"
          ? "bg-emerald-500 text-white shadow-md ring-2 ring-emerald-300 pd:bg-neutral-100 pd:text-neutral-950"
          : "bg-red-500 text-white shadow-md ring-2 ring-red-300 pd:bg-neutral-600 pd:text-white"
        : kind === "prayed"
          ? "text-emerald-700 hover:bg-emerald-500/15 active:bg-emerald-500/25 dark:text-emerald-300"
          : "text-red-600 hover:bg-red-500/15 active:bg-red-500/25 dark:text-red-300"
    }`;

  const navBtn =
    "rounded-xl border border-gray-200 bg-white/80 p-2 text-gray-600 backdrop-blur transition enabled:hover:border-primary_one enabled:hover:text-primary_one disabled:opacity-35 dark:border-gray-700 dark:bg-gray-800/70 dark:text-gray-300";

  if (view === "calendar") {
    return (
      <div ref={scrollRef} className="h-full overflow-y-auto ds-scroll p-4 sm:p-6">
        <SalahCalendar
          selectedDate={date}
          onBack={() => setView("daily")}
          onSelectDate={(d) => {
            setDate(d);
            setView("daily");
          }}
        />
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto ds-scroll p-4 sm:p-6">
      <div className="mx-auto max-w-3xl">
        {/* ---------- Hero: title, date nav, See All ---------- */}
        <div className="ds-shell-border relative overflow-hidden rounded-3xl border bg-gradient-to-br from-primary_one/15 via-white to-neutral-500/10 p-5 shadow-panel dark:from-primary_one/20 dark:via-gray-900 dark:to-neutral-950/30 sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary_one to-primary_one/60 text-[color:var(--primary-contrast)] shadow-glow">
              <Icon icon="mdi:mosque" className="text-2xl" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white sm:text-2xl">
                Daily Salah Tracker
              </h1>
              <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                {formatDisplayDate(date)}
                {isToday && " · Today"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setView("calendar")}
              className="flex items-center gap-2 rounded-full bg-primary_one px-4 py-2.5 text-sm font-bold text-[color:var(--primary-contrast)] shadow-glow transition hover:opacity-90 active:scale-[0.97]"
              title="Open the yearly calendar overview"
            >
              <Icon icon="mdi:calendar-month-outline" className="text-lg" />
              See All
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => setDate(shiftDateString(date, -1))}
              className={navBtn}
            >
              <Icon icon="mdi:chevron-left" className="text-xl" />
            </button>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => {
                if (e.target.value && e.target.value <= today)
                  setDate(e.target.value);
              }}
              aria-label="Select date"
              className="rounded-xl border border-gray-200 bg-white/80 px-2.5 py-2 text-sm font-medium text-gray-800 outline-none backdrop-blur transition focus:border-primary_one dark:border-gray-700 dark:bg-gray-800/70 dark:text-gray-100 [color-scheme:light] dark:[color-scheme:dark]"
            />
            <button
              type="button"
              aria-label="Next day"
              disabled={isToday}
              onClick={() => setDate(shiftDateString(date, 1))}
              className={navBtn}
            >
              <Icon icon="mdi:chevron-right" className="text-xl" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setDate(today)}
                className="rounded-xl bg-primary_one px-3.5 py-2 text-sm font-semibold text-[color:var(--primary-contrast)] transition hover:opacity-90"
              >
                Today
              </button>
            )}
            <span className="ml-auto hidden text-xs font-medium text-gray-400 dark:text-gray-500 sm:block">
              5 obligatory prayers · tap to mark
            </span>
          </div>

          {/* Summary: progress ring + counts */}
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <div className="relative h-24 w-24 shrink-0">
              <svg viewBox="0 0 84 84" className="h-24 w-24 -rotate-90">
                <circle
                  cx="42" cy="42" r={R} fill="none" strokeWidth="8"
                  className="stroke-gray-200 dark:stroke-gray-700/70"
                />
                <circle
                  cx="42" cy="42" r={R} fill="none" strokeWidth="8"
                  strokeLinecap="round"
                  className="stroke-emerald-500 pd:stroke-neutral-100 transition-[stroke-dashoffset] duration-500 ease-out"
                  strokeDasharray={CIRC}
                  strokeDashoffset={CIRC - (CIRC * counts.prayed) / 5}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold leading-none text-gray-900 dark:text-white">
                  {progress}%
                </span>
                <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                  {counts.prayed}/5 prayed
                </span>
              </div>
            </div>

            <div className="grid min-w-52 flex-1 grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-neutral-500/10 px-3 py-2.5 text-center ring-1 ring-neutral-500/20">
                <p className="text-xl font-extrabold text-neutral-600 dark:text-neutral-400">
                  {counts.prayed}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-700/70 dark:text-neutral-300/70">
                  Prayed
                </p>
              </div>
              <div className="rounded-2xl bg-neutral-500/10 px-3 py-2.5 text-center ring-1 ring-neutral-500/20">
                <p className="text-xl font-extrabold text-neutral-600 dark:text-neutral-400">
                  {counts.missed}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-700/70 dark:text-neutral-300/70">
                  Missed
                </p>
              </div>
              <div className="rounded-2xl bg-gray-500/10 px-3 py-2.5 text-center ring-1 ring-gray-500/20">
                <p className="text-xl font-extrabold text-gray-600 dark:text-gray-300">
                  {counts.notMarked}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  Not marked
                </p>
              </div>
            </div>
          </div>

          {/* Segmented progress bar */}
          <div
            className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-gray-200/70 dark:bg-gray-700/50"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Daily prayer completion"
          >
            <div
              className="bg-emerald-500 pd:bg-neutral-100 transition-all duration-500"
              style={{ width: `${(counts.prayed / 5) * 100}%` }}
            />
            <div
              className="bg-red-500 pd:bg-neutral-500 transition-all duration-500"
              style={{ width: `${(counts.missed / 5) * 100}%` }}
            />
          </div>
        </div>

        {/* ---------- Prayer cards ---------- */}
        {isLoading ? (
          <p className="flex items-center justify-center gap-2 py-16 text-sm text-gray-400">
            <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
            prayers…
          </p>
        ) : isError ? (
          <div className="ds-card mt-5 p-8 text-center">
            <Icon
              icon="mdi:alert-circle-outline"
              className="mx-auto mb-2 text-3xl text-neutral-400"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {(error as Error)?.message || "Failed to load this day."}
            </p>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            {PRAYERS.map((prayer, i) => {
              const status = prayers[prayer.id];
              const meta = STATUS_META[status];
              return (
                <motion.div
                  key={prayer.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileTap={{ scale: 0.995 }}
                  transition={{ delay: i * 0.05, duration: 0.25 }}
                  className={`flex flex-wrap items-center gap-3 rounded-3xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${meta.card} ${
                    pendingPrayer === prayer.id ? "opacity-90" : ""
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${meta.tile}`}
                  >
                    <Icon icon={prayer.icon} className="text-2xl" />
                  </span>
                  <div className="min-w-28 flex-1">
                    <p
                      className={`text-lg font-bold leading-tight ${
                        status === "prayed"
                          ? "text-gray-900"
                          : "text-gray-900 dark:text-white"
                      }`}
                    >
                      {prayer.label}
                      <span className="ml-2 text-sm font-normal text-gray-400 dark:text-gray-500">
                        {prayer.bengali}
                      </span>
                    </p>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.pill}`}
                    >
                      {status === "prayed" && (
                        <Icon icon="mdi:check-bold" className="text-xs" />
                      )}
                      {status === "missed" && (
                        <Icon icon="mdi:close-thick" className="text-xs" />
                      )}
                      {meta.label}
                    </span>
                  </div>
                  <div className="flex gap-1 rounded-full bg-black/[0.04] p-1 dark:bg-white/[0.06]">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setStatus(prayer.id, "prayed")}
                      disabled={pendingKey === `${date}:${prayer.id}`}
                      aria-pressed={status === "prayed"}
                      className={actionBtn(status === "prayed", "prayed")}
                    >
                      <Icon icon="mdi:check-bold" /> Prayed
                      {status === "prayed" && (
                        <Icon icon="mdi:check-decagram" className="text-xs" />
                      )}
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setStatus(prayer.id, "missed")}
                      disabled={pendingKey === `${date}:${prayer.id}`}
                      aria-pressed={status === "missed"}
                      className={actionBtn(status === "missed", "missed")}
                    >
                      <Icon icon="mdi:close-thick" /> Missed
                      {status === "missed" && (
                        <Icon icon="mdi:check-decagram" className="text-xs" />
                      )}
                    </motion.button>
                  </div>
                </motion.div>
              );
            })}
            <p className="px-1 pt-1 text-center text-xs text-gray-400 dark:text-gray-500">
              Tap Prayed or Missed to mark; tap again to clear back to “Not
              marked”.{" "}
              <button
                type="button"
                onClick={() => setView("calendar")}
                className="font-semibold text-primary_one hover:underline"
              >
                See All
              </button>{" "}
              for your full year at a glance.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SalahTracker;
