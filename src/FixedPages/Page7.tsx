import { resolveErrorMessage, toastApiError } from "../utils/apiError";
import { useState, useEffect, useMemo } from "react";
import { Icon } from "@iconify/react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { toast } from "react-toastify";
import { fadeIn, staggerContainer } from "../utils/motions";
import {
  fetchSkills,
  createSkill,
  updateSkill,
  deleteSkill,
  reorderSkills,
} from "../lib/skillApi";
import useAuth from "../hooks/useAuth";
import {
  Skill,
  SkillFormData,
  SkillSection,
  LearningStatus,
  getSkillSection,
  getLearningStatus,
} from "../types/SkillTypes";

import SkillForm from "../components/Skills/SkillsForm";
import SkillCard from "../components/Skills/SkillsCard";
import SkillGoalCard, {
  formatTargetDate,
  STATUS_STYLES,
} from "../components/Skills/SkillGoalCard";

type View = "dashboard" | "roadmap";

const getErrorMessage = (error: unknown, fallback: string): string =>
  resolveErrorMessage(error, fallback);

const Skills = () => {
  const { user } = useAuth();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [createSection, setCreateSection] =
    useState<SkillSection>("my-skills");
  const [view, setView] = useState<View>("dashboard");
  const [loading, setLoading] = useState<boolean>(true);

  // Fetch skills when user ID is available
  useEffect(() => {
    const loadSkills = async () => {
      try {
        if (user?._id) {
          const skillsData = await fetchSkills(user._id);
          setSkills(skillsData);
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to load skills");
      } finally {
        setLoading(false);
      }
    };
    loadSkills();
  }, [user?._id]);

  const mySkills = useMemo(
    () => skills.filter((s) => getSkillSection(s) === "my-skills"),
    [skills],
  );

  // Goals in manual drag & drop order (never re-sorted by target date)
  const goals = useMemo(
    () =>
      skills
        .filter((s) => getSkillSection(s) === "up-next")
        .sort(
          (a, b) =>
            (a.order ?? 0) - (b.order ?? 0) ||
            String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")),
        ),
    [skills],
  );

  const stats = useMemo(
    () => [
      {
        label: "Total Skills",
        value: skills.length,
        icon: "mdi:brain",
      },
      {
        label: "Skills to Learn",
        value: goals.length,
        icon: "mdi:target",
      },
      {
        label: "Currently Learning",
        value: goals.filter((g) => getLearningStatus(g) === "learning").length,
        icon: "mdi:book-open-page-variant-outline",
      },
      {
        label: "Completed Learning Goals",
        value:
          goals.filter((g) => getLearningStatus(g) === "completed").length +
          mySkills.filter((s) => s.fromGoal).length,
        icon: "mdi:trophy-outline",
      },
    ],
    [skills.length, goals, mySkills],
  );

  const patchSkill = (updated: Skill) =>
    setSkills((prev) =>
      prev.map((s) => (s._id === updated._id ? updated : s)),
    );

  // Create new skill / goal
  const handleCreateSkill = async (data: SkillFormData) => {
    try {
      if (!user?._id) return;
      const isGoal = data.section === "up-next";
      const newSkill = await createSkill({
        userID: user._id,
        skillName: data.skillName.trim(),
        description: data.description.trim() || undefined,
        // "plan-to-learn" is only a legacy category; goals use `section`.
        category: data.category || null,
        level: isGoal ? undefined : data.level || undefined,
        section: data.section,
        learningStatus: isGoal ? data.learningStatus : undefined,
        targetDate: isGoal ? data.targetDate || null : undefined,
        order: isGoal ? goals.length : undefined,
      });
      setSkills((prev) => [...prev, newSkill as Skill]);
      toast.success(isGoal ? "Learning goal added" : "Skill added");
      setIsModalOpen(false);
    } catch (error: unknown) {
      console.error(error);
      toast.error(getErrorMessage(error, "Failed to create skill"));
    }
  };

  // Update existing skill
  const handleUpdateSkill = async (data: SkillFormData) => {
    try {
      if (!editingSkill) return;
      const isGoal = data.section === "up-next";
      const updatedSkill: Skill = await updateSkill(editingSkill._id, {
        userID: user!._id,
        skillName: data.skillName.trim(),
        description: data.description.trim(),
        category: data.category || null,
        level: isGoal ? undefined : data.level || null,
        section: data.section,
        learningStatus: isGoal ? data.learningStatus : undefined,
        targetDate: isGoal ? data.targetDate || null : undefined,
      });
      patchSkill(updatedSkill);
      toast.success("Skill updated successfully");
      setIsModalOpen(false);
      setEditingSkill(null);
    } catch (error: unknown) {
      console.error(error);
      toast.error(getErrorMessage(error, "Failed to update skill"));
    }
  };

  // Delete a skill / goal
  const handleDeleteSkill = async (skillId: string) => {
    try {
      if (!user?._id) return;
      await deleteSkill(user._id, skillId);
      setSkills((prev) => prev.filter((skill) => skill._id !== skillId));
      toast.success("Skill deleted successfully");
    } catch (error) {
      console.error(error);
      toastApiError(error, "Failed to delete skill");
    }
  };

  // Patch a single field (status change / move to My Skills) with rollback on error
  const handlePatchGoal = async (
    goal: Skill,
    patch: Partial<
      Pick<Skill, "section" | "learningStatus" | "fromGoal" | "targetDate">
    >,
    successMessage: string,
  ) => {
    const previous = skills;
    setSkills((prev) =>
      prev.map((s) => (s._id === goal._id ? { ...s, ...patch } : s)),
    );
    try {
      const updated = await updateSkill(goal._id, {
        userID: user!._id,
        ...patch,
      });
      patchSkill(updated);
      toast.success(successMessage);
    } catch (error: unknown) {
      console.error(error);
      setSkills(previous);
      toast.error(getErrorMessage(error, "Failed to update skill"));
    }
  };

  const handleStatusChange = (goal: Skill, status: LearningStatus) =>
    handlePatchGoal(
      goal,
      { learningStatus: status },
      status === "completed"
        ? "Marked as completed"
        : "Status updated",
    );

  const handleMoveToMySkills = (goal: Skill) =>
    handlePatchGoal(
      goal,
      {
        section: "my-skills",
        learningStatus: "completed",
        fromGoal: true,
      },
      `${goal.skillName} moved to My Skills`,
    );

  // Persist drag & drop order; called when a drag ends (or via up/down buttons)
  const persistOrder = async (ordered: Skill[]) => {
    if (!user?._id) return;
    try {
      await reorderSkills(
        user._id,
        ordered.map((g) => g._id),
      );
    } catch (error) {
      console.error(error);
      toastApiError(error, "Failed to save learning order");
      try {
        setSkills(await fetchSkills(user._id));
      } catch {
        /* keep local state */
      }
    }
  };

  const handleReorder = (newGoals: Skill[]) => {
    const withOrder = newGoals.map((g, i) => ({ ...g, order: i }));
    setSkills((prev) => [
      ...prev.filter((s) => getSkillSection(s) !== "up-next"),
      ...withOrder,
    ]);
  };

  const handleMoveBy = (goal: Skill, direction: -1 | 1) => {
    const index = goals.findIndex((g) => g._id === goal._id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= goals.length) return;
    const next = [...goals];
    [next[index], next[target]] = [next[target], next[index]];
    handleReorder(next);
    persistOrder(next);
  };

  // Handle form submission for both create and update actions
  const handleFormSubmit = (data: SkillFormData) => {
    if (editingSkill) {
      handleUpdateSkill(data);
    } else {
      handleCreateSkill(data);
    }
  };

  const openCreate = (section: SkillSection) => {
    setEditingSkill(null);
    setCreateSection(section);
    setIsModalOpen(true);
  };

  const openEdit = (skill: Skill) => {
    setEditingSkill(skill);
    setIsModalOpen(true);
  };

  // Default form values for adding a new skill / goal
  const defaultFormValues: SkillFormData = {
    skillName: "",
    description: "",
    category: "",
    level: "medium",
    section: createSection,
    learningStatus: "planned",
    targetDate: "",
  };

  // Determine initial form values for editing or creating
  const formInitialValues: SkillFormData = editingSkill
    ? {
        _id: editingSkill._id,
        skillName: editingSkill.skillName,
        description: editingSkill.description ?? "",
        category:
          editingSkill.category === "plan-to-learn"
            ? ""
            : editingSkill.category ?? "",
        level: editingSkill.level ?? "medium",
        section: getSkillSection(editingSkill),
        learningStatus: getLearningStatus(editingSkill),
        targetDate: editingSkill.targetDate ?? "",
      }
    : defaultFormValues;

  const renderGoalCard = (skill: Skill, index: number) => (
    <SkillGoalCard
      key={skill._id}
      skill={skill}
      index={index}
      isFirst={index === 0}
      isLast={index === goals.length - 1}
      onEdit={() => openEdit(skill)}
      onDelete={() => handleDeleteSkill(skill._id)}
      onStatusChange={(status) => handleStatusChange(skill, status)}
      onMoveToMySkills={() => handleMoveToMySkills(skill)}
      onMoveUp={() => handleMoveBy(skill, -1)}
      onMoveDown={() => handleMoveBy(skill, 1)}
      onDragEndPersist={() => persistOrder(goals)}
    />
  );

  // Show a loading spinner until skills are loaded
  if (loading) {
    return (
      <div className="min-h-screen dark:bg-gray-900 flex items-center justify-center">
        <Icon
          icon="mdi:loading"
          className="animate-spin text-4xl text-primary_one"
        />
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={staggerContainer(0.08, 0.15)}
      className="p-4 md:p-8 dark:bg-gray-900 min-h-full mt-16 md:mt-10 lg:mt-0"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          variants={fadeIn("down", 0.15)}
          className="flex flex-wrap justify-between items-center gap-4 mb-6"
        >
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-primary_one to-primary_one bg-clip-text text-transparent">
              <Icon icon="mdi:brain" className="inline mr-2 text-primary_one" />
              Skill Tracker
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              What you know, what&apos;s next — and the order to learn it in.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setView("dashboard")}
              className={`px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 ${
                view === "dashboard"
                  ? "bg-primary_one text-[color:var(--primary-contrast)] shadow-lg shadow-primary_one/25"
                  : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-primary_one/60"
              }`}
            >
              <Icon icon="mdi:view-grid-outline" className="text-lg" />
              Dashboard
            </button>
            <button
              onClick={() => setView("roadmap")}
              className={`px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 ${
                view === "roadmap"
                  ? "bg-gradient-to-r from-primary_one to-primary_one text-[color:var(--primary-contrast)] shadow-lg shadow-primary_one/30"
                  : "bg-gradient-to-r from-primary_one/15 to-primary_one/15 text-primary_one border border-primary_one/40 hover:shadow-lg hover:shadow-primary_one/20"
              }`}
            >
              <Icon icon="mdi:map-marker-path" className="text-lg" />
              My Target
              {goals.length > 0 && (
                <span className="text-xs font-bold bg-white/25 rounded-full px-1.5 py-0.5">
                  {goals.length}
                </span>
              )}
            </button>
          </div>
        </motion.div>

        {/* Summary cards */}
        <motion.div
          variants={fadeIn("up", 0.25)}
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6"
        >
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 p-4 flex items-center gap-3 shadow-sm"
            >
              <span className="shrink-0 w-11 h-11 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center">
                <Icon icon={stat.icon} className="text-2xl" />
              </span>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-bold dark:text-gray-100 leading-tight">
                  {stat.value}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 truncate">
                  {stat.label}
                </p>
              </div>
            </div>
          ))}
        </motion.div>

        <AnimatePresence mode="wait">
          {view === "roadmap" ? (
            <motion.div
              key="roadmap"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-xl font-bold dark:text-gray-100 flex items-center gap-2">
                  <Icon icon="mdi:map-marker-path" className="text-primary_one" />
                  My Target — Learning Roadmap
                </h2>
                <button
                  onClick={() => openCreate("up-next")}
                  className="bg-primary_one hover:opacity-90 text-[color:var(--primary-contrast)] px-4 py-2 rounded-lg transition-all flex items-center gap-2"
                >
                  <Icon icon="mdi:plus" className="text-lg" />
                  Add Goal
                </button>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-5 flex items-center gap-1.5">
                <Icon icon="mdi:drag-vertical" className="text-primary_one" />
                Drag any step to change your learning order — it is saved
                automatically and kept on refresh.
              </p>

              {goals.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 p-10 text-center text-gray-400 dark:text-gray-500">
                  <Icon icon="mdi:map-outline" className="text-5xl mx-auto mb-3 block text-primary_one/50" />
                  <p className="font-medium">No learning goals yet</p>
                  <p className="text-sm mt-1">
                    Add skills to learn and build your roadmap.
                  </p>
                </div>
              ) : (
                <div className="relative pl-4 sm:pl-6">
                  {/* Timeline line */}
                  <div className="absolute left-[27px] sm:left-[35px] top-2 bottom-2 w-0.5 bg-gradient-to-b from-primary_one/60 via-primary_one/30 to-transparent" />
                  <Reorder.Group
                    axis="y"
                    values={goals}
                    onReorder={handleReorder}
                    className="relative space-y-3"
                  >
                    <AnimatePresence>
                      {goals.map((skill, i) => renderGoalCard(skill, i))}
                    </AnimatePresence>
                  </Reorder.Group>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="grid lg:grid-cols-2 gap-6 items-start"
            >
              {/* A. My Skills */}
              <motion.section variants={fadeIn("right", 0.3)}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-bold dark:text-gray-100 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-primary_one/10 text-primary_one flex items-center justify-center">
                      <Icon icon="mdi:check-decagram" />
                    </span>
                    My Skills
                    <span className="text-sm font-medium text-gray-400">
                      ({mySkills.length})
                    </span>
                  </h2>
                  <button
                    onClick={() => openCreate("my-skills")}
                    className="bg-primary_one hover:opacity-90 text-[color:var(--primary-contrast)] px-3 py-1.5 rounded-lg text-sm transition-all flex items-center gap-1"
                  >
                    <Icon icon="mdi:plus" />
                    Add Skill
                  </button>
                </div>
                {mySkills.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 p-8 text-center text-gray-400 dark:text-gray-500">
                    <Icon icon="mdi:brain" className="text-4xl mx-auto mb-2 block text-primary_one/50" />
                    <p className="text-sm">No skills added yet. Add your first skill.</p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <AnimatePresence>
                      {mySkills.map((skill) => (
                        <SkillCard
                          key={skill._id}
                          skill={skill}
                          onEdit={() => openEdit(skill)}
                          onDelete={() => handleDeleteSkill(skill._id)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </motion.section>

              {/* B. Up Next */}
              <motion.section variants={fadeIn("left", 0.35)}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-bold dark:text-gray-100 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-lg bg-primary_one/10 text-primary_one flex items-center justify-center">
                      <Icon icon="mdi:rocket-launch-outline" />
                    </span>
                    Up Next
                    <span className="text-sm font-medium text-gray-400">
                      ({goals.length})
                    </span>
                  </h2>
                  <button
                    onClick={() => openCreate("up-next")}
                    className="bg-primary_one hover:opacity-90 text-[color:var(--primary-contrast)] px-3 py-1.5 rounded-lg text-sm transition-all flex items-center gap-1"
                  >
                    <Icon icon="mdi:plus" />
                    Add Goal
                  </button>
                </div>
                <p className="text-xs text-gray-400 dark:text-gray-500 mb-3 flex items-center gap-1">
                  <Icon icon="mdi:drag-vertical" className="text-primary_one" />
                  Drag to set your learning order — first item is what to learn first.
                </p>
                {goals.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 p-8 text-center text-gray-400 dark:text-gray-500">
                    <Icon icon="mdi:target" className="text-4xl mx-auto mb-2 block text-primary_one/50" />
                    <p className="text-sm">
                      Nothing planned yet. Add a skill you want to learn next.
                    </p>
                  </div>
                ) : (
                  <Reorder.Group
                    axis="y"
                    values={goals}
                    onReorder={handleReorder}
                    className="space-y-3"
                  >
                    <AnimatePresence>
                      {goals.map((skill, i) => renderGoalCard(skill, i))}
                    </AnimatePresence>
                  </Reorder.Group>
                )}

                {goals.length > 0 && (
                  <button
                    onClick={() => setView("roadmap")}
                    className="mt-4 w-full py-2.5 rounded-xl border border-primary_one/40 text-primary_one font-medium hover:bg-primary_one/10 transition-all flex items-center justify-center gap-2"
                  >
                    <Icon icon="mdi:map-marker-path" />
                    View My Target Roadmap
                  </button>
                )}
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Roadmap at a glance (dashboard footer hint) */}
        {view === "dashboard" && goals.length > 0 && (
          <motion.div
            variants={fadeIn("up", 0.45)}
            className="mt-8 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 p-4 sm:p-5 shadow-sm"
          >
            <h3 className="font-bold dark:text-gray-100 flex items-center gap-2 mb-3">
              <Icon icon="mdi:map-marker-path" className="text-primary_one" />
              Your Learning Path
            </h3>
            <div className="flex flex-wrap items-center gap-y-2">
              {goals.map((g, i) => (
                <span key={g._id} className="flex items-center">
                  <span
                    className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full ${STATUS_STYLES[getLearningStatus(g)]}`}
                    title={
                      g.targetDate
                        ? `Target: ${formatTargetDate(g.targetDate)}`
                        : undefined
                    }
                  >
                    <span className="font-bold">{i + 1}.</span>
                    {g.skillName}
                    {g.targetDate && (
                      <span className="opacity-70 font-normal">
                        · {formatTargetDate(g.targetDate)}
                      </span>
                    )}
                  </span>
                  {i < goals.length - 1 && (
                    <Icon
                      icon="mdi:arrow-right"
                      className="mx-1.5 text-primary_one/60"
                    />
                  )}
                </span>
              ))}
            </div>
          </motion.div>
        )}

        {/* Modal Form */}
        <AnimatePresence>
          {isModalOpen && (
            <SkillForm
              isOpen={isModalOpen}
              initialValues={formInitialValues}
              onSubmit={handleFormSubmit}
              onClose={() => {
                setIsModalOpen(false);
                setEditingSkill(null);
              }}
            />
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default Skills;
