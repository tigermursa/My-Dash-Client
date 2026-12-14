import { ApiError } from "../utils/apiError";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateProject } from "../types/ProjectTypes";
const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;

export interface Project extends CreateProject {
  _id: string;
}

const BASE_URL = `${BASE_URL_FROM_ENV}/api/v10/project`;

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
export const getAllProjects = async (userId: string): Promise<Project[]> => {
  // BE envelope is { message, projects } (family B)
  const response = await apiRequest<{ message: string; projects: Project[] }>(
    `/get/${userId}`,
    "GET"
  );
  return response.projects || [];
};

export const createProject = async (
  project: CreateProject
): Promise<Project> => {
  const response = await apiRequest<{ message: string; project: Project }>(
    "/create",
    "POST",
    project
  );
  return response.project;
};

export const updateProject = async (
  id: string,
  project: CreateProject
): Promise<Project> => {
  const response = await apiRequest<{ message: string; project: Project }>(
    `/update/${id}`,
    "PUT",
    project
  );
  return response.project;
};

export const deleteProject = (id: string, userId: string): Promise<void> => {
  return apiRequest<void>(`/delete/${id}`, "DELETE", { userId });
};

// React Query hooks

export const useGetAllProjects = (userId: string) => {
  return useQuery<Project[], Error>({
    queryKey: ["projects", userId],
    queryFn: () => getAllProjects(userId),
    enabled: !!userId, // Only fetch if a userId is provided
  });
};

export const useCreateProject = () => {
  const queryClient = useQueryClient();
  return useMutation<Project, Error, CreateProject>({
    mutationFn: createProject,
    onSuccess: (data) => {
      // Invalidate and refetch projects for the user upon successful creation
      queryClient.invalidateQueries({ queryKey: ["projects", data.userId] });
    },
  });
};

export const useUpdateProject = () => {
  const queryClient = useQueryClient();
  return useMutation<Project, Error, { id: string; data: CreateProject }>({
    mutationFn: ({ id, data }) => updateProject(id, data),
    onSuccess: (data) => {
      // Invalidate projects for the user upon a successful update
      queryClient.invalidateQueries({ queryKey: ["projects", data.userId] });
    },
  });
};

export const useDeleteProject = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { id: string; userId: string }>({
    mutationFn: ({ id, userId }) => deleteProject(id, userId),
    onSuccess: (_, variables) => {
      // Invalidate projects for the user upon deletion
      queryClient.invalidateQueries({
        queryKey: ["projects", variables.userId],
      });
    },
  });
};
