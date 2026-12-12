export interface CreateProject {
  _id?: string;
  userId: string;
  projectName: string;
  category: "frontend" | "backend" | "fullstack";
  githubClient?: string;
  githubServer?: string;
  liveLink?: string;
  priority: "low" | "medium" | "high";
  status: "planned" | "in-progress" | "completed";
  createdAt?: string;
  updatedAt?: string;
}

export type ProjectStatus = CreateProject["status"];
export type ProjectCategory = CreateProject["category"];
export type ProjectPriority = CreateProject["priority"];

export const PROJECT_STATUSES: { value: ProjectStatus | "all"; label: string }[] = [
  { value: "all", label: "All Statuses" },
  { value: "in-progress", label: "In Progress" },
  { value: "planned", label: "Planned" },
  { value: "completed", label: "Completed" },
];

export const PROJECT_CATEGORIES: { value: ProjectCategory | "all"; label: string }[] = [
  { value: "all", label: "All Categories" },
  { value: "frontend", label: "Frontend" },
  { value: "backend", label: "Backend" },
  { value: "fullstack", label: "Fullstack" },
];
