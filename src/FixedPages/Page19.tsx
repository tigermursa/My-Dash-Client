import { useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "react-toastify";
import useAuth from "../hooks/useAuth";
import { useTheme } from "../contexts/ThemeContext";
import {
  useCreateScreenTimeSession,
  useScreenTimeSessions,
  useUpsertScreenTimeEntry,
} from "../lib/screenTimeApi";
import { toastApiError } from "../utils/apiError";
import { formatDateOnly, getAppTodayISO } from "../utils/dateUtils";
import { shiftDateString } from "../types/SalahTypes";
import {
  SCREEN_TIME_CATEGORIES,
  SCREEN_TIME_DURATIONS,
  computeScreenTimeStats,
  formatMinutes,
  type ScreenTimeCategory,
  type ScreenTimeDuration,
  type ScreenTimeSession,
} from "../types/ScreenTimeTypes";

interface ChartPoint {
  date: string;
  label: string;
  minutes: number | null;
  category?: string;
  note?: string;
}

const ChartTooltip: React.FC<{ active?: boolean; payload?: Array<{ payload: ChartPoint }> }> = ({
  active,
  payload,
}) => {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="max-w-60 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-gray-800">
      <p className="font-semibold text-gray-900 dark:text-white">
        {formatDateOnly(point.date)}
      </p>
      {point.minutes === null ? (
        <p className="mt-1 text-gray-500 dark:text-gray-400">Not recorded</p>
      ) : (
        <>
          <p className="mt-1 text-gray-700 dark:text-gray-200">
            {formatMinutes(point.minutes)}
            {point.category ? ` · ${point.category}` : ""}
          </p>
          {point.note && (
            <p className="mt-1 text-gray-500 dark:text-gray-400">“{point.note}”</p>
          )}
        </>
      )}
    </div>
  );
};

const StatCard: React.FC<{
  label: string;
  value: string;
  icon: string;
  tone: string;
}> = ({ label, value, icon, tone }) => (
  <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-gray-800/70">
    <div className="flex items-center gap-3">
      <span
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${tone}`}
      >
        <Icon icon={icon} className="text-xl" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-lg font-bold tabular-nums text-gray-900 dark:text-white">
          {value}
        </p>
        <p className="truncate text-xs font-medium capitalize text-gray-500 dark:text-gray-400">
          {label}
        </p>
      </div>
    </div>
  </div>
);

const SessionDetail: React.FC<{ session: ScreenTimeSession }> = ({ session }) => {
  const { theme } = useTheme();
  const today = getAppTodayISO();
  const stats = useMemo(() => computeScreenTimeStats(session), [session]);
  const upsertMutation = useUpsertScreenTimeEntry();

  const maxDate = today < session.endDate ? today : session.endDate;
  const [selectedDate, setSelectedDate] = useState(
    today >= session.startDate && today <= session.endDate
      ? today
      : session.endDate,
  );
  const entryByDate = useMemo(() => {
    const map = new Map<string, ScreenTimeSession["entries"][number]>();
    for (const e of session.entries) map.set(e.date, e);
    return map;
  }, [session.entries]);
  const existing = entryByDate.get(selectedDate);

  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [category, setCategory] = useState<ScreenTimeCategory>("Other");
  const [note, setNote] = useState("");
  const [formDate, setFormDate] = useState<string | null>(null);

  // Prefill the form from the selected day's saved entry (or blanks).
  if (formDate !== selectedDate) {
    setFormDate(selectedDate);
    setHours(existing ? String(Math.floor(existing.totalMinutes / 60)) : "");
    setMinutes(existing ? String(existing.totalMinutes % 60) : "");
    setCategory(existing?.mainCategory ?? "Other");
    setNote(existing?.note ?? "");
  }

  const days = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < session.durationDays; i += 1) {
      out.push(shiftDateString(session.startDate, i));
    }
    return out;
  }, [session.startDate, session.durationDays]);

  const chartData: ChartPoint[] = useMemo(
    () =>
      days.map((date) => {
        const e = entryByDate.get(date);
        return {
          date,
          label: date.slice(5),
          minutes: e ? e.totalMinutes : null,
          category: e?.mainCategory,
          note: e?.note,
        };
      }),
    [days, entryByDate],
  );

  const onTarget =
    stats.averageMinutes !== null &&
    stats.averageMinutes <= session.dailyTargetMinutes;

  const handleSave = async () => {
    const h = Number(hours || 0);
    const m = Number(minutes || 0);
    if (
      !Number.isInteger(h) ||
      !Number.isInteger(m) ||
      h < 0 ||
      h > 24 ||
      m < 0 ||
      m > 59 ||
      h * 60 + m > 24 * 60
    ) {
      toast.error("Enter a valid screen time (0h–24h).");
      return;
    }
    try {
      await upsertMutation.mutateAsync({
        sessionId: session._id,
        input: {
          date: selectedDate,
          totalMinutes: h * 60 + m,
          mainCategory: category,
          note: note.trim(),
        },
      });
      toast.success(existing ? "Entry updated" : "Entry saved");
    } catch (error) {
      toastApiError(error, "Could not save the entry");
    }
  };

  const progressPct = Math.round(
    (stats.recordedDays / session.durationDays) * 100,
  );

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Total days"
          value={String(stats.totalDays)}
          icon="mdi:calendar-range"
          tone="bg-primary_one/10 text-primary_one ring-primary_one/20"
        />
        <StatCard
          label="Recorded days"
          value={String(stats.recordedDays)}
          icon="mdi:check-circle-outline"
          tone="bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-neutral-500/20"
        />
        <StatCard
          label="Remaining days"
          value={String(stats.remainingDays)}
          icon="mdi:timer-sand"
          tone="bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-neutral-500/20"
        />
        <StatCard
          label="Average daily"
          value={
            stats.averageMinutes === null
              ? "—"
              : formatMinutes(stats.averageMinutes)
          }
          icon="mdi:chart-line"
          tone="bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-neutral-500/20"
        />
        <StatCard
          label="Daily target"
          value={formatMinutes(session.dailyTargetMinutes)}
          icon="mdi:target"
          tone="bg-primary_one/10 text-primary_one ring-primary_one/20"
        />
      </div>

      {/* Period + progress + status */}
      <div className="ds-card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            Tracking period: {session.durationDays} days ·{" "}
            {formatDateOnly(session.startDate)} — {formatDateOnly(session.endDate)}
          </p>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${
              session.status === "completed"
                ? "bg-slate-500/10 text-slate-600 ring-slate-500/25 dark:text-slate-300"
                : "bg-neutral-500/10 text-neutral-600 ring-neutral-500/25 dark:text-neutral-400"
            }`}
          >
            {session.status === "completed" ? "Completed" : "Active"}
          </span>
          {stats.recordedDays > 0 && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${
                onTarget
                  ? "bg-neutral-500/10 text-neutral-700 ring-neutral-500/30 dark:text-neutral-300"
                  : "bg-neutral-500/10 text-neutral-700 ring-neutral-500/30 dark:text-neutral-300"
              }`}
            >
              <Icon
                icon={onTarget ? "mdi:check-circle" : "mdi:alert-circle"}
                className="text-base"
              />
              {onTarget ? "On Track" : "Above Your Target"}
            </span>
          )}
        </div>
        <div
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-200/70 dark:bg-gray-700/50"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tracking progress"
        >
          <div
            className="h-full rounded-full bg-primary_one transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          Recorded: {stats.recordedDays} days · Remaining: {stats.remainingDays}{" "}
          days
          {stats.recordedDays > 0
            ? onTarget
              ? " · Your average is within your target — keep it up!"
              : ` · Your average (${formatMinutes(stats.averageMinutes ?? 0)}) is higher than your ${formatMinutes(session.dailyTargetMinutes)} target.`
            : " · Record your first day to see your average."}
        </p>
      </div>

      {/* Day strip */}
      <div className="ds-card p-4">
        <h2 className="text-sm font-bold text-gray-900 dark:text-white">
          Daily entries
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {days.map((date) => {
            const recorded = entryByDate.has(date) || undefined;
            const isCurrent = date === today;
            const selected = date === selectedDate;
            return (
              <button
                key={date}
                type="button"
                onClick={() => setSelectedDate(date)}
                aria-pressed={selected}
                className={`rounded-xl border px-2.5 py-2 text-left transition active:scale-[0.97] ${
                  selected
                    ? "border-primary_one bg-primary_one/10"
                    : "border-gray-200 hover:border-primary_one/50 dark:border-white/10"
                }`}
              >
                <span className="block text-xs font-bold text-gray-800 dark:text-gray-100">
                  {date.slice(5)}
                  {isCurrent ? " · Today" : ""}
                </span>
                <span
                  className={`mt-0.5 block text-[10px] font-semibold ${
                    recorded
                      ? "text-neutral-600 dark:text-neutral-400"
                      : date > today
                        ? "text-gray-400"
                        : "text-neutral-600 dark:text-neutral-400"
                  }`}
                >
                  {recorded
                    ? formatMinutes(entryByDate.get(date)!.totalMinutes)
                    : date > today
                      ? "Upcoming"
                      : "Not recorded"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Daily entry form */}
        <div className="ds-card p-5">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            {existing ? "Edit entry" : "Add entry"} — {formatDateOnly(selectedDate)}
            {selectedDate === today ? " (Current day)" : ""}
          </h2>
          <div className="mt-4 space-y-3">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
              Date
              <input
                type="date"
                value={selectedDate}
                min={session.startDate}
                max={maxDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="ds-input mt-1 w-full [color-scheme:light] dark:[color-scheme:dark]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Total screen time — hours
                <input
                  type="number"
                  min={0}
                  max={24}
                  inputMode="numeric"
                  value={hours}
                  placeholder="e.g. 4"
                  onChange={(e) => setHours(e.target.value)}
                  className="ds-input mt-1 w-full"
                />
              </label>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Minutes
                <input
                  type="number"
                  min={0}
                  max={59}
                  inputMode="numeric"
                  value={minutes}
                  placeholder="e.g. 30"
                  onChange={(e) => setMinutes(e.target.value)}
                  className="ds-input mt-1 w-full"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
              What took most of my time today?
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ScreenTimeCategory)
                }
                className="ds-input mt-1 w-full"
              >
                {SCREEN_TIME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
              Note (optional)
              <textarea
                value={note}
                maxLength={500}
                rows={3}
                placeholder="What consumed most of your time today?"
                onChange={(e) => setNote(e.target.value)}
                className="ds-input mt-1 w-full resize-none"
              />
            </label>
            {selectedDate > today ? (
              <p className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Future dates cannot have completed screen-time records yet.
              </p>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={upsertMutation.isPending}
                onClick={() => void handleSave()}
                className="ds-btn-primary w-full justify-center disabled:opacity-50"
              >
                <Icon
                  icon={
                    upsertMutation.isPending
                      ? "mdi:loading"
                      : "mdi:content-save-outline"
                  }
                  className={upsertMutation.isPending ? "animate-spin" : ""}
                />
                {existing ? "Update entry" : "Save entry"}
              </motion.button>
            )}
          </div>
        </div>

        {/* Graph */}
        <div className="ds-card p-5">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            Daily screen time
          </h2>
          <div className="mt-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, bottom: 0, left: -8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  className="stroke-gray-200 dark:stroke-gray-700"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => formatMinutes(v)}
                />
                <Tooltip
                  content={<ChartTooltip />}
                  cursor={{ fill: "rgba(148,163,184,0.12)" }}
                />
                <ReferenceLine
                  y={session.dailyTargetMinutes}
                  stroke="#f59e0b"
                  strokeDasharray="6 3"
                  label={{
                    value: `Target ${formatMinutes(session.dailyTargetMinutes)}`,
                    position: "insideTopRight",
                    fontSize: 11,
                    fill: "#f59e0b",
                  }}
                />
                <Bar
                  dataKey="minutes"
                  radius={[6, 6, 0, 0]}
                  onClick={(_data, index) => {
                    const point = chartData[index];
                    if (point) setSelectedDate(point.date);
                  }}
                  className="cursor-pointer"
                >
                  {chartData.map((point) => (
                    <Cell
                      key={point.date}
                      fill={
                        point.minutes === null
                          ? "transparent"
                          : point.minutes > session.dailyTargetMinutes
                            ? theme === "pure-dark"
                              ? "#8a8a8a"
                              : "#f59e0b"
                            : theme === "pure-dark"
                              ? "#fafafa"
                              : "#10b981"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[11px] text-gray-400 dark:text-gray-500">
            Green = within target · Amber = above target · Dashed line = daily
            target. Click a bar to inspect that day. Missing days are not
            counted as zero.
          </p>
        </div>
      </div>

      {/* Analysis */}
      <div className="ds-card p-5">
        <h2 className="text-sm font-bold text-gray-900 dark:text-white">
          Analysis (recorded days only)
        </h2>
        {stats.recordedDays === 0 ? (
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Not enough recorded days yet — record at least one day to calculate
            your average.
          </p>
        ) : (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
            {[
              ["Average", formatMinutes(stats.averageMinutes ?? 0)],
              ["Total recorded", formatMinutes(stats.totalMinutes)],
              [
                "Highest day",
                stats.highest
                  ? `${formatMinutes(stats.highest.totalMinutes)} · ${formatDateOnly(stats.highest.date)}`
                  : "—",
              ],
              [
                "Lowest day",
                stats.lowest
                  ? `${formatMinutes(stats.lowest.totalMinutes)} · ${formatDateOnly(stats.lowest.date)}`
                  : "—",
              ],
              ["Days above target", String(stats.aboveTargetDays)],
              ["Days within target", String(stats.withinTargetDays)],
            ].map(([k, v]) => (
              <div
                key={k}
                className="rounded-xl bg-gray-50 px-3 py-2.5 dark:bg-white/5"
              >
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  {k}
                </dt>
                <dd className="mt-0.5 font-bold text-gray-900 dark:text-white">
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {existing?.note && (
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Selected day note ({existing.mainCategory}): “{existing.note}”
          </p>
        )}
      </div>
    </div>
  );
};

const ScreenTimePage: React.FC = () => {
  const { user } = useAuth();
  const isDemo = user?.isDemo === true || user?.role === "demo";
  const { data: sessions = [], isPending, isError, refetch } =
    useScreenTimeSessions(!isDemo);
  const createMutation = useCreateScreenTimeSession();

  const [duration, setDuration] = useState<ScreenTimeDuration>(15);
  const [targetHours, setTargetHours] = useState("4");
  const [targetMinutes, setTargetMinutes] = useState("0");
  const [showStart, setShowStart] = useState(false);
  const [viewedId, setViewedId] = useState<string | null>(null);

  const activeSession = useMemo(
    () =>
      sessions.find((s) => s.status === "active") ??
      sessions.find((s) => s.status !== "completed"),
    [sessions],
  );
  const viewed =
    sessions.find((s) => s._id === viewedId) ?? activeSession ?? sessions[0];

  const noActive = !sessions.some((s) => s.status === "active");

  const handleStart = async () => {
    const mins =
      Number(targetHours || 0) * 60 + Number(targetMinutes || 0);
    if (!Number.isInteger(mins) || mins < 1 || mins > 24 * 60) {
      toast.error("Daily target must be between 1 minute and 24 hours.");
      return;
    }
    try {
      const session = await createMutation.mutateAsync({
        durationDays: duration,
        dailyTargetMinutes: mins,
      });
      setViewedId(session._id);
      setShowStart(false);
      toast.success("Tracking session started");
    } catch (error) {
      toastApiError(error, "Could not start the session");
    }
  };

  if (isDemo) {
    return (
      <div className="h-full overflow-y-auto p-4 md:p-8">
        <div className="mx-auto max-w-3xl">
          <div className="ds-card p-8 text-center">
            <Icon
              icon="mdi:cellphone-off"
              className="mx-auto text-4xl text-neutral-500"
            />
            <h1 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">
              Screen Time Tracker is not available in Demo Mode
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500 dark:text-gray-400">
              This action is not available in Demo Mode. Create your own
              account to unlock this feature.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const showStartForm = showStart || sessions.length === 0;

  return (
    <div className="h-full overflow-y-auto ds-scroll p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="ds-page-title">Screen Time Tracker</h1>
            <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-gray-400">
              Manually log your daily phone screen time, compare it with your
              target, and spot where your time goes.
            </p>
          </div>
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowStart((v) => !v)}
              className="ds-btn-ghost text-sm"
            >
              <Icon icon="mdi:plus" /> New session
            </button>
          )}
        </div>

        {isPending ? (
          <p className="flex items-center justify-center gap-2 py-16 text-sm text-gray-400">
            <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
            screen time…
          </p>
        ) : isError ? (
          <div className="ds-card p-8 text-center">
            <p className="text-sm text-neutral-500">
              Could not load your screen time sessions.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="ds-btn-primary mt-3 text-sm"
            >
              Try again
            </button>
          </div>
        ) : showStartForm ? (
          <div className="ds-card mx-auto max-w-xl p-6">
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              Start a tracking session
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Choose how many days to track and your daily screen-time target.
              Previous sessions are kept in your history.
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Tracking duration">
              {SCREEN_TIME_DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={duration === d}
                  onClick={() => setDuration(d)}
                  className={`min-h-11 rounded-xl border px-2 py-2.5 text-sm font-bold transition active:scale-[0.97] ${
                    duration === d
                      ? "border-primary_one bg-primary_one text-[color:var(--primary-contrast)] shadow-sm"
                      : "border-gray-200 text-gray-700 hover:border-primary_one/50 dark:border-white/10 dark:text-gray-200"
                  }`}
                >
                  {d} Days
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Daily target — hours
                <input
                  type="number"
                  min={0}
                  max={24}
                  inputMode="numeric"
                  value={targetHours}
                  onChange={(e) => setTargetHours(e.target.value)}
                  aria-label="Daily target hours"
                  className="ds-input mt-1 w-full"
                />
              </label>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                Minutes
                <input
                  type="number"
                  min={0}
                  max={59}
                  inputMode="numeric"
                  value={targetMinutes}
                  onChange={(e) => setTargetMinutes(e.target.value)}
                  aria-label="Daily target minutes"
                  className="ds-input mt-1 w-full"
                />
              </label>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={createMutation.isPending}
              onClick={() => void handleStart()}
              className="ds-btn-primary mt-5 w-full justify-center disabled:opacity-50"
            >
              <Icon
                icon={
                  createMutation.isPending
                    ? "mdi:loading"
                    : "mdi:play-circle-outline"
                }
                className={createMutation.isPending ? "animate-spin" : ""}
              />
              Start {duration}-day tracking
            </motion.button>
          </div>
        ) : viewed ? (
          <SessionDetail key={viewed._id} session={viewed} />
        ) : null}

        {/* History */}
        {sessions.length > 0 && (
          <div className="ds-card p-5">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">
              Session history
            </h2>
            <div className="mt-3 space-y-2">
              {sessions.map((s) => {
                const st = computeScreenTimeStats(s);
                const selected = viewed?._id === s._id && !showStartForm;
                return (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => {
                      setViewedId(s._id);
                      setShowStart(false);
                    }}
                    aria-pressed={selected}
                    className={`flex w-full flex-wrap items-center gap-2 rounded-xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                      selected
                        ? "border-primary_one bg-primary_one/10"
                        : "border-gray-200 hover:border-primary_one/40 dark:border-white/10"
                    }`}
                  >
                    <Icon
                      icon="mdi:cellphone-clock"
                      className="text-lg text-primary_one"
                    />
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {s.durationDays} days
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDateOnly(s.startDate)} — {formatDateOnly(s.endDate)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${
                        s.status === "completed"
                          ? "bg-slate-500/10 text-slate-600 ring-slate-500/25 dark:text-slate-300"
                          : "bg-neutral-500/10 text-neutral-600 ring-neutral-500/25 dark:text-neutral-400"
                      }`}
                    >
                      {s.status === "completed" ? "Completed" : "Active"}
                    </span>
                    <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
                      {st.recordedDays}/{s.durationDays} recorded · Avg{" "}
                      {st.averageMinutes === null
                        ? "—"
                        : formatMinutes(st.averageMinutes)}{" "}
                      · Target {formatMinutes(s.dailyTargetMinutes)}
                      {noActive && s.status === "completed" ? "" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ScreenTimePage;
