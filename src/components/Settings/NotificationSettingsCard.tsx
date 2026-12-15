import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  loadNotificationSettings,
  saveNotificationSettings,
  NOTIFICATION_SETTINGS_EVENT,
  type NotificationSettings,
} from "../../lib/notificationSettings";
import { playNotificationSound } from "../../lib/focusSettings";

/** Settings → Notifications: shared alert sound + pending-Todo reminder. */
const NotificationSettingsCard: React.FC = () => {
  const [settings, setSettings] =
    useState<NotificationSettings>(loadNotificationSettings);

  useEffect(() => {
    const reload = () => setSettings(loadNotificationSettings());
    window.addEventListener(NOTIFICATION_SETTINGS_EVENT, reload);
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(NOTIFICATION_SETTINGS_EVENT, reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  const update = (patch: Partial<NotificationSettings>) => {
    const next = { ...loadNotificationSettings(), ...patch };
    saveNotificationSettings(next);
    setSettings(next);
  };

  const Toggle: React.FC<{
    label: string;
    checked: boolean;
    onChange: (v: boolean) => void;
  }> = ({ label, checked, onChange }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? "bg-primary_one" : "bg-gray-300 dark:bg-gray-600"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );

  return (
    <section className="mt-6">
      <h2 className="flex items-center gap-2 px-1 text-sm font-bold text-gray-800 dark:text-gray-100">
        <Icon icon="mdi:bell-outline" className="text-primary_one" />
        Notifications
      </h2>
      <p className="px-1 pt-0.5 text-xs text-gray-500 dark:text-gray-400">
        Alert sound for the Water Reminder and pending-task reminders, plus
        the every-3-hours pending-Todo reminder (works while My Dash is
        open; browser/Electron notifications need permission once).
      </p>
      <div className="ds-card mt-3 space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium dark:text-gray-100">
              Pending Todo reminder (every 3 hours)
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              “You still have N pending tasks…” using your actual incomplete
              daily tasks. Silent when nothing is pending.
            </p>
          </div>
          <Toggle
            label="Pending Todo reminder"
            checked={settings.pendingTodoEnabled}
            onChange={(v) => update({ pendingTodoEnabled: v })}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium dark:text-gray-100">
              Notification sound
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Alert sound for Water Reminder and pending-task reminders.
            </p>
          </div>
          <Toggle
            label="Notification sound"
            checked={settings.sound}
            onChange={(v) => update({ sound: v })}
          />
        </div>

        {settings.sound && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <Icon icon="mdi:volume-high" className="text-lg" />
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.soundVolume * 100)}
                onChange={(e) =>
                  update({ soundVolume: Number(e.target.value) / 100 })
                }
                aria-label="Notification sound volume"
                className="w-36 accent-primary_one"
              />
              <span className="w-9 text-xs tabular-nums">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </label>
            <button
              type="button"
              onClick={() =>
                playNotificationSound(settings.soundVolume, "mydash-test-sound")
              }
              className="ds-btn-ghost text-sm"
            >
              <Icon icon="mdi:play-circle-outline" /> Test sound
            </button>
            <button
              type="button"
              onClick={() => {
                saveNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS });
                setSettings({ ...DEFAULT_NOTIFICATION_SETTINGS });
              }}
              className="text-xs font-semibold text-gray-400 hover:text-primary_one"
            >
              Reset defaults
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default NotificationSettingsCard;
