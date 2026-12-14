export type UserRole = "admin" | "user" | "demo";
export type UserStatus = "pending" | "approved" | "rejected";

export interface responseType {
  message?: string;
  _id?: string;
  username?: string;
  email?: string;
  password?: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface ApiOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface IUser {
  _id: string;
  username: string;
  email: string;
  password: string;
  role?: UserRole;
  status?: UserStatus;
  profileImage?: string;
  profileImagePublicId?: string;
  createdAt?: string;
  approvedAt?: string | null;
  approvedBy?: string | null;
  rejectedAt?: string | null;
  isDeleted: boolean;
  /** Daily Salah Tracker toggle; absent on legacy users = enabled. */
  salahTrackerEnabled?: boolean;
  /** Server-owned demo flag (absent on legacy users = not demo). */
  isDemo?: boolean;
  demoTodoCount?: number;
}

export interface GetUserResponse {
  success: boolean;
  message: string;
  data: IUser;
}
