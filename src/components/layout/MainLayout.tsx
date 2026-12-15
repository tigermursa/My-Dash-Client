import Sidebar from "./Sidebar";
import { useWaterReminderEngine } from "../../hooks/useWaterReminder";
import { usePomodoroEngine } from "../../hooks/usePomodoro";
import useNavFeature from "../../hooks/useNavFeature";
import useAuth from "../../hooks/useAuth";
import useMyDutyShortcut from "../../hooks/useMyDutyShortcut";
import { usePendingTodoReminderEngine } from "../../hooks/usePendingTodoReminder";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Background engines keep running while navigating / tab is in background.
  // Disabled entirely when Focus & Wellness is off in Settings (nav toggle);
  // timer/reminder preferences in localStorage are preserved.
  const { enabled: focusEnabled } = useNavFeature("/focus");
  const { user } = useAuth();
  useWaterReminderEngine(focusEnabled);
  usePomodoroEngine(focusEnabled);
  // Every-3-hours pending-Todo reminder (own on/off in Settings).
  usePendingTodoReminderEngine();
  // Global "D" shortcut → /my-duty (admin-only).
  useMyDutyShortcut();

  return (
    <div className="flex h-screen bg-transparent transition-colors duration-200">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto lg:m-5 lg:ml-0 lg:rounded-3xl lg-ds-shell-border lg:bg-white/40 lg:shadow-panel lg:dark:bg-gray-900/40">
        <main className="flex-1 p-0 lg:p-3 lg:pt-1 2xl:p-8 2xl:pt-2">
          {user?.isDemo && (
            <div
              role="note"
              className="mx-4 mt-4 flex items-start gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-800 lg:mx-0 lg:mt-0 dark:border-neutral-900/60 dark:bg-neutral-950/40 dark:text-neutral-200"
            >
              <span aria-hidden>🎭</span>
              <p>
                <strong>Demo Mode.</strong> You are using a shared demo
                account. Do not enter personal or sensitive information.
                Most features are read-only here — you can still use Today
                Todo (max 4) and one note. Theme changes are saved on this
                device.
              </p>
            </div>
          )}
          {children}
          {/* Spacer so the fixed mobile bottom nav never covers page content */}
          <div aria-hidden className="h-20 lg:hidden" />
        </main>
      </div>
    </div>
  );
}
