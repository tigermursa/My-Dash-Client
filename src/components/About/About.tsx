import { Icon } from "@iconify/react";
import { motion } from "framer-motion";
import { fadeIn, staggerContainer } from "../../utils/motions";
import { APP_NAME, APP_VERSION_LABEL } from "../../config/appInfo";

const HIGHLIGHTS = [
  { icon: "mdi:shield-check-outline", label: "Stay organized" },
  { icon: "mdi:target", label: "Track your goals" },
  { icon: "mdi:checkbox-marked-circle-outline", label: "Manage tasks efficiently" },
  { icon: "mdi:folder-star-outline", label: "Working on projects" },
  { icon: "mdi:calendar-heart-outline", label: "Tracking important dates" },
  { icon: "mdi:link-variant", label: "Saving useful links" },
];

const About = () => {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={staggerContainer(0.12, 0.15)}
      className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8 dark:bg-gray-900"
    >
      <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6">
        {/* Hero / introduction */}
        <motion.section
          variants={fadeIn("down", 0.2)}
          className="relative overflow-hidden rounded-3xl border border-primary_one/30 bg-gradient-to-br from-primary_one/15 via-white to-white dark:from-primary_one/20 dark:via-gray-900 dark:to-gray-900 p-6 sm:p-10 text-center shadow-sm"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-primary_one/15 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-primary_one/10 blur-3xl"
          />
          <span className="relative mx-auto flex h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem] items-center justify-center rounded-3xl bg-gradient-to-br from-primary_one to-primary_one/60 text-[color:var(--primary-contrast)] shadow-glow">
            <Icon icon="simple-icons:ericsson" className="text-3xl sm:text-4xl" />
          </span>
          <motion.h1
            variants={fadeIn("up", 0.3)}
            className="relative flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-3xl sm:text-5xl font-extrabold tracking-wide text-primary_one mt-5"
          >
            {APP_NAME}
            <span className="inline-flex items-center gap-1 rounded-full bg-primary_one px-3 py-1 text-xs font-bold uppercase tracking-wider text-[color:var(--primary-contrast)] shadow-sm sm:text-sm">
              <Icon icon="mdi:tag-outline" className="text-sm" />
              {APP_VERSION_LABEL}
            </span>
          </motion.h1>
          <motion.p
            variants={fadeIn("up", 0.4)}
            className="relative text-gray-600 dark:text-gray-300 mt-3 text-base sm:text-lg"
          >
            Your personal dashboard to boost and maintain your progress.
          </motion.p>
        </motion.section>

        {/* About Mydash */}
        <motion.section
          variants={fadeIn("up", 0.35)}
          className="rounded-3xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 p-6 sm:p-8 shadow-sm"
        >
          <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2 mb-4">
            <span className="w-9 h-9 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center shrink-0">
              <Icon icon="mdi:information-outline" className="text-xl" />
            </span>
            About Mydash
          </h2>
          <div className="space-y-4 text-gray-600 dark:text-gray-300 leading-relaxed">
            <p>
              Mydash is designed to help you stay organized, track your goals, and
              manage your tasks efficiently. Whether you're working on projects,
              tracking important dates, or saving useful links, Mydash is here to
              make your life easier.
            </p>
            <p>
              A single personal space to plan your days, track your progress,
              and keep everything important in one place.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 mt-6">
            {HIGHLIGHTS.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary_one/10 text-primary_one text-sm font-medium"
              >
                <Icon icon={item.icon} />
                {item.label}
              </span>
            ))}
          </div>
        </motion.section>

        {/* Contact */}
        <motion.section
          variants={fadeIn("up", 0.45)}
          className="rounded-3xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 p-6 sm:p-8 shadow-sm"
        >
          <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2 mb-5">
            <span className="w-9 h-9 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center shrink-0">
              <Icon icon="mdi:account-circle-outline" className="text-xl" />
            </span>
            Get in Touch
          </h2>

          <div className="flex items-center gap-4 pb-5 mb-5 border-b border-gray-100 dark:border-gray-700">
            <span className="w-12 h-12 rounded-full bg-gradient-to-br from-primary_one to-primary_one/70 text-[color:var(--primary-contrast)] flex items-center justify-center shrink-0">
              <Icon icon="mdi:account" className="text-2xl" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-primary_one text-lg leading-tight">
                Mursalin Hossain
              </p>
              <p className="text-gray-500 dark:text-gray-400">Developer</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <motion.a
              href="mailto:mursalinhossain377@gmail.com"
              whileHover={{ y: -2 }}
              className="flex items-center gap-3 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 hover:border-primary_one/60 hover:bg-primary_one/5 transition-all group"
            >
              <span className="w-10 h-10 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center shrink-0 group-hover:bg-primary_one group-hover:text-[color:var(--primary-contrast)] transition-colors">
                <Icon icon="mdi:email-outline" className="text-xl" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs text-gray-400">Email</span>
                <span className="block text-sm font-medium text-primary_one truncate">
                  mursalinhossain377@gmail.com
                </span>
              </span>
            </motion.a>

            <motion.a
              href="https://mursalinhossain.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ y: -2 }}
              className="flex items-center gap-3 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 hover:border-primary_one/60 hover:bg-primary_one/5 transition-all group"
            >
              <span className="w-10 h-10 rounded-xl bg-primary_one/10 text-primary_one flex items-center justify-center shrink-0 group-hover:bg-primary_one group-hover:text-[color:var(--primary-contrast)] transition-colors">
                <Icon icon="mdi:web" className="text-xl" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-gray-400">Portfolio</span>
                <span className="block text-sm font-medium text-primary_one truncate">
                  Visit My Portfolio
                </span>
              </span>
              <Icon
                icon="mdi:open-in-new"
                className="text-gray-300 dark:text-gray-600 shrink-0"
              />
            </motion.a>
          </div>
        </motion.section>

        {/* Footer */}
        <motion.p
          variants={fadeIn("up", 0.55)}
          className="text-center text-sm text-gray-400 dark:text-gray-500 pb-2"
        >
          © {new Date().getFullYear()} {APP_NAME} · {APP_VERSION_LABEL}. All
          rights reserved.
        </motion.p>
      </div>
    </motion.div>
  );
};

export default About;
