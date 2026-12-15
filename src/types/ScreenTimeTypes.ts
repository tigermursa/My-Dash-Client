export const SCREEN_TIME_DURATIONS = [10, 15, 20, 30] as const;
export type ScreenTimeDuration = (typeof SCREEN_TIME_DURATIONS)[number];

export const SCREEN_TIME_CATEGORIES = [
  "Social Media",
  "YouTube / Videos",
  "Gaming",
  "Browsing",
  "Work / Study",
  "Communication",
  "Other",
] as const;
export type ScreenTimeCategory = (typeof SCREEN_TIME_CATEGORIES)[number];

export interface ScreenTimeEntry {
  _id: string;
  date: string; // YYYY-MM-DD
  totalMinutes: number;
  mainCategory: ScreenTimeCategory;
  note: string;
}

export interface ScreenTimeSession {
  _id: string;
  durationDays: ScreenTimeDuration;
  dailyTargetMinutes: number;
  startDate: string;
  endDate: string;
  status: "active" | "completed";
  entries: ScreenTimeEntry[];
}

export interface CreateScreenTimeSessionInput {
  durationDays: ScreenTimeDuration;
  dailyTargetMinutes: number;
}

export interface UpsertScreenTimeEntryInput {
  date: string;
  totalMinutes: number;
  mainCategory: ScreenTimeCategory;
  note: string;
}

/** "3h 20m" / "45m" / "4h" from minutes. */
export const formatMinutes = (minutes: number): string => {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  return rem ? `${h}h ${rem}m` : `${h}h`;
};

export interface ScreenTimeStats {
  totalDays: number;
  recordedDays: number;
  remainingDays: number;
  totalMinutes: number;
  averageMinutes: number | null;
  highest: ScreenTimeEntry | null;
  lowest: ScreenTimeEntry | null;
  aboveTargetDays: number;
  withinTargetDays: number;
}

/**
 * Statistics over RECORDED entries only — missing days are never treated
 * as zero screen time, so they never dilute the average.
 */
export const computeScreenTimeStats = (
  session: ScreenTimeSession,
): ScreenTimeStats => {
  const entries = session.entries;
  const recordedDays = entries.length;
  const totalMinutes = entries.reduce((sum, e) => sum + e.totalMinutes, 0);
  const averageMinutes =
    recordedDays > 0 ? totalMinutes / recordedDays : null;
  let highest: ScreenTimeEntry | null = null;
  let lowest: ScreenTimeEntry | null = null;
  for (const e of entries) {
    if (!highest || e.totalMinutes > highest.totalMinutes) highest = e;
    if (!lowest || e.totalMinutes < lowest.totalMinutes) lowest = e;
  }
  return {
    totalDays: session.durationDays,
    recordedDays,
    remainingDays: session.durationDays - recordedDays,
    totalMinutes,
    averageMinutes,
    highest,
    lowest,
    aboveTargetDays: entries.filter(
      (e) => e.totalMinutes > session.dailyTargetMinutes,
    ).length,
    withinTargetDays: entries.filter(
      (e) => e.totalMinutes <= session.dailyTargetMinutes,
    ).length,
  };
};
