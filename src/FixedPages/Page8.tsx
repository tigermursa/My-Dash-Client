import { resolveErrorMessage } from "../utils/apiError";
import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@iconify/react";
import {
  JobApplication,
  ApplicationStatus,
  APPLICATION_STATUSES,
  getStatusLabel,
} from "../types/JobsTypes";
import { fetchJobs, createJob, updateJob, deleteJob } from "../lib/jobsApi";
import useAuth from "../hooks/useAuth";
import { fadeIn, staggerContainer } from "../utils/motions";
import JobInfoCard, {
  getStatusColor,
  formatAppliedDate,
} from "../components/JobTracker/JobInfoCard";
import JobForm from "../components/JobTracker/JobForm";
import ConfirmModal from "../components/Ui/ConfirmModal";
import { toast } from "react-toastify";
import { CardsSkeleton } from "../components/Ui/Loader/Skeletons";

type StatusFilter = ApplicationStatus | "all";
type SortKey = "newest" | "oldest" | "company" | "interest";

const errorMessage = (err: unknown, fallback: string) =>
  resolveErrorMessage(err, fallback);

const JobTracker: React.FC = () => {
  const { user } = useAuth();
  const userId = user?._id as string;

  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [pendingDelete, setPendingDelete] = useState<JobApplication | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [viewingJob, setViewingJob] = useState<JobApplication | null>(null);

  const loadApplications = async () => {
    try {
      setLoading(true);
      const jobs = await fetchJobs(userId);
      setApplications(jobs);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("Failed to load applications. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) loadApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const stats = useMemo(
    () => [
      {
        label: "Total Applications",
        value: applications.length,
        icon: "mdi:briefcase-outline",
        filter: "all" as StatusFilter,
      },
      {
        label: "Applied",
        value: applications.filter((a) => a.status === "pending").length,
        icon: "mdi:send-outline",
        filter: "pending" as StatusFilter,
      },
      {
        label: "Interview",
        value: applications.filter((a) => a.status === "interview").length,
        icon: "mdi:account-tie-outline",
        filter: "interview" as StatusFilter,
      },
      {
        label: "Offer / Selected",
        value: applications.filter((a) => a.status === "offer").length,
        icon: "mdi:trophy-outline",
        filter: "offer" as StatusFilter,
      },
      {
        label: "Rejected",
        value: applications.filter((a) => a.status === "rejected").length,
        icon: "mdi:close-circle-outline",
        filter: "rejected" as StatusFilter,
      },
    ],
    [applications],
  );

  const visibleApplications = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = applications.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (!q) return true;
      return [a.company, a.position, a.location, a.skills, a.source]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
    const byDate = (a: JobApplication, b: JobApplication) =>
      String(b.appliedDate ?? "").localeCompare(String(a.appliedDate ?? ""));
    switch (sortKey) {
      case "oldest":
        return [...filtered].sort((a, b) => -byDate(a, b));
      case "company":
        return [...filtered].sort((a, b) =>
          a.company.localeCompare(b.company),
        );
      case "interest":
        return [...filtered].sort(
          (a, b) => (b.interest ?? 0) - (a.interest ?? 0) || byDate(a, b),
        );
      default:
        return [...filtered].sort(byDate);
    }
  }, [applications, search, statusFilter, sortKey]);

  const handleFormSubmit = async (data: JobApplication) => {
    try {
      const payload = { ...data, userId };

      if (editingJob) {
        await updateJob(editingJob._id!, payload);
        toast.success("Application updated successfully!");
      } else {
        await createJob(payload);
        toast.success("Application created successfully!");
      }

      await loadApplications();
      setIsModalOpen(false);
      setEditingJob(null);
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to save application."));
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete?._id) return;
    try {
      setDeleting(true);
      await deleteJob(userId, pendingDelete._id);
      setPendingDelete(null);
      await loadApplications();
      toast.success("Application deleted successfully!");
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to delete application."));
    } finally {
      setDeleting(false);
    }
  };

  const handleStatusChange = async (
    job: JobApplication,
    status: ApplicationStatus,
  ) => {
    const previous = applications;
    setApplications((prev) =>
      prev.map((a) => (a._id === job._id ? { ...a, status } : a)),
    );
    try {
      const rest = { ...job };
      delete rest._id;
      await updateJob(job._id!, { ...rest, userId, status });
      toast.success(`Status updated to ${getStatusLabel(status)}`);
    } catch (err) {
      console.error(err);
      setApplications(previous);
      toast.error(errorMessage(err, "Failed to update status."));
    }
  };

  const detailRows: [string, string | undefined][] = viewingJob
    ? [
        ["Company", viewingJob.company],
        ["Position", viewingJob.position],
        ["Location", viewingJob.location],
        ["Type", viewingJob.type],
        ["Source", viewingJob.source],
        ["Applied Date", formatAppliedDate(viewingJob.appliedDate)],
        ["Salary", viewingJob.salary],
        ["Interest", viewingJob.interest ? `${viewingJob.interest} / 5` : undefined],
        ["Easy Apply", viewingJob.easyApply ? "Yes" : "No"],
        ["Skills", viewingJob.skills],
      ]
    : [];

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={staggerContainer(0.08, 0.15)}
      className="p-4 md:p-8 dark:bg-gray-900 min-h-full mt-20 md:mt-10 lg:mt-0"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          variants={fadeIn("down", 0.15)}
          className="flex flex-wrap justify-between items-center gap-3 mb-6"
        >
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-primary_one to-primary_one bg-clip-text text-transparent">
            <Icon icon="mdi:briefcase" className="inline mr-2 text-primary_one" />
            Job Application Tracker
          </h1>
          <motion.button
            variants={fadeIn("left", 0.3)}
            onClick={() => {
              setEditingJob(null);
              setIsModalOpen(true);
            }}
            className="bg-primary_one hover:opacity-90 text-[color:var(--primary-contrast)] px-4 py-2 rounded-lg transition-all flex items-center gap-2"
          >
            <Icon icon="mdi:plus" className="text-xl" />
            Add Application
          </motion.button>
        </motion.div>

        {loading ? (
          <CardsSkeleton count={6} />
        ) : error ? (
          <div className="bg-neutral-100 dark:bg-neutral-900/30 text-neutral-700 dark:text-neutral-300 p-4 rounded-xl mb-4 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              onClick={loadApplications}
              className="shrink-0 px-3 py-1.5 bg-neutral-500 text-white rounded-lg text-sm"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Summary cards (click to filter) */}
            <motion.div
              variants={fadeIn("up", 0.2)}
              className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 mb-5"
            >
              {stats.map((stat) => (
                <button
                  key={stat.label}
                  onClick={() => setStatusFilter(stat.filter)}
                  className={`text-left rounded-2xl border p-4 flex items-center gap-3 shadow-sm transition-all ${
                    statusFilter === stat.filter
                      ? "border-primary_one bg-primary_one/5 dark:bg-primary_one/10 ring-1 ring-primary_one/40"
                      : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 hover:border-primary_one/50"
                  }`}
                >
                  <span className="shrink-0 w-10 h-10 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center">
                    <Icon icon={stat.icon} className="text-xl" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xl font-bold dark:text-gray-100 leading-tight">
                      {stat.value}
                    </span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
                      {stat.label}
                    </span>
                  </span>
                </button>
              ))}
            </motion.div>

            {/* Search / filter / sort */}
            <motion.div
              variants={fadeIn("up", 0.25)}
              className="flex flex-col lg:flex-row gap-3 lg:items-center mb-5"
            >
              <div className="relative flex-1">
                <Icon
                  icon="mdi:magnify"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by company, position, location or skill…"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:border-primary_one"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {APPLICATION_STATUSES.map((s) => (
                  <button
                    key={s.value}
                    onClick={() => setStatusFilter(s.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                      statusFilter === s.value
                        ? "bg-primary_one text-[color:var(--primary-contrast)] shadow"
                        : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-primary_one/60"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sort applications"
                className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-200 outline-none focus:border-primary_one cursor-pointer"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="company">Company A–Z</option>
                <option value="interest">Highest interest</option>
              </select>
            </motion.div>

            {/* List */}
            {applications.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500">
                <Icon icon="mdi:briefcase-outline" className="text-5xl mb-3 text-primary_one/50" />
                <p className="font-medium dark:text-gray-300">
                  No job applications yet
                </p>
                <p className="text-sm mt-1">
                  Click “Add Application” to track your first application.
                </p>
              </div>
            ) : visibleApplications.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500">
                <Icon icon="mdi:magnify" className="text-5xl mb-3 text-primary_one/50" />
                <p className="font-medium dark:text-gray-300">
                  No applications match your search
                </p>
                <button
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                  className="mt-3 text-sm text-primary_one font-medium hover:underline"
                >
                  Clear search & filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                <AnimatePresence>
                  {visibleApplications.map((app) => (
                    <JobInfoCard
                      key={app._id}
                      job={app}
                      onEdit={(job) => {
                        setEditingJob(job);
                        setIsModalOpen(true);
                      }}
                      onDelete={() => setPendingDelete(app)}
                      onView={setViewingJob}
                      onStatusChange={handleStatusChange}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </>
        )}

        {/* Details modal */}
        <AnimatePresence>
          {viewingJob && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setViewingJob(null)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold dark:text-gray-100">
                      {viewingJob.company}
                    </h3>
                    <p className="text-gray-500 dark:text-gray-400">
                      {viewingJob.position}
                    </p>
                  </div>
                  <button
                    onClick={() => setViewingJob(null)}
                    aria-label="Close details"
                    className="text-gray-400 hover:text-primary_one transition-colors"
                  >
                    <Icon icon="mdi:close" className="text-2xl" />
                  </button>
                </div>
                <span
                  className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full mb-4 ${getStatusColor(viewingJob.status)}`}
                >
                  {getStatusLabel(viewingJob.status)}
                </span>
                <dl className="space-y-2 text-sm">
                  {detailRows
                    .filter(([, v]) => v !== undefined && v !== "")
                    .map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4">
                        <dt className="text-gray-400 shrink-0">{label}</dt>
                        <dd className="dark:text-gray-200 font-medium text-right break-words">
                          {value}
                        </dd>
                      </div>
                    ))}
                </dl>
                <div className="flex justify-end gap-2 mt-6">
                  <button
                    onClick={() => setViewingJob(null)}
                    className="px-4 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      setEditingJob(viewingJob);
                      setViewingJob(null);
                      setIsModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-primary_one hover:opacity-90 text-[color:var(--primary-contrast)] font-medium transition-opacity flex items-center gap-1.5"
                  >
                    <Icon icon="mdi:pencil" /> Edit
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Delete confirmation */}
        <AnimatePresence>
          {pendingDelete && (
            <ConfirmModal
              title="Delete application?"
              message={`${pendingDelete.company} — ${pendingDelete.position} will be permanently removed.`}
              confirmLabel="Delete"
              busy={deleting}
              onCancel={() => setPendingDelete(null)}
              onConfirm={handleDelete}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isModalOpen && (
            <JobForm
              onSubmit={handleFormSubmit}
              onCancel={() => {
                setIsModalOpen(false);
                setEditingJob(null);
              }}
              defaultValues={
                editingJob || {
                  status: "pending",
                  type: "remote",
                  source: "LinkedIn",
                  interest: 3,
                  appliedDate: (() => {
                    const now = new Date();
                    const pad = (n: number) => String(n).padStart(2, "0");
                    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                  })(),
                }
              }
              isEditing={Boolean(editingJob)}
            />
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default JobTracker;
