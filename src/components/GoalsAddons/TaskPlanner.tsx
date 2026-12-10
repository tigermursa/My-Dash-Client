import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Reorder } from "framer-motion";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import useAuth from "../../hooks/useAuth";
import { taskAPI } from "../../lib/planApi";
import { AllTasks, TaskPeriod } from "../../types/PlanTypes";
import SimpleLoader from "../Ui/Loader/SimpleLoader";
import TaskProgressCard from "./TaskProgressCard";
import TaskItemCard from "./TaskItemCard";

interface TaskPlannerProps {
  title?: string;
  storageKey: TaskPeriod;
}

interface OptimisticUpdateContext {
  previousTasks: AllTasks[] | undefined;
}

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

  const [activePeriod, setActivePeriod] = useState<TaskPeriod>(storageKey);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDescription, setNewTaskDescription] = useState("");
  const [showDescriptionInput, setShowDescriptionInput] = useState(false);

  // Sync activePeriod when route-level storageKey changes
  useEffect(() => {
    setActivePeriod(storageKey);
  }, [storageKey]);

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

  // Group tasks and compute stats per period in one pass
  const { tasksByPeriod, countsByPeriod } = useMemo(() => {
    const grouped: Record<TaskPeriod, AllTasks[]> = {
      todo: [],
      week: [],
      month: [],
      year: [],
    };
    for (const task of allTasks) {
      if (grouped[task.title]) {
        grouped[task.title].push(task);
      }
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
  }, [allTasks, userId]);

  const activeTasks = tasksByPeriod[activePeriod];
  const activeStats = countsByPeriod[activePeriod];
  const activePeriodMeta =
    PERIODS.find((p) => p.key === activePeriod) || PERIODS[0];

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
    onError: (_error, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not create task.");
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
    onError: (_error, _taskId, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not update task.");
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
    onError: (_error, _taskId, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not update task.");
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
    onError: (_error, _taskId, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not delete task.");
    },
    onSuccess: () => {
      toast.success("Task deleted");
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
    onError: (_error, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not save changes.");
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

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <SimpleLoader />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-5 text-center text-sm text-rose-700 dark:text-rose-300">
          Unable to load your tasks right now. Refresh the page or check your
          connection.
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
      {/* Header & Period Switcher */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {activePeriodMeta.label}
            </h1>
            <p className="text-sm text-slate-500 dark:text-gray-400 mt-0.5">
              {activePeriodMeta.subtitle}
            </p>
          </div>
          <p className="text-xs text-slate-400 dark:text-gray-500 flex items-center gap-1.5">
            <Icon icon="mdi:drag" width={15} />
            <span>Drag tasks to prioritize</span>
          </p>
        </div>

        {/* Time Period Tabs */}
        <nav
          aria-label="Time period views"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-gray-800/90 border border-slate-200/80 dark:border-gray-700/80"
        >
          {PERIODS.map((period) => {
            const isActive = period.key === activePeriod;
            const stats = countsByPeriod[period.key];
            return (
              <button
                key={period.key}
                type="button"
                onClick={() => setActivePeriod(period.key)}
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
        </nav>
      </header>

      {/* Progress Overview */}
      <TaskProgressCard
        periodLabel={activePeriodMeta.label}
        total={activeStats.total}
        completed={activeStats.completed}
        remaining={activeStats.remaining}
        percentage={activeStats.percentage}
      />

      {/* Add Task Form */}
      <form
        onSubmit={handleAddTask}
        className="rounded-xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/80 p-3 sm:p-4 space-y-2.5"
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
              className="flex-1 sm:flex-initial px-4 py-2.5 text-sm font-medium rounded-lg bg-primary_one text-white hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-1.5 whitespace-nowrap"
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

      {/* Task List */}
      {activeTasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-gray-700 bg-slate-50/50 dark:bg-gray-800/30 py-12 px-6 text-center">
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
          values={activeTasks}
          onReorder={handleReorder}
          className="space-y-2.5"
        >
          {activeTasks.map((task) => (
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
    </div>
  );
};

export default TaskPlanner;
