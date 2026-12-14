import { ApiError } from "../utils/apiError";
import { IUser, UserStatus } from "../types/AuthTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const ADMIN_BASE_URL = `${BASE_URL_FROM_ENV}/api/v2/admin`;

interface AdminUsersResponse {
  success: boolean;
  data: IUser[];
}

interface AdminActionResponse {
  success: boolean;
  message: string;
  data: IUser;
}

async function adminRequest<T>(
  endpoint: string,
  method = "GET"
): Promise<T> {
  const response = await fetch(`${ADMIN_BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new ApiError(data.message || "Admin request failed", data.code, response.status);
  }
  return data as T;
}

export const fetchAdminUsers = (status?: UserStatus) => {
  const query = status ? `?status=${status}` : "";
  return adminRequest<AdminUsersResponse>(`/users${query}`, "GET");
};

export const approveUserRequest = (userId: string) =>
  adminRequest<AdminActionResponse>(`/users/${userId}/approve`, "PATCH");

export const rejectUserRequest = (userId: string) =>
  adminRequest<AdminActionResponse>(`/users/${userId}/reject`, "PATCH");
