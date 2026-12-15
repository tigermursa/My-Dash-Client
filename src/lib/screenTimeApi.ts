import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../utils/apiError";
import type {
  CreateScreenTimeSessionInput,
  ScreenTimeSession,
  UpsertScreenTimeEntryInput,
} from "../types/ScreenTimeTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const BASE_URL = `${BASE_URL_FROM_ENV}/api/v19/screen-time`;

// Identity is derived from the auth cookie BE-side — no userId is sent.
async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object,
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    // no-store: same Electron app:// 304-cache fix as authApi/bankApi.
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
  return data as T;
}

export const fetchScreenTimeSessions = async (): Promise<
  ScreenTimeSession[]
> => {
  const response = await apiRequest<{
    message: string;
    sessions: ScreenTimeSession[];
  }>("/sessions", "GET");
  return response.sessions ?? [];
};

export const fetchScreenTimeSession = async (
  id: string,
): Promise<ScreenTimeSession> => {
  const response = await apiRequest<{
    message: string;
    session: ScreenTimeSession;
  }>(`/sessions/${id}`, "GET");
  return response.session;
};

export const createScreenTimeSession = async (
  input: CreateScreenTimeSessionInput,
): Promise<ScreenTimeSession> => {
  const response = await apiRequest<{
    message: string;
    session: ScreenTimeSession;
  }>("/sessions", "POST", input);
  return response.session;
};

export const upsertScreenTimeEntry = async (
  sessionId: string,
  input: UpsertScreenTimeEntryInput,
): Promise<ScreenTimeSession> => {
  const response = await apiRequest<{
    message: string;
    session: ScreenTimeSession;
  }>(`/sessions/${sessionId}/entries`, "PUT", input);
  return response.session;
};

const SESSIONS_KEY = ["screen-time-sessions"] as const;

export const useScreenTimeSessions = (enabled = true) =>
  useQuery<ScreenTimeSession[], Error>({
    queryKey: SESSIONS_KEY,
    queryFn: fetchScreenTimeSessions,
    enabled,
  });

export const useCreateScreenTimeSession = () => {
  const queryClient = useQueryClient();
  return useMutation<ScreenTimeSession, Error, CreateScreenTimeSessionInput>({
    mutationFn: createScreenTimeSession,
    onSuccess: (session) => {
      queryClient.setQueryData<ScreenTimeSession[]>(SESSIONS_KEY, (old) =>
        old ? [session, ...old] : [session],
      );
    },
  });
};

export const useUpsertScreenTimeEntry = () => {
  const queryClient = useQueryClient();
  return useMutation<
    ScreenTimeSession,
    Error,
    { sessionId: string; input: UpsertScreenTimeEntryInput }
  >({
    mutationFn: ({ sessionId, input }) => upsertScreenTimeEntry(sessionId, input),
    onSuccess: (session) => {
      queryClient.setQueryData<ScreenTimeSession[]>(SESSIONS_KEY, (old) =>
        old?.map((s) => (s._id === session._id ? session : s)),
      );
      queryClient.setQueryData(["screen-time-session", session._id], session);
    },
  });
};
