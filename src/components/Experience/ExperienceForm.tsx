import React from "react";
import {
  Controller,
  UseFormHandleSubmit,
  Control,
  UseFormWatch,
  useFormState,
  FieldPath,
} from "react-hook-form";
import { Icon } from "@iconify/react";
import { motion } from "framer-motion";
import { Experience } from "../../types/ExperienceType";

export interface ExperienceFormProps {
  control: Control<Experience>;
  handleSubmit: UseFormHandleSubmit<Experience>;
  onSubmit: (data: Experience) => void;
  onCancel: () => void;
  isCurrent: boolean;
  watch: UseFormWatch<Experience>;
}

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-800 outline-none transition-colors placeholder:text-gray-400 focus:border-primary_one focus:ring-2 focus:ring-primary_one/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-400";

const FieldError: React.FC<{
  control: Control<Experience>;
  name: FieldPath<Experience>;
}> = ({ control, name }) => {
  // Subscribes to this single field so the message re-renders on change.
  const { errors } = useFormState({ control, name });
  const error = errors[name];
  if (!error) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
      <Icon icon="mdi:alert-circle-outline" className="text-sm" />
      {String(error.message ?? "Invalid value")}
    </p>
  );
};

const ExperienceForm: React.FC<ExperienceFormProps> = ({
  control,
  handleSubmit,
  onSubmit,
  onCancel,
  isCurrent,
  watch,
}) => {
  const startDate = watch("startDate");

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Company Name */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Company name
        </label>
        <div className="relative">
          <Icon
            icon="mdi:office-building"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <Controller
            name="companyName"
            control={control}
            rules={{ required: "Company name is required" }}
            render={({ field }) => (
              <input
                {...field}
                value={field.value ?? ""}
                placeholder="e.g. Acme Corporation"
                aria-label="Company name"
                className={inputClass}
              />
            )}
          />
        </div>
        <FieldError control={control} name="companyName" />
      </div>

      {/* Position */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Position
        </label>
        <div className="relative">
          <Icon
            icon="mdi:briefcase"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <Controller
            name="position"
            control={control}
            rules={{ required: "Position is required" }}
            render={({ field }) => (
              <input
                {...field}
                value={field.value ?? ""}
                placeholder="e.g. Frontend Developer"
                aria-label="Position"
                className={inputClass}
              />
            )}
          />
        </div>
        <FieldError control={control} name="position" />
      </div>

      {/* Date Inputs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Start date
          </label>
          <div className="relative">
            <Icon
              icon="mdi:calendar-start"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <Controller
              name="startDate"
              control={control}
              rules={{ required: "Start date is required" }}
              render={({ field }) => (
                <input
                  {...field}
                  value={field.value ?? ""}
                  type="date"
                  aria-label="Start date"
                  className={inputClass}
                />
              )}
            />
          </div>
          <FieldError control={control} name="startDate" />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            End date
          </label>
          <div className="relative">
            <Icon
              icon="mdi:calendar-end"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <Controller
              name="endDate"
              control={control}
              rules={{
                validate: (value) => {
                  if (isCurrent) return true;
                  if (!value) return "End date is required";
                  if (startDate && value < startDate)
                    return "End date cannot be before start date";
                  return true;
                },
              }}
              render={({ field }) => (
                <input
                  {...field}
                  value={field.value ?? ""}
                  type="date"
                  aria-label="End date"
                  min={startDate || undefined}
                  disabled={isCurrent}
                  className={inputClass}
                />
              )}
            />
          </div>
          <FieldError control={control} name="endDate" />
        </div>
      </div>

      {/* Current Job Checkbox */}
      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 transition-colors hover:border-primary_one/40 dark:border-gray-600 dark:bg-gray-700/50">
        <Controller
          name="isCurrent"
          control={control}
          render={({ field }) => (
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-gray-300 text-neutral-600 focus:ring-neutral-500"
              checked={field.value}
              onChange={(e) => field.onChange(e.target.checked)}
              onBlur={field.onBlur}
              ref={field.ref}
            />
          )}
        />
        <span className="text-sm text-gray-700 dark:text-gray-300">
          I currently work here
          {isCurrent && (
            <span className="ml-1 text-xs text-gray-400 dark:text-gray-500">
              (end date is set to today automatically)
            </span>
          )}
        </span>
      </label>

      {/* Form Actions */}
      <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-700 sm:pt-5">
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
        >
          Cancel
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          type="submit"
          className="rounded-xl bg-primary_one px-5 py-2.5 text-sm font-semibold text-[color:var(--primary-contrast)] shadow-sm transition-shadow hover:shadow-md"
        >
          Save Experience
        </motion.button>
      </div>
    </form>
  );
};

export default ExperienceForm;
