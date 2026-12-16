import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { Link, useLocation } from "react-router-dom";

import { fetchNavItemsByUser } from "../../lib/navItemsApi";
import { useQuery } from "@tanstack/react-query";
import useAuth from "../../hooks/useAuth";
import { NavItem } from "../../types/NavTypes";
import LogoutButton from "../Ui/Buttons/LogoutButton/LogoutButton";
import ThemeToggle from "../ThemeToggle";
import SimpleLoader from "../Ui/Loader/SimpleLoader";
import MiniLoader from "../Ui/Loader/MiniLoader";

export default function Sidebar() {
  const location = useLocation();
  const pathname = location.pathname;

  const { user } = useAuth();

  // Fetching nav items from the backend with React Query
  const { data, error, isLoading } = useQuery({
    queryKey: ["navitems", user?._id],
    queryFn: () => fetchNavItemsByUser(user?._id as string),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });

  const isActive = (href: string) => pathname === href;

  // Mobile drawer state: closes on navigation; locks body scroll while open.
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  // Refined active states: subtle primary tint (never a solid/glowing
  // block — avoids harsh bright tiles, esp. in Pure Dark where the
  // primary is soft white). Distinction comes from tint + weight +
  // the left accent bar rendered alongside.
  const navLinkClass = (active: boolean) =>
    `group relative flex min-h-9 items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] leading-5 transition-all duration-200 ${
      active
        ? "bg-primary_one/10 font-semibold text-gray-900 dark:bg-white/10 dark:text-neutral-50"
        : "font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-neutral-100"
    }`;

  const navIconTile = (active: boolean) =>
    `flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ${
      active
        ? "bg-primary_one/15 text-primary_one dark:bg-white/10 dark:text-neutral-100"
        : "bg-gray-100 text-gray-500 group-hover:bg-primary_one/15 group-hover:text-primary_one dark:bg-white/5 dark:text-gray-300 dark:group-hover:text-neutral-100"
    }`;

  // Handle loading and error states
  if (isLoading) {
    return (
      <aside className="hidden w-60 shrink-0 flex-col rounded-3xl ds-shell-border bg-gradient-to-b from-white to-slate-50 shadow-panel dark:from-primarydarkbg dark:to-gray-900 pd:from-neutral-950 pd:via-neutral-950 pd:to-neutral-900 lg:flex m-5">
        <SimpleLoader />
      </aside>
    );
  }

  if (error instanceof Error) {
    console.error("Error fetching nav items:", error);
    return <div>Error loading navigation items</div>;
  }

  const navData: NavItem[] = data?.data ?? [];

  // Icon overrides for DB rows seeded with a non-existent Iconify name
  // (mdi:cellphone-clock returns 404 and renders blank). The backend
  // also self-heals the stored row; this keeps the tile correct even
  // before that redeploy lands.
  const navIcon = (item: NavItem): string =>
    item.href === "/screen-time" ? "mdi:cellphone-check" : item.icon;

  // DB rows named "My Duty" stay hidden; admins get the hardcoded
  // admin-only /my-duty link in the Admin group below instead.
  const navItems = navData.filter(
    (item) =>
      item.isShow &&
      item.name !== "My Duty" &&
      // Screen Time, Bank and Weekly Review are unavailable to demo (FE + BE).
      !(
        user?.isDemo &&
        ["/screen-time", "/bank", "/weekly-review"].includes(item.href)
      )
  );

  // Group navItems by 'group' key
  const groupedNavItems: Record<string, NavItem[]> = navItems.reduce(
    (acc: Record<string, NavItem[]>, item: NavItem) => {
      if (!acc[item.group]) acc[item.group] = [];
      acc[item.group].push(item);
      return acc;
    },
    {}
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col overflow-hidden rounded-3xl ds-shell-border bg-gradient-to-b from-white via-white to-primary_one/10 shadow-panel dark:from-primarydarkbg dark:via-primarydarkbg dark:to-primary_one/10 pd:from-neutral-950 pd:via-neutral-950 pd:to-neutral-900 lg:flex m-5">
        {/* Brand */}
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary_one to-primary_one/60 text-[color:var(--primary-contrast)] shadow-glow">
              <Icon icon="simple-icons:ericsson" width="19" height="19" />
            </span>
            <div className="leading-none">
              <h1 className="text-[24px] bebas-neue-regular text-gray-900 dark:text-white">
                My D<span className="text-primary_one">a</span>sh
              </h1>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-gray-400 dark:text-gray-500">
                Personal dashboard
              </p>
            </div>
          </div>
        </div>

        <nav className="ds-scroll flex-1 overflow-y-auto px-3 pb-3">
          {Object.entries(groupedNavItems).map(([group, items], index, arr) => (
            <div key={group} className="mt-5 first:mt-1">
              {/* Group Title */}
              <div className="mb-1.5 flex items-center gap-2 px-2">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-gray-400 dark:text-gray-500">
                  {group.replace(/-/g, " ")}
                </h2>
                <span className="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent dark:from-gray-700" />
              </div>

              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.id}
                      to={item.href}
                      aria-current={active ? "page" : undefined}
                      className={navLinkClass(active)}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary_one" />
                      )}
                      <Icon
                        icon={navIcon(item)}
                        className={navIconTile(active)}
                        width={18}
                        height={18}
                      />
                      {isLoading ? <MiniLoader /> : <p className="truncate">{item.name}</p>}
                    </Link>
                  );
                })}
              </div>

              {/* Divider between groups */}
              {index < arr.length - 1 && (
                <hr className="mx-2 mt-5 border-gray-200 dark:border-gray-700/60" />
              )}
            </div>
          ))}

          {/* Focus & Wellness + Salah Tracker render from the DB nav items
              above (Wellness group, Settings-managed) like all other links. */}

          {user?.role === "admin" && (
            <div className="mt-5">
              <div className="mb-1.5 flex items-center gap-2 px-2">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-gray-400 dark:text-gray-500">
                  Admin
                </h2>
                <span className="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent dark:from-gray-700" />
              </div>
              <Link
                to="/my-duty"
                aria-current={pathname === "/my-duty" ? "page" : undefined}
                className={navLinkClass(pathname === "/my-duty")}
              >
                {pathname === "/my-duty" && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary_one" />
                )}
                <Icon
                  icon="lucide:calendar-clock"
                  className={navIconTile(pathname === "/my-duty")}
                  width={18}
                  height={18}
                />
                <p>My Duty</p>
              </Link>
              <Link
                to="/portfolio"
                aria-current={pathname === "/portfolio" ? "page" : undefined}
                className={navLinkClass(pathname === "/portfolio")}
              >
                {pathname === "/portfolio" && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary_one" />
                )}
                <Icon
                  icon="mdi:briefcase-account"
                  className={navIconTile(pathname === "/portfolio")}
                  width={18}
                  height={18}
                />
                <p>Portfolio</p>
              </Link>
              <Link
                to="/admin"
                aria-current={pathname === "/admin" ? "page" : undefined}
                className={navLinkClass(pathname === "/admin")}
              >
                {pathname === "/admin" && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary_one" />
                )}
                <Icon
                  icon="mdi:shield-account-outline"
                  className={navIconTile(pathname === "/admin")}
                  width={18}
                  height={18}
                />
                <p>Admin Panel</p>
              </Link>
            </div>
          )}
        </nav>

        {/* User footer */}
        <div className="m-3 mt-1 flex items-center gap-3 rounded-2xl border border-gray-200/80 bg-white/70 p-3 shadow-sm dark:border-gray-700/60 dark:bg-white/5">
          <div className="relative shrink-0">
            {user?.profileImage ? (
              <img
                src={user.profileImage}
                alt={user.username || "User profile"}
                className="h-11 w-11 rounded-full object-cover ring-2 ring-primary_one/60"
              />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-primary_one to-primary_one/60 text-base font-bold text-[color:var(--primary-contrast)] ring-2 ring-primary_one/60">
                {(user?.username?.charAt(0) || "?").toUpperCase()}
              </span>
            )}
            {user?.role === "admin" && (
              <span className="absolute -top-3 left-4 rotate-12">
                <Icon
                  icon="lucide:crown"
                  className="h-4 w-4 text-neutral-400 dark:text-neutral-400"
                />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">
              {user?.username || "—"}
            </span>
            {user?.role === "demo" ? (
              <span className="mt-0.5 inline-block rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-700 dark:bg-neutral-900/50 dark:text-neutral-300">
                Demo Mode
              </span>
            ) : user?.role ? (
              <span className="block truncate text-xs capitalize text-gray-400 dark:text-gray-500">
                {user.role}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Link
              to={"/settings"}
              aria-label="Settings"
              aria-current={pathname === "/settings" ? "page" : undefined}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                pathname === "/settings"
                  ? "bg-primary_one/15 text-primary_one dark:bg-white/10 dark:text-neutral-100"
                  : "text-gray-400 hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-400"
              }`}
            >
              <Icon icon="mdi:cog" className="h-[18px] w-[18px]" />
            </Link>
            <LogoutButton />
          </div>
        </div>
      </aside>

      {/* Mobile drawer (hamburger) */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm lg:hidden"
        />
      )}
      <div
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-[70] flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl transition-transform duration-300 ease-in-out dark:bg-gray-950 pd:bg-neutral-950 lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${mobileOpen ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary_one to-primary_one/60 text-[color:var(--primary-contrast)] shadow-glow">
            <Icon icon="simple-icons:ericsson" width="18" height="18" />
          </span>
          <span className="text-lg font-semibold bebas-neue-regular text-gray-900 dark:text-white">
            My D<span className="text-primary_one">a</span>sh
          </span>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-2 text-gray-500 transition hover:bg-primary_one/10 hover:text-primary_one dark:text-gray-300"
          >
            <Icon icon="mdi:close" className="text-xl" />
          </button>
        </div>

        <nav className="ds-scroll flex-1 overflow-y-auto px-3 pb-3">
          {Object.entries(groupedNavItems).map(([group, items]) => (
            <div key={group} className="mt-4 first:mt-1">
              <div className="mb-1.5 flex items-center gap-2 px-2">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-gray-400 dark:text-gray-500">
                  {group.replace(/-/g, " ")}
                </h2>
                <span className="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent dark:from-gray-700" />
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.id}
                      to={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(active)}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary_one" />
                      )}
                      <Icon
                        icon={navIcon(item)}
                        className={navIconTile(active)}
                        width={18}
                        height={18}
                      />
                      <p className="truncate">{item.name}</p>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          {user?.role === "admin" && (
            <div className="mt-4">
              <Link
                to="/my-duty"
                aria-current={pathname === "/my-duty" ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={navLinkClass(pathname === "/my-duty")}
              >
                <Icon
                  icon="lucide:calendar-clock"
                  className={navIconTile(pathname === "/my-duty")}
                  width={18}
                  height={18}
                />
                <p>My Duty</p>
              </Link>
              <Link
                to="/portfolio"
                aria-current={pathname === "/portfolio" ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={navLinkClass(pathname === "/portfolio")}
              >
                <Icon
                  icon="mdi:briefcase-account"
                  className={navIconTile(pathname === "/portfolio")}
                  width={18}
                  height={18}
                />
                <p>Portfolio</p>
              </Link>
              <Link
                to="/admin"
                aria-current={pathname === "/admin" ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={navLinkClass(pathname === "/admin")}
              >
                <Icon
                  icon="mdi:shield-account-outline"
                  className={navIconTile(pathname === "/admin")}
                  width={18}
                  height={18}
                />
                <p>Admin Panel</p>
              </Link>
            </div>
          )}
        </nav>

        {/* Drawer user footer */}
        <div className="m-3 mt-1 flex items-center gap-3 rounded-2xl border border-gray-200/80 bg-white/70 p-3 dark:border-gray-700/60 dark:bg-white/5">
          {user?.profileImage ? (
            <img
              src={user.profileImage}
              alt={user.username || "User profile"}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-primary_one/60"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary_one to-primary_one/60 text-sm font-bold text-[color:var(--primary-contrast)] ring-2 ring-primary_one/60">
              {(user?.username?.charAt(0) || "?").toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">
              {user?.username || "—"}
            </span>
            <span className="block truncate text-xs capitalize text-gray-400 dark:text-gray-500">
              {user?.role || ""}
            </span>
          </div>
          <Link
            to="/settings"
            aria-label="Settings"
            onClick={() => setMobileOpen(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-primary_one/10 hover:text-primary_one"
          >
            <Icon icon="mdi:cog" className="h-[18px] w-[18px]" />
          </Link>
          <LogoutButton />
        </div>
      </div>

      {/* Mobile Header */}
      <header className="fixed inset-x-0 top-0 z-40 bg-gradient-to-r from-primary_one to-primary_one/75 shadow-md lg:hidden">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 text-white transition hover:bg-white/30"
            >
              <Icon icon="mdi:menu" className="text-2xl" />
            </button>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-white">
              <Icon icon="simple-icons:ericsson" width="18" height="18" />
            </span>
            <h1 className="text-xl font-semibold text-white bebas-neue-regular tracking-wide">
              My Dash
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white/90 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur-md dark:border-gray-700/60 dark:bg-gray-900/90 lg:hidden">
        <div className="scrollbar-hide overflow-x-auto">
          <ul className="flex whitespace-nowrap px-2 py-2">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.id} className="inline-block px-1">
                  <Link
                    to={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-w-[56px] flex-col items-center rounded-xl px-3 py-1.5 transition-all duration-200 ${
                      active
                        ? "bg-primary_one/15 text-primary_one dark:bg-primary_one/20"
                        : "text-gray-500 hover:text-primary_one dark:text-gray-400"
                    }`}
                  >
                    <Icon icon={navIcon(item)} className="h-5 w-5" />
                    <span className="mt-0.5 text-[11px] font-medium">{item.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    </>
  );
}
