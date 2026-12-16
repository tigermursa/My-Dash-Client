import { useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import useAuth from "../hooks/useAuth";
import { toastApiError } from "../utils/apiError";
import { formatDateOnly, getAppTodayISO } from "../utils/dateUtils";
import { shiftDateString } from "../types/SalahTypes";
import { formatMinutes } from "../types/ScreenTimeTypes";
import { formatSignedTaka, formatTaka } from "../types/BankTypes";
import { taskAPI } from "../lib/planApi";
import {
  mondayOfISO,
  useSaveWeeklyReview,
  useWeeklyReview,
} from "../lib/weeklyReviewApi";

const SectionCard: React.FC<{
  title: string;
  icon: string;
  children: React.ReactNode;
}> = ({ title, icon, children }) => (
  <section className="ds-card p-5">
    <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
      <Icon icon={icon} className="text-lg text-primary_one" />
      {title}
    </h2>
    <div className="mt-3">{children}</div>
  </section>
);

const Stat: React.FC<{ label: string; value: string; hint?: string }> = ({
  label,
  value,
  hint,
}) => (
  <div className="rounded-xl bg-gray-50 px-3 py-2.5 dark:bg-white/5">
    <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
      {label}
    </p>
    <p className="mt-0.5 text-lg font-bold tabular-nums text-gray-900 dark:text-white">
      {value}
    </p>
    {hint && <p className="text-[11px] text-gray-400 dark:text-gray-500">{hint}</p>}
  </div>
);

const EmptyNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-500 dark:bg-white/5 dark:text-gray-400">
    {children}
  </p>
);

const WeeklyReviewPage: React.FC = () => {
  const { user } = useAuth();
  const userId = user?._id as string | undefined;
  const isDemo = user?.isDemo === true || user?.role === "demo";

  const thisMonday = useMemo(() => mondayOfISO(getAppTodayISO()), []);
  const [weekStart, setWeekStart] = useState(thisMonday);

  const { data, isPending, isError, error, refetch } = useWeeklyReview(
    weekStart,
    !isDemo,
  );
  const saveMutation = useSaveWeeklyReview();

  const [accomplished, setAccomplished] = useState("");
  const [improve, setImprove] = useState("");
  const [focusNext, setFocusNext] = useState("");
  const [goalIds, setGoalIds] = useState<string[]>([]);
  const [newGoalText, setNewGoalText] = useState("");
  const [creatingGoal, setCreatingGoal] = useState(false);

  // Sync form state when switching weeks / after load.
  useEffect(() => {
    if (!data) return;
    setAccomplished(data.review?.accomplished ?? "");
    setImprove(data.review?.improve ?? "");
    setFocusNext(data.review?.focusNext ?? "");
    setGoalIds(data.review?.goalTaskIds ?? []);
  }, [data?.weekStart, data?.review]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = data?.summary;
  const isCurrentWeek = weekStart === thisMonday;

  const toggleGoal = (id: string) => {
    setGoalIds((prev) => {
      if (prev.includes(id)) return prev.filter((g) => g !== id);
      if (prev.length >= 3) {
        toast.error("You can select up to 3 goals for next week.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSave = async () => {
    try {
      await saveMutation.mutateAsync({
        weekStart,
        input: {
          accomplished: accomplished.trim(),
          improve: improve.trim(),
          focusNext: focusNext.trim(),
          goalTaskIds: goalIds,
        },
      });
      toast.success("Weekly review saved");
    } catch (err) {
      toastApiError(err, "Could not save the review");
    }
  };

  const handleCreateGoal = async () => {
    if (!userId || !newGoalText.trim()) return;
    setCreatingGoal(true);
    try {
      const created = await taskAPI.createTask({
        userID: userId,
        task: {
          title: "week",
          text: newGoalText.trim(),
          description: "",
          important: true,
          isCompleted: false,
          createdAt: getAppTodayISO(),
        } as never,
      });
      setNewGoalText("");
      toast.success("Weekly goal added to your Week plan");
      if (created?.id && goalIds.length < 3) {
        setGoalIds((prev) => [...prev, created.id]);
      }
      void refetch();
    } catch (err) {
      toastApiError(err, "Could not create the goal task");
    } finally {
      setCreatingGoal(false);
    }
  };

  if (isDemo) {
    return (
      <div className="ds-page">
        <div className="ds-card mx-auto max-w-3xl p-8 text-center">
          <Icon icon="mdi:calendar-remove" className="mx-auto text-4xl text-neutral-500" />
          <h1 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">
            Weekly Review is not available in Demo Mode
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-500 dark:text-gray-400">
            This action is not available in Demo Mode. Create your own
            account to unlock this feature. Personal reflections must never
            be stored on the shared demo account.
          </p>
        </div>
      </div>
    );
  }

  const inputCls = "ds-input mt-1 w-full resize-none";

  return (
    <div className="ds-page space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="ds-page-title">Weekly Review</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {data
              ? `${formatDateOnly(data.weekStart)} — ${formatDateOnly(data.weekEnd)} (Mon–Sun)`
              : "Loading week…"}{" "}
            · Asia/Dhaka
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => setWeekStart((w) => shiftDateString(w, -7))}
            className="ds-btn-ghost min-h-11 px-3"
          >
            <Icon icon="mdi:chevron-left" className="text-xl" />
          </button>
          {!isCurrentWeek && (
            <button
              type="button"
              onClick={() => setWeekStart(thisMonday)}
              className="ds-btn-primary text-sm"
            >
              This week
            </button>
          )}
          <button
            type="button"
            aria-label="Next week"
            disabled={isCurrentWeek}
            onClick={() => setWeekStart((w) => shiftDateString(w, 7))}
            className="ds-btn-ghost min-h-11 px-3 disabled:opacity-40"
          >
            <Icon icon="mdi:chevron-right" className="text-xl" />
          </button>
        </div>
      </div>

      {isPending ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-gray-400">
          <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
          your week…
        </p>
      ) : isError ? (
        <div className="ds-card p-8 text-center">
          <p className="text-sm text-neutral-500">
            {(error as Error)?.message || "Could not load this week."}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="ds-btn-primary mt-3 text-sm"
          >
            Try again
          </button>
        </div>
      ) : summary ? (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Productivity */}
            <SectionCard title="Productivity" icon="mdi:clipboard-check-outline">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Stat label="Tasks created" value={String(summary.productivity.createdInWeek)} />
                <Stat label="Completed" value={String(summary.productivity.completedInWeek)} />
                <Stat label="Pending from week" value={String(summary.productivity.pendingFromWeek)} />
                <Stat
                  label="Completion"
                  value={
                    summary.productivity.completionRatePercent === null
                      ? "—"
                      : `${summary.productivity.completionRatePercent}%`
                  }
                  hint="completed ÷ created this week"
                />
                <Stat label="Overdue" value="Not tracked" hint="tasks have no due dates" />
              </div>
              {summary.productivity.completionDataIncomplete && (
                <p className="mt-2 flex items-start gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                  <Icon icon="mdi:information-outline" className="mt-0.5 shrink-0" />
                  Some older completed tasks predate completion-date tracking,
                  so this week’s completion count may be incomplete. Old
                  dates are never invented.
                </p>
              )}
              {summary.productivity.createdInWeek === 0 && (
                <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">
                  No tasks were created in this week, so no completion rate
                  can be calculated.
                </p>
              )}
            </SectionCard>

            {/* Financial */}
            <SectionCard title="Financial Overview" icon="mdi:wallet-outline">
              <EmptyNote>
                <span className="font-semibold">Not Available / Not Tracked Yet.</span>{" "}
                {summary.financial.reason}
              </EmptyNote>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Bank deposits" value={formatTaka(summary.financial.bankActivity.depositsMinor)} />
                <Stat label="Bank withdrawals" value={formatTaka(summary.financial.bankActivity.withdrawalsMinor)} />
                <Stat label="Net movement" value={formatSignedTaka(summary.financial.bankActivity.netMinor)} />
                <Stat label="Bank entries" value={String(summary.financial.bankActivity.transactionCount)} />
              </div>
              <p className="mt-2 text-[11px] text-gray-400 dark:text-gray-500">
                Bank deposits/withdrawals are account movements only — not
                income or expenses.
              </p>
            </SectionCard>

            {/* Personal development */}
            <SectionCard title="Personal Development" icon="mdi:school-outline">
              {summary.skills.completedThisWeek.length > 0 ? (
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  <span className="font-semibold">Completed this week:</span>{" "}
                  {summary.skills.completedThisWeek.join(", ")}
                </p>
              ) : (
                <EmptyNote>No learning goals were marked completed this week.</EmptyNote>
              )}
              <p className="mt-3 text-sm font-semibold text-gray-700 dark:text-gray-200">
                Currently learning ({summary.skills.currentlyLearning.length})
              </p>
              {summary.skills.currentlyLearning.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {summary.skills.currentlyLearning.map((s) => (
                    <span key={s.skillName} className="ds-chip">
                      <Icon icon="mdi:book-open-outline" className="text-primary_one" />
                      {s.skillName}
                      {s.level ? ` · ${s.level}` : ""}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-gray-400">Nothing is currently marked as learning.</p>
              )}
              {summary.skills.upcomingDeadlines.length > 0 && (
                <>
                  <p className="mt-3 text-sm font-semibold text-gray-700 dark:text-gray-200">
                    Upcoming deadlines (next 30 days after this week)
                  </p>
                  <ul className="mt-1 space-y-1 text-sm text-gray-600 dark:text-gray-300">
                    {summary.skills.upcomingDeadlines.map((d) => (
                      <li key={`${d.skillName}-${d.targetDate}`} className="flex items-center gap-2">
                        <Icon icon="mdi:calendar-clock" className="text-neutral-500" />
                        {d.skillName} — {formatDateOnly(d.targetDate)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </SectionCard>

            {/* Wellness */}
            <SectionCard title="Wellness" icon="mdi:heart-pulse">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                    <Icon icon="mdi:cellphone-check" className="align-[-2px] text-primary_one" />{" "}
                    Screen time
                  </p>
                  {summary.wellness.screenTime.recordedDays > 0 ? (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Stat
                        label="Daily average"
                        value={formatMinutes(summary.wellness.screenTime.averageMinutes ?? 0)}
                        hint="recorded days only"
                      />
                      <Stat
                        label="Recorded days"
                        value={`${summary.wellness.screenTime.recordedDays} / 7`}
                      />
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-gray-400">No screen-time records this week yet.</p>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                    <Icon icon="mdi:mosque" className="align-[-2px] text-primary_one" /> Salah
                  </p>
                  {!summary.wellness.salah.enabled ? (
                    <p className="mt-2 text-xs text-gray-400">
                      Salah Tracker is turned off in Settings.
                    </p>
                  ) : !summary.wellness.salah.hasRecords ? (
                    <p className="mt-2 text-xs text-gray-400">No records available for this week.</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <Stat label="Prayed" value={String(summary.wellness.salah.prayed)} />
                      <Stat label="Missed" value={String(summary.wellness.salah.missed)} />
                      <Stat
                        label="Of marked"
                        value={
                          summary.wellness.salah.completionPercent === null
                            ? "—"
                            : `${summary.wellness.salah.completionPercent}%`
                        }
                        hint="unmarked excluded"
                      />
                    </div>
                  )}
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Reflection */}
          <SectionCard title="Weekly Reflection" icon="mdi:notebook-outline">
            <div className="space-y-3">
              {(
                [
                  ["What did I accomplish this week?", accomplished, setAccomplished],
                  ["What could I improve?", improve, setImprove],
                  ["What should I focus on next week?", focusNext, setFocusNext],
                ] as const
              ).map(([label, value, setter]) => (
                <label
                  key={label}
                  className="block text-xs font-semibold text-gray-600 dark:text-gray-300"
                >
                  {label}
                  <textarea
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                    rows={3}
                    maxLength={2000}
                    className={inputCls}
                  />
                </label>
              ))}
            </div>
          </SectionCard>

          {/* Next-week goals */}
          <SectionCard title="Next Week Goals (up to 3)" icon="mdi:target">
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Selected from your existing Todo/Week tasks — nothing is
              duplicated. Completed goals stay linked to their task.
            </p>
            <div className="mt-3 space-y-1.5">
              {(data?.goalCandidates ?? []).length === 0 ? (
                <EmptyNote>No Todo/Week tasks yet — create one below.</EmptyNote>
              ) : (
                (data?.goalCandidates ?? []).map((g) => {
                  const checked = goalIds.includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                        checked
                          ? "border-primary_one bg-primary_one/10"
                          : "border-gray-200 hover:border-primary_one/40 dark:border-white/10"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGoal(g.id)}
                        className="h-5 w-5 shrink-0 accent-primary_one"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">
                          {g.text}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {g.period === "week" ? "Week plan" : "Daily Todo"}
                          {g.important ? " · ★ important" : ""}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${
                          g.isCompleted
                            ? "bg-neutral-500/10 text-neutral-600 ring-neutral-500/25 dark:text-neutral-400"
                            : "bg-neutral-500/10 text-neutral-600 ring-neutral-500/25 dark:text-neutral-400"
                        }`}
                      >
                        {g.isCompleted ? "Completed" : "Pending"}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            {(data.review?.goalSnapshots ?? [])
              .filter(
                (g) =>
                  !(data.goalCandidates ?? []).some((c) => c.id === g.taskId),
              )
              .map((g) => (
                <p
                  key={g.taskId}
                  className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-500 dark:border-white/15 dark:text-gray-400"
                >
                  <Icon icon="mdi:check-circle-outline" className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{g.text}</span>
                  <span className="shrink-0 text-[11px] font-semibold">
                    {g.isCompleted ? "Completed · archived" : "Selected goal · archived"}
                  </span>
                </p>
              ))}
            <div className="mt-3 flex gap-2">
              <input
                value={newGoalText}
                onChange={(e) => setNewGoalText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleCreateGoal();
                }}
                placeholder="New weekly goal…"
                aria-label="New weekly goal"
                className="ds-input flex-1"
              />
              <button
                type="button"
                disabled={creatingGoal || !newGoalText.trim()}
                onClick={() => void handleCreateGoal()}
                className="ds-btn-ghost shrink-0 text-sm disabled:opacity-50"
              >
                <Icon icon="mdi:plus" /> Add to Week plan
              </button>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={saveMutation.isPending}
              onClick={() => void handleSave()}
              className="ds-btn-primary mt-5 w-full justify-center disabled:opacity-50 sm:w-auto"
            >
              <Icon
                icon={saveMutation.isPending ? "mdi:loading" : "mdi:content-save-outline"}
                className={saveMutation.isPending ? "animate-spin" : ""}
              />
              Save reflection & goals
            </motion.button>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-gray-400 dark:text-gray-500">
              <Icon icon="mdi:lock-outline" />
              Private to your account — saved on the server, never shared.
            </p>
          </SectionCard>
        </>
      ) : null}
    </div>
  );
};

export default WeeklyReviewPage;
