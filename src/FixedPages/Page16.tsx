import { motion } from "framer-motion";
import { Icon } from "@iconify/react";
import { fadeIn, staggerContainer } from "../utils/motions";
import WaterReminder from "../components/Focus/WaterReminder";
import PomodoroTimer from "../components/Focus/PomodoroTimer";

const FocusWellness = () => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={staggerContainer(0.1, 0.15)}
    className="p-4 md:p-8 mt-16 md:mt-10 lg:mt-0"
  >
    <div className="max-w-7xl mx-auto">
      <motion.header variants={fadeIn("down", 0.15)} className="mb-6">
        <h1 className="ds-page-title flex items-center gap-2">
          <Icon icon="mdi:timer-sand" className="text-primary_one" />
          Focus &amp; Wellness
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
          Gentle water reminders and a pomodoro timer — small routines that
          keep you focused and hydrated.
        </p>
      </motion.header>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <motion.div variants={fadeIn("right", 0.25)}>
          <WaterReminder />
        </motion.div>
        <motion.div variants={fadeIn("left", 0.35)}>
          <PomodoroTimer />
        </motion.div>
      </div>
    </div>
  </motion.div>
);

export default FocusWellness;
