import { ApiError } from "../utils/apiError";
import { AllTasks } from "../types/PlanTypes";
const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;

const BASE_URL = `${BASE_URL_FROM_ENV}/api/v3/plan`;

type TaskBody = {
  userID: string;
  taskId: string;
};

const handleRequest = async <T>(
  url: string,
  options: RequestInit
): Promise<T> => {
  try {
    const response = await fetch(`${BASE_URL}${url}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
      credentials: "include",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new ApiError(data.message || "Request failed", data.code, response.status);
    }

    return data.data as T;
  } catch (error) {
    console.error(`API Error at ${url}:`, error);
    throw error instanceof ApiError
      ? error
      : new Error((error as Error).message || "Network error occurred");
  }
};

export const taskAPI = {
  createTask: async (payload: {
    userID: string;
    task: Omit<AllTasks, "id">;
  }): Promise<AllTasks> => {
    return handleRequest("/create", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getTasks: async (userID: string): Promise<AllTasks[]> => {
    return handleRequest(`/tasks/${userID}`, {
      method: "GET",
    });
  },

  toggleComplete: async (payload: TaskBody): Promise<AllTasks> => {
    return handleRequest("/tasks/completed", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  toggleImportant: async (payload: TaskBody): Promise<AllTasks> => {
    return handleRequest("/tasks/important", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteTask: async (payload: TaskBody): Promise<void> => {
    return handleRequest("/tasks/delete", {
      method: "DELETE",
      body: JSON.stringify(payload),
    });
  },

  updateTaskText: async (payload: {
    userID: string;
    taskId: string;
    text: string;
    description?: string;
  }): Promise<AllTasks> => {
    return handleRequest("/tasks/text", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  reorderTasks: async (payload: {
    userID: string;
    orderedIds: string[];
  }): Promise<AllTasks[]> => {
    return handleRequest("/tasks/reorder", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};
