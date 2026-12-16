import { toastApiError } from "../utils/apiError";
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";

import {
  useGetAllExperiences,
  useCreateExperience,
  useUpdateExperience,
  useDeleteExperience,
} from "../lib/experienceApi";
import useAuth from "../hooks/useAuth";
import ExperienceForm from "../components/Experience/ExperienceForm";
import type { Experience, CreateExperience } from "../types/ExperienceType";
import ExperienceCard from "../components/Experience/ExperienceCard";
import {
  formatDateOnly,
  formatDurationParts,
  getDurationParts,
  getExperienceStatus,
  getReferenceDate,
  getTotalProfessionalExperience,
  type ExperienceStatus,
} from "../utils/dateUtils";

type StatusFilter = "all" | ExperienceStatus;

const FILTERS: { value: StatusFilter; label: string; icon: string }[] = [
  { value: "all", label: "All", icon: "mdi:format-list-bulleted" },
  { value: "ongoing", label: "Ongoing", icon: "mdi:play-circle-outline" },
  { value: "upcoming", label: "Upcoming", icon: "mdi:calendar-clock" },
  { value: "past", label: "Completed", icon: "mdi:check-circle-outline" },
];

const EMPTY_FORM: Experience = {
  userId: "",
  companyName: "",
  position: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
};

const Experience: React.FC = () => {
  const { user } = useAuth();
  const userId = user?._id as string;

  // Setup react-hook-form with default values.
  const { control, handleSubmit, reset, watch } = useForm<Experience>({
    defaultValues: EMPTY_FORM,
  });

  // Fetch experiences via React Query.
  const { data, isPending, isError, refetch } = useGetAllExperiences(userId);
  const experiences: Experience[] = data?.experiences ?? [];

  // API mutations
  const createMutation = useCreateExperience();
  const updateMutation = useUpdateExperience();
  const deleteMutation = useDeleteExperience();

  // Local state for selected experience (for editing) and modal visibility.
  const [selectedExperience, setSelectedExperience] =
    useState<Experience | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const isCurrent = watch("isCurrent");

  // ---- Overview statistics (always derived from real data) ----
  const stats = useMemo(() => {
    let ongoing = 0;
    let upcoming = 0;
    let past = 0;

    experiences.forEach((exp) => {
      const status = getExperienceStatus(exp);
      if (status === "ongoing") ongoing += 1;
      else if (status === "upcoming") upcoming += 1;
      else past += 1;
    });

    // Total professional experience: overlapping periods are merged so
    // concurrent jobs are never double-counted; current roles run to today.
    const totalExperience = getTotalProfessionalExperience(
      experiences.map((e) => ({
        startDate: e.startDate,
        endDate: e.endDate,
        isCurrent: e.isCurrent,
      })),
    );
    const currentExperience =
      experiences.find((e) => e.isCurrent && getExperienceStatus(e) === "ongoing") ??
      experiences.find((e) => getExperienceStatus(e) === "ongoing");

    return {
      total: experiences.length,
      ongoing,
      upcoming,
      past,
      totalDays: totalExperience.totalDays,
      totalExperience,
      currentExperience,
    };
  }, [experiences]);

  // ---- Filtering + sorting (newest experience first) ----
  const visibleExperiences = useMemo(() => {
    const query = search.trim().toLowerCase();
    return experiences
      .filter((exp) => {
        const matchesStatus =
          statusFilter === "all" ||
          getExperienceStatus(exp) === statusFilter;
        const matchesSearch =
          !query ||
          exp.companyName.toLowerCase().includes(query) ||
          exp.position.toLowerCase().includes(query);
        return matchesStatus && matchesSearch;
      })
      .sort((a, b) => {
        // Currently-working roles first, then newest start date first.
        const rank = (e: Experience) =>
          e.isCurrent && getExperienceStatus(e) === "ongoing"
            ? 0
            : getExperienceStatus(e) === "ongoing"
              ? 1
              : 2;
        if (rank(a) !== rank(b)) return rank(a) - rank(b);
        return a.startDate < b.startDate ? 1 : a.startDate > b.startDate ? -1 : 0;
      });
  }, [experiences, search, statusFilter]);

  // Opens the modal and pre-fills the form if editing.
  const openModal = (experience?: Experience) => {
    if (experience) {
      setSelectedExperience(experience);
      reset(experience);
    } else {
      setSelectedExperience(null);
      reset({ ...EMPTY_FORM, userId });
    }
    setShowModal(true);
  };

  // Handles form submission for create/update.
  const onSubmit = async (form: Experience) => {
    const payload: CreateExperience = {
      userId: form.userId || userId,
      companyName: form.companyName.trim(),
      position: form.position.trim(),
      startDate: form.startDate,
      endDate: form.isCurrent ? "" : form.endDate,
      isCurrent: form.isCurrent,
    };

    try {
      if (selectedExperience) {
        await updateMutation.mutateAsync({
          id: selectedExperience._id!,
          data: payload,
        });
        toast.success("Experience updated");
      } else {
        await createMutation.mutateAsync(payload);
        toast.success("Experience added");
      }
      setShowModal(false);
      refetch();
    } catch (error) {
      console.error("Error saving experience:", error);
      toastApiError(error, "Could not save the experience");
    }
  };

  // Handles deletion of an experience.
  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync({ id, userId });
      toast.success("Experience deleted");
      refetch();
    } catch (error) {
      console.error("Error deleting experience:", error);
      toastApiError(error, "Could not delete the experience");
    }
  };

  const statCards: {
    key: string;
    label: string;
    value: string | number;
    icon: string;
    tone: string;
  }[] = [
    {
      key: "total",
      label: "Total Experiences",
      value: stats.total,
      icon: "mdi:briefcase-outline",
      tone: "bg-primary_one/10 text-primary_one ring-primary_one/20",
    },
    {
      key: "past",
      label: "Completed",
      value: stats.past,
      icon: "mdi:check-circle-outline",
      tone: "bg-slate-500/10 text-slate-600 dark:text-slate-400 ring-slate-500/20",
    },
    {
      key: "ongoing",
      label: "Ongoing",
      value: stats.ongoing,
      icon: "mdi:play-circle-outline",
      tone: "bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-neutral-500/20",
    },
    {
      key: "upcoming",
      label: "Upcoming",
      value: stats.upcoming,
      icon: "mdi:calendar-clock",
      tone: "bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-neutral-500/20",
    },
    {
      key: "time",
      label: "Total Experience",
      value: stats.totalExperience.label,
      icon: "mdi:timer-outline",
      tone: "bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 ring-neutral-500/20",
    },
  ];

  if (isPending)
    return (
      <div className="mt-20 flex h-full items-center justify-center p-8 md:mt-10 lg:mt-0">
        <div className="flex items-center gap-3 text-gray-500 dark:text-gray-400">
          <Icon icon="mdi:loading" className="animate-spin text-2xl" />
          <span className="text-sm font-medium">Loading experiences…</span>
        </div>
      </div>
    );
  if (isError)
    return (
      <div className="mt-20 flex h-full items-center justify-center p-8 md:mt-10 lg:mt-0">
        <div className="flex flex-col items-center gap-3 text-center">
          <Icon
            icon="mdi:alert-circle-outline"
            className="text-4xl text-neutral-500"
          />
          <p className="text-sm font-medium text-neutral-500">
            Error loading experiences
          </p>
          <button
            onClick={() => refetch()}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:border-primary_one hover:text-primary_one dark:border-white/10 dark:bg-white/5 dark:text-gray-300"
          >
            Try again
          </button>
        </div>
      </div>
    );

  return (
    <div className="h-full p-4 md:p-8 mt-20 md:mt-10 lg:mt-0">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="ds-page-title">
              Work Experience
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Every role you have held, from start date to today — with exact
              durations and status.
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-primary_one px-5 py-3 text-sm font-semibold text-[color:var(--primary-contrast)] shadow-sm transition-shadow hover:shadow-md sm:self-auto"
            onClick={() => openModal()}
          >
            <Icon icon="mdi:plus" className="text-lg" />
            Add Experience
          </motion.button>
        </div>

        {/* Total professional experience + current company */}
        {stats.total > 0 && (
          <div className="overflow-hidden rounded-3xl border border-primary_one/30 bg-gradient-to-br from-primary_one/15 via-white to-primary_one/5 p-5 shadow-sm dark:from-primary_one/20 dark:via-gray-900 dark:to-primary_one/10 sm:p-6">
            <div className="flex flex-wrap items-center gap-5">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary_one text-[color:var(--primary-contrast)] shadow-sm">
                <Icon icon="mdi:account-tie-outline" className="text-3xl" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary_one">
                  Total Professional Experience
                </p>
                <p className="mt-0.5 text-3xl font-extrabold tabular-nums text-gray-900 dark:text-white sm:text-4xl">
                  {stats.totalExperience.label}
                </p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {stats.totalDays.toLocaleString("en-US")} days across{" "}
                  {stats.total}{" "}
                  {stats.total === 1 ? "role" : "roles"} (overlaps merged)
                </p>
              </div>
              {stats.currentExperience && (
                <div className="min-w-52 rounded-2xl border border-primary_one/30 bg-white/70 px-4 py-3 dark:bg-gray-900/50">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-neutral-700 ring-1 ring-neutral-500/30 dark:text-neutral-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neutral-500" />
                    Currently Working
                  </span>
                  <p className="mt-1.5 truncate font-bold text-gray-900 dark:text-white">
                    {stats.currentExperience.companyName}
                  </p>
                  <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                    {stats.currentExperience.position}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-primary_one">
                    {formatDurationParts(
                      getDurationParts(
                        stats.currentExperience.startDate,
                        getReferenceDate(stats.currentExperience),
                      ),
                    )}{" "}
                    · since {formatDateOnly(stats.currentExperience.startDate)}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Overview statistics */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {statCards.map((card) => (
            <motion.div
              key={card.key}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-gray-800/70"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ring-1 ${card.tone}`}
                >
                  <Icon icon={card.icon} className="text-xl" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xl font-bold tabular-nums text-gray-900 dark:text-white">
                    {card.value}
                  </p>
                  <p className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
                    {card.label}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Search + filters */}
        {stats.total > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Icon
                icon="mdi:magnify"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company or position"
                aria-label="Search experiences"
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-9 text-sm text-gray-700 outline-none transition-colors placeholder:text-gray-400 focus:border-primary_one dark:border-white/10 dark:bg-gray-800/70 dark:text-gray-200"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <Icon icon="mdi:close-circle" className="text-lg" />
                </button>
              )}
            </div>

            <div className="-mx-1 flex gap-1 overflow-x-auto rounded-xl border border-gray-200 bg-white p-1 dark:border-white/10 dark:bg-gray-800/70">
              {FILTERS.map((f) => {
                const active = statusFilter === f.value;
                const count =
                  f.value === "all"
                    ? stats.total
                    : f.value === "ongoing"
                    ? stats.ongoing
                    : f.value === "upcoming"
                    ? stats.upcoming
                    : stats.past;
                return (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setStatusFilter(f.value)}
                    aria-pressed={active}
                    className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-primary_one text-[color:var(--primary-contrast)] shadow-sm"
                        : "text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200"
                    }`}
                  >
                    <Icon icon={f.icon} className="text-base" />
                    {f.label}
                    <span
                      className={`rounded-full px-1.5 text-xs tabular-nums ${
                        active
                          ? "bg-white/25 text-white"
                          : "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Experience List */}
        {stats.total === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white/60 px-6 py-16 text-center dark:border-white/10 dark:bg-gray-800/40">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary_one/10 text-primary_one">
              <Icon icon="mdi:briefcase-search-outline" className="text-3xl" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
              No experiences yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
              Add your first role to start tracking your career timeline and
              total time spent.
            </p>
            <button
              onClick={() => openModal()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary_one px-5 py-2.5 text-sm font-semibold text-[color:var(--primary-contrast)] transition-shadow hover:shadow-md"
            >
              <Icon icon="mdi:plus" className="text-lg" />
              Add Experience
            </button>
          </div>
        ) : visibleExperiences.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white/60 px-6 py-14 text-center dark:border-white/10 dark:bg-gray-800/40">
            <Icon
              icon="mdi:magnify-close"
              className="text-4xl text-gray-400"
            />
            <p className="mt-3 text-sm font-medium text-gray-600 dark:text-gray-300">
              No experiences match your search.
            </p>
            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="mt-4 text-sm font-semibold text-primary_one hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
              {visibleExperiences.length}{" "}
              {visibleExperiences.length === 1 ? "experience" : "experiences"}
            </p>
            {visibleExperiences.map((exp) => (
              <ExperienceCard
                key={exp._id}
                experience={exp}
                onEdit={openModal}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}

        {/* Modal for Experience Form */}
        <AnimatePresence>
          {showModal && (
            <motion.div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
            >
              <motion.div
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-700 dark:bg-gray-800"
                initial={{ scale: 0.96, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.96, opacity: 0, y: 12 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-6 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {selectedExperience ? "Edit Experience" : "Add Experience"}
                    </h2>
                    <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                      {selectedExperience
                        ? "Update the details of this role."
                        : "Record a new role in your career timeline."}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowModal(false)}
                    aria-label="Close"
                    className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5 dark:hover:text-gray-200"
                  >
                    <Icon icon="mdi:close" className="text-2xl" />
                  </button>
                </div>
                <ExperienceForm
                  control={control}
                  handleSubmit={handleSubmit}
                  onSubmit={onSubmit}
                  onCancel={() => setShowModal(false)}
                  isCurrent={isCurrent}
                  watch={watch}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Experience;
