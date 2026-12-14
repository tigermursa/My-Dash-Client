import { useEffect } from "react";
import {
  isWithinWindow,
  loadWaterLastNotified,
  loadWaterSettings,
  notifyUser,
  saveWaterLastNotified,
} from "../lib/focusSettings";

/**
 * App-wide water reminder engine. Mounted once in MainLayout so reminders
 * keep firing (checked every 15s against persisted timestamps) while the
 * app stays open in any tab/page — including background tabs, where
 * setInterval still runs (throttled) in modern browsers.
 */
export function useWaterReminderEngine(featureEnabled = true) {
  useEffect(() => {
    if (!featureEnabled) return;
    const check = () => {
      const settings = loadWaterSettings();
      if (!settings.enabled) return;

      const now = Date.now();
      const last = loadWaterLastNotified();
      if (!last) {
        // First run: start the countdown now; remind after one interval.
        saveWaterLastNotified(now);
        return;
      }
      if (!isWithinWindow(settings)) return;
      if (now - last >= settings.intervalMinutes * 60_000) {
        saveWaterLastNotified(now);
        notifyUser(
          "Water reminder",
          "Time to drink a glass of water.",
          "mydash-water-reminder",
          {
            native: settings.browserNotifications,
            toastMessage: "Time to drink a glass of water.",
            playSound: settings.sound !== false,
            soundVolume: settings.soundVolume ?? 0.8,
          },
        );
      }
    };

    check();
    const id = window.setInterval(check, 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [featureEnabled]);
}

/** Fire a reminder immediately (used by the "Remind now" button). */
export function sendWaterReminderNow(native: boolean) {
  const settings = loadWaterSettings();
  saveWaterLastNotified(Date.now());
  notifyUser("Water reminder", "Time to drink a glass of water.", "mydash-water-reminder", {
    native,
    toastMessage: "Time to drink a glass of water.",
    playSound: settings.sound !== false,
    soundVolume: settings.soundVolume ?? 0.8,
  });
}

/** Milliseconds until the next scheduled reminder (Infinity when disabled). */
export function msUntilNextWaterReminder(): number {
  const settings = loadWaterSettings();
  if (!settings.enabled) return Number.POSITIVE_INFINITY;
  const last = loadWaterLastNotified();
  if (!last) return settings.intervalMinutes * 60_000;
  return Math.max(
    0,
    last + settings.intervalMinutes * 60_000 - Date.now(),
  );
}
