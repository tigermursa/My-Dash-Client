import { Navigate } from "react-router-dom";
import { Icon } from "@iconify/react";
import useNavFeature from "../hooks/useNavFeature";
import SalahTracker from "../components/Salah/SalahTracker";

/**
 * Page-17: Daily Salah Tracker (`/salah-tracker`).
 * Visibility is managed in Settings via the nav table (Wellness group):
 * when its row is off, direct navigation redirects home and the BE record
 * APIs return 403. Existing records are preserved.
 */
const Page17 = () => {
  const { enabled, isLoading } = useNavFeature("/salah-tracker");

  if (isLoading) {
    return (
      <p className="flex h-full items-center justify-center gap-2 text-sm text-gray-400">
        <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading…
      </p>
    );
  }

  if (!enabled) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="ds-shell-border h-full overflow-hidden rounded-3xl border bg-white dark:bg-gray-950">
      <SalahTracker />
    </div>
  );
};

export default Page17;
