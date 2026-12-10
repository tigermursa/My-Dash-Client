const MS_PER_DAY = 1000 * 60 * 60 * 24;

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
 * Calculates whole calendar days remaining from today (local date) to targetDate.
 * Returns 0 for today, 1 for tomorrow, negative numbers for past dates,
 * or null if the date is invalid.
 */
export function getDaysLeft(dateInput: string | Date): number | null {
  const target = parseDateOnly(dateInput);
  if (Number.isNaN(target.getTime())) {
    return null;
  }

  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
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
