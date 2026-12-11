import { useCallback, useEffect, useState } from "react";
import {
  FocusSettings,
  loadFocusSettings,
  savePomodoroSettings,
  saveWaterSettings,
  FOCUS_SETTINGS_EVENT,
} from "../lib/focusSettings";

/** Settings state synced across components/tabs via a window event + storage. */
export function useFocusSettings() {
  const [settings, setSettings] = useState<FocusSettings>(loadFocusSettings);

  useEffect(() => {
    const reload = () => setSettings(loadFocusSettings());
    window.addEventListener(FOCUS_SETTINGS_EVENT, reload);
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(FOCUS_SETTINGS_EVENT, reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  const updateWater = useCallback((patch: Partial<FocusSettings["water"]>) => {
    const next = { ...loadFocusSettings().water, ...patch };
    saveWaterSettings(next);
    setSettings((prev) => ({ ...prev, water: next }));
  }, []);

  const updatePomodoro = useCallback(
    (patch: Partial<FocusSettings["pomodoro"]>) => {
      const next = { ...loadFocusSettings().pomodoro, ...patch };
      savePomodoroSettings(next);
      setSettings((prev) => ({ ...prev, pomodoro: next }));
    },
    [],
  );

  return { settings, updateWater, updatePomodoro };
}
