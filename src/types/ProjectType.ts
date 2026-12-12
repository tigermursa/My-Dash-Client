// Base Project interface
export interface Project {
  userId: string;
  projectName: string;
  category: "frontend" | "backend" | "fullstack";
  githubClient?: string;
  githubServer?: string;
  liveLink?: string;
  priority: "low" | "medium" | "high";
  status: "planned" | "in-progress" | "completed";
}

export interface ProjectRequestPayload extends Omit<Project, "_id" | "userId"> {
  userId: string;
}

// Response interface for single project operations (create, update)
export interface ProjectResponse {
  success: boolean | PromiseLike<boolean>;
  message: string;
  project: Project;
}

// Response interface for fetching multiple projects
export interface ProjectResponseGet {
  message: string;
  projects: Project[];
}
