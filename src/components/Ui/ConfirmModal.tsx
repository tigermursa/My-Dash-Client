import React from "react";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
  busy = false,
}) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
    onClick={onCancel}
  >
    <motion.div
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.95, opacity: 0 }}
      className="w-full max-w-sm p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl text-center"
      onClick={(e) => e.stopPropagation()}
    >
      <span className="mx-auto mb-3 w-12 h-12 rounded-full bg-neutral-100 dark:bg-neutral-900/30 text-neutral-500 flex items-center justify-center">
        <Icon icon="mdi:alert-circle-outline" className="text-2xl" />
      </span>
      <h3 className="text-lg font-bold dark:text-white">{title}</h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{message}</p>
      <div className="flex gap-3 mt-5 justify-center">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="px-5 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="px-5 py-2 rounded-xl bg-neutral-500 hover:bg-neutral-600 text-white font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
        >
          {busy && <Icon icon="mdi:loading" className="animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </motion.div>
  </motion.div>
);

export default ConfirmModal;
