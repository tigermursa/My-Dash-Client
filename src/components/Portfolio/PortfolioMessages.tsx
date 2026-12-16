import { useState } from "react";
import { Icon } from "@iconify/react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "react-toastify";
import ConfirmModal from "../Ui/ConfirmModal";
import { toastApiError } from "../../utils/apiError";
import { formatDateOnly } from "../../utils/dateUtils";
import type {
  MessageReadFilter,
  PortfolioMessageRow,
} from "../../types/PortfolioTypes";
import {
  useDeletePortfolioMessage,
  usePortfolioMessages,
  useSetPortfolioMessageRead,
} from "../../lib/portfolioApi";

const FILTERS: Array<{ id: MessageReadFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "read", label: "Read" },
];

const MessageDetailModal: React.FC<{
  message: PortfolioMessageRow;
  onClose: () => void;
}> = ({ message, onClose }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    onClick={onClose}
  >
    <motion.div
      initial={{ scale: 0.96, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.96, opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
      className="ds-card max-h-[85vh] w-full max-w-lg overflow-y-auto p-6"
      role="dialog"
      aria-label={`Message from ${message.name}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {/* Empty subject/email rows are hidden rather than shown blank. */}
          {message.subject ? (
            <h3 className="truncate text-lg font-bold text-gray-900 dark:text-white">
              {message.subject}
            </h3>
          ) : (
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Message from {message.name}
            </h3>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {message.name}
            {message.email ? ` · ${message.email}` : ""}
          </p>
          <p className="text-xs text-gray-400">
            {formatDateOnly(message.createdAt)}
            {message.referrer ? ` · via ${message.referrer}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close message"
          className="ds-btn-ghost min-h-9 px-2.5"
        >
          <Icon icon="mdi:close" />
        </button>
      </div>
      {/* Plain text only — never rendered as HTML. */}
      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700 dark:text-gray-200">
        {message.message}
      </p>
    </motion.div>
  </motion.div>
);

export const PortfolioMessages: React.FC = () => {
  const [filter, setFilter] = useState<MessageReadFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<PortfolioMessageRow | null>(null);
  const [toDelete, setToDelete] = useState<PortfolioMessageRow | null>(null);

  const { data, isPending, isError } = usePortfolioMessages({
    page,
    read: filter,
    search,
  });
  const readMutation = useSetPortfolioMessageRead();
  const deleteMutation = useDeletePortfolioMessage();

  const applySearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const toggleRead = async (m: PortfolioMessageRow) => {
    try {
      await readMutation.mutateAsync({ id: m._id, read: !m.read });
      toast.success(m.read ? "Marked as unread" : "Marked as read");
    } catch (err) {
      toastApiError(err, "Could not update the message");
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteMutation.mutateAsync(toDelete._id);
      toast.success("Message deleted");
      setToDelete(null);
      setSelected(null);
    } catch (err) {
      toastApiError(err, "Could not delete the message");
    }
  };

  const messages = data?.messages ?? [];

  return (
    <section className="ds-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
          <Icon icon="mdi:email-outline" className="text-primary_one" />
          Contact Messages
          {data && (
            <span className="rounded-full bg-primary_one/10 px-2 py-0.5 text-xs font-bold text-primary_one">
              {data.unreadCount} unread
            </span>
          )}
        </h2>
        <div className="flex gap-1" role="tablist" aria-label="Message filter">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
              className={filter === f.id ? "ds-chip ds-chip-active" : "ds-chip"}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && applySearch()}
          placeholder="Search name, email, subject, message…"
          aria-label="Search messages"
          className="ds-input flex-1"
        />
        <button type="button" onClick={applySearch} className="ds-btn-ghost shrink-0 text-sm">
          <Icon icon="mdi:magnify" /> Search
        </button>
      </div>

      {isPending ? (
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
          <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading messages…
        </p>
      ) : isError ? (
        <p className="py-10 text-center text-sm text-red-500">
          Could not load messages. Check the backend deployment and try again.
        </p>
      ) : messages.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-400 dark:text-gray-500">
          No messages match these filters yet.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100 dark:divide-white/5">
          {messages.map((m) => (
            <li key={m._id} className="flex flex-wrap items-center gap-3 py-3">
              <button
                type="button"
                onClick={() => setSelected(m)}
                className="min-w-0 flex-1 text-left"
                aria-label={`Open message from ${m.name}`}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className={`text-sm ${m.read ? "text-gray-500 dark:text-gray-400" : "font-bold text-gray-900 dark:text-white"}`}>
                    {m.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${
                      m.read
                        ? "bg-gray-500/10 text-gray-500 ring-gray-500/20"
                        : "bg-primary_one/15 text-primary_one ring-primary_one/30"
                    }`}
                  >
                    {m.read ? "Read" : "Unread"}
                  </span>
                  <span className="text-[11px] text-gray-400">{formatDateOnly(m.createdAt)}</span>
                </span>
                <span className="mt-0.5 block truncate text-sm text-gray-600 dark:text-gray-300">
                  {m.subject ? `${m.subject} — ` : ""}
                  {m.message}
                </span>
                {m.email && (
                  <span className="text-xs text-gray-400">{m.email}</span>
                )}
              </button>
              <button
                type="button"
                disabled={readMutation.isPending}
                onClick={() => void toggleRead(m)}
                aria-label={m.read ? "Mark as unread" : "Mark as read"}
                className="ds-btn-ghost min-h-9 px-2.5 text-xs disabled:opacity-50"
              >
                <Icon icon={m.read ? "mdi:email-mark-as-unread" : "mdi:email-open-outline"} />
                {m.read ? "Unread" : "Read"}
              </button>
              <button
                type="button"
                onClick={() => setToDelete(m)}
                aria-label={`Delete message from ${m.name}`}
                className="ds-btn-ghost min-h-9 px-2.5 text-xs text-red-500 hover:text-red-600"
              >
                <Icon icon="mdi:trash-can-outline" /> Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      {data && data.total > 20 && (
        <div className="mt-3 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="ds-btn-ghost disabled:opacity-40"
          >
            <Icon icon="mdi:chevron-left" /> Prev
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Page {data.page} · {data.total} messages
          </span>
          <button
            type="button"
            disabled={page * data.limit >= data.total}
            onClick={() => setPage((p) => p + 1)}
            className="ds-btn-ghost disabled:opacity-40"
          >
            Next <Icon icon="mdi:chevron-right" />
          </button>
        </div>
      )}

      <AnimatePresence>
        {selected && (
          <MessageDetailModal message={selected} onClose={() => setSelected(null)} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toDelete && (
          <ConfirmModal
            title="Delete message?"
            message={`Delete the message from ${toDelete.name}? This cannot be undone.`}
            confirmLabel="Delete"
            busy={deleteMutation.isPending}
            onConfirm={() => void handleDelete()}
            onCancel={() => setToDelete(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
};
