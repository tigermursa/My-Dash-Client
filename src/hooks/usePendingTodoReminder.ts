import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import useAuth from "./useAuth";
import { taskAPI } from "../lib/planApi";
import type { AllTasks } from "../types/PlanTypes";
import { notifyUser } from "../lib/focusSettings";
import {
  loadNotificationSettings,
  loadPendingTodoLastNotified,
  savePendingTodoLastNotified,
} from "../lib/notificationSettings";

/**
 * Pending count = incomplete DAILY Todo tasks (title "todo"), deduped by
 * id — the same dedupe Home applies. Completed tasks are excluded;
 * deleted tasks no longer exist; there is no archived state; week/month/
 * year buckets are future planning periods, not overdue daily tasks, so
 * they are not counted here.
 */
export const countPendingDailyTodos = (tasks: AllTasks[]): number => {
  const seen = new Set<string>();
  let count = 0;
  for (const t of tasks) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    if (t.title === "todo" && !t.isCompleted) count += 1;
  }
  return count;
};

const CHECK_MS = 60_000;
const CHANNEL = "mydash-pending-todo";

/**
 * App-wide pending-Todo reminder engine (default every 3 hours).
 * Mounted once in MainLayout. Shares the ["tasks","all",userId] React
 * Query cache with Home/TaskPlanner (no extra fetch on mount beyond that
 * shared query) and re-checks every 60s against the persisted last-
 * notified timestamp, so a refresh keeps the original 3h cadence.
 * Cross-tab dedupe: the due tab atomically claims the slot by writing
 * the timestamp to localStorage and broadcasting; other tabs re-read
 * localStorage/storage events and see the fresh timestamp. Only fires
 * while the app is running (no background service) — browser/Electron
 * closed means no reminder, as documented.
 */
export function usePendingTodoReminderEngine() {
  const { user } = useAuth();
  const userId = user?._id as string | undefined;

  const { data: tasks } = useQuery<AllTasks[]>({
    queryKey: ["tasks", "all", userId],
    queryFn: () => taskAPI.getTasks(userId as string),
    enabled: !!userId,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!userId) return;
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(CHANNEL);
      }
    } catch {
      channel = null;
    }

    const check = () => {
      const settings = loadNotificationSettings();
      if (!settings.pendingTodoEnabled) return;
      const intervalMs = settings.pendingTodoIntervalHours * 60 * 60_000;
      const now = Date.now();
      const last = loadPendingTodoLastNotified();
      if (!last) {
        // First run: start the countdown now; remind after one interval.
        savePendingTodoLastNotified(now);
        return;
      }
      if (now - last < intervalMs) return;
      if (!tasks) return;
      const pending = countPendingDailyTodos(tasks);
      // Claim the slot before notifying so other tabs/windows skip this
      // cycle, even when there is nothing pending to show.
      savePendingTodoLastNotified(now);
      try {
        channel?.postMessage({ type: "claimed", at: now });
      } catch {
        /* ignore */
      }
      if (pending <= 0) return;
      const body =
        pending === 1
          ? "You still have 1 pending task. Don't forget to complete it!"
          : `You still have ${pending} pending tasks. Don't forget to complete them!`;
      notifyUser("Pending tasks", body, "mydash-pending-todo", {
        native: true,
        toastMessage: body,
        playSound: settings.sound,
        soundVolume: settings.soundVolume,
      });
    };

    check();
    const id = window.setInterval(check, CHECK_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "mydash:pending-todo-last-notified") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
      try {
        channel?.close();
      } catch {
        /* ignore */
      }
    };
  }, [userId, tasks]);
}
