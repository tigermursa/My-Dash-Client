import { toast } from "react-toastify";

/** Persisted user preferences for Water Reminder + Pomodoro (localStorage). */

export interface WaterSettings {
  enabled: boolean;
  intervalMinutes: number;
  browserNotifications: boolean;
  /** Play the reminder chime when a water reminder fires (default on). */
  sound: boolean;
  /** Reminder chime volume, 0..1 (default 0.8). */
  soundVolume: number;
  /** "HH:MM" or "" for no restriction */
  startTime: string;
  endTime: string;
}

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  autoStartNext: boolean;
  sound: boolean;
  notifications: boolean;
}

export interface FocusSettings {
  water: WaterSettings;
  pomodoro: PomodoroSettings;
}

export const DEFAULT_FOCUS_SETTINGS: FocusSettings = {
  water: {
    enabled: true,
    intervalMinutes: 120,
    browserNotifications: true,
    sound: true,
    soundVolume: 0.8,
    startTime: "",
    endTime: "",
  },
  pomodoro: {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
    autoStartNext: false,
    sound: true,
    notifications: true,
  },
};

const WATER_KEY = "mydash:water-settings";
const POMODORO_KEY = "mydash:pomodoro-settings";
export const WATER_LAST_KEY = "mydash:water-last-notified";
export const POMODORO_STATE_KEY = "mydash:pomodoro-state";
export const FOCUS_SETTINGS_EVENT = "mydash:focus-settings-changed";

const readJson = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
};

export const loadWaterSettings = (): WaterSettings =>
  readJson(WATER_KEY, DEFAULT_FOCUS_SETTINGS.water);

export const loadPomodoroSettings = (): PomodoroSettings =>
  readJson(POMODORO_KEY, DEFAULT_FOCUS_SETTINGS.pomodoro);

export const loadFocusSettings = (): FocusSettings => ({
  water: loadWaterSettings(),
  pomodoro: loadPomodoroSettings(),
});

const save = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent(FOCUS_SETTINGS_EVENT));
};

export const saveWaterSettings = (settings: WaterSettings) =>
  save(WATER_KEY, settings);

export const savePomodoroSettings = (settings: PomodoroSettings) =>
  save(POMODORO_KEY, settings);

export const loadWaterLastNotified = (): number | null => {
  try {
    const raw = localStorage.getItem(WATER_LAST_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
};

export const saveWaterLastNotified = (ts: number) => {
  try {
    localStorage.setItem(WATER_LAST_KEY, String(ts));
  } catch {
    /* ignore */
  }
};

/** True when HH:MM window (if set) includes `date`. Supports overnight windows. */
export const isWithinWindow = (
  settings: WaterSettings,
  date = new Date(),
): boolean => {
  const { startTime, endTime } = settings;
  if (!startTime || !endTime) return true;
  const mins = (d: Date) => d.getHours() * 60 + d.getMinutes();
  const toMins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const now = mins(date);
  const start = toMins(startTime);
  const end = toMins(endTime);
  return start <= end ? now >= start && now < end : now >= start || now < end;
};

export type NotificationPermissionState =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

export const getNotificationPermission = (): NotificationPermissionState => {
  if (typeof window === "undefined" || !("Notification" in window))
    return "unsupported";
  return Notification.permission;
};

/**
 * Show a native browser notification if permission is granted.
 * Returns true when a native notification was displayed.
 */
export const notifyNative = (title: string, body: string, tag: string): boolean => {
  if (getNotificationPermission() !== "granted") return false;
  try {
    new Notification(title, { body, tag, icon: "/logo.png" });
    return true;
  } catch {
    return false;
  }
};

let sharedAudioContext: AudioContext | null = null;
const lastChimeAt = new Map<string, number>();

const getAudioContext = (): AudioContext | null => {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    sharedAudioContext ??= new Ctx();
    return sharedAudioContext;
  } catch {
    return null;
  }
};

/**
 * Pleasant two-note water chime (Web Audio, no assets).
 * Dedupes per tag within 3s so one reminder never double-plays. Browsers
 * may keep the context suspended until the first user gesture; we try to
 * resume and otherwise fail silently (notification/toast still show).
 */
export const playWaterSound = (volume = 0.8): void => {
  const tag = "mydash-water-reminder";
  const now = Date.now();
  if (now - (lastChimeAt.get(tag) ?? 0) < 3000) return;
  lastChimeAt.set(tag, now);
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    const level = Math.min(1, Math.max(0, volume)) * 0.18;
    [784, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.16;
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(level, at + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.5);
    });
  } catch {
    /* audio unavailable/suspended — reminder visuals still fire */
  }
};

/** Native notification when allowed, otherwise the in-app toast fallback. */
export const notifyUser = (
  title: string,
  body: string,
  tag: string,
  opts: {
    native?: boolean;
    toastMessage?: string;
    playSound?: boolean;
    soundVolume?: number;
  } = {},
): void => {
  const shownNatively = opts.native !== false && notifyNative(title, body, tag);
  if (!shownNatively && opts.toastMessage !== undefined) {
    toast.info(opts.toastMessage, { autoClose: 9000 });
  }
  if (opts.playSound) playWaterSound(opts.soundVolume ?? 0.8);
};

/** Short two-tone beep via WebAudio (no audio assets). */
export const playFinishSound = () => {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 659].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + i * 0.18 + 0.16,
      );
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.18);
    });
    window.setTimeout(() => void ctx.close(), 800);
  } catch {
    /* audio unavailable */
  }
};

export const formatCountdown = (ms: number): string => {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m).padStart(2, "0");
  return h > 0
    ? `${h}:${mm}:${String(s).padStart(2, "0")}`
    : `${mm}:${String(s).padStart(2, "0")}`;
};

export const formatInMinutes = (ms: number): string => {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 1) return "in under a minute";
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `in ${h}h ${rem}m` : `in ${h}h`;
};
