import { Icon } from "@iconify/react";
import { useQueryClient } from "@tanstack/react-query";
import { PortfolioMessages } from "../components/Portfolio/PortfolioMessages";
import { PortfolioVisitors } from "../components/Portfolio/PortfolioVisitors";
import { usePortfolioStats } from "../lib/portfolioApi";

const StatCard: React.FC<{
  label: string;
  value: string;
  icon: string;
  tone: string;
}> = ({ label, value, icon, tone }) => (
  <div className="ds-card p-4">
    <div className="flex items-center gap-3">
      <span
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${tone}`}
      >
        <Icon icon={icon} className="text-xl" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xl font-bold tabular-nums text-gray-900 dark:text-white">
          {value}
        </p>
        <p className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
          {label}
        </p>
      </div>
    </div>
  </div>
);

/** Admin-only portfolio inbox (AdminRoute) — visitor stats + contact messages. */
const PortfolioPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { data: stats, isPending, isError, refetch } = usePortfolioStats();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["portfolio-stats"] });
    queryClient.invalidateQueries({ queryKey: ["portfolio-messages"] });
    queryClient.invalidateQueries({ queryKey: ["portfolio-visitors"] });
    void refetch();
  };

  return (
    <div className="ds-page space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="ds-page-title">Portfolio Inbox</h1>
          <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-gray-400">
            Visitors and contact messages from your public portfolio site.
            Owner visits are tracked separately and excluded from counts.
          </p>
        </div>
        <button type="button" onClick={refresh} className="ds-btn-ghost text-sm">
          <Icon icon="mdi:refresh" /> Refresh
        </button>
      </div>

      {isPending ? (
        <p className="flex items-center justify-center gap-2 py-12 text-sm text-gray-400">
          <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
          portfolio stats…
        </p>
      ) : isError ? (
        <div className="ds-card p-8 text-center">
          <p className="text-sm text-red-500">
            Could not load portfolio stats. The portfolio backend (v22) may
            not be deployed yet.
          </p>
          <button type="button" onClick={refresh} className="ds-btn-primary mt-3 text-sm">
            Try again
          </button>
        </div>
      ) : stats ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard
            label="Total unique visitors"
            value={String(stats.totalUniqueVisitors)}
            icon="mdi:account-group-outline"
            tone="bg-primary_one/10 text-primary_one ring-primary_one/20"
          />
          <StatCard
            label="Today's visitors"
            value={String(stats.todayVisitors)}
            icon="mdi:calendar-today-outline"
            tone="bg-primary_one/10 text-primary_one ring-primary_one/20"
          />
          <StatCard
            label="Unread messages"
            value={String(stats.unreadMessages)}
            icon="mdi:email-alert-outline"
            tone="bg-primary_one/10 text-primary_one ring-primary_one/20"
          />
          <StatCard
            label="Total messages"
            value={String(stats.totalMessages)}
            icon="mdi:email-outline"
            tone="bg-primary_one/10 text-primary_one ring-primary_one/20"
          />
        </div>
      ) : null}

      <PortfolioMessages />
      <PortfolioVisitors />
    </div>
  );
};

export default PortfolioPage;
