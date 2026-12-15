const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * The application has no timezone configuration of its own, so every
 * "today" calculation in the app is anchored to Asia/Dhaka. Keeping a
 * single constant makes it easy to change later.
 */
export const APP_TIME_ZONE = "Asia/Dhaka";

interface DateParts {
  year: number;
  month: number;
  day: number;
}

const appTodayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Today's calendar date (year/month/day) in the application timezone.
 * Never uses local-midnight tricks, so it cannot drift across midnight.
 */
export function getAppTodayParts(): DateParts {
  const [year, month, day] = appTodayFormatter
    .format(new Date())
    .split("-")
    .map(Number);
  return { year, month, day };
}

/** Today as a `YYYY-MM-DD` string in the application timezone. */
export function getAppTodayISO(): string {
  const { year, month, day } = getAppTodayParts();
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(
    day
  ).padStart(2, "0")}`;
}

/**
 * Calendar date (`YYYY-MM-DD`) of an instant in the application timezone.
 * Unlike `parseDateOnly`, the source here is an instant (e.g. an ISO
 * `createdAt`), so the components must be taken in APP_TIME_ZONE — using
 * local components would shift the date for users in other timezones.
 * Returns null for missing/invalid input.
 */
export function getAppDateISO(input: string | Date | undefined | null): string | null {
  if (!input) return null;
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  if (!year || !month || !day) return null;
  return `${year}-${month}-${day}`;
}

/**
 * Application-timezone calendar date a task was created on, from its
 * `createdAt` instant; falls back to the timestamp embedded in a
 * 24-char MongoDB ObjectId (same fallback as TaskItemCard/Home).
 */
export function getTaskAppDateISO(task: {
  createdAt?: string;
  id: string;
}): string | null {
  const fromCreatedAt = getAppDateISO(task.createdAt);
  if (fromCreatedAt) return fromCreatedAt;
  if (/^[a-f\d]{24}$/i.test(task.id)) {
    return getAppDateISO(new Date(parseInt(task.id.substring(0, 8), 16) * 1000));
  }
  return null;
}

/** Builds a `YYYY-MM-DD` string from a Date's local calendar components. */
export function toDateOnlyString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

/**
 * Parses a date string into a local Date at midnight (00:00:00) using
 * date-only components when possible to avoid UTC/timezone shifts.
 */
export function parseDateOnly(dateInput: string | Date): Date {
  if (dateInput instanceof Date) {
    return new Date(
      dateInput.getFullYear(),
      dateInput.getMonth(),
      dateInput.getDate()
    );
  }

  const trimmed = dateInput.trim();
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]) - 1;
    const day = Number(isoDateMatch[3]);
    return new Date(year, month, day);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(NaN);
  }
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

/**
 * Calculates whole calendar days remaining from today (application
 * timezone) to targetDate.
 * Returns 0 for today, 1 for tomorrow, negative numbers for past dates,
 * or null if the date is invalid.
 */
export function getDaysLeft(dateInput: string | Date): number | null {
  const target = parseDateOnly(dateInput);
  if (Number.isNaN(target.getTime())) {
    return null;
  }

  const { year, month, day } = getAppTodayParts();
  const todayUtc = Date.UTC(year, month - 1, day);
  const targetUtc = Date.UTC(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  );

  return Math.round((targetUtc - todayUtc) / MS_PER_DAY);
}

/**
 * Formats a countdown label for an event's days remaining.
 */
export function formatDaysLeftLabel(daysLeft: number): string {
  if (daysLeft === 0) return "Today";
  if (daysLeft === 1) return "1 day left";
  if (daysLeft > 1) return `${daysLeft} days left`;
  if (daysLeft === -1) return "1 day ago";
  return `${Math.abs(daysLeft)} days ago`;
}

/**
 * Human readable label for a signed calendar-day difference relative to
 * today, using `getDaysLeft` semantics (positive = future):
 * "Today", "Yesterday", "5 days ago", "1 day left", "3 days left".
 */
export function formatDayDiffLabel(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "1 day left";
  if (days > 1) return `${days} days left`;
  if (days === -1) return "Yesterday";
  return `${Math.abs(days)} days ago`;
}

/**
 * Formats a date-only value ("YYYY-MM-DD" or any date string) as
 * "5 January 2026". The value is parsed from its literal calendar
 * components, so it can never shift by a timezone.
 */
export function formatDateOnly(dateInput: string | Date): string {
  const date = parseDateOnly(dateInput);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Number of calendar days from `start` to `end` (end - start). */
export function calendarDaysBetween(start: Date, end: Date): number {
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((endUtc - startUtc) / MS_PER_DAY);
}

/** Adds whole months while clamping the day (31 Jan + 1 month = 28/29 Feb). */
function addMonthsClamped(date: Date, months: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const daysInTarget = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0
  ).getDate();
  return new Date(
    target.getFullYear(),
    target.getMonth(),
    Math.min(date.getDate(), daysInTarget)
  );
}

export interface DurationParts {
  years: number;
  months: number;
  days: number;
  totalDays: number;
}

/**
 * Exact calendar-based duration between two date-only values.
 * Returns null for invalid input and never returns negative parts.
 */
export function getDurationParts(
  startInput: string | Date,
  endInput: string | Date
): DurationParts | null {
  const start = parseDateOnly(startInput);
  let end = parseDateOnly(endInput);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

  // Guard against bad/legacy data so a duration can never be negative.
  if (end.getTime() < start.getTime()) end = start;

  let months =
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth());
  if (end.getDate() < start.getDate()) months -= 1;
  if (months < 0) months = 0;

  const anchor = addMonthsClamped(start, months);
  const days = Math.max(0, calendarDaysBetween(anchor, end));

  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days,
    totalDays: calendarDaysBetween(start, end),
  };
}

/** "1 year 2 months 5 days" / "15 days" / "0 days". */
export function formatDurationParts(parts: DurationParts | null): string {
  if (!parts) return "0 days";
  const out: string[] = [];
  if (parts.years > 0) out.push(`${parts.years} year${parts.years > 1 ? "s" : ""}`);
  if (parts.months > 0)
    out.push(`${parts.months} month${parts.months > 1 ? "s" : ""}`);
  if (parts.days > 0 || out.length === 0)
    out.push(`${parts.days} day${parts.days === 1 ? "" : "s"}`);
  return out.join(" ");
}

/** "3 Years 6 Months" / "8 Months" / "12 Days" from merged day count. */
export function formatTotalExperience(totalDays: number): string {
  if (!Number.isFinite(totalDays) || totalDays <= 0) return "0 Days";
  // Anchor at a fixed epoch so a day count maps to an exact calendar
  // years/months/days duration (UTC math — no timezone drift).
  const endISO = new Date(
    Date.UTC(2000, 0, 1) + totalDays * MS_PER_DAY,
  ).toISOString().slice(0, 10);
  const parts = getDurationParts("2000-01-01", endISO);
  if (!parts) return "0 Days";
  const out: string[] = [];
  if (parts.years > 0)
    out.push(`${parts.years} Year${parts.years > 1 ? "s" : ""}`);
  if (parts.months > 0)
    out.push(`${parts.months} Month${parts.months > 1 ? "s" : ""}`);
  if (out.length === 0 || parts.days > 0)
    out.push(`${parts.days} Day${parts.days === 1 ? "" : "s"}`);
  return out.join(" ");
}

/**
 * Total professional experience with overlapping employment merged, so
 * concurrent/overlapping jobs are never counted twice. Current roles
 * (isCurrent, or a range including today) run up to today; upcoming
 * roles contribute nothing. Invalid legacy dates are skipped.
 */
export function getTotalProfessionalExperience(
  inputs: ReadonlyArray<{ startDate: string; endDate: string; isCurrent: boolean }>,
): { totalDays: number; label: string } {
  const today = getAppTodayISO();
  const intervals: Array<{ start: string; end: string }> = [];
  for (const input of inputs) {
    const start = (input.startDate || "").trim();
    if (!start || Number.isNaN(parseDateOnly(start).getTime())) continue;
    const status = getExperienceStatus(input);
    if (status === "upcoming") continue;
    const end =
      status === "ongoing"
        ? today
        : (input.endDate || "").trim() || start;
    if (Number.isNaN(parseDateOnly(end).getTime())) continue;
    intervals.push(end < start ? { start, end: start } : { start, end });
  }
  intervals.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));

  let totalDays = 0;
  let curStart: string | null = null;
  let curEnd: string | null = null;
  const flush = () => {
    if (curStart && curEnd) {
      totalDays += Math.max(0, calendarDaysBetween(parseDateOnly(curStart), parseDateOnly(curEnd)));
    }
  };
  for (const iv of intervals) {
    if (curStart === null) {
      curStart = iv.start;
      curEnd = iv.end;
    } else if (iv.start <= (curEnd as string)) {
      if (iv.end > (curEnd as string)) curEnd = iv.end;
    } else {
      flush();
      curStart = iv.start;
      curEnd = iv.end;
    }
  }
  flush();
  return { totalDays, label: formatTotalExperience(totalDays) };
}

export type ExperienceStatus = "ongoing" | "upcoming" | "past";

export interface StatusInput {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

/**
 * Status of an experience based on calendar days:
 * - upcoming: starts after today (never a finished record)
 * - ongoing: currently running (or its date range includes today)
 * - past: finished before today
 */
export function getExperienceStatus(input: StatusInput): ExperienceStatus {
  const today = getAppTodayISO();
  const start = (input.startDate || "").trim();
  const end = (input.endDate || "").trim();

  if (input.isCurrent) return "ongoing";
  if (start && start > today) return "upcoming";
  if (end && end >= today) return "ongoing";
  return "past";
}

/**
 * The date an experience should be measured up to:
 * today while it is running, otherwise its end date.
 */
export function getReferenceDate(input: StatusInput): string {
  const status = getExperienceStatus(input);
  return status === "ongoing" ? getAppTodayISO() : input.endDate || input.startDate;
}
