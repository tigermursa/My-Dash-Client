import { ApiError } from "../utils/apiError";
import { ApiOptions, GetUserResponse, IUser } from "../types/AuthTypes";
const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;

const baseURL = `${BASE_URL_FROM_ENV}/api/v2/user`;

const isDesktopApp = (): boolean =>
  typeof window !== "undefined" && Boolean(window.myDashDesktop);

/**
 * Turn a raw fetch rejection into an actionable message.
 * Browsers/Electron surface CORS blocks, DNS failures and offline state all
 * as `TypeError: Failed to fetch`, which tells the user nothing. Server
 * errors (with a JSON message) are passed through unchanged. No request
 * data (credentials, cookies, tokens) is included here.
 */
const toFriendlyError = (error: unknown): Error => {
  if (error instanceof TypeError) {
    return new Error(
      isDesktopApp()
        ? "Cannot reach the MY DASH server. Check your internet connection — if this persists, the server may be unreachable right now."
        : "Cannot reach the server. Check your internet connection and try again.",
    );
  }
  return error instanceof Error ? error : new Error("Request failed. Please try again.");
};

// Centralized API request handler
const apiRequest = async <T>(
  endpoint: string,
  options: ApiOptions = {}
): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`${baseURL}${endpoint}`, {
      ...options,
      credentials: "include", // Automatically include the cookies
      cache: "no-store", // Auth responses must never be served from HTTP cache
    });
  } catch (error) {
    // Log endpoint + error kind only — never bodies, credentials or cookies.
    console.error(
      `API request to ${endpoint} failed:`,
      error instanceof Error ? error.message : "unknown error",
    );
    throw toFriendlyError(error);
  }

  if (!response.ok) {
    let message = `Server error (HTTP ${response.status}). Please try again later.`;
    let code: string | undefined;
    try {
      const errorData = await response.json();
      if (typeof errorData?.message === "string" && errorData.message) {
        message = errorData.message;
      }
      if (typeof errorData?.code === "string") code = errorData.code;
    } catch {
      /* non-JSON error body: keep the status-based message */
    }
    throw new ApiError(message, code, response.status);
  }

  return await response.json();
};

// **Signup API Call**
export const signupUser = async (
  userData: Pick<IUser, "username" | "email" | "password">
) => {
  return apiRequest<IUser>("/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });
};

// **Signin API Call**
export const signinUser = async (
  credentials: Pick<IUser, "email" | "password">
) => {
  return apiRequest<{ token: string; user: IUser }>("/signin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });
};

// **Demo signin API Call** (demo credentials live server-side only)
export const demoLoginUser = async () => {
  return apiRequest<IUser>("/demo-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
};

// **Signout API Call**
export const signoutUser = async (): Promise<{ message: string }> => {
  return apiRequest<{ message: string }>("/signout", {
    method: "POST",
  });
};

// **Get User by ID API Call**
export const getUserById = async (userId: string): Promise<GetUserResponse> => {
  return await apiRequest<GetUserResponse>(`/get-user/${userId}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });
};

export default apiRequest;
