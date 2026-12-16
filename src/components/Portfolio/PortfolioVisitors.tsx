import { useState } from "react";
import { Icon } from "@iconify/react";
import { formatDateOnly } from "../../utils/dateUtils";
import { usePortfolioVisitors } from "../../lib/portfolioApi";

const truncate = (s: string, n: number) =>
  s.length > n ? `${s.slice(0, n)}…` : s;

export const PortfolioVisitors: React.FC = () => {
  const [page, setPage] = useState(1);
  const { data, isPending, isError } = usePortfolioVisitors(page);
  const visitors = data?.visitors ?? [];

  return (
    <section className="ds-card p-5">
      <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
        <Icon icon="mdi:account-group-outline" className="text-primary_one" />
        Visitors
        <span className="text-xs font-medium text-gray-400">
          (owner visits excluded · IPs are never shown)
        </span>
      </h2>

      {isPending ? (
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
          <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading visitors…
        </p>
      ) : isError ? (
        <p className="py-10 text-center text-sm text-red-500">
          Could not load visitors. Check the backend deployment and try again.
        </p>
      ) : visitors.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-400 dark:text-gray-500">
          No visitors yet.
        </p>
      ) : (
        <div className="ds-table-wrap mt-3">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] uppercase tracking-wide text-gray-400 dark:border-white/10">
                <th className="py-2 pr-3 font-semibold">Last seen</th>
                <th className="py-2 pr-3 font-semibold">Visits</th>
                <th className="py-2 pr-3 font-semibold">Referrer</th>
                <th className="py-2 font-semibold">Device</th>
              </tr>
            </thead>
            <tbody>
              {visitors.map((v) => (
                <tr
                  key={v._id}
                  className="border-b border-gray-100 dark:border-white/5"
                >
                  <td className="whitespace-nowrap py-2.5 pr-3 text-gray-700 dark:text-gray-200">
                    {formatDateOnly(v.lastSeenAt)}
                  </td>
                  <td className="py-2.5 pr-3 font-bold tabular-nums text-gray-900 dark:text-white">
                    {v.visitCount}
                  </td>
                  <td className="max-w-44 truncate py-2.5 pr-3 text-gray-500 dark:text-gray-400">
                    {v.referrer || "direct"}
                  </td>
                  <td
                    className="max-w-56 truncate py-2.5 text-xs text-gray-400"
                    title={v.userAgent}
                  >
                    {truncate(v.userAgent, 60) || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total > data.limit && (
        <div className="mt-3 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="ds-btn-ghost disabled:opacity-40"
          >
            <Icon icon="mdi:chevron-left" /> Prev
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Page {data.page} · {data.total} visitors
          </span>
          <button
            type="button"
            disabled={page * data.limit >= data.total}
            onClick={() => setPage((p) => p + 1)}
            className="ds-btn-ghost disabled:opacity-40"
          >
            Next <Icon icon="mdi:chevron-right" />
          </button>
        </div>
      )}
    </section>
  );
};
