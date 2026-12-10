import React, { ReactNode, useMemo } from "react";
import MiniCalendar from "../GoalsAddons/MiniCalendar";
import { useGetAllDateEvents } from "../../lib/eventApi";
import useAuth from "../../hooks/useAuth";
import SimpleLoader from "../Ui/Loader/SimpleLoader";
import { DateEvent } from "../../types/EventTypes";
import { getDaysLeft, parseDateOnly } from "../../utils/dateUtils";

interface LayoutWithCalendarProps {
  children: ReactNode;
}

interface ApiResponse {
  dateEvents: DateEvent[];
}

interface UpcomingEventItem {
  event: DateEvent;
  parsedDate: Date;
  daysLeft: number;
}

// Group upcoming (today or future) events by Month Year in chronological order
const groupUpcomingEventsByMonth = (events: DateEvent[]) => {
  const upcoming: UpcomingEventItem[] = events
    .map((event) => {
      const parsedDate = parseDateOnly(event.eventDate);
      const daysLeft = getDaysLeft(event.eventDate);
      return { event, parsedDate, daysLeft };
    })
    .filter(
      (item): item is UpcomingEventItem =>
        item.daysLeft !== null &&
        item.daysLeft >= 0 &&
        !Number.isNaN(item.parsedDate.getTime())
    )
    .sort((a, b) => a.parsedDate.getTime() - b.parsedDate.getTime());

  const grouped = upcoming.reduce((acc, item) => {
    const month = item.parsedDate.toLocaleString("default", { month: "long" });
    const year = item.parsedDate.getFullYear();
    const key = `${month} ${year}`;

    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(item);
    return acc;
  }, {} as Record<string, UpcomingEventItem[]>);

  return Object.entries(grouped);
};

const formatCountdownBadge = (daysLeft: number) => {
  if (daysLeft === 0) return "Today · 0 days left";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
};

const LayoutWithCalendar: React.FC<LayoutWithCalendarProps> = ({
  children,
}) => {
  const { user } = useAuth();
  const userId = user?._id as string;

  const { data, isLoading } = useGetAllDateEvents(userId);

  const dateEvents: DateEvent[] =
    (data as unknown as ApiResponse)?.dateEvents || [];

  const groupedEvents = useMemo(
    () => groupUpcomingEventsByMonth(dateEvents),
    [dateEvents]
  );

  return (
    <div className="flex flex-col sm:flex-row h-full dark:bg-gray-900 mt-20 md:mt-10 lg:mt-0">
      {/* Main Content Section */}
      <div className="w-full sm:w-[70%] lg:w-[65%] xl:w-[70%] h-full mx-auto">
        <div className="h-full overflow-y-auto scrollbar-none">{children}</div>
      </div>

      {/* Calendar and Upcoming Events Sidebar */}
      <div className="hidden xl:flex flex-col w-full sm:w-[30%] xl:w-[30%] 2xl:w-[25%] sm:border-l border-gray-200 dark:border-gray-700/80 p-4 sm:h-[calc(100vh-100px)]">
        <div className="shrink-0">
          <MiniCalendar />
        </div>

        {/* Events Container - expands automatically when calendar collapses */}
        <div className="mt-5 flex-1 min-h-0 overflow-y-auto scrollbar-none">
          <h3 className="text-xs font-semibold uppercase tracking-wider mb-3 text-gray-600 dark:text-gray-400">
            Upcoming Events
          </h3>

          {isLoading ? (
            <SimpleLoader />
          ) : groupedEvents.length ? (
            <div className="pr-1">
              {groupedEvents.map(([monthYear, items]) => (
                <div key={monthYear} className="mb-5">
                  <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2.5 uppercase tracking-wide">
                    {monthYear}
                  </div>

                  <div className="space-y-2.5">
                    {items.map(({ event, parsedDate, daysLeft }) => (
                      <div
                        key={event._id}
                        className="bg-white dark:bg-gray-800/70 p-3.5 border border-gray-200 dark:border-gray-700 hover:border-primary_one dark:hover:border-primary_one rounded-xl shadow-sm transition-all duration-200"
                      >
                        <div className="flex flex-col">
                          <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate mb-1.5">
                            {event.eventName}
                          </h4>
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              {parsedDate.toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                            <span
                              className={`text-xs font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                                daysLeft === 0
                                  ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                                  : daysLeft === 1
                                  ? "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
                                  : "bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200"
                              }`}
                            >
                              {formatCountdownBadge(daysLeft)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-6">
              No upcoming events found
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LayoutWithCalendar;
