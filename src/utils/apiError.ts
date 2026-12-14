import { toast } from "react-toastify";

/**
 * Central API error type + user-facing message resolution.
 *
 * Lib files throw ApiError preserving the backend `code`/`status`, so the
 * UI can tell a Demo Mode restriction apart from validation failures,
 * network problems, and real server errors. Only errors the backend
 * explicitly marks with a DEMO_* code (or the exact legacy demo messages)
 * are shown as Demo messages — genuine errors keep their server message
 * or the caller's fallback.
 */
export class ApiError extends Error {
  readonly code?: string;
  readonly status?: number;
  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export const DEMO_ERROR_MESSAGES: Record<string, string> = {
  DEMO_RESTRICTED:
    "This action is not available in Demo Mode. Create your own account to unlock this feature.",
  DEMO_FEATURE_READ_ONLY:
    "This section is available for viewing only in Demo Mode.",
  DEMO_TODO_PERIOD_READ_ONLY: "Only Daily Todo is available in Demo Mode.",
  DEMO_TODO_LIMIT_REACHED:
    "Demo Mode allows a maximum of 4 active daily tasks. You have reached the limit.",
  DEMO_TODO_LIMIT:
    "Demo Mode allows a maximum of 4 active daily tasks. You have reached the limit.",
  DEMO_NOTE_LIMIT_REACHED:
    "Demo Mode allows only one active note, including text and drawing notes.",
  DEMO_NOTE_LIMIT:
    "Demo Mode allows only one active note, including text and drawing notes.",
};

/** Backend demo messages sent before the *_REACHED codes existed. */
const LEGACY_DEMO_MESSAGES: Record<string, string> = {
  "You have reached the maximum of 4 Todo items available in Demo Mode.":
    DEMO_ERROR_MESSAGES.DEMO_TODO_LIMIT_REACHED,
  "Demo Mode allows one active note. You can create either a text note or a drawing note.":
    DEMO_ERROR_MESSAGES.DEMO_NOTE_LIMIT_REACHED,
};

/** Friendly Demo Mode message for a backend-marked restriction, else null. */
export function getDemoRestrictionMessage(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const code = (error as { code?: unknown }).code;
  if (typeof code === "string" && DEMO_ERROR_MESSAGES[code]) {
    return DEMO_ERROR_MESSAGES[code];
  }
  const message = (error as { message?: unknown }).message;
  if (typeof message === "string") {
    if (Object.values(DEMO_ERROR_MESSAGES).includes(message)) return message;
    const legacy = LEGACY_DEMO_MESSAGES[message];
    if (legacy) return legacy;
  }
  return null;
}

/**
 * Message to show for an API failure: Demo-specific text when the backend
 * marked a restriction, otherwise the server's own message (unless it's a
 * content-free placeholder), otherwise the caller's fallback.
 */
export function resolveErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const demo = getDemoRestrictionMessage(error);
  if (demo) return demo;
  if (error instanceof Error && error.message.trim()) {
    if (!/^API request failed/.test(error.message)) return error.message;
  }
  return fallback;
}

let lastToastMessage = "";
let lastToastAt = 0;

/** Toast an API error once (identical repeats within 1.5s are suppressed). */
export function toastApiError(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  const message = resolveErrorMessage(error, fallback);
  const now = Date.now();
  if (message !== lastToastMessage || now - lastToastAt > 1500) {
    toast.error(message);
    lastToastMessage = message;
    lastToastAt = now;
  }
  return message;
}
