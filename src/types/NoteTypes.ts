/** Mirrors BE `modules/notes/notes.interface.ts` (no shared-types package). */

export type DrawingElement =
  | {
      type: "stroke";
      color: string;
      width: number;
      erase?: boolean;
      points: [number, number][];
    }
  | {
      type: "line" | "rect" | "circle" | "arrow";
      color: string;
      width: number;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }
  | {
      type: "text";
      color: string;
      width: number;
      x: number;
      y: number;
      text: string;
    };

export interface DrawingData {
  version: 1;
  elements: DrawingElement[];
}

export const emptyDrawing = (): DrawingData => ({ version: 1, elements: [] });

export type NoteType = "text" | "drawing" | "mixed";

export interface Note {
  _id: string;
  userId: string;
  title: string;
  description?: string;
  content?: string;
  drawing?: DrawingData;
  noteType: NoteType;
  pinned?: boolean;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
}

/** List payload (BE strips `drawing`, adds these two fields). */
export interface NoteSummary extends Omit<Note, "drawing"> {
  hasDrawing: boolean;
  strokeCount: number;
}

export interface NoteDraft {
  title: string;
  description: string;
  content: string;
  tags: string[];
  pinned: boolean;
  drawing: DrawingData;
}

export const stripHtml = (html?: string): string =>
  (html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
