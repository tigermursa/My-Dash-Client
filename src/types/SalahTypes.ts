/** Mirrors BE `modules/salah/salah.interface.ts` (no shared-types package). */

export const PRAYER_NAMES = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerName = (typeof PRAYER_NAMES)[number];

export type PrayerStatus = "prayed" | "missed" | "not_marked";

export type PrayersMap = Record<PrayerName, PrayerStatus>;

export interface SalahDayRecord {
  date: string;
  prayers: PrayersMap;
}

export interface PrayerMeta {
  id: PrayerName;
  label: string;
  bengali: string;
  icon: string;
}

export const PRAYERS: PrayerMeta[] = [
  { id: "fajr", label: "Fajr", bengali: "ফজর", icon: "mdi:weather-sunset-up" },
  { id: "dhuhr", label: "Dhuhr", bengali: "যোহর", icon: "mdi:weather-sunny" },
  { id: "asr", label: "Asr", bengali: "আসর", icon: "mdi:weather-partly-cloudy" },
  { id: "maghrib", label: "Maghrib", bengali: "মাগরিব", icon: "mdi:weather-sunset-down" },
  { id: "isha", label: "Isha", bengali: "এশা", icon: "mdi:weather-night" },
];

export const emptyPrayers = (): PrayersMap => ({
  fajr: "not_marked",
  dhuhr: "not_marked",
  asr: "not_marked",
  maghrib: "not_marked",
  isha: "not_marked",
});

/** Local calendar date (YYYY-MM-DD) — components only, no UTC shifting. */
export const toDateString = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

export const todayString = (): string => toDateString(new Date());

export const shiftDateString = (dateStr: string, days: number): string => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return toDateString(new Date(y, m - 1, d + days));
};

/**
 * Calendar-day category from actual saved prayers only:
 * - complete: all five prayed
 * - partial: some prayed, none missed, some unmarked
 * - missed: one or more missed, none prayed
 * - mixed: both prayed and missed present (distinct from plain missed)
 * - none: no record, or nothing marked yet (neutral — never "missed")
 */
export type DayCategory = "complete" | "partial" | "missed" | "mixed" | "none";

export const categorizeDay = (
  prayers?: PrayersMap | null,
): DayCategory => {
  if (!prayers) return "none";
  const values = Object.values(prayers);
  const prayed = values.filter((s) => s === "prayed").length;
  const missed = values.filter((s) => s === "missed").length;
  if (prayed === 5) return "complete";
  if (missed > 0 && prayed > 0) return "mixed";
  if (missed > 0) return "missed";
  if (prayed > 0) return "partial";
  return "none";
};

export interface PrayerStats {
  /** Days with at least one prayed/missed mark. */
  recordedDays: number;
  fullyCompletedDays: number;
  daysWithMissed: number;
  totalPrayed: number;
  totalMissed: number;
  /** totalPrayed / (recordedDays × 5), 0 when nothing recorded. */
  completionPct: number;
}

/** Aggregate stats from actual saved records (missing days never counted). */
export const summarizePrayers = (records: SalahDayRecord[]): PrayerStats => {
  let recordedDays = 0;
  let fullyCompletedDays = 0;
  let daysWithMissed = 0;
  let totalPrayed = 0;
  let totalMissed = 0;
  for (const record of records) {
    const category = categorizeDay(record.prayers);
    if (category === "none") continue;
    recordedDays++;
    if (category === "complete") fullyCompletedDays++;
    if (category === "missed" || category === "mixed") daysWithMissed++;
    const values = Object.values(record.prayers);
    totalPrayed += values.filter((s) => s === "prayed").length;
    totalMissed += values.filter((s) => s === "missed").length;
  }
  return {
    recordedDays,
    fullyCompletedDays,
    daysWithMissed,
    totalPrayed,
    totalMissed,
    completionPct:
      recordedDays === 0
        ? 0
        : Math.round((totalPrayed / (recordedDays * 5)) * 100),
  };
};

export const formatDisplayDate = (dateStr: string): string => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
};
