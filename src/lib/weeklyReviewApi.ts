import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../utils/apiError";
import type {
  SaveWeeklyReviewInput,
  WeeklyReviewData,
  WeeklyReviewRecord,
} from "../types/WeeklyReviewTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const BASE_URL = `${BASE_URL_FROM_ENV}/api/v21/weekly-review`;

// Identity is derived from the auth cookie BE-side — no userId is sent.
async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object,
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => null)) as
    | (Record<string, unknown> & { message?: string; code?: string })
    | null;
  if (!response.ok) {
    throw new ApiError(
      data?.message || `API request failed: ${response.statusText}`,
      data?.code,
      response.status,
    );
  }
  return data as unknown as T;
}

export const fetchWeeklyReview = async (
  weekStart: string,
): Promise<WeeklyReviewData> =>
  apiRequest<WeeklyReviewData>(`/week/${weekStart}`, "GET");

export const saveWeeklyReview = async (
  weekStart: string,
  input: SaveWeeklyReviewInput,
): Promise<WeeklyReviewRecord> => {
  const response = await apiRequest<{
    message: string;
    review: WeeklyReviewRecord;
  }>(`/week/${weekStart}`, "PUT", input);
  return response.review;
};

const weekKey = (weekStart: string) => ["weekly-review", weekStart] as const;

export const useWeeklyReview = (weekStart: string | null, enabled = true) =>
  useQuery<WeeklyReviewData, Error>({
    queryKey: weekStart ? weekKey(weekStart) : ["weekly-review", "none"],
    queryFn: () => fetchWeeklyReview(weekStart as string),
    enabled: enabled && !!weekStart,
  });

export const useSaveWeeklyReview = () => {
  const queryClient = useQueryClient();
  return useMutation<
    WeeklyReviewRecord,
    Error,
    { weekStart: string; input: SaveWeeklyReviewInput }
  >({
    mutationFn: ({ weekStart, input }) => saveWeeklyReview(weekStart, input),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: weekKey(vars.weekStart) });
    },
  });
};

/** Monday (YYYY-MM-DD) of the week containing `dateISO` (Mon–Sun). */
export const mondayOfISO = (dateISO: string): string => {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 Sun
  const offset = (dow + 6) % 7;
  const shifted = new Date(Date.UTC(y, m - 1, d - offset));
  return shifted.toISOString().slice(0, 10);
};
