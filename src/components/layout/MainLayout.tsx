import Sidebar from "./Sidebar";
import { useWaterReminderEngine } from "../../hooks/useWaterReminder";
import { usePomodoroEngine } from "../../hooks/usePomodoro";
import useNavFeature from "../../hooks/useNavFeature";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Background engines keep running while navigating / tab is in background.
  // Disabled entirely when Focus & Wellness is off in Settings (nav toggle);
  // timer/reminder preferences in localStorage are preserved.
  const { enabled: focusEnabled } = useNavFeature("/focus");
  useWaterReminderEngine(focusEnabled);
  usePomodoroEngine(focusEnabled);

  return (
    <div className="flex h-screen bg-transparent transition-colors duration-200">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto lg:m-5 lg:ml-0 lg:rounded-3xl lg-ds-shell-border lg:bg-white/40 lg:shadow-panel lg:dark:bg-gray-900/40">
        <main className="flex-1 p-0 lg:p-3 lg:pt-1 2xl:p-8 2xl:pt-2">
          {children}
          {/* Spacer so the fixed mobile bottom nav never covers page content */}
          <div aria-hidden className="h-20 lg:hidden" />
        </main>
      </div>
    </div>
  );
}
