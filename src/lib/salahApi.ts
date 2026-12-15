import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PrayerName,
  PrayerStatus,
  SalahDayRecord,
} from "../types/SalahTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const BASE_URL = `${BASE_URL_FROM_ENV}/api/v17/salah`;

// Identity is derived from the auth cookie BE-side — no userId is sent.
async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object,
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => null)) as {
      message?: string;
      code?: string;
    } | null;
    const err = new Error(
      errorData?.message || `API request failed: ${response.statusText}`,
    ) as Error & { code?: string };
    err.code = errorData?.code;
    throw err;
  }

  return response.json() as Promise<T>;
}

export const getSalahRecord = async (date: string): Promise<SalahDayRecord> => {
  const response = await apiRequest<{ message: string; record: SalahDayRecord }>(
    `/date/${date}`,
    "GET",
  );
  return response.record;
};

export const updateSalahPrayer = async (
  date: string,
  prayer: PrayerName,
  status: PrayerStatus,
): Promise<SalahDayRecord> => {
  const response = await apiRequest<{ message: string; record: SalahDayRecord }>(
    `/date/${date}`,
    "PUT",
    { prayer, status },
  );
  return response.record;
};

export const getSalahHistory = async (
  from: string,
  to: string,
): Promise<SalahDayRecord[]> => {
  const response = await apiRequest<{ message: string; records: SalahDayRecord[] }>(
    `/history?from=${from}&to=${to}`,
    "GET",
  );
  return response.records || [];
};

export const getSalahPreference = async (): Promise<boolean> => {
  const response = await apiRequest<{ message: string; salahTrackerEnabled: boolean }>(
    "/preference",
    "GET",
  );
  return response.salahTrackerEnabled !== false;
};

export const updateSalahPreference = async (enabled: boolean): Promise<boolean> => {
  const response = await apiRequest<{ message: string; salahTrackerEnabled: boolean }>(
    "/preference",
    "PUT",
    { enabled },
  );
  return response.salahTrackerEnabled !== false;
};

// React Query hooks
export const useSalahRecord = (date: string, enabled = true) =>
  useQuery<SalahDayRecord, Error>({
    queryKey: ["salah", date],
    queryFn: () => getSalahRecord(date),
    enabled: enabled && !!date,
  });

export const useSalahHistory = (from: string, to: string, enabled = true) =>
  useQuery<SalahDayRecord[], Error>({
    queryKey: ["salah-history", from, to],
    queryFn: () => getSalahHistory(from, to),
    enabled: enabled && !!from && !!to,
  });

export const useSalahPreference = (enabled = true) =>
  useQuery<boolean, Error>({
    queryKey: ["salah-pref"],
    queryFn: getSalahPreference,
    enabled,
  });

export const useUpdateSalahPreference = (userId?: string) => {
  const queryClient = useQueryClient();
  return useMutation<boolean, Error, boolean>({
    mutationFn: (enabled: boolean) => updateSalahPreference(enabled),
    onSuccess: (enabled) => {
      queryClient.setQueryData(["salah-pref"], enabled);
      // Refresh useAuth user (sidebar visibility + route guard read it).
      if (userId) queryClient.invalidateQueries({ queryKey: ["user", userId] });
      queryClient.invalidateQueries({ queryKey: ["salah"] });
      queryClient.invalidateQueries({ queryKey: ["salah-history"] });
    },
  });
};

export const useUpdateSalahPrayer = () => {
  const queryClient = useQueryClient();
  return useMutation<
    SalahDayRecord,
    Error,
    { date: string; prayer: PrayerName; status: PrayerStatus },
    {
      previous: SalahDayRecord | undefined;
      previousHistory: [readonly unknown[], SalahDayRecord[] | undefined][];
      date: string;
    }
  >({
    mutationFn: ({ date, prayer, status }) => updateSalahPrayer(date, prayer, status),
    // Optimistic: reflect the tap immediately (daily record + any cached
    // history ranges, e.g. the yearly calendar), roll back on failure.
    onMutate: async ({ date, prayer, status }) => {
      await queryClient.cancelQueries({ queryKey: ["salah", date] });
      const previous = queryClient.getQueryData<SalahDayRecord>(["salah", date]);
      if (previous) {
        queryClient.setQueryData<SalahDayRecord>(["salah", date], {
          ...previous,
          prayers: { ...previous.prayers, [prayer]: status },
        });
      }
      const previousHistory = queryClient.getQueriesData<SalahDayRecord[]>({
        queryKey: ["salah-history"],
      });
      for (const [key, records] of previousHistory) {
        if (!records) continue;
        queryClient.setQueryData<SalahDayRecord[]>(key, (old) =>
          old?.map((r) =>
            r.date === date
              ? { ...r, prayers: { ...r.prayers, [prayer]: status } }
              : r,
          ),
        );
      }
      return { previous, previousHistory, date };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["salah", context.date], context.previous);
      }
      for (const [key, records] of context?.previousHistory ?? []) {
        queryClient.setQueryData(key, records);
      }
    },
    // On success the server record is written straight into the cache
    // (no refetch flash); history caches were already updated
    // optimistically. Only invalidate history so distant ranges refresh.
    onSuccess: (record, { date }) => {
      queryClient.setQueryData<SalahDayRecord>(["salah", date], record);
    },
    onSettled: (_data, error, { date }) => {
      if (error) {
        queryClient.invalidateQueries({ queryKey: ["salah", date] });
        queryClient.invalidateQueries({ queryKey: ["salah-history"] });
      }
    },
  });
};
