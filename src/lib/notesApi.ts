import { ApiError } from "../utils/apiError";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Note, NoteSummary } from "../types/NoteTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const BASE_URL = `${BASE_URL_FROM_ENV}/api/v16/notes`;

// Generic API request function (envelope family B: { message, note(s) },
// same as ideaApi). Ownership is enforced BE-side via the :userId param.
async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object,
  keepalive = false,
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    keepalive,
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

export const getAllNotes = async (userId: string): Promise<NoteSummary[]> => {
  const response = await apiRequest<{ message: string; notes: NoteSummary[] }>(
    `/${userId}`,
    "GET",
  );
  return response.notes || [];
};

export const getNoteById = async (userId: string, id: string): Promise<Note> => {
  const response = await apiRequest<{ message: string; note: Note }>(
    `/${userId}/${id}`,
    "GET",
  );
  return response.note;
};

export type NoteWritePayload = Partial<Omit<Note, "_id" | "userId" | "noteType">>;

export const createNote = async (
  userId: string,
  payload: NoteWritePayload,
): Promise<Note> => {
  const response = await apiRequest<{ message: string; note: Note }>(
    `/${userId}`,
    "POST",
    payload,
  );
  return response.note;
};

export const updateNote = async (
  userId: string,
  id: string,
  payload: NoteWritePayload,
  keepalive = false,
): Promise<Note> => {
  const response = await apiRequest<{ message: string; note: Note }>(
    `/${userId}/${id}`,
    "PUT",
    payload,
    keepalive,
  );
  return response.note;
};

export const deleteNote = async (userId: string, id: string): Promise<void> => {
  await apiRequest(`/${userId}/${id}`, "DELETE");
};

// React Query hooks
export const useGetAllNotes = (userId: string) => {
  return useQuery<NoteSummary[], Error>({
    queryKey: ["notes", userId],
    queryFn: () => getAllNotes(userId),
    enabled: !!userId,
  });
};

export const useCreateNote = () => {
  const queryClient = useQueryClient();
  return useMutation<Note, Error, { userId: string; payload: NoteWritePayload }>({
    mutationFn: ({ userId, payload }) => createNote(userId, payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["notes", data.userId] });
    },
  });
};

export const useDeleteNote = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { userId: string; id: string }>({
    mutationFn: ({ userId, id }) => deleteNote(userId, id),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["notes", variables.userId],
      });
    },
  });
};
