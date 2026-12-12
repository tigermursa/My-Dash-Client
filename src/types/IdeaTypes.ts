export interface CreateIdea {
  userId: string;
  title: string;
  content?: string;
  category?: string;
  tags?: string[];
  pinned?: boolean;
  archived?: boolean;
}

export interface Idea {
  _id?: string;
  userId: string;
  title: string;
  content?: string;
  category?: string;
  tags?: string[];
  pinned?: boolean;
  archived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const getIdeaCategory = (idea: Idea): string =>
  idea.category?.trim() || "";
