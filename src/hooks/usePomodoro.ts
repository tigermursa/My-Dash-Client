import { useEffect, useSyncExternalStore } from "react";
import {
  POMODORO_STATE_KEY,
  loadPomodoroSettings,
  notifyUser,
  playFinishSound,
  type PomodoroSettings,
} from "../lib/focusSettings";

export type PomodoroPhase = "focus" | "shortBreak" | "longBreak";
export type PomodoroStatus = "idle" | "running" | "paused";

export interface PomodoroState {
  phase: PomodoroPhase;
  status: PomodoroStatus;
  endsAt: number | null;
  remainingMs: number;
  phaseDurationMs: number;
  completedFocus: number;
}

const durationFor = (phase: PomodoroPhase, s: PomodoroSettings): number => {
  const mins =
    phase === "focus"
      ? s.focusMinutes
      : phase === "shortBreak"
        ? s.shortBreakMinutes
        : s.longBreakMinutes;
  return Math.max(1, mins) * 60_000;
};

const idleState = (
  phase: PomodoroPhase,
  completedFocus: number,
  s: PomodoroSettings,
): PomodoroState => {
  const duration = durationFor(phase, s);
  return {
    phase,
    status: "idle",
    endsAt: null,
    remainingMs: duration,
    phaseDurationMs: duration,
    completedFocus,
  };
};

const loadPersisted = (): PomodoroState => {
  const settings = loadPomodoroSettings();
  try {
    const raw = localStorage.getItem(POMODORO_STATE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PomodoroState>;
      if (p.phase && p.status && typeof p.remainingMs === "number") {
        return {
          phase: p.phase,
          status: p.status,
          endsAt: p.endsAt ?? null,
          remainingMs: p.remainingMs,
          phaseDurationMs: p.phaseDurationMs ?? p.remainingMs,
          completedFocus: p.completedFocus ?? 0,
        };
      }
    }
  } catch {
    /* fall through */
  }
  return idleState("focus", 0, settings);
};

let state: PomodoroState = loadPersisted();
const listeners = new Set<() => void>();
let engineStarted = false;

const emit = () => {
  try {
    localStorage.setItem(POMODORO_STATE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
};

const setState = (next: PomodoroState) => {
  state = next;
  emit();
};

const nextPhaseAfter = (
  finished: PomodoroPhase,
  completedFocus: number,
  s: PomodoroSettings,
  counted: boolean,
): PomodoroState => {
  const completed = finished === "focus" && counted ? completedFocus + 1 : completedFocus;
  let phase: PomodoroPhase;
  if (finished === "focus") {
    phase =
      completed > 0 && completed % Math.max(1, s.cyclesBeforeLongBreak) === 0
        ? "longBreak"
        : "shortBreak";
  } else {
    phase = "focus";
  }
  const settings = s;
  const base = idleState(phase, completed, settings);
  return settings.autoStartNext
    ? {
        ...base,
        status: "running",
        endsAt: Date.now() + base.phaseDurationMs,
      }
    : base;
};

const finishPhase = (counted: boolean) => {
  const settings = loadPomodoroSettings();
  const finished = state.phase;
  if (settings.sound) playFinishSound();
  const label =
    finished === "focus"
      ? "Focus session complete"
      : finished === "shortBreak"
        ? "Break over — back to focus"
        : "Long break over — back to focus";
  notifyUser(label, label, "mydash-pomodoro", {
    native: settings.notifications,
    toastMessage: label,
  });
  setState(nextPhaseAfter(finished, state.completedFocus, settings, counted));
};

/** Feature gate: when Focus & Wellness is disabled in Settings, the
 *  background tick becomes a no-op (timer state/preferences are preserved). */
let pomodoroEngineEnabled = true;
export const setPomodoroEngineEnabled = (enabled: boolean) => {
  pomodoroEngineEnabled = enabled;
};

/** Timestamp-based engine; idempotent (safe under StrictMode double-mount). */
export const ensurePomodoroEngine = () => {
  if (engineStarted) return;
  engineStarted = true;

  const tick = () => {
    if (!pomodoroEngineEnabled) return;
    if (state.status !== "running" || !state.endsAt) return;
    if (Date.now() < state.endsAt) return;
    // Catch up (tab was backgrounded/closed): finish the elapsed phase.
    // With autoStart, further elapsed phases are consumed in a bounded loop.
    let guard = 0;
    while (
      state.status === "running" &&
      state.endsAt &&
      Date.now() >= state.endsAt &&
      guard++ < 8
    ) {
      finishPhase(true);
    }
  };
  tick();
  window.setInterval(tick, 250);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") tick();
  });
};

export const pomodoroActions = {
  startOrResume() {
    if (state.status === "running") return;
    const remaining =
      state.status === "paused" ? state.remainingMs : state.phaseDurationMs;
    setState({
      ...state,
      status: "running",
      remainingMs: remaining,
      endsAt: Date.now() + remaining,
    });
  },
  pause() {
    if (state.status !== "running" || !state.endsAt) return;
    setState({
      ...state,
      status: "paused",
      remainingMs: Math.max(0, state.endsAt - Date.now()),
      endsAt: null,
    });
  },
  reset() {
    setState(idleState("focus", 0, loadPomodoroSettings()));
  },
  /** Re-apply edited durations while idle (keeps session counts). */
  syncIdleDuration() {
    if (state.status !== "idle") return;
    const duration = durationFor(state.phase, loadPomodoroSettings());
    if (duration !== state.phaseDurationMs) {
      setState({ ...state, remainingMs: duration, phaseDurationMs: duration });
    }
  },
  skip() {
    finishPhase(false);
  },
};

export function usePomodoroState(): PomodoroState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => state,
    () => state,
  );
}

/** Mounted once in MainLayout so the timer survives navigation. */
export function usePomodoroEngine(featureEnabled = true) {
  useEffect(() => {
    setPomodoroEngineEnabled(featureEnabled);
    if (featureEnabled) ensurePomodoroEngine();
  }, [featureEnabled]);
}

export function remainingPomodoroMs(s: PomodoroState): number {
  if (s.status === "running" && s.endsAt)
    return Math.max(0, s.endsAt - Date.now());
  return Math.max(0, s.remainingMs);
}
