import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import { useFocusSettings } from "../../hooks/useFocusSettings";
import {
  msUntilNextWaterReminder,
  sendWaterReminderNow,
} from "../../hooks/useWaterReminder";
import {
  formatInMinutes,
  getNotificationPermission,
  isWithinWindow,
  playWaterSound,
  type NotificationPermissionState,
} from "../../lib/focusSettings";

const PRESETS = [
  { label: "30 min", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "2 hours", minutes: 120 },
  { label: "3 hours", minutes: 180 },
];

const Toggle: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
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

const WaterReminder: React.FC = () => {
  const { settings, updateWater } = useFocusSettings();
  const water = settings.water;
  const [permission, setPermission] =
    useState<NotificationPermissionState>(getNotificationPermission);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [customMinutes, setCustomMinutes] = useState("");

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 20_000);
    const onPermChange = () => setPermission(getNotificationPermission());
    if ("permissions" in navigator) {
      navigator.permissions
        .query({ name: "notifications" as PermissionName })
        .then((status) => {
          status.onchange = onPermChange;
        })
        .catch(() => undefined);
    }
    return () => window.clearInterval(id);
  }, []);

  const requestPermission = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted")
      toast.success("Browser notifications enabled for water reminders.");
    else if (result === "denied")
      toast.error("Notifications are blocked in browser settings.");
  };

  const applyCustomMinutes = () => {
    const value = parseInt(customMinutes, 10);
    if (!Number.isFinite(value) || value < 1) return;
    updateWater({ intervalMinutes: Math.min(1440, value) });
    setCustomMinutes("");
  };

  const withinWindow = isWithinWindow(water, new Date(nowTick));
  const nextMs = msUntilNextWaterReminder();

  return (
    <section className="ds-card p-5 sm:p-6 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-500/15 text-neutral-500">
            <Icon icon="mdi:water-outline" className="text-2xl" />
          </span>
          <div>
            <h2 className="text-lg font-bold dark:text-gray-100">
              Water Reminder
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {water.enabled
                ? withinWindow
                  ? `Next glass ${formatInMinutes(nextMs)}`
                  : "Outside your active hours"
                : "Reminders are off"}
            </p>
          </div>
        </div>
        <Toggle
          label="Enable water reminders"
          checked={water.enabled}
          onChange={(v) => updateWater({ enabled: v })}
        />
      </div>

      {/* Interval presets */}
      <div className="mt-5">
        <p className="text-sm font-medium dark:text-gray-300 mb-2">
          Remind me every
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.minutes}
              type="button"
              onClick={() => updateWater({ intervalMinutes: preset.minutes })}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-all ${
                water.intervalMinutes === preset.minutes
                  ? "bg-primary_one text-[color:var(--primary-contrast)] border-transparent shadow-glow"
                  : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:border-primary_one hover:text-primary_one"
              }`}
            >
              {preset.label}
            </button>
          ))}
          <div className="flex items-center gap-1.5">
            <input
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value.replace(/[^0-9]/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && applyCustomMinutes()}
              inputMode="numeric"
              placeholder="Custom"
              aria-label="Custom interval in minutes"
              className="w-20 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-100 outline-none focus:border-primary_one"
            />
            <button
              type="button"
              onClick={applyCustomMinutes}
              className="ds-btn-ghost px-3 py-2 text-sm"
            >
              min
            </button>
          </div>
        </div>
        {!PRESETS.some((p) => p.minutes === water.intervalMinutes) && (
          <p className="text-xs text-gray-400 mt-2">
            Current interval: every {water.intervalMinutes} minutes
          </p>
        )}
      </div>

      {/* Active hours */}
      <div className="mt-5">
        <p className="text-sm font-medium dark:text-gray-300 mb-2">
          Active hours <span className="text-gray-400 font-normal">(optional)</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="time"
            value={water.startTime}
            onChange={(e) => updateWater({ startTime: e.target.value })}
            aria-label="Reminder start time"
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-100 outline-none focus:border-primary_one"
          />
          <span className="text-gray-400 text-sm">to</span>
          <input
            type="time"
            value={water.endTime}
            onChange={(e) => updateWater({ endTime: e.target.value })}
            aria-label="Reminder end time"
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-100 outline-none focus:border-primary_one"
          />
          {(water.startTime || water.endTime) && (
            <button
              type="button"
              onClick={() => updateWater({ startTime: "", endTime: "" })}
              className="text-xs font-medium text-primary_one hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Browser notifications */}
      <div className="mt-5 rounded-2xl border border-gray-200 dark:border-gray-700 bg-slate-50/60 dark:bg-gray-900/40 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium dark:text-gray-200">
              Browser notifications
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {permission === "granted"
                ? "Permission granted — you'll get a system notification."
                : permission === "denied"
                  ? "Blocked in browser settings — in-app reminders will be used instead."
                  : permission === "unsupported"
                    ? "This browser doesn't support notifications — in-app reminders will be used."
                    : "Get a system notification even in a background tab."}
            </p>
          </div>
          <Toggle
            label="Browser notifications"
            checked={water.browserNotifications}
            onChange={(v) => updateWater({ browserNotifications: v })}
          />
        </div>
        {permission === "default" && (
          <button
            type="button"
            onClick={() => void requestPermission()}
            className="ds-btn-primary text-sm px-4 py-2"
          >
            <Icon icon="mdi:bell-outline" /> Enable notifications
          </button>
        )}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium dark:text-gray-200">
              Reminder sound
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Play a short chime with each reminder. Browsers only allow
              sound after you've interacted with the page at least once.
            </p>
          </div>
          <Toggle
            label="Reminder sound"
            checked={water.sound !== false}
            onChange={(v) => updateWater({ sound: v })}
          />
        </div>
        {water.sound !== false && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <Icon icon="mdi:volume-high" className="text-lg" />
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((water.soundVolume ?? 0.8) * 100)}
                onChange={(e) =>
                  updateWater({
                    soundVolume: Number(e.target.value) / 100,
                  })
                }
                className="w-28 accent-primary_one"
                aria-label="Reminder sound volume"
              />
              <span className="w-9 text-xs tabular-nums">
                {Math.round((water.soundVolume ?? 0.8) * 100)}%
              </span>
            </label>
            <button
              type="button"
              onClick={() => playWaterSound(water.soundVolume ?? 0.8)}
              className="ds-btn-ghost text-sm"
            >
              <Icon icon="mdi:play-circle-outline" /> Test sound
            </button>
          </div>
        )}
        <p className="text-[11px] text-gray-400 dark:text-gray-500 flex items-center gap-1">
          <Icon icon="mdi:information-outline" />
          Reminders fire while My Dash is open (even in a background tab).
          They can't arrive after the browser is fully closed without a
          push-notification service.
        </p>
      </div>

      <div className="mt-5">
        <button
          type="button"
          onClick={() => sendWaterReminderNow(water.browserNotifications)}
          className="ds-btn-ghost text-sm"
        >
          <Icon icon="mdi:water-plus-outline" /> Remind me now
        </button>
      </div>
    </section>
  );
};

export default WaterReminder;
