import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import type { CreateProject as Project, ProjectStatus } from "../../types/ProjectTypes";

interface ProjectCardProps {
  project: Project;
  layout?: "grid" | "list";
  onEdit: (project: Project) => void;
  onDelete: (id: string) => void;
  onView: (project: Project) => void;
}

export const PROJECT_STATUS_STYLES: Record<ProjectStatus, string> = {
  "in-progress": "bg-neutral-100 text-neutral-700 dark:bg-neutral-900/40 dark:text-neutral-200",
  completed: "bg-neutral-100 text-neutral-700 dark:bg-neutral-900/40 dark:text-neutral-200",
  planned: "bg-primary_one/10 text-primary_one dark:bg-primary_one/20",
};

export const PROJECT_STATUS_ICONS: Record<ProjectStatus, string> = {
  "in-progress": "mdi:progress-wrench",
  completed: "mdi:check-circle-outline",
  planned: "mdi:calendar-clock-outline",
};

interface LinkDef {
  href?: string;
  label: string;
  icon: string;
}

/** Only http(s) URLs are rendered as links (blocks javascript: etc.). */
export const isSafeHttpUrl = (url?: string): boolean =>
  !!url && /^https?:\/\//i.test(url.trim());

const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  layout = "grid",
  onEdit,
  onDelete,
  onView,
}) => {
  const links: LinkDef[] = [
    { href: project.liveLink, label: "Live Demo", icon: "mdi:web" },
    { href: project.githubClient, label: "Client Repo", icon: "mdi:github" },
    { href: project.githubServer, label: "Server Repo", icon: "mdi:server" },
  ].filter((l) => isSafeHttpUrl(l.href));

  const badges = (
    <div className="flex flex-wrap gap-1.5">
      <span
        className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${PROJECT_STATUS_STYLES[project.status]}`}
      >
        <Icon icon={PROJECT_STATUS_ICONS[project.status]} />
        {project.status === "in-progress" ? "In Progress" : project.status}
      </span>
      <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-medium capitalize">
        {project.category}
      </span>
      <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-medium capitalize">
        {project.priority} priority
      </span>
    </div>
  );

  const linksRow = links.length > 0 && (
    <div className="flex flex-wrap gap-2">
      {links.map((link) => (
        <a
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary_one/10 text-primary_one hover:bg-primary_one hover:text-[color:var(--primary-contrast)] transition-colors"
        >
          <Icon icon={link.icon} className="text-base" />
          {link.label}
          <Icon icon="mdi:open-in-new" className="text-xs" />
        </a>
      ))}
    </div>
  );

  const actions = (
    <div className="flex gap-1 shrink-0">
      <button
        onClick={() => onView(project)}
        aria-label={`View ${project.projectName}`}
        title="View details"
        className="p-2 rounded-lg text-gray-400 hover:text-primary_one hover:bg-primary_one/10 transition-colors"
      >
        <Icon icon="mdi:eye-outline" className="text-lg" />
      </button>
      <button
        onClick={() => onEdit(project)}
        aria-label={`Edit ${project.projectName}`}
        title="Edit"
        className="p-2 rounded-lg text-gray-400 hover:text-neutral-600 dark:hover:text-neutral-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
      >
        <Icon icon="mdi:pencil" className="text-lg" />
      </button>
      <button
        onClick={() => project._id && onDelete(project._id)}
        aria-label={`Delete ${project.projectName}`}
        title="Delete"
        className="p-2 rounded-lg text-gray-400 hover:text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-900/20 transition-colors"
      >
        <Icon icon="mdi:trash-can-outline" className="text-lg" />
      </button>
    </div>
  );

  if (layout === "list") {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        className="group flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-white dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-primary_one/50 transition-all"
      >
        <span className="hidden sm:flex shrink-0 w-11 h-11 rounded-xl bg-primary_one/10 text-primary_one items-center justify-center">
          <Icon icon="mdi:folder-star" className="text-2xl" />
        </span>
        <div className="min-w-0 flex-1">
          <button onClick={() => onView(project)} className="text-left">
            <h3 className="font-bold text-gray-800 dark:text-gray-100 truncate group-hover:text-primary_one transition-colors">
              {project.projectName}
            </h3>
          </button>
          <div className="mt-1.5">{badges}</div>
        </div>
        {linksRow}
        {actions}
      </motion.div>
    );
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      whileHover={{ y: -3 }}
      className="group flex flex-col p-5 bg-white dark:bg-gray-800/80 rounded-2xl shadow-sm hover:shadow-lg border border-gray-200 dark:border-gray-700 hover:border-primary_one/50 transition-all h-full"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary_one/20 to-primary_one/5 text-primary_one flex items-center justify-center shrink-0">
          <Icon icon="mdi:folder-star" className="text-3xl" />
        </span>
        {actions}
      </div>
      <button onClick={() => onView(project)} className="text-left mt-3">
        <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 truncate group-hover:text-primary_one transition-colors">
          {project.projectName}
        </h3>
      </button>
      <div className="mt-2">{badges}</div>
      <div className="mt-auto pt-4">{linksRow}</div>
    </motion.div>
  );
};

export default ProjectCard;
