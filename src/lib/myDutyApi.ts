import { ApiError } from "../utils/apiError";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const baseURL = `${BASE_URL_FROM_ENV}/api/v18/my-duty`;

// Mirrors the schedule records from the standalone Duty-Times app
// (`public/data.json`), now served admin-only by the backend.
export interface MyDutySession {
  name: string;
}

export interface MyDutyDaySchedule {
  _id: string;
  day: string;
  sessions: MyDutySession[];
  groupMonitoring: string;
  doubleSession: boolean;
}

interface MyDutyScheduleResponse {
  success: boolean;
  data: MyDutyDaySchedule[];
}

export const fetchMyDutySchedule =
  async (): Promise<MyDutyDaySchedule[]> => {
    const response = await fetch(`${baseURL}/schedule`, {
      method: "GET",
      credentials: "include", // Admin cookie JWT — backend re-checks DB role
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      const errorData = (await response.json().catch(() => null)) as {
        message?: string;
        code?: string;
      } | null;
      throw new ApiError(
        errorData?.message || "Failed to load My Duty schedule",
        errorData?.code,
        response.status,
      );
    }

    const payload = (await response.json()) as MyDutyScheduleResponse;
    return Array.isArray(payload.data) ? payload.data : [];
  };
