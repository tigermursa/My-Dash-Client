/**
 * App-level notification preferences (localStorage, per device):
 * shared alert-sound on/off + volume, and the pending-Todo reminder.
 * Water/Pomodoro keep their own sound prefs in focusSettings.ts; the
 * pending-Todo reminder uses these shared preferences.
 */

export interface NotificationSettings {
  /** Play the alert sound with reminders (default on). */
  sound: boolean;
  /** Alert sound volume 0..1 (default 0.9). */
  soundVolume: number;
  /** Every-3-hours pending-task reminder (default on). */
  pendingTodoEnabled: boolean;
  /** Reminder interval in hours (fixed default 3). */
  pendingTodoIntervalHours: number;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  sound: true,
  soundVolume: 0.9,
  pendingTodoEnabled: true,
  pendingTodoIntervalHours: 3,
};

const KEY = "mydash:notification-settings";
export const PENDING_TODO_LAST_KEY = "mydash:pending-todo-last-notified";
export const NOTIFICATION_SETTINGS_EVENT = "mydash:notification-settings-changed";

export const loadNotificationSettings = (): NotificationSettings => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...(JSON.parse(raw) as Partial<NotificationSettings>),
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
};

export const saveNotificationSettings = (settings: NotificationSettings) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent(NOTIFICATION_SETTINGS_EVENT));
};

export const loadPendingTodoLastNotified = (): number | null => {
  try {
    const raw = localStorage.getItem(PENDING_TODO_LAST_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
};

export const savePendingTodoLastNotified = (ts: number) => {
  try {
    localStorage.setItem(PENDING_TODO_LAST_KEY, String(ts));
  } catch {
    /* ignore */
  }
};
