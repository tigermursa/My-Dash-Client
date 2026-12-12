export const DEFAULT_BOOKMARK_CATEGORIES = [
  "Office",
  "Academic",
  "Programming",
  "Documentation",
  "Learning Resources",
  "Personal",
  "Other",
] as const;

export const FALLBACK_BOOKMARK_CATEGORY = "Other";

export interface CreateBookmark {
  userId: string;
  url: string;
  name: string;
  category?: string;
  description?: string;
  tags?: string[];
  favorite?: boolean;
}

export interface Bookmark {
  _id?: string;
  userId: string;
  name: string;
  url: string;
  /** Absent on legacy records — treat as "Other". */
  category?: string;
  description?: string;
  tags?: string[];
  favorite?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const getBookmarkCategory = (bookmark: Bookmark): string =>
  bookmark.category?.trim() || FALLBACK_BOOKMARK_CATEGORY;

/** Display hostname for a stored URL without throwing on legacy values. */
export const getBookmarkDomain = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
