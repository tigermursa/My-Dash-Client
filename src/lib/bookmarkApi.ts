import { ApiError } from "../utils/apiError";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateBookmark } from "../types/BookmarksTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;

// Define the bookmark interfaces

export interface Bookmark extends CreateBookmark {
  _id: string;
}

const BASE_URL = `${BASE_URL_FROM_ENV}/api/v7/bookmarks`;

// Generic API request function
async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object
): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let message = `API request failed: ${response.statusText}`;
    let code: string | undefined;
    try {
      const errorData = await response.json();
      if (errorData?.message) message = errorData.message;
      if (errorData?.code) code = errorData.code;
    } catch {
      /* keep default message */
    }
    throw new ApiError(message, code, response.status);
  }

  return response.json() as Promise<T>;
}

// API functions
export const getAllBookmarks = async (
  userId: string
): Promise<Bookmark[]> => {
  // BE envelope is { message, bookmarks } (family B)
  const response = await apiRequest<{
    message: string;
    bookmarks: Bookmark[];
  }>(`/get/${userId}`, "GET");
  return response.bookmarks || [];
};

export const createBookmark = async (
  bookmark: CreateBookmark
): Promise<Bookmark> => {
  const response = await apiRequest<{
    message: string;
    bookmark: Bookmark;
  }>("/create", "POST", bookmark);
  return response.bookmark;
};

export const updateBookmark = async (
  id: string,
  bookmark: CreateBookmark
): Promise<Bookmark> => {
  const response = await apiRequest<{
    message: string;
    bookmark: Bookmark;
  }>(`/update/${id}`, "PUT", bookmark);
  return response.bookmark;
};

export const deleteBookmark = (id: string, userId: string): Promise<void> => {
  return apiRequest<void>(`/delete/${id}`, "DELETE", { userId });
};

// React Query hooks
export const useGetAllBookmarks = (userId: string) => {
  return useQuery<Bookmark[], Error>({
    queryKey: ["bookmarks", userId],
    queryFn: () => getAllBookmarks(userId),
    enabled: !!userId, // Only fetch when userId is available
  });
};

export const useCreateBookmark = () => {
  const queryClient = useQueryClient();
  return useMutation<Bookmark, Error, CreateBookmark>({
    mutationFn: createBookmark,
    onSuccess: (data) => {
      // Invalidate and refetch bookmarks for the user after a successful creation
      queryClient.invalidateQueries({ queryKey: ["bookmarks", data.userId] });
    },
  });
};

export const useUpdateBookmark = () => {
  const queryClient = useQueryClient();
  return useMutation<Bookmark, Error, { id: string; data: CreateBookmark }>({
    mutationFn: ({ id, data }) => updateBookmark(id, data),
    onSuccess: (data) => {
      // Invalidate bookmarks for the user after an update
      queryClient.invalidateQueries({ queryKey: ["bookmarks", data.userId] });
    },
  });
};

export const useDeleteBookmark = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { id: string; userId: string }>({
    mutationFn: ({ id, userId }) => deleteBookmark(id, userId),
    onSuccess: (_, variables) => {
      // Invalidate bookmarks for the user after deletion
      queryClient.invalidateQueries({
        queryKey: ["bookmarks", variables.userId],
      });
    },
  });
};
