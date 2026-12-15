// types/NavTypes.ts

export type TaskPeriod = "todo" | "week" | "month" | "year";

export interface AllTasks {
  id: string;
  title: TaskPeriod;
  text: string;
  description?: string;
  important: boolean;
  isCompleted: boolean;
  createdAt?: string;
  /** ISO completion timestamp; null/absent for legacy/uncompleted tasks. */
  completedAt?: string | null;
  order?: number;
}

export interface Tasks {
  userID: string;
  tasks: AllTasks[];
}

// For API responses
export interface BaseResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}
