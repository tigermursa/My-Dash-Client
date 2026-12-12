import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";
import { Icon } from "@iconify/react";
import App from "../App";
import Home from "../pages/Home";

import Page2 from "../FixedPages/Page2";
import Page3 from "../FixedPages/Page3";
import Page4 from "../FixedPages/Page4";
import Page5 from "../FixedPages/Page5";
import Page6 from "../FixedPages/Page6";

import Settings from "../pages/Settings";
import SignIn from "../components/auth/signin";
import SignUp from "../components/auth/signup";
import PrivateRoute, { AdminRoute } from "./PrivateRoute";
import PendingApproval from "../pages/PendingApproval";
import AccountRejected from "../pages/AccountRejected";
import AdminDashboard from "../pages/AdminDashboard";
import Skills from "../FixedPages/Page7";
import JobTracker from "../FixedPages/Page8";
import BookList from "../FixedPages/Page9";
import Experience from "../FixedPages/Page10";
import Projects from "../FixedPages/Page11";
import Bookmarks from "../FixedPages/Page12";
import Dates from "../FixedPages/Page13";
import Help from "../FixedPages/Page15";
import FocusWellness from "../FixedPages/Page16";
import Page14 from "../FixedPages/Page14";
import Page17 from "../FixedPages/Page17";

/** Legacy `/page-N` → meaningful URL redirect, preserving query/hash. */
const LegacyRedirect: React.FC<{ to: string }> = ({ to }) => {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
};

const legacyRedirects = (to: string) => ({ element: <LegacyRedirect to={to} /> });

const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <PrivateRoute>
        <App />
      </PrivateRoute>
    ),
    children: [
      {
        index: true,
        element: <Home />,
      },
      // Meaningful routes
      { path: "/todo", element: <Page2 /> },
      { path: "/notes", element: <Page3 /> },
      { path: "/week", element: <Page4 /> },
      { path: "/month", element: <Page5 /> },
      { path: "/year", element: <Page6 /> },
      { path: "/skills", element: <Skills /> },
      { path: "/jobs", element: <JobTracker /> },
      { path: "/books", element: <BookList /> },
      { path: "/experience", element: <Experience /> },
      { path: "/projects", element: <Projects /> },
      { path: "/bookmarks", element: <Bookmarks /> },
      { path: "/dates", element: <Dates /> },
      { path: "/ideas", element: <Page14 /> },
      { path: "/help", element: <Help /> },
      {
        path: "/focus",
        element: <FocusWellness />,
      },
      {
        path: "/salah-tracker",
        element: <Page17 />,
      },
      {
        path: "/settings",
        element: <Settings />,
      },
      {
        path: "/time",
        element: <Settings />,
      },
      {
        path: "/admin",
        element: (
          <AdminRoute>
            <AdminDashboard />
          </AdminRoute>
        ),
      },
      // Backward-compatible redirects from legacy /page-N URLs
      { path: "/page-1", ...legacyRedirects("/") },
      { path: "/page-2", ...legacyRedirects("/todo") },
      { path: "/page-3", ...legacyRedirects("/notes") },
      { path: "/page-4", ...legacyRedirects("/week") },
      { path: "/page-5", ...legacyRedirects("/month") },
      { path: "/page-6", ...legacyRedirects("/year") },
      { path: "/page-7", ...legacyRedirects("/skills") },
      { path: "/page-8", ...legacyRedirects("/jobs") },
      { path: "/page-9", ...legacyRedirects("/books") },
      { path: "/page-10", ...legacyRedirects("/experience") },
      { path: "/page-11", ...legacyRedirects("/projects") },
      { path: "/page-12", ...legacyRedirects("/bookmarks") },
      { path: "/page-13", ...legacyRedirects("/dates") },
      { path: "/page-14", ...legacyRedirects("/ideas") },
      { path: "/page-15", ...legacyRedirects("/help") },
    ],
  },
  {
    path: "/pending-approval",
    element: <PendingApproval />,
  },
  {
    path: "/account-rejected",
    element: <AccountRejected />,
  },
  {
    path: "/sign-in",
    element: <SignIn />,
  },
  {
    path: "/sign-up",
    element: <SignUp />,
  },
  {
    path: "/*",
    element: (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-3 px-4 text-center dark:bg-gray-900">
        <span className="text-6xl text-primary_one">
          <Icon icon="mdi:compass-off-outline" />
        </span>
        <h1 className="ds-page-title">Page Not Found</h1>
        <p className="max-w-sm text-sm text-gray-500 dark:text-gray-400">
          The page you are looking for does not exist or may have moved.
        </p>
        <a href="/" className="ds-btn-primary mt-2">
          <Icon icon="mdi:home-outline" /> Go to Dashboard
        </a>
      </div>
    ),
  },
]);

export default router;
