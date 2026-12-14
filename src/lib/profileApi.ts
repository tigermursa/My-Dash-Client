import { ApiError } from "../utils/apiError";
import { useMutation, useQueryClient } from "@tanstack/react-query";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const USER_BASE_URL = `${BASE_URL_FROM_ENV}/api/v2/user`;

async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object,
): Promise<T> {
  const response = await fetch(`${USER_BASE_URL}${endpoint}`, {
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
    throw new ApiError(
      errorData?.message || `API request failed: ${response.statusText}`,
      errorData?.code,
      response.status,
    );
  }

  return response.json() as Promise<T>;
}

export interface ProfileUpdatePayload {
  username?: string;
  profileImage?: string;
  profileImagePublicId?: string;
}

/** Self-service profile update (name/photo only; email is read-only BE-side). */
export const updateMyProfile = async (payload: ProfileUpdatePayload) => {
  const response = await apiRequest<{
    success: boolean;
    message: string;
    data: {
      _id: string;
      username: string;
      email: string;
      profileImage?: string;
      profileImagePublicId?: string;
    };
  }>("/me/profile", "PATCH", payload);
  return response.data;
};

export const changeMyPassword = async (
  currentPassword: string,
  newPassword: string,
) => {
  await apiRequest("/me/change-password", "POST", {
    currentPassword,
    newPassword,
  });
};

/**
 * Server-side profile photo upload: the file goes through the authenticated
 * backend API (multer → validated → Cloudinary SDK → saved on the user).
 * Returns the updated user fields. No Cloudinary credentials reach the browser.
 */
export const uploadProfileImageToServer = async (
  file: File,
): Promise<{ profileImage: string; profileImagePublicId: string }> => {
  const form = new FormData();
  form.append("image", file);

  const response = await fetch(`${USER_BASE_URL}/me/profile-image`, {
    method: "POST",
    credentials: "include",
    body: form, // browser sets multipart boundary; never set Content-Type manually
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => null)) as {
      message?: string;
      code?: string;
    } | null;
    throw new ApiError(
      errorData?.message || "Image upload failed. Please try again.",
      errorData?.code,
      response.status,
    );
  }

  const data = (await response.json()) as {
    success: boolean;
    data: { profileImage: string; profileImagePublicId: string };
  };
  return {
    profileImage: data.data.profileImage,
    profileImagePublicId: data.data.profileImagePublicId,
  };
};

// React Query hooks (invalidate the auth user so Sidebar avatar/name update)
export const useUpdateMyProfile = (userId?: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProfileUpdatePayload) => updateMyProfile(payload),
    onSuccess: () => {
      if (userId) queryClient.invalidateQueries({ queryKey: ["user", userId] });
    },
  });
};

export const useChangeMyPassword = () => {
  return useMutation({
    mutationFn: ({
      currentPassword,
      newPassword,
    }: {
      currentPassword: string;
      newPassword: string;
    }) => changeMyPassword(currentPassword, newPassword),
  });
};
