import { toastApiError } from "../utils/apiError";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchNavItemsByUser, updateNavItems } from "../lib/navItemsApi";
import { SubmitHandler } from "react-hook-form";
import { FaEdit } from "react-icons/fa";
import { toast } from "react-toastify";
import ToggleButton from "../components/Ui/Buttons/ToggleButton/ToggleButton";
import ThemeToggle from "../components/ThemeToggle";
import { Icon } from "@iconify/react/dist/iconify.js";
import { NavItem } from "../types/NavTypes";
import useAuth from "../hooks/useAuth";
import NavItemsUpdateModal from "../components/modals/NavItemsUpdateModal";
import ProfileSettings from "../components/Settings/ProfileSettings";
import ColorPicker from "../components/Ui/ColorPicker/ColorPicker";
import { useTheme, type Theme } from "../contexts/ThemeContext";
import NotificationSettingsCard from "../components/Settings/NotificationSettingsCard";
import FontSettingsCard from "../components/Settings/FontSettingsCard";

/** Light / Dark / Pure Dark mode selector (color presets above still apply to Light & Dark). */
const ThemeModeSelector: React.FC = () => {
  const { theme, setThemeMode } = useTheme();
  const modes: Array<{ id: Theme; label: string; icon: string; hint: string }> = [
    { id: "light", label: "Light", icon: "mdi:white-balance-sunny", hint: "Bright & clean" },
    { id: "dark", label: "Dark", icon: "mdi:moon-waning-crescent", hint: "Deep navy charcoal" },
    { id: "pure-dark", label: "Pure Dark", icon: "mdi:moon-full", hint: "True black, monochrome" },
  ];
  return (
    <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme mode">
      {modes.map((m) => {
        const active = theme === m.id;
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setThemeMode(m.id)}
            className={`rounded-xl border p-3 text-left transition active:scale-[0.98] ${
              active
                ? "border-primary_one bg-primary_one/10 ring-1 ring-primary_one/40"
                : "border-gray-200 hover:border-primary_one/40 dark:border-white/10"
            }`}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
              <Icon icon={m.icon} className="text-primary_one" />
              {m.label}
              {active && <Icon icon="mdi:check-circle" className="ml-auto text-primary_one" />}
            </span>
            <span className="mt-0.5 block text-[11px] text-gray-400">{m.hint}</span>
          </button>
        );
      })}
    </div>
  );
};

const Settings = () => {
  const { user } = useAuth();

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["navitems", user?._id],
    queryFn: () => fetchNavItemsByUser(user?._id as string),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedNavItem, setSelectedNavItem] = useState<NavItem | null>(null);

  const handleUpdate: SubmitHandler<NavItem> = async (updatedData) => {
    if (selectedNavItem) {
      try {
        await updateNavItems(selectedNavItem.id, updatedData);
        refetch();
        setIsModalOpen(false);
        toast.success("Updated successfully!");
      } catch (error) {
        console.error("Failed to update nav item:", error);
        toastApiError(error, "Failed to update nav item");
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-screen text-neutral-500">
        Error loading navigation items
      </div>
    );
  }

  const navItems: NavItem[] = (data?.data || []).filter(
    (item) => item.name !== "My Duty",
  );

  const openModal = (item: NavItem) => {
    setSelectedNavItem(item);
    setIsModalOpen(true);
  };

  return (
    <div className="text-gray-800 dark:text-gray-100 mt-20 md:mt-18 lg:mt-0 h-full overflow-y-auto ds-scroll p-4 sm:p-6">
      <div className=" flex justify-between items-center ">
        <div className="flex items-center">
          <h1 className="p-2 text-xl font-semibold flex items-center gap-1">
            Settings Page{" "}
            <span className="animate-spin">
              <Icon icon="mdi:cog" className="h-6 w-6" />
            </span>
          </h1>
          <div className=" hidden lg:block">
            <ThemeToggle />
          </div>
        </div>
        <ColorPicker />
      </div>

      <ThemeModeSelector />

      <ProfileSettings />

      <NotificationSettingsCard />

      <FontSettingsCard />

      <h2 className="mt-6 flex items-center gap-2 px-1 text-sm font-bold text-gray-800 dark:text-gray-100">
        <Icon icon="mdi:view-grid-outline" className="text-primary_one" />
        Navigation visibility
      </h2>
      <p className="px-1 pt-0.5 text-xs text-gray-500 dark:text-gray-400">
        Toggle any item — including Focus &amp; Wellness and Salah Tracker
        (Wellness group) — to show or hide it in the sidebar. Turning a
        feature off also blocks its page; saved data is kept.
      </p>

      <div className=" bg-gray-50 dark:bg-gray-900 mt-3">
        <div className="ds-card overflow-x-auto">
          <table className="min-w-[480px] w-full table-auto text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-primary_one/15 to-primary_one/5 dark:from-primary_one/20 dark:to-transparent text-gray-700 dark:text-gray-200">
                <th className="px-6 py-3 text-left">ID</th>
                <th className="px-6 py-3 text-left">Name</th>
                <th className="px-6 py-3 text-left">Group</th>
                <th className="px-6 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {navItems.map((item) => (
                <tr
                  key={item.id}
                  className="even:bg-gray-100 dark:even:bg-gray-800"
                >
                  <td className="px-6 py-3">{item.id}</td>
                  <td className="px-6 py-3">{item.name}</td>
                  <td className="px-6 py-3">{item.group}</td>
                  <td className="px-6 py-3 text-center">
                    <div className="flex justify-center space-x-4">
                      <FaEdit
                        className="cursor-pointer text-neutral-500 hover:text-neutral-700"
                        onClick={() => openModal(item)}
                      />
                      <ToggleButton
                        itemId={item.id}
                        initialIsShow={item.isShow}
                        refetch={refetch}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && selectedNavItem && (
        <NavItemsUpdateModal
          isOpen={isModalOpen}
          navItem={selectedNavItem}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleUpdate}
        />
      )}
    </div>
  );
};

export default Settings;
