import { toastApiError } from "../utils/apiError";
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
import { useTheme } from "../contexts/ThemeContext";
import useNavFeature from "../hooks/useNavFeature";
import { taskAPI } from "../lib/planApi";
import {
  useGetAllDateEvents,
  Event as DateEventItem,
} from "../lib/eventApi";
import { useSalahRecord } from "../lib/salahApi";
import { todayString } from "../types/SalahTypes";
import { getDaysLeft, formatDaysLeftLabel } from "../utils/dateUtils";
import { AllTasks, TaskPeriod } from "../types/PlanTypes";
import { DashboardSkeleton } from "../components/Ui/Loader/Skeletons";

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
    route: "/todo",
    icon: "mdi:calendar-today",
    barColor: "bg-neutral-500",
  },
  {
    key: "week",
    label: "This Week",
    route: "/week",
    icon: "mdi:calendar-week",
    barColor: "bg-neutral-500",
  },
  {
    key: "month",
    label: "This Month",
    route: "/month",
    icon: "mdi:calendar-month",
    barColor: "bg-neutral-500",
  },
  {
    key: "year",
    label: "This Year",
    route: "/year",
    icon: "mdi:calendar-star",
    barColor: "bg-neutral-500",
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
  const { theme } = useTheme();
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

  // Upcoming dates (shared ["events", userId] cache with the Dates page).
  // NOTE: eventApi types the response as Event[] but the BE actually wraps
  // it as { dateEvents: [...] } — unwrap defensively like Page13 does.
  const { data: dateEventsResponse } = useGetAllDateEvents(userId);
  const upcomingDates = useMemo(() => {
    const dateEvents: DateEventItem[] = Array.isArray(dateEventsResponse)
      ? dateEventsResponse
      : ((dateEventsResponse as unknown as { dateEvents?: DateEventItem[] })
          ?.dateEvents ?? []);
    return dateEvents
      .map((e) => ({ ...e, daysLeft: getDaysLeft(e.eventDate) }))
      .filter(
        (e): e is typeof e & { daysLeft: number } =>
          e.daysLeft !== null && e.daysLeft >= 0,
      )
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 3);
  }, [dateEventsResponse]);

  // Today's Salah (shared ["salah", today] cache; only when feature is on)
  const { enabled: salahEnabled } = useNavFeature("/salah-tracker");
  const { enabled: focusEnabled } = useNavFeature("/focus");
  const { data: salahToday } = useSalahRecord(todayString(), salahEnabled);
  const salahPrayedCount = salahToday
    ? Object.values(salahToday.prayers).filter((s) => s === "prayed").length
    : 0;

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
    onError: (err, _id, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(err, "Could not update task.");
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
    onError: (err, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(err, "Could not add task.");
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
    onError: (err, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      toastApiError(err, "Could not update task.");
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
    return <DashboardSkeleton />;
  }

  if (isError) {
    return (
      <div className="p-6 max-w-4xl mx-auto mt-16 lg:mt-4">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-900/50 bg-neutral-50 dark:bg-neutral-950/30 p-6 text-center text-sm text-neutral-700 dark:text-neutral-300">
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

  const quickActions = [
    { label: "Add Todo", icon: "mdi:clipboard-plus-outline", route: "/todo" },
    { label: "Create Note", icon: "mdi:note-plus-outline", route: "/notes" },
    { label: "Add Idea", icon: "mdi:lightbulb-outline", route: "/ideas" },
    { label: "Add Job", icon: "mdi:briefcase-plus-outline", route: "/jobs" },
    { label: "Skills", icon: "mdi:school-outline", route: "/skills" },
    { label: "Projects", icon: "mdi:code-braces-box", route: "/projects" },
    ...(salahEnabled
      ? [{ label: "Salah", icon: "mdi:mosque", route: "/salah-tracker" }]
      : []),
    ...(focusEnabled
      ? [{ label: "Focus", icon: "mdi:timer-sand", route: "/focus" }]
      : []),
  ];

  return (
    <div className="min-h-full p-4 md:p-8 mt-14 md:mt-8 lg:mt-0">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top Header: personalized greeting */}
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-gray-400">
              {todayFormatted}
            </p>
            <h1 className="ds-page-title mt-0.5 truncate">
              {(() => {
                const h = new Date().getHours();
                const part =
                  h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
                const firstName = user?.username?.split(" ")[0]?.trim();
                return firstName ? `${part}, ${firstName}` : part;
              })()}
            </h1>
            <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
              Here&apos;s your productivity overview for today.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/todo")}
            className="ds-btn-primary self-start sm:self-auto text-xs px-3.5 py-2 shrink-0"
          >
            <Icon icon="mdi:format-list-checks" width={16} />
            <span>Open Task Planner</span>
          </button>
        </header>

        {/* Overall Productivity Hero Card */}
        <section
          aria-label="Overall productivity statistics"
          className="relative overflow-hidden rounded-3xl border border-primary_one/25 bg-gradient-to-br from-white to-primary_one/10 dark:from-gray-800 dark:to-primary_one/10 p-5 sm:p-6 shadow-panel"
        >
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-primary_one/15 blur-3xl" />
          <div className="relative flex flex-col lg:flex-row lg:items-center gap-6">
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
                <div className="rounded-2xl bg-slate-50 dark:bg-gray-900/60 border border-slate-100 dark:border-gray-700/60 px-3.5 py-2.5 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-gray-400">
                    <span>Total Tasks</span>
                    <Icon icon="mdi:layers-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
                    {overall.total}
                  </p>
                </div>

                <div className="rounded-2xl bg-neutral-50/70 dark:bg-neutral-950/30 border border-neutral-100 dark:border-neutral-900/40 px-3.5 py-2.5 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-neutral-700 dark:text-neutral-400">
                    <span>Completed</span>
                    <Icon icon="mdi:check-circle-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-neutral-700 dark:text-neutral-300 mt-1">
                    {overall.completed}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-gray-900/60 border border-slate-100 dark:border-gray-700/60 px-3.5 py-2.5 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-gray-400">
                    <span>Pending</span>
                    <Icon icon="mdi:clock-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
                    {overall.pending}
                  </p>
                </div>

                <div className="rounded-2xl bg-neutral-50/70 dark:bg-neutral-950/30 border border-neutral-100 dark:border-neutral-900/40 px-3.5 py-2.5 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-neutral-700 dark:text-neutral-400">
                    <span>Important</span>
                    <Icon icon="mdi:star-outline" width={15} />
                  </div>
                  <p className="text-xl font-semibold tabular-nums text-neutral-700 dark:text-neutral-300 mt-1">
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
                    className="h-full rounded-full bg-gradient-to-r from-primary_one to-primary_one/60 transition-all duration-500 ease-out"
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
                  className="ds-card ds-card-hover group text-left p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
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
                      <span className="font-semibold tabular-nums text-neutral-600 dark:text-neutral-400">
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
                          ? "text-neutral-600 dark:text-neutral-400 font-medium"
                          : needsAttention
                          ? "text-neutral-600 dark:text-neutral-400 font-medium"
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

        {/* Quick Actions */}
        <section aria-label="Quick actions" className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-gray-200">
            Quick Actions
          </h2>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
            {quickActions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => navigate(action.route)}
                className="ds-card ds-card-hover flex flex-col items-center gap-1.5 px-2 py-3.5 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-primary_one"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary_one/10 text-primary_one">
                  <Icon icon={action.icon} width={20} />
                </span>
                <span className="text-[11px] font-semibold leading-tight text-slate-700 dark:text-gray-200">
                  {action.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Today's Focus + Recent Activity */}
          <div className="lg:col-span-7 space-y-6">
            {/* Today's Focus */}
            <section
              aria-label="Today's Focus"
              className="ds-card p-5"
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
                  onClick={() => navigate("/todo")}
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
                    className="mx-auto text-neutral-500 mb-2"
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
                            ? "border-neutral-200 dark:border-neutral-700/60 bg-neutral-50/30 dark:bg-neutral-950/10"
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
                                className="px-3 py-1 text-xs font-medium rounded-md bg-primary_one text-[color:var(--primary-contrast)] hover:opacity-90 disabled:opacity-50"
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
                              className="mt-0.5 w-5 h-5 rounded-md border border-slate-300 dark:border-gray-500 hover:border-neutral-500 flex items-center justify-center shrink-0 transition-colors"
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
                                className="text-neutral-500 shrink-0 mt-0.5"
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
              className="ds-card p-5"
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
                                ? "bg-neutral-500 border-neutral-500 text-white"
                                : "border-slate-300 dark:border-gray-500 hover:border-neutral-500"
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
              className="ds-card p-5"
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
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-primary_one text-[color:var(--primary-contrast)] hover:opacity-90 disabled:opacity-50 transition-opacity inline-flex items-center gap-1.5"
                  >
                    <Icon icon="mdi:plus" width={16} />
                    <span>
                      {createTaskMutation.isPending ? "Adding..." : "Add task"}
                    </span>
                  </button>
                </div>
              </form>
            </section>

            {/* Today's Salah (only when the feature is enabled) */}
            {salahEnabled && (
              <section aria-label="Today's Salah" className="ds-card p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Icon icon="mdi:mosque" width={18} className="text-primary_one" />
                    Today&apos;s Salah
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate("/salah-tracker")}
                    className="text-xs font-medium text-primary_one hover:underline"
                  >
                    Open tracker
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex gap-1" aria-hidden>
                    {Object.values(salahToday?.prayers ?? {}).map((s, i) => (
                      <span
                        key={i}
                        className={`h-2.5 w-2.5 rounded-full ${
                          s === "prayed"
                            ? "bg-neutral-500"
                            : s === "missed"
                              ? "bg-neutral-500"
                              : "bg-slate-300 dark:bg-gray-600"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-gray-300">
                    <strong className="text-slate-900 dark:text-white">
                      {salahPrayedCount}/5
                    </strong>{" "}
                    prayed today
                  </p>
                </div>
              </section>
            )}

            {/* Upcoming Dates */}
            <section aria-label="Upcoming dates" className="ds-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Icon
                    icon="mdi:calendar-clock"
                    width={18}
                    className="text-primary_one"
                  />
                  Upcoming Dates
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/dates")}
                  className="text-xs font-medium text-primary_one hover:underline"
                >
                  View all
                </button>
              </div>
              {upcomingDates.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-gray-400">
                  Nothing upcoming — add a date to see it here.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {upcomingDates.map((event) => (
                    <li key={event._id}>
                      <button
                        type="button"
                        onClick={() => navigate("/dates")}
                        className="flex w-full items-center gap-3 rounded-xl border border-slate-100 dark:border-gray-700/60 bg-slate-50/60 dark:bg-gray-900/40 px-3 py-2.5 text-left transition hover:border-primary_one/40"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary_one/10 text-primary_one">
                          <Icon icon="mdi:calendar-heart" width={18} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-800 dark:text-gray-100">
                            {event.eventName}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-gray-400">
                            {formatDaysLeftLabel(event.daysLeft)}
                          </span>
                        </span>
                        <Icon
                          icon="mdi:chevron-right"
                          width={16}
                          className="shrink-0 text-slate-400"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Productivity Summary Chart */}
            <section
              aria-label="Productivity Summary"
              className="ds-card p-5"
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
                      fill={theme === "pure-dark" ? "#fafafa" : "#10b981"}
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
