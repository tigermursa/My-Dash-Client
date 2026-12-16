import { resolveErrorMessage } from "../utils/apiError";
import React, { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";

import {
  useGetAllProjects,
  useCreateProject,
  useUpdateProject,
  useDeleteProject,
} from "../lib/projectApi";
import useAuth from "../hooks/useAuth";

import {
  CreateProject,
  ProjectStatus,
  ProjectCategory,
  PROJECT_STATUSES,
  PROJECT_CATEGORIES,
} from "../types/ProjectTypes";
import ProjectForm from "../components/Projects/ProjectsForm";
import ProjectCard, {
  PROJECT_STATUS_STYLES,
  PROJECT_STATUS_ICONS,
  isSafeHttpUrl,
} from "../components/Projects/ProjectsCard";
import ConfirmModal from "../components/Ui/ConfirmModal";
import { CardsSkeleton } from "../components/Ui/Loader/Skeletons";

type ProjectFormInput = CreateProject;
type StatusFilter = ProjectStatus | "all";
type CategoryFilter = ProjectCategory | "all";
type SortKey = "newest" | "oldest" | "name" | "priority" | "status";
type ViewMode = "grid" | "list";

const errorMessage = (err: unknown, fallback: string) =>
  resolveErrorMessage(err, fallback);

const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };
const STATUS_ORDER: Record<string, number> = {
  "in-progress": 0,
  planned: 1,
  completed: 2,
};

const Projects: React.FC = () => {
  const { user } = useAuth();
  const userId = user?._id as string;

  // React Query hooks for projects
  const { data, isLoading, isError, refetch } = useGetAllProjects(userId);
  const createProjectMutation = useCreateProject();
  const updateProjectMutation = useUpdateProject();
  const deleteProjectMutation = useDeleteProject();

  // Local state for modal and selected project (for update)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<CreateProject | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [priorityOnly, setPriorityOnly] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("status");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [pendingDelete, setPendingDelete] = useState<CreateProject | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [viewingProject, setViewingProject] =
    useState<CreateProject | null>(null);

  // Initialize react-hook-form with default values
  const { control, handleSubmit, reset } = useForm<ProjectFormInput>({
    defaultValues: {
      userId,
      projectName: "",
      category: "frontend",
      githubClient: "",
      githubServer: "",
      liveLink: "",
      priority: "medium",
      status: "planned",
    },
  });

  const projects: CreateProject[] = data || [];

  const stats = useMemo(
    () => [
      {
        label: "Total Projects",
        value: projects.length,
        icon: "mdi:folder-multiple-outline",
        filter: "all" as StatusFilter,
      },
      {
        label: "In Progress",
        value: projects.filter((p) => p.status === "in-progress").length,
        icon: "mdi:progress-wrench",
        filter: "in-progress" as StatusFilter,
      },
      {
        label: "Planned",
        value: projects.filter((p) => p.status === "planned").length,
        icon: "mdi:calendar-clock-outline",
        filter: "planned" as StatusFilter,
      },
      {
        label: "Completed",
        value: projects.filter((p) => p.status === "completed").length,
        icon: "mdi:check-circle-outline",
        filter: "completed" as StatusFilter,
      },
    ],
    [projects],
  );

  const visibleProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (categoryFilter !== "all" && p.category !== categoryFilter)
        return false;
      if (priorityOnly !== "all" && p.priority !== priorityOnly) return false;
      if (q && !p.projectName.toLowerCase().includes(q)) return false;
      return true;
    });
    const byNewest = (a: CreateProject, b: CreateProject) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
    switch (sortKey) {
      case "newest":
        return [...filtered].sort(byNewest);
      case "oldest":
        return [...filtered].sort((a, b) => -byNewest(a, b));
      case "name":
        return [...filtered].sort((a, b) =>
          a.projectName.localeCompare(b.projectName),
        );
      case "priority":
        return [...filtered].sort(
          (a, b) =>
            (PRIORITY_ORDER[a.priority] ?? 9) -
              (PRIORITY_ORDER[b.priority] ?? 9) || byNewest(a, b),
        );
      default: // status: ongoing/planned first, completed last
        return [...filtered].sort(
          (a, b) =>
            (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) ||
            (PRIORITY_ORDER[a.priority] ?? 9) -
              (PRIORITY_ORDER[b.priority] ?? 9),
        );
    }
  }, [projects, search, statusFilter, categoryFilter, priorityOnly, sortKey]);

  // Opens the modal for creating a new project or updating an existing one
  const openModal = (project?: CreateProject) => {
    if (project) {
      setSelectedProject(project);
      reset(project); // Pre-fill form with project data for update
    } else {
      setSelectedProject(null);
      reset({
        userId,
        projectName: "",
        category: "frontend",
        githubClient: "",
        githubServer: "",
        liveLink: "",
        priority: "medium",
        status: "planned",
      });
    }
    setIsModalOpen(true);
  };

  // Handle form submission for create/update
  const onSubmit = async (data: ProjectFormInput) => {
    try {
      if (selectedProject) {
        await updateProjectMutation.mutateAsync({
          id: selectedProject._id as string,
          data,
        });
        toast.success("Project updated successfully!");
      } else {
        await createProjectMutation.mutateAsync(data);
        toast.success("Project added successfully!");
      }
      setIsModalOpen(false);
      refetch();
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to save project."));
    }
  };

  // Handle delete project (after confirmation)
  const handleDelete = async () => {
    if (!pendingDelete?._id) return;
    try {
      setDeleting(true);
      await deleteProjectMutation.mutateAsync({
        id: pendingDelete._id,
        userId,
      });
      setPendingDelete(null);
      refetch();
      toast.success("Project deleted successfully!");
    } catch (err) {
      console.error(err);
      toast.error(errorMessage(err, "Failed to delete project."));
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCategoryFilter("all");
    setPriorityOnly("all");
  };

  const detailLinks = viewingProject
    ? [
        { href: viewingProject.liveLink, label: "Live Demo", icon: "mdi:web" },
        {
          href: viewingProject.githubClient,
          label: "Client Repository",
          icon: "mdi:github",
        },
        {
          href: viewingProject.githubServer,
          label: "Server Repository",
          icon: "mdi:server",
        },
      ].filter((l) => isSafeHttpUrl(l.href))
    : [];

  return (
    <div className="h-full p-4 md:p-8 bg-gray-50 dark:bg-gray-900 mt-20 md:mt-10 lg:mt-0">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-white">
            <Icon icon="mdi:folder-star" className="inline mr-2 text-primary_one" />
            My Projects
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Your personal project library — find, open and manage every project.
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => openModal()}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary_one text-[color:var(--primary-contrast)] rounded-xl hover:opacity-90 transition-opacity"
        >
          <Icon icon="mdi:plus" className="text-xl" />
          Add Project
        </motion.button>
      </div>

      {isLoading ? (
        <CardsSkeleton count={6} />
      ) : isError ? (
        <div className="bg-neutral-100 dark:bg-neutral-900/30 text-neutral-600 dark:text-neutral-300 p-4 rounded-xl flex items-center justify-between gap-3">
          <span>Error fetching projects. Please try again.</span>
          <button
            onClick={() => refetch()}
            className="shrink-0 px-3 py-1.5 bg-neutral-500 text-white rounded-lg text-sm"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Summary cards (click to filter) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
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
          </div>

          {/* Search / filters / sort / view toggle */}
          <div className="flex flex-col xl:flex-row gap-3 xl:items-center mb-5">
            <div className="relative flex-1 min-w-[200px]">
              <Icon
                icon="mdi:magnify"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects by name…"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:border-primary_one"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROJECT_STATUSES.map((s) => (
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
            <div className="flex flex-wrap gap-2">
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as CategoryFilter)
                }
                aria-label="Filter by category"
                className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-200 outline-none focus:border-primary_one cursor-pointer capitalize"
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={priorityOnly}
                onChange={(e) => setPriorityOnly(e.target.value)}
                aria-label="Filter by priority"
                className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-200 outline-none focus:border-primary_one cursor-pointer"
              >
                <option value="all">All priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sort projects"
                className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-gray-200 outline-none focus:border-primary_one cursor-pointer"
              >
                <option value="status">Status (ongoing first)</option>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="name">Name A–Z</option>
                <option value="priority">Priority (high first)</option>
              </select>
              <div className="flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden">
                <button
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  title="Grid view"
                  className={`px-3 py-2.5 transition-colors ${viewMode === "grid" ? "bg-primary_one text-[color:var(--primary-contrast)]" : "text-gray-500 dark:text-gray-300"}`}
                >
                  <Icon icon="mdi:view-grid-outline" className="text-lg" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  title="List view"
                  className={`px-3 py-2.5 transition-colors ${viewMode === "list" ? "bg-primary_one text-[color:var(--primary-contrast)]" : "text-gray-500 dark:text-gray-300"}`}
                >
                  <Icon icon="mdi:format-list-bulleted" className="text-lg" />
                </button>
              </div>
            </div>
          </div>

          {/* Projects list */}
          {projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500">
              <Icon icon="mdi:folder-open-outline" className="text-5xl mb-3 text-primary_one/50" />
              <p className="font-medium dark:text-gray-300">No projects yet</p>
              <p className="text-sm mt-1">
                Click “Add Project” to add your first project.
              </p>
            </div>
          ) : visibleProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500">
              <Icon icon="mdi:magnify" className="text-5xl mb-3 text-primary_one/50" />
              <p className="font-medium dark:text-gray-300">
                No projects match your filters
              </p>
              <button
                onClick={clearFilters}
                className="mt-3 text-sm text-primary_one font-medium hover:underline"
              >
                Clear search & filters
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <AnimatePresence>
                {visibleProjects.map((project) => (
                  <ProjectCard
                    key={project._id}
                    project={project}
                    layout="grid"
                    onEdit={openModal}
                    onDelete={() => setPendingDelete(project)}
                    onView={setViewingProject}
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence>
                {visibleProjects.map((project) => (
                  <ProjectCard
                    key={project._id}
                    project={project}
                    layout="list"
                    onEdit={openModal}
                    onDelete={() => setPendingDelete(project)}
                    onView={setViewingProject}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </>
      )}

      {/* Details modal */}
      <AnimatePresence>
        {viewingProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setViewingProject(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center shrink-0">
                    <Icon icon="mdi:folder-star" className="text-2xl" />
                  </span>
                  <h3 className="text-xl font-bold dark:text-gray-100 truncate">
                    {viewingProject.projectName}
                  </h3>
                </div>
                <button
                  onClick={() => setViewingProject(null)}
                  aria-label="Close details"
                  className="text-gray-400 hover:text-primary_one transition-colors shrink-0"
                >
                  <Icon icon="mdi:close" className="text-2xl" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 mb-5">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${PROJECT_STATUS_STYLES[viewingProject.status]}`}
                >
                  <Icon icon={PROJECT_STATUS_ICONS[viewingProject.status]} />
                  {viewingProject.status === "in-progress"
                    ? "In Progress"
                    : viewingProject.status}
                </span>
                <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-medium capitalize">
                  {viewingProject.category}
                </span>
                <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-medium capitalize">
                  {viewingProject.priority} priority
                </span>
              </div>
              {detailLinks.length > 0 ? (
                <div className="space-y-2 mb-5">
                  {detailLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-primary_one/60 hover:bg-primary_one/5 transition-colors dark:text-gray-200"
                    >
                      <Icon icon={link.icon} className="text-xl text-primary_one" />
                      <span className="flex-1 truncate text-sm font-medium">
                        {link.label}
                      </span>
                      <span className="text-xs text-gray-400 truncate max-w-[45%] hidden sm:block">
                        {link.href}
                      </span>
                      <Icon icon="mdi:open-in-new" className="text-gray-400" />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400 mb-5">
                  No links added for this project yet.
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setViewingProject(null)}
                  className="px-4 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 dark:text-gray-200 transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    openModal(viewingProject);
                    setViewingProject(null);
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
            title="Delete project?"
            message={`"${pendingDelete.projectName}" will be permanently removed.`}
            confirmLabel="Delete"
            busy={deleting}
            onCancel={() => setPendingDelete(null)}
            onConfirm={handleDelete}
          />
        )}
      </AnimatePresence>

      {/* Modal for Create / Update */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsModalOpen(false)}
          >
            <motion.div
              className="w-full max-w-lg p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 max-h-[90vh] overflow-y-auto"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">
                  {selectedProject ? "Update Project" : "Add New Project"}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                >
                  <Icon icon="mdi:close" className="text-2xl" />
                </button>
              </div>
              <ProjectForm
                control={control}
                handleSubmit={handleSubmit}
                onSubmit={onSubmit}
                onCancel={() => setIsModalOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Projects;
