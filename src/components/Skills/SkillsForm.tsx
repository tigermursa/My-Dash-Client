import React, { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import {
  SkillFormData,
  SKILL_CATEGORIES,
  LEARNING_STATUSES,
} from "../../types/SkillTypes";

interface SkillFormProps {
  isOpen: boolean;
  initialValues: SkillFormData;
  onSubmit: (data: SkillFormData) => void;
  onClose: () => void;
}

const inputClass =
  "w-full p-3 border-2 border-gray-200 dark:border-gray-700 rounded-xl dark:bg-gray-900 dark:text-white focus:border-primary_one focus:ring-2 focus:ring-primary_one outline-none";

const labelClass =
  "flex items-center gap-2 text-sm font-medium dark:text-gray-300";

const SkillForm: React.FC<SkillFormProps> = ({
  initialValues,
  onSubmit,
  onClose,
}) => {
  const { control, handleSubmit, reset } = useForm<SkillFormData>({
    defaultValues: initialValues,
  });

  // Reset the form values when the initialValues change (e.g. switching between add and edit)
  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  const isGoal = initialValues.section === "up-next";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 10 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className="bg-white dark:bg-gray-800 p-6 sm:p-8 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold dark:text-white flex items-center gap-2">
            <Icon
              icon={isGoal ? "mdi:target" : "mdi:brain"}
              className="text-primary_one"
            />
            {initialValues._id
              ? "Edit Skill"
              : isGoal
                ? "Add Learning Goal"
                : "Add Skill"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-primary_one transition-colors"
            aria-label="Close"
          >
            <Icon icon="mdi:close" className="text-2xl" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Skill Name Field */}
          <div className="space-y-1">
            <label className={labelClass}>
              <Icon icon="mdi:tag" className="text-primary_one" />
              Skill Name *
            </label>
            <Controller
              name="skillName"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <input
                  {...field}
                  type="text"
                  placeholder="e.g. TypeScript"
                  className={inputClass}
                  required
                />
              )}
            />
          </div>

          {/* Description Field */}
          <div className="space-y-1">
            <label className={labelClass}>
              <Icon icon="mdi:text" className="text-primary_one" />
              Short Description <span className="text-gray-400">(optional)</span>
            </label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <textarea
                  {...field}
                  rows={3}
                  placeholder="What is this skill about?"
                  className={`${inputClass} resize-none`}
                />
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Category Field */}
            <div className="space-y-1">
              <label className={labelClass}>
                <Icon icon="mdi:shape" className="text-primary_one" />
                Category
              </label>
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <select {...field} className={inputClass}>
                    {SKILL_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                )}
              />
            </div>

            {isGoal ? (
              /* Learning Status Field (goals only) */
              <div className="space-y-1">
                <label className={labelClass}>
                  <Icon icon="mdi:flag" className="text-primary_one" />
                  Status
                </label>
                <Controller
                  name="learningStatus"
                  control={control}
                  render={({ field }) => (
                    <select {...field} className={inputClass}>
                      {LEARNING_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  )}
                />
              </div>
            ) : (
              /* Proficiency Level Field (known skills only) */
              <div className="space-y-1">
                <label className={labelClass}>
                  <Icon icon="mdi:star" className="text-primary_one" />
                  Level
                </label>
                <Controller
                  name="level"
                  control={control}
                  render={({ field }) => (
                    <select {...field} className={inputClass}>
                      <option value="">Not set</option>
                      <option value="beginner">Beginner</option>
                      <option value="medium">Medium</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  )}
                />
              </div>
            )}
          </div>

          {/* Target Date Field (goals only) — value is YYYY-MM-DD, stored as-is */}
          {isGoal && (
            <div className="space-y-1">
              <label className={labelClass}>
                <Icon icon="mdi:calendar-outline" className="text-primary_one" />
                Target Completion Date
              </label>
              <Controller
                name="targetDate"
                control={control}
                render={({ field }) => (
                  <input {...field} type="date" className={inputClass} />
                )}
              />
            </div>
          )}

          {/* Form Buttons */}
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-3 bg-gradient-to-r from-primary_one to-primary_one text-[color:var(--primary-contrast)] rounded-xl hover:shadow-lg transition-all flex items-center gap-2"
            >
              <Icon icon="mdi:check" className="text-xl" />
              {initialValues._id ? "Update Skill" : "Add Skill"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

export default SkillForm;
