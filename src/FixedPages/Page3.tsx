import NotesWorkspace from "../components/Notes/NotesWorkspace";

/**
 * Page-3: Personal Notes workspace — multi-note rich text + drawing board.
 * The legacy single-blob notepad (`/api/v4/notepad` via GenericEditor) is
 * migrated server-side into a personal note on first fetch of `/api/v16/notes`;
 * the legacy endpoints remain intact for compatibility.
 */
const Page3 = () => (
  <div className="ds-shell-border h-full overflow-hidden rounded-3xl border bg-white dark:bg-gray-950">
    <NotesWorkspace />
  </div>
);

export default Page3;
