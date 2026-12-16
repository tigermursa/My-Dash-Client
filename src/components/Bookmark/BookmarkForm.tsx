import React, { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import { Bookmark, FALLBACK_BOOKMARK_CATEGORY } from "../../types/BookmarksTypes";

interface BookmarksFormProps {
  isOpen: boolean;
  initialValues: Bookmark;
  categories: string[];
  onSubmit: (data: Bookmark) => void;
  onClose: () => void;
}

interface BookmarkFormValues {
  _id?: string;
  userId: string;
  name: string;
  url: string;
  category: string;
  newCategory: string;
  description: string;
  tagsText: string;
  favorite: boolean;
}

const CUSTOM_CATEGORY_VALUE = "__custom__";

const isValidHttpUrl = (value: string): boolean => {
  try {
    const u = new URL(value.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};

const inputClass =
  "w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-600 focus:outline-none focus:border-primary_one";

const BookmarksForm: React.FC<BookmarksFormProps> = ({
  initialValues,
  categories,
  onSubmit,
  onClose,
}) => {
  const toFormValues = (b: Bookmark): BookmarkFormValues => ({
    _id: b._id,
    userId: b.userId,
    name: b.name ?? "",
    url: b.url ?? "",
    category: b.category?.trim() || FALLBACK_BOOKMARK_CATEGORY,
    newCategory: "",
    description: b.description ?? "",
    tagsText: (b.tags ?? []).join(", "),
    favorite: b.favorite ?? false,
  });

  const { control, handleSubmit, reset, watch, formState } =
    useForm<BookmarkFormValues>({
      defaultValues: toFormValues(initialValues),
    });

  // Reset form values when initialValues change.
  useEffect(() => {
    reset(toFormValues(initialValues));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues, reset]);

  const selectedCategory = watch("category");
  const { errors } = formState;

  const submit = (values: BookmarkFormValues) => {
    const category =
      values.category === CUSTOM_CATEGORY_VALUE
        ? values.newCategory.trim() || FALLBACK_BOOKMARK_CATEGORY
        : values.category;
    onSubmit({
      _id: values._id,
      userId: values.userId,
      name: values.name.trim(),
      url: values.url.trim(),
      category,
      description: values.description.trim(),
      tags: values.tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20),
      favorite: values.favorite,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={handleSubmit(submit)}
          className="p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-2xl"
        >
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Icon icon="mdi:bookmark-plus-outline" className="text-primary_one text-2xl" />
              {initialValues._id ? "Update Bookmark" : "Add Bookmark"}
            </h2>
            <button
              type="button"
              aria-label="Close"
              className="text-gray-500 dark:text-gray-400 hover:text-primary_one transition-colors"
              onClick={onClose}
            >
              <Icon icon="mdi:close" className="text-2xl" />
            </button>
          </div>

          {/* Name */}
          <div className="mb-4">
            <label className="block text-sm font-medium dark:text-gray-300 mb-1.5">
              Name *
            </label>
            <div className="relative">
              <Icon
                icon="mdi:bookmark-outline"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Controller
                name="name"
                control={control}
                rules={{
                  required: "Name is required",
                  validate: (v) => v.trim() !== "" || "Name is required",
                }}
                render={({ field }) => (
                  <input
                    {...field}
                    type="text"
                    placeholder="e.g. React Documentation"
                    className={inputClass}
                  />
                )}
              />
            </div>
            {errors.name && (
              <p className="text-neutral-500 text-xs mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* URL */}
          <div className="mb-4">
            <label className="block text-sm font-medium dark:text-gray-300 mb-1.5">
              URL / Link *
            </label>
            <div className="relative">
              <Icon
                icon="mdi:link-variant"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Controller
                name="url"
                control={control}
                rules={{
                  required: "URL is required",
                  validate: (v) =>
                    isValidHttpUrl(v) ||
                    "Enter a valid http(s) URL, e.g. https://react.dev",
                }}
                render={({ field }) => (
                  <input
                    {...field}
                    type="url"
                    placeholder="https://example.com"
                    className={inputClass}
                  />
                )}
              />
            </div>
            {errors.url && (
              <p className="text-neutral-500 text-xs mt-1">{errors.url.message}</p>
            )}
          </div>

          {/* Category */}
          <div className="mb-4">
            <label className="block text-sm font-medium dark:text-gray-300 mb-1.5">
              Category *
            </label>
            <div className="relative">
              <Icon
                icon="mdi:folder-outline"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <select {...field} className={`${inputClass} cursor-pointer`}>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value={CUSTOM_CATEGORY_VALUE}>
                      + New category…
                    </option>
                  </select>
                )}
              />
            </div>
            {selectedCategory === CUSTOM_CATEGORY_VALUE && (
              <Controller
                name="newCategory"
                control={control}
                render={({ field }) => (
                  <input
                    {...field}
                    type="text"
                    maxLength={60}
                    placeholder="New category name"
                    className="w-full mt-2 px-4 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-600 focus:outline-none focus:border-primary_one"
                  />
                )}
              />
            )}
          </div>

          {/* Description */}
          <div className="mb-4">
            <label className="block text-sm font-medium dark:text-gray-300 mb-1.5">
              Short Description{" "}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <textarea
                  {...field}
                  rows={3}
                  maxLength={500}
                  placeholder="What is this resource about?"
                  className="w-full px-4 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-600 focus:outline-none focus:border-primary_one resize-none"
                />
              )}
            />
          </div>

          {/* Tags */}
          <div className="mb-4">
            <label className="block text-sm font-medium dark:text-gray-300 mb-1.5">
              Tags <span className="text-gray-400 font-normal">(optional, comma separated)</span>
            </label>
            <div className="relative">
              <Icon
                icon="mdi:tag-outline"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Controller
                name="tagsText"
                control={control}
                render={({ field }) => (
                  <input
                    {...field}
                    type="text"
                    placeholder="react, docs, tutorial"
                    className={inputClass}
                  />
                )}
              />
            </div>
          </div>

          {/* Favorite */}
          <label className="flex items-center gap-2 mb-5 cursor-pointer select-none">
            <Controller
              name="favorite"
              control={control}
              render={({ field }) => (
                <input
                  type="checkbox"
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-primary_one focus:ring-primary_one"
                />
              )}
            />
            <Icon icon="mdi:star" className="text-neutral-400" />
            <span className="text-sm dark:text-gray-300">Mark as favorite</span>
          </label>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-primary_one text-[color:var(--primary-contrast)] rounded-xl hover:opacity-90 transition-opacity flex items-center gap-2"
            >
              <Icon icon="mdi:check" className="text-lg" />
              {initialValues._id ? "Update" : "Add Bookmark"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

export default BookmarksForm;
