import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import {
  pomodoroActions,
  remainingPomodoroMs,
  usePomodoroState,
  type PomodoroPhase,
} from "../../hooks/usePomodoro";
import { useFocusSettings } from "../../hooks/useFocusSettings";
import {
  formatCountdown,
  getNotificationPermission,
  notifyNative,
} from "../../lib/focusSettings";

const PHASE_META: Record<
  PomodoroPhase,
  { label: string; icon: string; colorClass: string; strokeClass: string }
> = {
  focus: {
    label: "Focus",
    icon: "mdi:target",
    colorClass: "text-primary_one",
    strokeClass: "stroke-primary_one",
  },
  shortBreak: {
    label: "Short Break",
    icon: "mdi:coffee-outline",
    colorClass: "text-neutral-500",
    strokeClass: "stroke-neutral-500",
  },
  longBreak: {
    label: "Long Break",
    icon: "mdi:armchair",
    colorClass: "text-neutral-500",
    strokeClass: "stroke-neutral-500",
  },
};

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

const numberInputClass =
  "w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-100 outline-none focus:border-primary_one text-center";

const PomodoroTimer: React.FC = () => {
  const state = usePomodoroState();
  const { settings, updatePomodoro } = useFocusSettings();
  const prefs = settings.pomodoro;
  const [, setNow] = useState(() => Date.now());

  // Smooth ring/countdown while this page is mounted (engine runs in layout).
  useEffect(() => {
    if (state.status !== "running") return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [state.status]);

  const remaining = remainingPomodoroMs(state);
  const duration = state.phaseDurationMs || remaining || 1;
  const progress = Math.min(1, Math.max(0, remaining / duration));
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const meta = PHASE_META[state.phase];
  const cycles = Math.max(1, prefs.cyclesBeforeLongBreak);
  const cyclePosition = state.completedFocus % cycles;

  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      toast.info("This browser doesn't support notifications — in-app toasts will be used.");
      return;
    }
    const result = await Notification.requestPermission();
    if (result === "granted") {
      updatePomodoro({ notifications: true });
      notifyNative("Pomodoro notifications on", "You'll be notified when a session finishes.", "mydash-pomodoro-test");
      toast.success("Notifications enabled.");
    } else {
      toast.error("Notifications blocked — in-app toasts will be used instead.");
    }
  };

  const permission = getNotificationPermission();

  // Apply edited durations while idle so the ring reflects new settings
  useEffect(() => {
    pomodoroActions.syncIdleDuration();
  }, [prefs.focusMinutes, prefs.shortBreakMinutes, prefs.longBreakMinutes]);

  return (
    <section className="ds-card p-5 sm:p-6 flex flex-col">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary_one/10 text-primary_one">
          <Icon icon="mdi:timer-outline" className="text-2xl" />
        </span>
        <div>
          <h2 className="text-lg font-bold dark:text-gray-100">Pomodoro Timer</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Focus in timed sprints, rest on purpose.
          </p>
        </div>
      </div>

      {/* Ring + countdown */}
      <div className="flex flex-col items-center mt-6">
        <div className="relative h-52 w-52">
          <svg className="h-52 w-52 -rotate-90" viewBox="0 0 192 192" aria-hidden="true">
            <circle
              cx="96"
              cy="96"
              r={radius}
              fill="none"
              strokeWidth="10"
              className="stroke-slate-100 dark:stroke-gray-700"
            />
            <circle
              cx="96"
              cy="96"
              r={radius}
              fill="none"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              className={`${meta.strokeClass} transition-[stroke-dashoffset] duration-200 ease-linear`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${meta.colorClass}`}
            >
              <Icon icon={meta.icon} width={16} />
              {meta.label}
            </span>
            <span className="text-5xl font-bold tabular-nums dark:text-gray-50 mt-1">
              {formatCountdown(remaining)}
            </span>
            <span className="text-xs text-gray-400 mt-1">
              {state.status === "running"
                ? "Running"
                : state.status === "paused"
                  ? "Paused"
                  : "Ready"}
            </span>
          </div>
        </div>

        {/* Session dots */}
        <div className="flex items-center gap-1.5 mt-4" aria-label={`${state.completedFocus} focus sessions completed`}>
          {Array.from({ length: cycles }).map((_, i) => (
            <span
              key={i}
              className={`h-2.5 w-2.5 rounded-full transition-all ${
                i < cyclePosition || (cyclePosition === 0 && state.completedFocus > 0 && state.phase !== "focus")
                  ? "bg-primary_one"
                  : "bg-gray-200 dark:bg-gray-700"
              }`}
            />
          ))}
          <span className="text-xs text-gray-400 ml-2">
            {state.completedFocus} focus session{state.completedFocus === 1 ? "" : "s"} completed
          </span>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap justify-center gap-2 mt-5">
          {state.status === "running" ? (
            <button type="button" onClick={pomodoroActions.pause} className="ds-btn-ghost">
              <Icon icon="mdi:pause" width={18} /> Pause
            </button>
          ) : (
            <button type="button" onClick={pomodoroActions.startOrResume} className="ds-btn-primary shadow-glow">
              <Icon icon={state.status === "paused" ? "mdi:play" : "mdi:play-circle-outline"} width={18} />
              {state.status === "paused" ? "Resume" : "Start"}
            </button>
          )}
          <button
            type="button"
            onClick={pomodoroActions.skip}
            disabled={state.status === "idle"}
            className="ds-btn-ghost disabled:opacity-40 disabled:pointer-events-none"
          >
            <Icon icon="mdi:skip-next" width={18} /> Skip
          </button>
          <button type="button" onClick={pomodoroActions.reset} className="ds-btn-ghost">
            <Icon icon="mdi:restart" width={18} /> Reset
          </button>
        </div>
      </div>

      {/* Settings */}
      <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-700/70">
        <h3 className="text-sm font-semibold dark:text-gray-200 mb-3">Timer settings</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(
            [
              ["Focus (min)", "focusMinutes"],
              ["Short break (min)", "shortBreakMinutes"],
              ["Long break (min)", "longBreakMinutes"],
              ["Sessions before long break", "cyclesBeforeLongBreak"],
            ] as const
          ).map(([label, key]) => (
            <label key={key} className="block">
              <span className="block text-xs text-gray-500 dark:text-gray-400 mb-1.5">{label}</span>
              <input
                type="number"
                min={1}
                max={key === "cyclesBeforeLongBreak" ? 12 : 180}
                value={prefs[key]}
                onChange={(e) => {
                  const value = parseInt(e.target.value, 10);
                  if (Number.isFinite(value) && value >= 1) updatePomodoro({ [key]: value });
                }}
                className={numberInputClass}
              />
            </label>
          ))}
        </div>

        <div className="space-y-2.5 mt-4">
          {(
            [
              ["Auto-start next session", "autoStartNext"],
              ["Sound on finish", "sound"],
              ["Notifications on finish", "notifications"],
            ] as const
          ).map(([label, key]) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <span className="text-sm dark:text-gray-300">{label}</span>
              <Toggle
                label={label}
                checked={prefs[key]}
                onChange={(v) => updatePomodoro({ [key]: v })}
              />
            </div>
          ))}
        </div>

        {permission !== "granted" && prefs.notifications && (
          <button
            type="button"
            onClick={() => void enableNotifications()}
            className="ds-btn-ghost text-sm mt-4"
          >
            <Icon icon="mdi:bell-outline" /> Enable browser notifications
          </button>
        )}
        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-3 flex items-center gap-1">
          <Icon icon="mdi:information-outline" />
          Countdown uses timestamps, so it stays accurate in background tabs
          and after a refresh. Changes apply from the next session (Reset to
          apply immediately).
        </p>
      </div>    </section>
  );
};

export default PomodoroTimer;
