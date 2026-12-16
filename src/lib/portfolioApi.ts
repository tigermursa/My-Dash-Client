import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../utils/apiError";
import type {
  MessageReadFilter,
  PortfolioAdminStats,
  PortfolioMessagesResult,
  PortfolioVisitorsResult,
} from "../types/PortfolioTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const BASE_URL = `${BASE_URL_FROM_ENV}/api/v22/portfolio`;

// Envelope (documented): reads `{success,data}`, mark-read
// `{success,portfolioMessage}`, delete ack `{success,message}`.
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

export const fetchPortfolioStats = async (): Promise<PortfolioAdminStats> => {
  const response = await apiRequest<{
    success: boolean;
    data: PortfolioAdminStats;
  }>("/stats", "GET");
  return response.data;
};

export const fetchPortfolioVisitors = async (
  page = 1,
  limit = 20,
): Promise<PortfolioVisitorsResult> => {
  const response = await apiRequest<{
    success: boolean;
    data: PortfolioVisitorsResult;
  }>(`/visitors?page=${page}&limit=${limit}`, "GET");
  return response.data;
};

export const fetchPortfolioMessages = async (input: {
  page?: number;
  limit?: number;
  read?: MessageReadFilter;
  search?: string;
}): Promise<PortfolioMessagesResult> => {
  const params = new URLSearchParams();
  if (input.page) params.set("page", String(input.page));
  if (input.limit) params.set("limit", String(input.limit));
  if (input.read && input.read !== "all") params.set("read", input.read);
  if (input.search?.trim()) params.set("search", input.search.trim());
  const qs = params.toString();
  const response = await apiRequest<{
    success: boolean;
    data: PortfolioMessagesResult;
  }>(`/messages${qs ? `?${qs}` : ""}`, "GET");
  return response.data;
};

export const setPortfolioMessageRead = async (
  id: string,
  read: boolean,
): Promise<void> => {
  await apiRequest(`/messages/${id}/read`, "PATCH", { read });
};

export const deletePortfolioMessage = async (id: string): Promise<void> => {
  await apiRequest(`/messages/${id}`, "DELETE");
};

const STATS_KEY = ["portfolio-stats"] as const;
const MESSAGES_KEY = ["portfolio-messages"] as const;
const VISITORS_KEY = ["portfolio-visitors"] as const;

export const usePortfolioStats = (enabled = true) =>
  useQuery<PortfolioAdminStats, Error>({
    queryKey: STATS_KEY,
    queryFn: fetchPortfolioStats,
    enabled,
  });

export const usePortfolioVisitors = (page: number, enabled = true) =>
  useQuery<PortfolioVisitorsResult, Error>({
    queryKey: [...VISITORS_KEY, page],
    queryFn: () => fetchPortfolioVisitors(page),
    enabled,
  });

export const usePortfolioMessages = (
  input: { page: number; read: MessageReadFilter; search: string },
  enabled = true,
) =>
  useQuery<PortfolioMessagesResult, Error>({
    // BUGFIX (2026-12-16): was `[MESSAGES_KEY, …]` = nested array
    // `[["portfolio-messages"], …]`, which prefix-invalidation with
    // `["portfolio-messages"]` never matches. Spread so the key really
    // is `["portfolio-messages", page, read, search]`.
    queryKey: [...MESSAGES_KEY, input.page, input.read, input.search],
    queryFn: () => fetchPortfolioMessages(input),
    enabled,
  });

const useInvalidatePortfolio = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: STATS_KEY });
    queryClient.invalidateQueries({ queryKey: MESSAGES_KEY });
    queryClient.invalidateQueries({ queryKey: VISITORS_KEY });
  };
};

export const useSetPortfolioMessageRead = () => {
  const invalidate = useInvalidatePortfolio();
  return useMutation<void, Error, { id: string; read: boolean }>({
    mutationFn: ({ id, read }) => setPortfolioMessageRead(id, read),
    onSuccess: () => invalidate(),
  });
};

/**
 * Pure cache updater for optimistic delete: removes the message by id from a
 * cached messages list and keeps derived counters consistent. Returns the
 * same object reference when nothing changed (avoids needless re-renders).
 */
export const removeMessageFromCache = (
  old: PortfolioMessagesResult | undefined,
  id: string,
): PortfolioMessagesResult | undefined => {
  if (!old) return old;
  const removed = old.messages.find((m) => m._id === id);
  if (!removed) return old;
  return {
    ...old,
    messages: old.messages.filter((m) => m._id !== id),
    total: Math.max(0, old.total - 1),
    unreadCount: Math.max(0, old.unreadCount - (removed.read ? 0 : 1)),
  };
};

export const useDeletePortfolioMessage = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePortfolio();
  return useMutation<
    void,
    Error,
    string,
    { previous: Array<[readonly unknown[], PortfolioMessagesResult | undefined]> }
  >({
    mutationFn: deletePortfolioMessage,
    // Optimistic: the row disappears instantly from every cached message
    // list (any page/filter), then the server state is revalidated.
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: MESSAGES_KEY });
      const previous = queryClient.getQueriesData<PortfolioMessagesResult>({
        queryKey: MESSAGES_KEY,
      });
      queryClient.setQueriesData<PortfolioMessagesResult>(
        { queryKey: MESSAGES_KEY },
        (old) => removeMessageFromCache(old, id),
      );
      return { previous };
    },
    onError: (_error, _id, context) => {
      for (const [key, data] of context?.previous ?? []) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => invalidate(),
  });
};
