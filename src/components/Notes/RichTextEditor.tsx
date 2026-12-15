import ReactQuill from "react-quill";
import DOMPurify from "dompurify";
import "react-quill/dist/quill.snow.css";

/**
 * Sanitize stored note HTML before it reaches Quill's innerHTML rendering.
 * The demo note slot is shared between demo users, so unsanitized HTML
 * would be a stored-XSS vector (scripts/event handlers/javascript: URLs).
 */
const sanitizeNoteHtml = (html: string): string => {
  if (!html) return html;
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
  });
};

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
}

/**
 * Controlled rich-text editor for a single note's content.
 * Reuses react-quill (same editor as GenericEditor/legacy notepad) with an
 * extended toolbar: headings, bold/italic/underline/strike, lists,
 * alignment, links, colors, and clear-formatting.
 */
const RichTextEditor: React.FC<RichTextEditorProps> = ({ value, onChange }) => (
  <div className="note-rich-editor flex min-h-0 flex-1 flex-col">
    <ReactQuill
      value={sanitizeNoteHtml(value)}
      onChange={onChange}
      placeholder="Start writing…"
      modules={{
        toolbar: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ align: [] }],
          ["link"],
          [{ color: [] }, { background: [] }],
          ["clean"],
        ],
      }}
      className="min-h-0 flex-1 font-medium leading-relaxed"
    />
    <style>{`
      .note-rich-editor .ql-editor {
        min-height: 260px;
        max-height: 100%;
        overflow-y: auto;
        font-size: 17px;
        line-height: 1.75;
        padding: 20px 24px 32px;
      }
      .note-rich-editor .ql-editor p { margin-bottom: 0.35em; }
      .note-rich-editor .ql-toolbar.ql-snow {
        border: none;
        border-bottom: 1px solid rgb(229 231 235);
      }
      .dark .note-rich-editor .ql-toolbar.ql-snow {
        border-bottom-color: rgb(55 65 81 / 0.7);
      }
      .note-rich-editor .ql-container.ql-snow { border: none; }
      .note-rich-editor .ql-editor.ql-blank::before {
        color: rgb(156 163 175);
        font-style: normal;
      }
    `}</style>
  </div>
);

export default RichTextEditor;
