import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@iconify/react";
import {
  useGetAllDateEvents,
  useCreateDateEvent,
  useUpdateDateEvent,
  useDeleteDateEvent,
} from "../lib/eventApi";
import useAuth from "../hooks/useAuth";
import { DateEvent } from "../types/EventTypes";
import EventForm from "../components/Event/EventForm";
import EventCard from "../components/Event/EventCard";
import MiniCalendar from "../components/GoalsAddons/MiniCalendar";
import { toast } from "react-toastify";
import SimpleLoader from "../components/Ui/Loader/SimpleLoader";
import {
  formatDaysLeftLabel,
  getDaysLeft,
  parseDateOnly,
} from "../utils/dateUtils";

interface ApiResponse {
  dateEvents: DateEvent[];
}

type FilterTab = "upcoming" | "all" | "past";

function toInputDateString(dateValue: string): string {
  const parsed = parseDateOnly(dateValue);
  if (Number.isNaN(parsed.getTime())) return dateValue;
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const Dates = () => {
  const { user } = useAuth();
  const userId = user?._id as string;
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedEvent, setSelectedEvent] = useState<DateEvent | null>(null);
  const [filterTab, setFilterTab] = useState<FilterTab>("upcoming");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const { data, isLoading, isError, refetch } = useGetAllDateEvents(userId);
  const dateEvents: DateEvent[] =
    (data as unknown as ApiResponse)?.dateEvents || [];

  const createMutation = useCreateDateEvent();
  const updateMutation = useUpdateDateEvent();
  const deleteMutation = useDeleteDateEvent();

  const openModal = (event?: DateEvent) => {
    if (event) {
      setSelectedEvent({
        ...event,
        eventDate: toInputDateString(event.eventDate),
      });
    } else {
      setSelectedEvent(null);
    }
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (formData: DateEvent) => {
    if (selectedEvent?._id) {
      await updateMutation.mutateAsync({
        id: selectedEvent._id,
        data: formData,
      });
      toast.success("Updated Successfully");
    } else {
      await createMutation.mutateAsync(formData);
      toast.success("Created Successfully");
    }
    setIsModalOpen(false);
    refetch();
  };

  const handleDeleteEvent = async (id: string) => {
    await deleteMutation.mutateAsync({ id, userId });
    refetch();
    toast.success("Deleted");
  };

  const { upcomingEvents, pastEvents, todayCount } = useMemo(() => {
    const upcoming: DateEvent[] = [];
    const past: DateEvent[] = [];
    let today = 0;

    for (const ev of dateEvents) {
      const daysLeft = getDaysLeft(ev.eventDate);
      if (daysLeft === null || daysLeft >= 0) {
        upcoming.push(ev);
        if (daysLeft === 0) today += 1;
      } else {
        past.push(ev);
      }
    }

    upcoming.sort(
      (a, b) =>
        parseDateOnly(a.eventDate).getTime() -
        parseDateOnly(b.eventDate).getTime()
    );
    past.sort(
      (a, b) =>
        parseDateOnly(b.eventDate).getTime() -
        parseDateOnly(a.eventDate).getTime()
    );

    return { upcomingEvents: upcoming, pastEvents: past, todayCount: today };
  }, [dateEvents]);

  const filteredEvents = useMemo(() => {
    const base =
      filterTab === "upcoming"
        ? upcomingEvents
        : filterTab === "past"
        ? pastEvents
        : [...upcomingEvents, ...pastEvents];

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((ev) => ev.eventName.toLowerCase().includes(q));
  }, [filterTab, upcomingEvents, pastEvents, searchQuery]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[300px]">
        <SimpleLoader />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-red-500">
        <Icon icon="mdi:alert-circle-outline" className="text-4xl mb-2" />
        <p>Error fetching events</p>
      </div>
    );
  }

  return (
    <div className="h-full p-4 md:p-6 lg:p-8 dark:bg-gray-900 bg-gray-50 rounded-3xl mt-20 md:mt-10 lg:mt-0 overflow-y-auto scrollbar-none">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"
      >
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            Dates & Events
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Track important milestones, deadlines, and upcoming countdowns.
          </p>
        </div>

        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 bg-primary_one text-white font-medium rounded-xl shadow-sm hover:bg-primary_one/90 transition-colors"
          onClick={() => openModal()}
        >
          <Icon icon="mdi:plus" className="text-xl" />
          Add Date
        </motion.button>
      </motion.div>

      {/* Main Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Main Column: Filters + Event Cards */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-5">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-gray-800/70 p-3 rounded-2xl border border-gray-200 dark:border-gray-700/80">
            <div className="flex items-center gap-1.5">
              {(
                [
                  {
                    id: "upcoming",
                    label: `Upcoming (${upcomingEvents.length})`,
                  },
                  { id: "all", label: `All (${dateEvents.length})` },
                  { id: "past", label: `Past (${pastEvents.length})` },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    filterTab === tab.id
                      ? "bg-primary_one text-white shadow-sm"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/60"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Icon
                icon="mdi:magnify"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-base"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-900/60 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-primary_one"
              />
            </div>
          </div>

          {/* Events Grid or Empty State */}
          {filteredEvents.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              <AnimatePresence mode="popLayout">
                {filteredEvents.map((event) => (
                  <EventCard
                    key={event._id}
                    event={event}
                    onEdit={() => openModal(event)}
                    onDelete={() => handleDeleteEvent(event._id!)}
                  />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-12 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 bg-white/60 dark:bg-gray-800/30 text-center">
              <div className="p-3 rounded-2xl bg-primary_one/10 text-primary_one mb-3">
                <Icon icon="mdi:calendar-blank-outline" className="text-3xl" />
              </div>
              <p className="text-base font-semibold text-gray-800 dark:text-gray-200">
                {dateEvents.length === 0
                  ? "No dates added yet"
                  : "No matching events"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-4">
                {dateEvents.length === 0
                  ? "Add your first important date to start tracking countdowns."
                  : "Try switching tabs or clearing your search."}
              </p>
              {dateEvents.length === 0 && (
                <button
                  type="button"
                  onClick={() => openModal()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-primary_one text-white rounded-xl hover:bg-primary_one/90 transition-colors"
                >
                  <Icon icon="mdi:plus" className="text-base" />
                  Add Date
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right / Secondary Column: Collapsible Calendar & Upcoming Summary */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          <MiniCalendar />

          <div className="rounded-2xl border border-gray-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/60 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                Upcoming Events
              </h2>
              {todayCount > 0 && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                  {todayCount} today
                </span>
              )}
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="space-y-2.5 max-h-80 overflow-y-auto scrollbar-none pr-0.5">
                {upcomingEvents.slice(0, 6).map((ev) => {
                  const daysLeft = getDaysLeft(ev.eventDate) ?? 0;
                  const parsed = parseDateOnly(ev.eventDate);
                  return (
                    <div
                      key={ev._id}
                      onClick={() => openModal(ev)}
                      className="cursor-pointer p-2.5 rounded-xl border border-gray-100 dark:border-gray-700/70 hover:border-primary_one/60 dark:hover:border-primary_one/60 bg-gray-50/70 dark:bg-gray-900/40 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-gray-800 dark:text-gray-100 truncate">
                          {ev.eventName}
                        </p>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${
                            daysLeft === 0
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                              : daysLeft === 1
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
                              : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                          }`}
                        >
                          {daysLeft === 0
                            ? "0 days left"
                            : formatDaysLeftLabel(daysLeft)}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                        {parsed.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-gray-500 dark:text-gray-400 py-3 text-center">
                No upcoming events
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Modal Form */}
      <AnimatePresence>
        {isModalOpen && (
          <EventForm
            isOpen={isModalOpen}
            initialValues={
              selectedEvent || { userId, eventName: "", eventDate: "" }
            }
            onSubmit={handleFormSubmit}
            onClose={() => setIsModalOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dates;
