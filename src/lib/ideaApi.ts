import { ApiError } from "../utils/apiError";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateIdea, Idea } from "../types/IdeaTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const BASE_URL = `${BASE_URL_FROM_ENV}/api/v15/ideas`;

// Generic API request function
async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object,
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

// API functions (BE envelope family B: { message, idea(s) })
export const getAllIdeas = async (userId: string): Promise<Idea[]> => {
  const response = await apiRequest<{ message: string; ideas: Idea[] }>(
    `/get/${userId}`,
    "GET",
  );
  return response.ideas || [];
};

export const createIdea = async (idea: CreateIdea): Promise<Idea> => {
  const response = await apiRequest<{ message: string; idea: Idea }>(
    "/create",
    "POST",
    idea,
  );
  return response.idea;
};

export const updateIdea = async (
  id: string,
  idea: CreateIdea,
): Promise<Idea> => {
  const response = await apiRequest<{ message: string; idea: Idea }>(
    `/update/${id}`,
    "PUT",
    idea,
  );
  return response.idea;
};

export const deleteIdea = async (
  id: string,
  userId: string,
): Promise<void> => {
  await apiRequest(`/delete/${id}`, "DELETE", { userId });
};

// React Query hooks
export const useGetAllIdeas = (userId: string) => {
  return useQuery<Idea[], Error>({
    queryKey: ["ideas", userId],
    queryFn: () => getAllIdeas(userId),
    enabled: !!userId,
  });
};

export const useCreateIdea = () => {
  const queryClient = useQueryClient();
  return useMutation<Idea, Error, CreateIdea>({
    mutationFn: createIdea,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ideas", data.userId] });
    },
  });
};

export const useUpdateIdea = () => {
  const queryClient = useQueryClient();
  return useMutation<Idea, Error, { id: string; data: CreateIdea }>({
    mutationFn: ({ id, data }) => updateIdea(id, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ideas", data.userId] });
    },
  });
};

export const useDeleteIdea = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { id: string; userId: string }>({
    mutationFn: ({ id, userId }) => deleteIdea(id, userId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["ideas", variables.userId],
      });
    },
  });
};
