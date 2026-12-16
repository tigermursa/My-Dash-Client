import { Icon } from "@iconify/react";
import { useTheme } from "../contexts/ThemeContext";

const MODE_META = {
  light: {
    icon: "mdi:white-balance-sunny",
    title: "Light theme — switch to Dark",
  },
  dark: {
    icon: "mdi:moon-waning-crescent",
    title: "Dark theme — switch to Pure Dark",
  },
  "pure-dark": {
    icon: "mdi:moon-full",
    title: "Pure Dark theme — switch to Light",
  },
} as const;

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const meta = MODE_META[theme];

  return (
    <button
      onClick={toggleTheme}
      className="rounded-full bg-white p-2 text-gray-800 transition-colors duration-200 hover:bg-gray-100 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-white/10"
      aria-label="Toggle theme"
      title={meta.title}
    >
      <Icon icon={meta.icon} className="h-5 w-5 lg:h-6 lg:w-6" />
    </button>
  );
}
