import { toastApiError } from "../../utils/apiError";
import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Reorder } from "framer-motion";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import useAuth from "../../hooks/useAuth";
import { taskAPI } from "../../lib/planApi";
import { AllTasks, TaskPeriod } from "../../types/PlanTypes";
import { ListSkeleton } from "../Ui/Loader/Skeletons";
import TaskProgressCard from "./TaskProgressCard";
import TaskItemCard from "./TaskItemCard";
import PendingTaskCard from "./PendingTaskCard";
import {
  getAppTodayISO,
  getDaysLeft,
  getTaskAppDateISO,
} from "../../utils/dateUtils";

interface TaskPlannerProps {
  title?: string;
  storageKey: TaskPeriod;
}

interface OptimisticUpdateContext {
  previousTasks: AllTasks[] | undefined;
}

type PlannerView = TaskPeriod | "pending";

const PENDING_META = {
  key: "pending" as const,
  label: "Pending Tasks",
  icon: "mdi:history",
  subtitle: "Unfinished tasks from previous days",
};

/** Duplicate guard compares titles ignoring case and extra whitespace. */
const normalizeTaskText = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * A pending task is an incomplete `todo` task whose creation calendar
 * date (app timezone, Asia/Dhaka) is before today. Completed, today's,
 * future-dated and dateless tasks are never pending.
 */
const getPendingDateISO = (task: AllTasks, todayISO: string): string | null => {
  if (task.title !== "todo" || task.isCompleted) return null;
  const appDate = getTaskAppDateISO(task);
  return appDate && appDate < todayISO ? appDate : null;
};

const PERIODS: {
  key: TaskPeriod;
  label: string;
  icon: string;
  subtitle: string;
}[] = [
  {
    key: "todo",
    label: "Today",
    icon: "mdi:calendar-today",
    subtitle: "Focus on what matters today",
  },
  {
    key: "week",
    label: "This Week",
    icon: "mdi:calendar-week",
    subtitle: "Weekly priorities and milestones",
  },
  {
    key: "month",
    label: "This Month",
    icon: "mdi:calendar-month",
    subtitle: "Monthly goals and deliverables",
  },
  {
    key: "year",
    label: "This Year",
    icon: "mdi:calendar-star",
    subtitle: "Long-term yearly objectives",
  },
];

const ORDER_STORAGE_PREFIX = "my-dash:task-order:v1";

const getOrderStorageKey = (userId: string, period: TaskPeriod) =>
  `${ORDER_STORAGE_PREFIX}:${userId}:${period}`;

const readStoredOrder = (userId: string, period: TaskPeriod): string[] => {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getOrderStorageKey(userId, period));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeStoredOrder = (
  userId: string,
  period: TaskPeriod,
  orderedIds: string[]
) => {
  if (!userId) return;
  try {
    localStorage.setItem(
      getOrderStorageKey(userId, period),
      JSON.stringify(orderedIds)
    );
  } catch {
    // Ignore storage quota errors
  }
};

const applyStoredOrder = (
  tasks: AllTasks[],
  storedIds: string[]
): AllTasks[] => {
  if (storedIds.length === 0) return tasks;
  const rank = new Map<string, number>();
  storedIds.forEach((id, idx) => rank.set(id, idx));

  return [...tasks].sort((a, b) => {
    const rankA = rank.get(a.id);
    const rankB = rank.get(b.id);
    if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
    if (rankA !== undefined) return -1;
    if (rankB !== undefined) return 1;
    return 0;
  });
};

const TaskPlanner: React.FC<TaskPlannerProps> = ({ storageKey }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?._id || "";

  const [activeView, setActiveView] = useState<PlannerView>(storageKey);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDescription, setNewTaskDescription] = useState("");
  const [showDescriptionInput, setShowDescriptionInput] = useState(false);

  // Re-derive "today" every minute so tasks flip to Pending when the
  // (Asia/Dhaka) date rolls over while the page stays open.
  const [, setTodayTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTodayTick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Sync active view when route-level storageKey changes
  useEffect(() => {
    setActiveView(storageKey);
  }, [storageKey]);

  // The Pending Tasks tab exists only on the Todo page (/todo).
  const showPendingTab = storageKey === "todo";
  const isPendingView = showPendingTab && activeView === "pending";
  const activePeriod: TaskPeriod = isPendingView ? "todo" : (activeView as TaskPeriod);

  const queryKey = useMemo(() => ["tasks", "all", userId] as const, [userId]);

  const {
    data: allTasks = [],
    isLoading,
    isError,
  } = useQuery<AllTasks[]>({
    queryKey,
    queryFn: () => taskAPI.getTasks(userId),
    enabled: !!userId,
  });

  const todayISO = getAppTodayISO();

  // Pending tasks (see getPendingDateISO), newest first.
  const pendingTasks = useMemo(() => {
    if (!showPendingTab) return [];
    return allTasks
      .flatMap((task) => {
        const appDateISO = getPendingDateISO(task, todayISO);
        return appDateISO ? [{ task, appDateISO }] : [];
      })
      .sort((a, b) => {
        const byDate = b.appDateISO.localeCompare(a.appDateISO);
        if (byDate !== 0) return byDate;
        const timeA = a.task.createdAt ? new Date(a.task.createdAt).getTime() : 0;
        const timeB = b.task.createdAt ? new Date(b.task.createdAt).getTime() : 0;
        return timeB - timeA;
      });
  }, [allTasks, showPendingTab, todayISO]);

  // Group tasks and compute stats per period in one pass.
  // Pending tasks are excluded from "todo" — they live in the Pending tab.
  const { tasksByPeriod, countsByPeriod } = useMemo(() => {
    const grouped: Record<TaskPeriod, AllTasks[]> = {
      todo: [],
      week: [],
      month: [],
      year: [],
    };
    for (const task of allTasks) {
      if (!grouped[task.title]) continue;
      if (getPendingDateISO(task, todayISO)) continue;
      grouped[task.title].push(task);
    }

    const ordered: Record<TaskPeriod, AllTasks[]> = {
      todo: applyStoredOrder(grouped.todo, readStoredOrder(userId, "todo")),
      week: applyStoredOrder(grouped.week, readStoredOrder(userId, "week")),
      month: applyStoredOrder(grouped.month, readStoredOrder(userId, "month")),
      year: applyStoredOrder(grouped.year, readStoredOrder(userId, "year")),
    };

    const counts: Record<
      TaskPeriod,
      { total: number; completed: number; remaining: number; percentage: number }
    > = {
      todo: { total: 0, completed: 0, remaining: 0, percentage: 0 },
      week: { total: 0, completed: 0, remaining: 0, percentage: 0 },
      month: { total: 0, completed: 0, remaining: 0, percentage: 0 },
      year: { total: 0, completed: 0, remaining: 0, percentage: 0 },
    };

    for (const key of ["todo", "week", "month", "year"] as TaskPeriod[]) {
      const list = ordered[key];
      const total = list.length;
      const completed = list.filter((t) => t.isCompleted).length;
      const remaining = total - completed;
      const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
      counts[key] = { total, completed, remaining, percentage };
    }

    return { tasksByPeriod: ordered, countsByPeriod: counts };
  }, [allTasks, userId, todayISO]);

  const activeTasks = tasksByPeriod[activePeriod];
  // Retention policy (FE visibility): completed tasks leave the active
  // list immediately and stay in Completed History for 7 days. Server
  // cleanup deletes them from the DB after 10 days (grace period).
  // Legacy completions without completedAt stay visible (never hidden).
  const pendingActiveTasks = useMemo(
    () => activeTasks.filter((t) => !t.isCompleted),
    [activeTasks],
  );
  const recentCompletedTasks = useMemo(
    () =>
      activeTasks.filter((t) => {
        if (!t.isCompleted) return false;
        if (!t.completedAt) return true;
        const days = getDaysLeft(t.completedAt);
        return days === null || days >= -7;
      }),
    [activeTasks],
  );
  const activeStats = countsByPeriod[activePeriod];
  const activePeriodMeta = isPendingView
    ? PENDING_META
    : PERIODS.find((p) => p.key === activePeriod) || PERIODS[0];
  const pendingStats = {
    total: pendingTasks.length,
    completed: 0,
    remaining: pendingTasks.length,
    percentage: 0,
  };

  // Keep a ref of latest activeTasks for onDragEnd persistence
  const activeTasksRef = useRef(activeTasks);
  activeTasksRef.current = activeTasks;

  const createMutation = useMutation<
    AllTasks,
    Error,
    { text: string; description: string; period: TaskPeriod },
    OptimisticUpdateContext
  >({
    mutationFn: ({ text, description, period }) =>
      taskAPI.createTask({
        userID: userId,
        task: {
          text,
          description,
          title: period,
          important: false,
          isCompleted: false,
          createdAt: new Date().toISOString(),
        },
      }),
    onMutate: async ({ text, description, period }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousTasks = queryClient.getQueryData<AllTasks[]>(queryKey);
      const optimisticTask: AllTasks = {
        id: "temp-" + Math.random().toString(36).slice(2, 11),
        text,
        description,
        title: period,
        important: false,
        isCompleted: false,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<AllTasks[]>(queryKey, (old) =>
        old ? [...old, optimisticTask] : [optimisticTask]
      );
      return { previousTasks };
    },
    onError: (error, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(error, "Could not create task.");
    },
    onSuccess: () => {
      toast.success("Task added");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const toggleMutation = useMutation<
    AllTasks,
    Error,
    string,
    OptimisticUpdateContext
  >({
    mutationFn: (taskId) =>
      taskAPI.toggleComplete({ userID: userId, taskId }),
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({ queryKey });
      const previousTasks = queryClient.getQueryData<AllTasks[]>(queryKey);
      queryClient.setQueryData<AllTasks[]>(queryKey, (old) =>
        old?.map((t) =>
          t.id === taskId ? { ...t, isCompleted: !t.isCompleted } : t
        ) || []
      );
      return { previousTasks };
    },
    onError: (error, _taskId, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(error, "Could not update task.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const toggleImportantMutation = useMutation<
    AllTasks,
    Error,
    string,
    OptimisticUpdateContext
  >({
    mutationFn: (taskId) =>
      taskAPI.toggleImportant({ userID: userId, taskId }),
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({ queryKey });
      const previousTasks = queryClient.getQueryData<AllTasks[]>(queryKey);
      queryClient.setQueryData<AllTasks[]>(queryKey, (old) =>
        old?.map((t) =>
          t.id === taskId ? { ...t, important: !t.important } : t
        ) || []
      );
      return { previousTasks };
    },
    onError: (error, _taskId, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(error, "Could not update task.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const deleteMutation = useMutation<
    void,
    Error,
    string,
    OptimisticUpdateContext
  >({
    mutationFn: (taskId) => taskAPI.deleteTask({ userID: userId, taskId }),
    onMutate: async (taskId) => {
      await queryClient.cancelQueries({ queryKey });
      const previousTasks = queryClient.getQueryData<AllTasks[]>(queryKey);
      queryClient.setQueryData<AllTasks[]>(queryKey, (old) =>
        old?.filter((t) => t.id !== taskId) || []
      );
      return { previousTasks };
    },
    onError: (error, _taskId, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(error, "Could not delete task.");
    },
    onSuccess: () => {
      toast.success("Task deleted");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  // Transfer a pending task to today's Todo using only existing APIs:
  // create today's copy (title="todo", created now) then delete the
  // pending original. If deleting the original fails, roll back by
  // deleting the just-created copy so no duplicate is left behind.
  const transferToTodayMutation = useMutation<
    AllTasks,
    Error,
    AllTasks,
    OptimisticUpdateContext
  >({
    mutationFn: async (task) => {
      const created = await taskAPI.createTask({
        userID: userId,
        task: {
          text: task.text,
          description: task.description || "",
          title: "todo",
          important: task.important,
          isCompleted: false,
          createdAt: new Date().toISOString(),
        },
      });
      try {
        await taskAPI.deleteTask({ userID: userId, taskId: task.id });
      } catch (deleteError) {
        try {
          await taskAPI.deleteTask({ userID: userId, taskId: created.id });
        } catch {
          // Rollback failed too; surface the original error.
        }
        throw deleteError;
      }
      return created;
    },
    onMutate: async (task) => {
      await queryClient.cancelQueries({ queryKey });
      const previousTasks = queryClient.getQueryData<AllTasks[]>(queryKey);
      const optimisticTask: AllTasks = {
        ...task,
        id: "temp-" + Math.random().toString(36).slice(2, 11),
        title: "todo",
        isCompleted: false,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<AllTasks[]>(queryKey, (old) =>
        old
          ? [...old.filter((t) => t.id !== task.id), optimisticTask]
          : [optimisticTask]
      );
      return { previousTasks };
    },
    onError: (error, _task, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(error, "Could not move task to today's Todo.");
    },
    onSuccess: () => {
      toast.success("Added to today's Todo");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const updateTaskMutation = useMutation<
    AllTasks,
    Error,
    { taskId: string; text: string; description: string },
    OptimisticUpdateContext
  >({
    mutationFn: ({ taskId, text, description }) =>
      taskAPI.updateTaskText({ userID: userId, taskId, text, description }),
    onMutate: async ({ taskId, text, description }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousTasks = queryClient.getQueryData<AllTasks[]>(queryKey);
      queryClient.setQueryData<AllTasks[]>(queryKey, (old) =>
        old?.map((t) =>
          t.id === taskId ? { ...t, text, description } : t
        ) || []
      );
      return { previousTasks };
    },
    onError: (error, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(error, "Could not save changes.");
    },
    onSuccess: () => {
      toast.success("Changes saved");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const reorderMutation = useMutation<AllTasks[], Error, string[]>({
    mutationFn: (orderedIds) =>
      taskAPI.reorderTasks({ userID: userId, orderedIds }),
    onError: () => {
      // Order is already persisted locally in localStorage; avoid noisy errors
      // if an older backend instance doesn't expose /tasks/reorder yet.
    },
  });

  const handleAddTask = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;

    createMutation.mutate({
      text: trimmed,
      description: newTaskDescription.trim(),
      period: activePeriod,
    });
    setNewTaskTitle("");
    setNewTaskDescription("");
    setShowDescriptionInput(false);
  };

  const handleReorder = useCallback(
    (reorderedPeriodTasks: AllTasks[]) => {
      const orderedIds = reorderedPeriodTasks.map((t) => t.id);
      writeStoredOrder(userId, activePeriod, orderedIds);

      queryClient.setQueryData<AllTasks[]>(queryKey, (old) => {
        if (!old) return reorderedPeriodTasks;
        const otherTasks = old.filter((t) => t.title !== activePeriod);
        return [...reorderedPeriodTasks, ...otherTasks];
      });
    },
    [activePeriod, queryClient, queryKey, userId]
  );

  const handleDragEndPersist = useCallback(() => {
    const orderedIds = activeTasksRef.current
      .map((t) => t.id)
      .filter((id) => !id.startsWith("temp-"));
    if (orderedIds.length > 0 && userId) {
      reorderMutation.mutate(orderedIds);
    }
  }, [reorderMutation, userId]);

  const handleToggleComplete = useCallback(
    (taskId: string) => toggleMutation.mutate(taskId),
    [toggleMutation]
  );

  const handleToggleImportant = useCallback(
    (taskId: string) => toggleImportantMutation.mutate(taskId),
    [toggleImportantMutation]
  );

  const handleUpdateTask = useCallback(
    (taskId: string, text: string, description: string) =>
      updateTaskMutation.mutate({ taskId, text, description }),
    [updateTaskMutation]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => deleteMutation.mutate(taskId),
    [deleteMutation]
  );

  const handleAddPendingToToday = useCallback(
    (task: AllTasks) => {
      // Prevent duplicates: same normalized title already an incomplete
      // todo task created today (app timezone).
      const normalized = normalizeTaskText(task.text);
      const alreadyToday = allTasks.some(
        (t) =>
          t.id !== task.id &&
          t.title === "todo" &&
          !t.isCompleted &&
          getTaskAppDateISO(t) === todayISO &&
          normalizeTaskText(t.text) === normalized
      );
      if (alreadyToday) {
        toast.warning("That task is already in today's Todo.");
        return;
      }
      transferToTodayMutation.mutate(task);
    },
    [allTasks, todayISO, transferToTodayMutation]
  );

  const activeTodoCount = (tasksByPeriod.todo ?? []).filter(
    (t) => !t.isCompleted,
  ).length;

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl p-4 md:p-6">
        <ListSkeleton rows={6} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-900/50 bg-neutral-50 dark:bg-neutral-950/30 p-5 text-center text-sm text-neutral-700 dark:text-neutral-300">
          Unable to load your tasks right now. Refresh the page or check your
          connection.
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto p-4 md:p-6 space-y-5">
      {/* Header & Period Switcher */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="ds-page-title">
              {activePeriodMeta.label}
            </h1>
            <p className="text-sm text-slate-500 dark:text-gray-400 mt-0.5">
              {activePeriodMeta.subtitle}
            </p>
          </div>
          {!isPendingView && (
            <p className="text-xs text-slate-400 dark:text-gray-500 flex items-center gap-1.5">
              <Icon icon="mdi:drag" width={15} />
              <span>Drag tasks to prioritize</span>
            </p>
          )}
        </div>

        {user?.isDemo && (
          <div
            role="note"
            className="rounded-xl border border-primary_one/30 bg-primary_one/5 px-4 py-3 text-sm text-gray-700 dark:text-gray-200"
          >
            {activeView === "todo" ? (
              activeTodoCount >= 4 ? (
                <p>You have reached the maximum of 4 Todo items available in Demo Mode.</p>
              ) : (
                <p>Demo Limit: {activeTodoCount}/4 Tasks Used</p>
              )
            ) : (
              <p>
                Demo Mode: Weekly, Monthly and Yearly Todo are read-only.
                You can still add and manage today's Todo items.
              </p>
            )}
          </div>
        )}

        {/* Time Period Tabs */}
        <nav
          aria-label="Time period views"
          className={`grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-gray-800/90 border border-slate-200/80 dark:border-gray-700/80 ${
            showPendingTab ? "sm:grid-cols-5" : "sm:grid-cols-4"
          }`}
        >
          {PERIODS.map((period) => {
            const isActive = period.key === activeView;
            const stats = countsByPeriod[period.key];
            return (
              <button
                key={period.key}
                type="button"
                onClick={() => setActiveView(period.key)}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one ${
                  isActive
                    ? "bg-white dark:bg-gray-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-gray-200"
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon
                    icon={period.icon}
                    width={16}
                    className={
                      isActive
                        ? "text-primary_one shrink-0"
                        : "text-slate-400 dark:text-gray-500 shrink-0"
                    }
                  />
                  <span className="truncate">{period.label}</span>
                </span>
                <span
                  className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? "bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-gray-300"
                      : "text-slate-400 dark:text-gray-500"
                  }`}
                >
                  {stats.remaining}
                </span>
              </button>
            );
          })}
          {showPendingTab && (
            <button
              type="button"
              onClick={() => setActiveView("pending")}
              aria-current={isPendingView ? "page" : undefined}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one ${
                isPendingView
                  ? "bg-white dark:bg-gray-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-gray-200"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Icon
                  icon={PENDING_META.icon}
                  width={16}
                  className={`shrink-0 ${
                    isPendingView
                      ? "text-neutral-500"
                      : pendingTasks.length > 0
                        ? "text-neutral-500 dark:text-neutral-400"
                        : "text-slate-400 dark:text-gray-500"
                  }`}
                />
                <span className="truncate">{PENDING_META.label}</span>
              </span>
              <span
                className={`text-xs tabular-nums px-1.5 py-0.5 rounded-md ${
                  pendingTasks.length > 0
                    ? "bg-neutral-100 text-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-300"
                    : isPendingView
                      ? "bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-gray-300"
                      : "text-slate-400 dark:text-gray-500"
                }`}
              >
                {pendingTasks.length}
              </span>
            </button>
          )}
        </nav>
      </header>

      {/* Progress Overview */}
      <TaskProgressCard
        periodLabel={activePeriodMeta.label}
        total={isPendingView ? pendingStats.total : activeStats.total}
        completed={isPendingView ? pendingStats.completed : activeStats.completed}
        remaining={isPendingView ? pendingStats.remaining : activeStats.remaining}
        percentage={isPendingView ? pendingStats.percentage : activeStats.percentage}
      />

      {/* Add Task Form (period views only; pending tasks are moved, not created here) */}
      {!isPendingView && (
      <form
        onSubmit={handleAddTask}
        className="ds-card p-3 sm:p-4 space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder={`Add a task for ${activePeriodMeta.label.toLowerCase()}...`}
            disabled={createMutation.isPending}
            className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-gray-700 bg-slate-50/60 dark:bg-gray-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary_one focus:bg-white dark:focus:bg-gray-900 transition-colors"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDescriptionInput((prev) => !prev)}
              aria-expanded={showDescriptionInput}
              className="px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-gray-700 text-slate-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-gray-700/70 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Icon
                icon={showDescriptionInput ? "mdi:minus" : "mdi:plus"}
                width={15}
              />
              <span>Description</span>
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || !newTaskTitle.trim()}
              className="flex-1 sm:flex-initial px-4 py-2.5 text-sm font-medium rounded-lg bg-primary_one text-[color:var(--primary-contrast)] hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Icon icon="mdi:plus" width={18} />
              <span>{createMutation.isPending ? "Adding..." : "Add task"}</span>
            </button>
          </div>
        </div>

        {showDescriptionInput && (
          <textarea
            value={newTaskDescription}
            onChange={(e) => setNewTaskDescription(e.target.value)}
            placeholder="Optional description or context..."
            rows={2}
            disabled={createMutation.isPending}
            className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-gray-700 bg-slate-50/60 dark:bg-gray-900 text-slate-700 dark:text-gray-200 placeholder:text-slate-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary_one resize-none"
          />
        )}
      </form>
      )}

      {/* Task List */}
      {isPendingView ? (
        pendingTasks.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-gray-700 bg-slate-50/50 dark:bg-gray-800/30 py-12 px-6 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 dark:bg-gray-800 flex items-center justify-center text-slate-400 dark:text-gray-500 mb-3">
              <Icon icon="mdi:clipboard-check-outline" width={26} />
            </div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-gray-200">
              No pending tasks
            </h2>
            <p className="text-xs text-slate-500 dark:text-gray-400 mt-1 max-w-xs mx-auto">
              Unfinished tasks from previous days will appear here
              automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingTasks.map(({ task, appDateISO }) => (
              <PendingTaskCard
                key={task.id}
                task={task}
                appDateISO={appDateISO}
                isBusy={
                  (transferToTodayMutation.isPending &&
                    transferToTodayMutation.variables?.id === task.id) ||
                  (deleteMutation.isPending &&
                    deleteMutation.variables === task.id)
                }
                onAddToToday={handleAddPendingToToday}
                onDeleteTask={handleDeleteTask}
              />
            ))}
          </div>
        )
      ) : pendingActiveTasks.length === 0 && recentCompletedTasks.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-gray-700 bg-slate-50/50 dark:bg-gray-800/30 py-12 px-6 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 dark:bg-gray-800 flex items-center justify-center text-slate-400 dark:text-gray-500 mb-3">
            <Icon icon="mdi:clipboard-check-outline" width={26} />
          </div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-gray-200">
            No tasks for {activePeriodMeta.label}
          </h2>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-1 max-w-xs mx-auto">
            Add your first task above to start tracking your{" "}
            {activePeriodMeta.label.toLowerCase()} progress.
          </p>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={pendingActiveTasks}
          onReorder={handleReorder}
          className="space-y-2.5"
        >
          {pendingActiveTasks.map((task) => (
            <TaskItemCard
              key={task.id}
              task={task}
              isBusy={createMutation.isPending}
              onToggleComplete={handleToggleComplete}
              onToggleImportant={handleToggleImportant}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onDragEndPersist={handleDragEndPersist}
            />
          ))}
        </Reorder.Group>
      )}

      {/* Completed History — visible for 7 days after completion;
          server cleanup permanently removes records after 10 days. */}
      {!isPendingView && recentCompletedTasks.length > 0 && (
        <section aria-label="Completed history" className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            <Icon icon="mdi:history" className="text-base" />
            Completed history
            <span className="font-medium normal-case tracking-normal">
              (last 7 days — older completions are cleaned up automatically
              after 10 days)
            </span>
          </h2>
          {/* TaskItemCard renders a Reorder.Item, so history needs its own
              Group (no-op reorder: history order is by completion date,
              not user-arranged). */}
          <Reorder.Group
            axis="y"
            values={recentCompletedTasks}
            onReorder={() => {}}
            className="space-y-2.5 opacity-80"
          >
            {recentCompletedTasks.map((task) => (
              <TaskItemCard
                key={task.id}
                task={task}
                isBusy={createMutation.isPending}
                onToggleComplete={handleToggleComplete}
                onToggleImportant={handleToggleImportant}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onDragEndPersist={handleDragEndPersist}
              />
            ))}
          </Reorder.Group>
        </section>
      )}
    </div>
  );
};

export default TaskPlanner;
