/**
 * Pure guard for the global "D" → /my-duty shortcut (tested in isolation).
 * Kept free of React/DOM imports so every branch can be unit-checked.
 */
export interface ShortcutKeyEventLike {
  key: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isComposing?: boolean;
  target: EventTarget | null;
}

/**
 * True while the user is typing somewhere the letter "d" is content:
 * form fields, selects, rich-text/contentEditable editors (Quill) and
 * the Drawing Board text tool (an <input>). `isContentEditable` already
 * accounts for nested editable regions.
 */
export const isEditableShortcutTarget = (
  target: EventTarget | null,
): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return !!target.closest("input, textarea, select");
};

export const shouldNavigateToMyDuty = (
  event: ShortcutKeyEventLike,
  pathname: string,
  isAdmin: boolean,
): boolean => {
  if (!isAdmin) return false;
  if (
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.isComposing
  ) {
    return false;
  }
  if (event.key.toLowerCase() !== "d") return false;
  if (pathname === "/my-duty") return false;
  if (isEditableShortcutTarget(event.target)) return false;
  return true;
};
