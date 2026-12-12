export interface ApiOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export type SkillSection = "my-skills" | "up-next";
export type LearningStatus = "planned" | "learning" | "completed";
export type SkillCategory =
  | "frontend"
  | "backend"
  | "tool"
  | "plan-to-learn"
  | "extra"
  | "language"
  | "design"
  | "devops"
  | "data"
  | "other";
export type SkillLevel = "beginner" | "medium" | "advanced";

export interface Skill {
  _id: string;
  userID: string;
  skillName: string;
  description?: string;
  category?: SkillCategory | string | null;
  level?: SkillLevel | string | null;
  /** Absent on legacy records — derive from category ("plan-to-learn" => goal). */
  section?: SkillSection;
  learningStatus?: LearningStatus;
  /** YYYY-MM-DD */
  targetDate?: string | null;
  /** Manual drag & drop learning-sequence position for goals. */
  order?: number;
  fromGoal?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SkillResponse {
  success?: boolean;
  message?: string;
  skills?: Skill[];
  skill?: Skill;
}

export interface SkillRequestPayload {
  userID: string;
  skillName?: string;
  description?: string;
  category?: string | null;
  level?: string | null;
  section?: SkillSection;
  learningStatus?: LearningStatus;
  targetDate?: string | null;
  order?: number;
  fromGoal?: boolean;
}

export interface SkillFormData {
  _id?: string;
  skillName: string;
  description: string;
  category: string;
  level: string;
  section: SkillSection;
  learningStatus: LearningStatus;
  targetDate: string;
}

/** Which list a skill belongs to, handling legacy records without `section`. */
export const getSkillSection = (skill: Skill): SkillSection =>
  skill.section ?? (skill.category === "plan-to-learn" ? "up-next" : "my-skills");

export const getLearningStatus = (skill: Skill): LearningStatus =>
  skill.learningStatus ?? "planned";

export const SKILL_CATEGORIES: { value: string; label: string }[] = [
  { value: "", label: "No category" },
  { value: "frontend", label: "Frontend" },
  { value: "backend", label: "Backend" },
  { value: "tool", label: "Tool" },
  { value: "language", label: "Language" },
  { value: "design", label: "Design" },
  { value: "devops", label: "DevOps" },
  { value: "data", label: "Data" },
  { value: "extra", label: "Extra" },
  { value: "other", label: "Other" },
];

export const LEARNING_STATUSES: { value: LearningStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "learning", label: "Learning" },
  { value: "completed", label: "Completed" },
];
