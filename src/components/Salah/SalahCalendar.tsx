import { useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import { useSalahHistory } from "../../lib/salahApi";
import {
  DayCategory,
  PrayerStatus,
  SalahDayRecord,
  categorizeDay,
  summarizePrayers,
  todayString,
} from "../../types/SalahTypes";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const pad2 = (n: number) => String(n).padStart(2, "0");
const monthPrefix = (year: number, month: number) =>
  `${year}-${pad2(month + 1)}`;
const dateStrOf = (year: number, month: number, day: number) =>
  `${monthPrefix(year, month)}-${pad2(day)}`;

const CATEGORY_LABEL: Record<DayCategory, string> = {
  complete: "All 5 prayed",
  partial: "Partially prayed",
  missed: "Missed prayer(s)",
  mixed: "Prayed + missed",
  none: "No record",
};

/** Mini (year grid) cell colors by day category. */
const miniCellClass = (category: DayCategory): string => {
  switch (category) {
    case "complete":
      return "bg-emerald-500 font-bold text-white hover:bg-emerald-600 pd:bg-neutral-100 pd:text-neutral-950 pd:hover:bg-neutral-300";
    case "partial":
      return "bg-neutral-200 font-semibold text-neutral-900 hover:bg-neutral-300 dark:bg-neutral-900/60 dark:text-neutral-200 dark:hover:bg-neutral-900";
    case "missed":
      return "bg-neutral-500 font-bold text-white hover:bg-neutral-600";
    case "mixed":
      return "bg-gradient-to-br from-emerald-400 to-red-400 font-bold text-white hover:opacity-90 pd:from-neutral-200 pd:to-neutral-500 pd:text-neutral-950";
    default:
      return "text-gray-500 hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-400";
  }
};

/** Detailed (month view) cell colors — softer tints, dots carry the detail. */
const detailCellClass = (category: DayCategory): string => {
  switch (category) {
    case "complete":
      return "border-neutral-300 bg-neutral-50 dark:border-neutral-500/40 dark:bg-neutral-950/40";
    case "partial":
      return "border-neutral-200 bg-neutral-50/50 dark:border-neutral-800/60 dark:bg-neutral-950/20";
    case "missed":
      return "border-neutral-300 bg-neutral-50 dark:border-neutral-500/40 dark:bg-neutral-950/30";
    case "mixed":
      return "border-orange-300 bg-gradient-to-br from-emerald-50 to-red-50 dark:border-orange-500/40 dark:from-emerald-950/30 dark:to-red-950/30 pd:border-neutral-700 pd:from-neutral-800 pd:to-neutral-950";
    default:
      return "border-gray-100 dark:border-gray-800";
  }
};

const dotClass = (status: PrayerStatus) =>
  status === "prayed"
    ? "bg-neutral-500"
    : status === "missed"
      ? "bg-neutral-500"
      : "bg-gray-300 dark:bg-gray-600";

interface MonthGridProps {
  year: number;
  month: number; // 0-11
  recordsByDate: Map<string, SalahDayRecord>;
  selectedDate: string;
  today: string;
  variant: "mini" | "detail";
  onSelectDate: (date: string) => void;
}

const MonthGrid: React.FC<MonthGridProps> = ({
  year,
  month,
  recordsByDate,
  selectedDate,
  today,
  variant,
  onSelectDate,
}) => {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const detail = variant === "detail";

  return (
    <div>
      <div
        className={`grid grid-cols-7 text-center font-semibold text-gray-400 dark:text-gray-500 ${
          detail ? "mb-1.5 text-xs" : "mb-1 text-[10px]"
        }`}
        aria-hidden
      >
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className={`grid grid-cols-7 ${detail ? "gap-1.5" : "gap-1"}`}>
        {Array.from({ length: firstWeekday }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const dateStr = dateStrOf(year, month, day);
          const record = recordsByDate.get(dateStr);
          const category = categorizeDay(record?.prayers);
          const isFuture = dateStr > today;
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === today;

          const ring = isSelected
            ? "ring-2 ring-primary_one ring-offset-1 dark:ring-offset-gray-900"
            : isToday
              ? "ring-2 ring-primary_one/60"
              : "";

          if (detail) {
            return (
              <button
                key={dateStr}
                type="button"
                disabled={isFuture}
                onClick={() => onSelectDate(dateStr)}
                title={`${dateStr} · ${CATEGORY_LABEL[category]}`}
                aria-label={`${dateStr}, ${CATEGORY_LABEL[category]}`}
                aria-current={isSelected ? "date" : isToday ? "true" : undefined}
                className={`flex h-14 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition enabled:hover:-translate-y-0.5 enabled:hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-35 sm:h-16 ${detailCellClass(
                  category,
                )} ${ring}`}
              >
                <span
                  className={`text-xs font-semibold sm:text-sm ${
                    isToday ? "text-primary_one" : "text-gray-700 dark:text-gray-200"
                  }`}
                >
                  {day}
                </span>
                {record && (
                  <span className="flex gap-1" aria-hidden>
                    {Object.values(record.prayers).map((s, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 w-1.5 rounded-full ${dotClass(s)}`}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          }

          return (
            <button
              key={dateStr}
              type="button"
              disabled={isFuture}
              onClick={() => onSelectDate(dateStr)}
              title={`${dateStr} · ${CATEGORY_LABEL[category]}`}
              aria-label={`${dateStr}, ${CATEGORY_LABEL[category]}`}
              aria-current={isSelected ? "date" : isToday ? "true" : undefined}
              className={`flex aspect-square items-center justify-center rounded-md text-[11px] transition enabled:hover:scale-110 disabled:cursor-not-allowed disabled:opacity-30 ${miniCellClass(
                category,
              )} ${ring} ${isFuture ? "text-gray-300 dark:text-gray-600" : ""}`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface SalahCalendarProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onBack?: () => void;
}

const StatChip: React.FC<{
  icon: string;
  label: string;
  value: string;
  accent?: string;
}> = ({ icon, label, value, accent = "text-primary_one" }) => (
  <div className="ds-card flex flex-col items-center gap-0.5 px-3 py-3 text-center">
    <Icon icon={icon} className={`${accent} text-lg`} />
    <span className="text-lg font-bold leading-tight text-gray-900 dark:text-white">
      {value}
    </span>
    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
      {label}
    </span>
  </div>
);

const Legend: React.FC = () => {
  const items: { swatch: string; label: string }[] = [
    { swatch: "bg-neutral-500", label: "All 5 prayed" },
    { swatch: "bg-neutral-200 dark:bg-neutral-900/60", label: "Partially prayed" },
    { swatch: "bg-neutral-500", label: "Missed prayer(s)" },
    { swatch: "bg-gradient-to-br from-emerald-400 to-red-400", label: "Prayed + missed" },
    { swatch: "bg-gray-200 dark:bg-gray-700", label: "No record" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label="Legend">
      {items.map((item) => (
        <span
          key={item.label}
          className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500 dark:text-gray-400"
        >
          <span className={`h-3 w-3 rounded ${item.swatch}`} />
          {item.label}
        </span>
      ))}
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500 dark:text-gray-400">
        <span className="h-3 w-3 rounded ring-2 ring-primary_one/60" /> Today /
        selected
      </span>
    </div>
  );
};

/**
 * Yearly overview (12 mini calendars) + monthly detail view.
 * One range request per year via the existing history API; React Query
 * caches it and the prayer mutation patches it optimistically.
 * Only actual saved records are visualized — missing days stay neutral.
 */
const SalahCalendar: React.FC<SalahCalendarProps> = ({
  selectedDate,
  onSelectDate,
  onBack,
}) => {
  const today = todayString();
  const currentYear = Number(today.slice(0, 4));
  const selectedYear = Number(selectedDate.slice(0, 4));
  const [year, setYear] = useState(selectedYear);
  const [detailMonth, setDetailMonth] = useState<number | null>(null);

  const yearFrom = `${year}-01-01`;
  const yearTo = `${year}-12-31`;
  const { data: records = [], isLoading, isError, error } = useSalahHistory(
    yearFrom,
    yearTo,
  );

  const recordsByDate = useMemo(() => {
    const map = new Map<string, SalahDayRecord>();
    for (const r of records) map.set(r.date, r);
    return map;
  }, [records]);

  const yearStats = useMemo(() => summarizePrayers(records), [records]);

  const monthStats = (month: number) =>
    summarizePrayers(
      records.filter((r) => r.date.startsWith(monthPrefix(year, month))),
    );

  const openDate = (d: string) => onSelectDate(d);

  const navBtn =
    "flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-600 transition enabled:hover:border-primary_one enabled:hover:text-primary_one disabled:opacity-35 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300";

  /* ---------------- Monthly detail view ---------------- */
  if (detailMonth !== null) {
    const stats = monthStats(detailMonth);
    const prev = new Date(year, detailMonth - 1, 1);
    const next = new Date(year, detailMonth + 1, 1);
    const goMonth = (d: Date) => {
      setYear(d.getFullYear());
      setDetailMonth(d.getMonth());
    };
    return (
      <div className="mx-auto w-full max-w-4xl">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDetailMonth(null)}
            className={navBtn}
          >
            <Icon icon="mdi:arrow-left" /> Year overview
          </button>
          <h2 className="mx-auto text-lg font-bold text-gray-900 dark:text-white sm:text-xl">
            {MONTH_NAMES[detailMonth]} {year}
          </h2>
          <div className="ml-auto flex gap-1.5 sm:ml-0">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => goMonth(prev)}
              className={navBtn}
            >
              <Icon icon="mdi:chevron-left" className="text-lg" />
            </button>
            <button
              type="button"
              aria-label="Next month"
              disabled={next.getFullYear() > currentYear}
              onClick={() => goMonth(next)}
              className={navBtn}
            >
              <Icon icon="mdi:chevron-right" className="text-lg" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <StatChip icon="mdi:calendar-check-outline" label="Recorded days" value={String(stats.recordedDays)} />
          <StatChip icon="mdi:check-circle-outline" label="Completed days" value={String(stats.fullyCompletedDays)} accent="text-neutral-500" />
          <StatChip icon="mdi:close-circle-outline" label="Days with missed" value={String(stats.daysWithMissed)} accent="text-neutral-500" />
          <StatChip icon="mdi:counter" label="Prayers performed" value={String(stats.totalPrayed)} accent="text-neutral-500" />
          <StatChip icon="mdi:chart-donut" label="Completion" value={`${stats.completionPct}%`} />
        </div>

        <div className="ds-card mt-4 p-4 sm:p-5">
          <MonthGrid
            year={year}
            month={detailMonth}
            recordsByDate={recordsByDate}
            selectedDate={selectedDate}
            today={today}
            variant="detail"
            onSelectDate={openDate}
          />
          <p className="mt-3 text-center text-xs text-gray-400 dark:text-gray-500">
            Tap a date to open its five prayers. Dots:{" "}
            <span className="text-neutral-500">●</span> prayed{" "}
            <span className="text-neutral-500">●</span> missed{" "}
            <span className="text-gray-300 dark:text-gray-600">●</span> not
            marked (Fajr → Isha, left to right).
          </p>
        </div>
        <div className="mt-4">
          <Legend />
        </div>
      </div>
    );
  }

  /* ---------------- Yearly overview ---------------- */
  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-wrap items-center gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-600 transition hover:border-primary_one hover:text-primary_one dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <Icon icon="mdi:arrow-left" /> Today
          </button>
        )}
        <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-white sm:text-xl">
          <Icon icon="mdi:calendar-month-outline" className="text-primary_one" />
          {year}
        </h2>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous year"
            onClick={() => setYear((y) => y - 1)}
            className={navBtn}
          >
            <Icon icon="mdi:chevron-left" className="text-lg" />
          </button>
          {year !== currentYear && (
            <button
              type="button"
              onClick={() => setYear(currentYear)}
              className="rounded-xl bg-primary_one px-3 py-2 text-sm font-semibold text-[color:var(--primary-contrast)] transition hover:opacity-90"
            >
              This year
            </button>
          )}
          <button
            type="button"
            aria-label="Next year"
            disabled={year >= currentYear}
            onClick={() => setYear((y) => y + 1)}
            className={navBtn}
          >
            <Icon icon="mdi:chevron-right" className="text-lg" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <StatChip icon="mdi:calendar-check-outline" label="Recorded days" value={String(yearStats.recordedDays)} />
        <StatChip icon="mdi:check-circle-outline" label="Fully completed" value={String(yearStats.fullyCompletedDays)} accent="text-neutral-500" />
        <StatChip icon="mdi:close-circle-outline" label="Days with missed" value={String(yearStats.daysWithMissed)} accent="text-neutral-500" />
        <StatChip icon="mdi:counter" label="Prayers performed" value={String(yearStats.totalPrayed)} accent="text-neutral-500" />
        <StatChip icon="mdi:chart-donut" label="Completion" value={`${yearStats.completionPct}%`} />
      </div>

      <div className="mt-4">
        <Legend />
      </div>

      {isLoading ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-gray-400">
          <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
          year…
        </p>
      ) : isError ? (
        <div className="ds-card mt-4 p-8 text-center">
          <Icon icon="mdi:alert-circle-outline" className="mx-auto mb-2 text-3xl text-neutral-400" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {(error as Error)?.message || "Failed to load this year."}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {MONTH_NAMES.map((name, month) => {
            const stats = monthStats(month);
            return (
              <div key={name} className="ds-card p-3.5">
                <button
                  type="button"
                  onClick={() => setDetailMonth(month)}
                  title={`Open ${name} ${year}`}
                  className="group mb-2 flex w-full items-baseline justify-between gap-2 text-left"
                >
                  <span className="font-bold text-gray-900 group-hover:text-primary_one dark:text-white">
                    {name}
                  </span>
                  <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500">
                    {stats.recordedDays > 0
                      ? `${stats.totalPrayed} prayed · ${stats.completionPct}%`
                      : "no records"}
                  </span>
                  <Icon
                    icon="mdi:chevron-right"
                    className="self-center text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-primary_one dark:text-gray-600"
                  />
                </button>
                <MonthGrid
                  year={year}
                  month={month}
                  recordsByDate={recordsByDate}
                  selectedDate={selectedDate}
                  today={today}
                  variant="mini"
                  onSelectDate={openDate}
                />
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-center text-xs text-gray-400 dark:text-gray-500">
        Only days you actually saved are colored — empty days stay neutral.
        Tap a month name for the detailed view, or tap any date to open it.
        {year === currentYear && (
          <> Future dates in {year} are locked until they arrive.</>
        )}
      </p>
    </div>
  );
};

export default SalahCalendar;
