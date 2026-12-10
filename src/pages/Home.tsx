import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import useAuth from "../hooks/useAuth";
import { taskAPI } from "../lib/planApi";
import { AllTasks, TaskPeriod } from "../types/PlanTypes";
import SimpleLoader from "../components/Ui/Loader/SimpleLoader";

interface PeriodMeta {
  key: TaskPeriod;
  label: string;
  route: string;
  icon: string;
  barColor: string;
}

const PERIOD_META: PeriodMeta[] = [
  {
    key: "todo",
    label: "Today",
    route: "/page-2",
    icon: "mdi:calendar-today",
    barColor: "bg-sky-500",
  },
  {
    key: "week",
    label: "This Week",
    route: "/page-4",
    icon: "mdi:calendar-week",
    barColor: "bg-indigo-500",
  },
  {
    key: "month",
    label: "This Month",
    route: "/page-5",
    icon: "mdi:calendar-month",
    barColor: "bg-emerald-500",
  },
  {
    key: "year",
    label: "This Year",
    route: "/page-6",
    icon: "mdi:calendar-star",
    barColor: "bg-violet-500",
  },
];

interface OptimisticContext {
  previousTasks: AllTasks[] | undefined;
}

const getTaskTimestamp = (task: AllTasks): number => {
  if (task.createdAt) {
    const ms = new Date(task.createdAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  if (/^[a-f\d]{24}$/i.test(task.id)) {
    return parseInt(task.id.substring(0, 8), 16) * 1000;
  }
  return 0;
};

const formatShortDate = (timestamp: number): string => {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
};

const Home: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userId = user?._id || "";

  // Quick Add state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickDescription, setQuickDescription] = useState("");
  const [quickPeriod, setQuickPeriod] = useState<TaskPeriod>("todo");
  const [showQuickDesc, setShowQuickDesc] = useState(false);

  // Inline edit state for Today's Focus tasks
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const queryKey = useMemo(() => ["tasks", "all", userId] as const, [userId]);

  const {
    data: rawTasks = [],
    isLoading,
    isError,
  } = useQuery<AllTasks[]>({
    queryKey,
    queryFn: () => taskAPI.getTasks(userId),
    enabled: !!userId,
  });

  // Deduplicate by id so overall stats never double-count
  const tasks = useMemo(() => {
    const seen = new Set<string>();
    return rawTasks.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }, [rawTasks]);

  const { overall, periodStats, chartData, todaysFocus, recentActivity } =
    useMemo(() => {
      const grouped: Record<TaskPeriod, AllTasks[]> = {
        todo: [],
        week: [],
        month: [],
        year: [],
      };

      let completedCount = 0;
      let importantCount = 0;

      for (const task of tasks) {
        if (task.isCompleted) completedCount += 1;
        if (task.important) importantCount += 1;
        if (grouped[task.title]) {
          grouped[task.title].push(task);
        }
      }

      const totalCount = tasks.length;
      const pendingCount = totalCount - completedCount;
      const overallPercentage =
        totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

      const statsByPeriod = PERIOD_META.map((meta) => {
        const list = grouped[meta.key];
        const total = list.length;
        const completed = list.filter((t) => t.isCompleted).length;
        const pending = total - completed;
        const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
        return {
          ...meta,
          total,
          completed,
          pending,
          percentage,
        };
      });

      const chart = statsByPeriod.map((s) => ({
        name: s.label.replace("This ", ""),
        Completed: s.completed,
        Pending: s.pending,
      }));

      // Today's Focus: incomplete Today tasks, starred first
      const focus = [...grouped.todo]
        .filter((t) => !t.isCompleted)
        .sort((a, b) => Number(b.important) - Number(a.important))
        .slice(0, 6);

      // Recent Activity: most recent tasks (completed or newly added)
      const recent = [...tasks]
        .sort((a, b) => getTaskTimestamp(b) - getTaskTimestamp(a))
        .slice(0, 5);

      return {
        overall: {
          total: totalCount,
          completed: completedCount,
          pending: pendingCount,
          important: importantCount,
          percentage: overallPercentage,
        },
        periodStats: statsByPeriod,
        chartData: chart,
        todaysFocus: focus,
        recentActivity: recent,
      };
    }, [tasks]);

  const toggleCompleteMutation = useMutation<
    AllTasks,
    Error,
    string,
    OptimisticContext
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
    onError: (_err, _id, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not update task.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const createTaskMutation = useMutation<
    AllTasks,
    Error,
    { text: string; description: string; period: TaskPeriod },
    OptimisticContext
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
    onError: (_err, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not add task.");
    },
    onSuccess: () => {
      toast.success("Task added");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const updateTaskMutation = useMutation<
    AllTasks,
    Error,
    { taskId: string; text: string; description: string },
    OptimisticContext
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
    onError: (_err, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toast.error("Could not update task.");
    },
    onSuccess: () => {
      toast.success("Task updated");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    createTaskMutation.mutate({
      text: trimmed,
      description: quickDescription.trim(),
      period: quickPeriod,
    });
    setQuickTitle("");
    setQuickDescription("");
    setShowQuickDesc(false);
  };

  const startEditing = (task: AllTasks) => {
    setEditingTaskId(task.id);
    setEditTitle(task.text);
    setEditDesc(task.description || "");
  };

  const saveEdit = () => {
    if (!editingTaskId || !editTitle.trim()) return;
    updateTaskMutation.mutate({
      taskId: editingTaskId,
      text: editTitle.trim(),
      description: editDesc.trim(),
    });
    setEditingTaskId(null);
  };

  if (isLoading) {
    return (
      <div className="p-10 flex items-center justify-center">
        <SimpleLoader />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6 max-w-4xl mx-auto mt-16 lg:mt-4">
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-6 text-center text-sm text-rose-700 dark:text-rose-300">
          Unable to load dashboard data. Please refresh the page.
        </div>
      </div>
    );
  }

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (overall.percentage / 100) * circumference;

  return (
    <div className="min-h-full bg-slate-50/70 dark:bg-gray-900 px-4 py-6 sm:px-6 lg:px-8 mt-14 md:mt-8 lg:mt-0">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header */}
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-gray-400">
              {todayFormatted}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white mt-0.5">
              Productivity Overview
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate("/page-2")}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 hover:border-primary_one hover:text-primary_one transition-colors"
          >
            <Icon icon="mdi:format-list-checks" width={16} />
            <span>Open Task Planner</span>
          </button>
        </header>

        {/* Overall Productivity Hero Card */}
        <section
          aria-label="Overall productivity statistics"
          className="rounded-2xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/90 p-5 sm:p-6 shadow-sm"
        >
          <div className="flex flex-col lg:flex-row lg:items-center gap-6">
            {/* Circular Ring */}
            <div className="flex items-center gap-5 shrink-0">
              <div className="relative w-24 h-24 flex items-center justify-center">
                <svg
                  className="w-24 h-24 -rotate-90"
                  viewBox="0 0 96 96"
                  aria-hidden="true"
                >
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    strokeWidth="8"
                    className="stroke-slate-100 dark:stroke-gray-700"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="stroke-primary_one transition-all duration-500 ease-out"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {overall.percentage}%
                  </span>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-gray-400">
                  Overall Progress
                </p>
                <p className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                  {overall.completed} of {overall.total} completed
                </p>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">
                  {overall.pending === 0 && overall.total > 0
                    ? "Everything is wrapped up."
                    : `${overall.pending} task${
                        overall.pending === 1 ? "" : "s"
                      } remaining across all plans`}
                </p>
              </div>
            </div>

            {/* 4 Key Stat Pills + Overall Progress Bar */}
            <div className="flex-1 min-w-0 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-100 dark:border-gray-700/60 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-gray-400">
                    <span>Total Tasks</span>
                    <Icon icon="mdi:layers-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
                    {overall.total}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                    <span>Completed</span>
                    <Icon icon="mdi:check-circle-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 mt-1">
                    {overall.completed}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-100 dark:border-gray-700/60 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-gray-400">
                    <span>Pending</span>
                    <Icon icon="mdi:clock-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
                    {overall.pending}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400">
                    <span>Important</span>
                    <Icon icon="mdi:star-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-300 mt-1">
                    {overall.important}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-500 dark:text-gray-400">
                  <span>Overall completion rate</span>
                  <span className="font-medium tabular-nums text-slate-700 dark:text-gray-200">
                    {overall.percentage}%
                  </span>
                </div>
                <div
                  className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-gray-700 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={overall.percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Overall task completion percentage"
                >
                  <div
                    className="h-full rounded-full bg-primary_one transition-all duration-500 ease-out"
                    style={{ width: `${overall.percentage}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Time-Based Progress Cards */}
        <section aria-label="Time-based progress" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-gray-200">
              Planning Horizons
            </h2>
            <span className="text-xs text-slate-500 dark:text-gray-400">
              Click any card to open its planner
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {periodStats.map((period) => {
              const needsAttention =
                period.pending > 0 && period.percentage < 50;
              return (
                <button
                  key={period.key}
                  type="button"
                  onClick={() => navigate(period.route)}
                  className="group text-left rounded-xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/90 p-4 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-gray-600 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <Icon
                        icon={period.icon}
                        width={18}
                        className="text-primary_one"
                      />
                      {period.label}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      {period.percentage}%
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3 h-2 w-full rounded-full bg-slate-100 dark:bg-gray-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${period.barColor} transition-all duration-500 ease-out`}
                      style={{ width: `${period.percentage}%` }}
                    />
                  </div>

                  {/* Counts */}
                  <div className="mt-3 grid grid-cols-3 gap-1 text-xs">
                    <div>
                      <span className="text-slate-400 dark:text-gray-500 block">
                        Total
                      </span>
                      <span className="font-semibold tabular-nums text-slate-700 dark:text-gray-200">
                        {period.total}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-gray-500 block">
                        Done
                      </span>
                      <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {period.completed}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-gray-500 block">
                        Pending
                      </span>
                      <span className="font-semibold tabular-nums text-slate-700 dark:text-gray-200">
                        {period.pending}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-gray-700/60 flex items-center justify-between text-[11px]">
                    <span
                      className={
                        period.total === 0
                          ? "text-slate-400 dark:text-gray-500"
                          : period.pending === 0
                          ? "text-emerald-600 dark:text-emerald-400 font-medium"
                          : needsAttention
                          ? "text-amber-600 dark:text-amber-400 font-medium"
                          : "text-slate-500 dark:text-gray-400"
                      }
                    >
                      {period.total === 0
                        ? "No tasks yet"
                        : period.pending === 0
                        ? "All completed"
                        : needsAttention
                        ? "Needs attention"
                        : "In progress"}
                    </span>
                    <Icon
                      icon="mdi:chevron-right"
                      width={16}
                      className="text-slate-400 group-hover:translate-x-0.5 group-hover:text-primary_one transition-transform"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Today's Focus + Recent Activity */}
          <div className="lg:col-span-7 space-y-6">
            {/* Today's Focus */}
            <section
              aria-label="Today's Focus"
              className="rounded-2xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/90 p-5 shadow-sm"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Icon
                      icon="mdi:target"
                      width={18}
                      className="text-primary_one"
                    />
                    Today&apos;s Focus
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                    Priority and incomplete tasks for today
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/page-2")}
                  className="text-xs font-medium text-primary_one hover:underline"
                >
                  View all
                </button>
              </div>

              {todaysFocus.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-gray-700 py-8 px-4 text-center">
                  <Icon
                    icon="mdi:check-all"
                    width={28}
                    className="mx-auto text-emerald-500 mb-2"
                  />
                  <p className="text-sm font-medium text-slate-700 dark:text-gray-200">
                    No pending tasks for today
                  </p>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">
                    Use Quick Add on the right to plan your next task.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {todaysFocus.map((task) => {
                    const isEditing = editingTaskId === task.id;
                    return (
                      <li
                        key={task.id}
                        className={`rounded-xl border p-3 transition-colors ${
                          task.important
                            ? "border-amber-200 dark:border-amber-700/60 bg-amber-50/30 dark:bg-amber-950/10"
                            : "border-slate-200 dark:border-gray-700/70 bg-slate-50/50 dark:bg-gray-900/40"
                        }`}
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveEdit();
                                if (e.key === "Escape") setEditingTaskId(null);
                              }}
                              autoFocus
                              className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary_one"
                            />
                            <textarea
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              placeholder="Optional description..."
                              rows={2}
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-slate-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary_one resize-none"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={saveEdit}
                                disabled={
                                  updateTaskMutation.isPending ||
                                  !editTitle.trim()
                                }
                                className="px-3 py-1 text-xs font-medium rounded-md bg-primary_one text-white hover:opacity-90 disabled:opacity-50"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTaskId(null)}
                                className="px-3 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-gray-600 text-slate-600 dark:text-gray-300"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                toggleCompleteMutation.mutate(task.id)
                              }
                              aria-label="Mark task complete"
                              className="mt-0.5 w-5 h-5 rounded-md border border-slate-300 dark:border-gray-500 hover:border-emerald-500 flex items-center justify-center shrink-0 transition-colors"
                            />
                            <button
                              type="button"
                              onClick={() => startEditing(task)}
                              className="flex-1 min-w-0 text-left group"
                            >
                              <p className="text-sm font-medium text-slate-900 dark:text-gray-100 group-hover:text-primary_one transition-colors break-words">
                                {task.text}
                              </p>
                              {task.description && (
                                <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5 line-clamp-2 break-words">
                                  {task.description}
                                </p>
                              )}
                            </button>
                            {task.important && (
                              <Icon
                                icon="mdi:star"
                                width={16}
                                className="text-amber-500 shrink-0 mt-0.5"
                              />
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Recent Activity */}
            <section
              aria-label="Recent Activity"
              className="rounded-2xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/90 p-5 shadow-sm"
            >
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                <Icon
                  icon="mdi:history"
                  width={18}
                  className="text-primary_one"
                />
                Recent Activity
              </h2>

              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-gray-400 py-4 text-center">
                  No task activity recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-gray-700/60">
                  {recentActivity.map((task) => {
                    const meta = PERIOD_META.find((p) => p.key === task.title);
                    const ts = getTaskTimestamp(task);
                    return (
                      <li
                        key={task.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              toggleCompleteMutation.mutate(task.id)
                            }
                            aria-label={
                              task.isCompleted
                                ? "Mark task incomplete"
                                : "Mark task complete"
                            }
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              task.isCompleted
                                ? "bg-emerald-500 border-emerald-500 text-white"
                                : "border-slate-300 dark:border-gray-500 hover:border-emerald-500"
                            }`}
                          >
                            {task.isCompleted && (
                              <Icon icon="mdi:check" width={12} />
                            )}
                          </button>
                          <span
                            className={`text-sm truncate ${
                              task.isCompleted
                                ? "line-through text-slate-400 dark:text-gray-500"
                                : "text-slate-700 dark:text-gray-200"
                            }`}
                          >
                            {task.text}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-400 dark:text-gray-500">
                          {meta && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-gray-700/70 text-slate-600 dark:text-gray-300">
                              {meta.label}
                            </span>
                          )}
                          {ts > 0 && (
                            <span className="tabular-nums">
                              {formatShortDate(ts)}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Right Column: Quick Add Task + Productivity Summary Chart */}
          <div className="lg:col-span-5 space-y-6">
            {/* Quick Add Task */}
            <section
              aria-label="Quick Add Task"
              className="rounded-2xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/90 p-5 shadow-sm"
            >
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                <Icon
                  icon="mdi:plus-circle-outline"
                  width={18}
                  className="text-primary_one"
                />
                Quick Add Task
              </h2>

              <form onSubmit={handleQuickAdd} className="space-y-3">
                <div className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-gray-900/70">
                  {PERIOD_META.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setQuickPeriod(p.key)}
                      className={`py-1.5 px-1 text-xs font-medium rounded-md transition-colors ${
                        quickPeriod === p.key
                          ? "bg-white dark:bg-gray-800 text-slate-900 dark:text-white shadow-sm"
                          : "text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200"
                      }`}
                    >
                      {p.label.replace("This ", "")}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="What needs to get done?"
                  disabled={createTaskMutation.isPending}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-gray-700 bg-slate-50/70 dark:bg-gray-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary_one"
                />

                {showQuickDesc && (
                  <textarea
                    value={quickDescription}
                    onChange={(e) => setQuickDescription(e.target.value)}
                    placeholder="Optional description..."
                    rows={2}
                    disabled={createTaskMutation.isPending}
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-gray-700 bg-slate-50/70 dark:bg-gray-900 text-slate-700 dark:text-gray-200 placeholder:text-slate-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary_one resize-none"
                  />
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuickDesc((prev) => !prev)}
                    className="text-xs font-medium text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200 inline-flex items-center gap-1"
                  >
                    <Icon
                      icon={showQuickDesc ? "mdi:minus" : "mdi:plus"}
                      width={14}
                    />
                    <span>
                      {showQuickDesc ? "Hide description" : "Add description"}
                    </span>
                  </button>

                  <button
                    type="submit"
                    disabled={
                      createTaskMutation.isPending || !quickTitle.trim()
                    }
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-primary_one text-white hover:opacity-90 disabled:opacity-50 transition-opacity inline-flex items-center gap-1.5"
                  >
                    <Icon icon="mdi:plus" width={16} />
                    <span>
                      {createTaskMutation.isPending ? "Adding..." : "Add task"}
                    </span>
                  </button>
                </div>
              </form>
            </section>

            {/* Productivity Summary Chart */}
            <section
              aria-label="Productivity Summary"
              className="rounded-2xl border border-slate-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/90 p-5 shadow-sm"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Icon
                      icon="mdi:chart-bar"
                      width={18}
                      className="text-primary_one"
                    />
                    Productivity Summary
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                    Completed vs. pending tasks by period
                  </p>
                </div>
              </div>

              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#94a3b833"
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#64748b", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "#64748b", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(148, 163, 184, 0.1)" }}
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid #334155",
                        borderRadius: "10px",
                        color: "#f8fafc",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="Completed"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                      barSize={16}
                    />
                    <Bar
                      dataKey="Pending"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                      barSize={16}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
