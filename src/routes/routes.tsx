import { lazy } from "react";
import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";
import { Icon } from "@iconify/react";
import App from "../App";
import Home from "../pages/Home";

import SignIn from "../components/auth/signin";
import SignUp from "../components/auth/signup";
import PrivateRoute, { AdminRoute } from "./PrivateRoute";
import PendingApproval from "../pages/PendingApproval";
import AccountRejected from "../pages/AccountRejected";

// Route-level code splitting: heavy pages (editor, feature pages) load on
// demand instead of bloating the initial bundle. Home stays static (landing).
const Page2 = lazy(() => import("../FixedPages/Page2"));
const Page3 = lazy(() => import("../FixedPages/Page3"));
const Page4 = lazy(() => import("../FixedPages/Page4"));
const Page5 = lazy(() => import("../FixedPages/Page5"));
const Page6 = lazy(() => import("../FixedPages/Page6"));
const Settings = lazy(() => import("../pages/Settings"));
const AdminDashboard = lazy(() => import("../pages/AdminDashboard"));
const Skills = lazy(() => import("../FixedPages/Page7"));
const JobTracker = lazy(() => import("../FixedPages/Page8"));
const BookList = lazy(() => import("../FixedPages/Page9"));
const Experience = lazy(() => import("../FixedPages/Page10"));
const Projects = lazy(() => import("../FixedPages/Page11"));
const Bookmarks = lazy(() => import("../FixedPages/Page12"));
const Dates = lazy(() => import("../FixedPages/Page13"));
const AboutPage = lazy(() => import("../FixedPages/Page15"));
const FocusWellness = lazy(() => import("../FixedPages/Page16"));
const Page14 = lazy(() => import("../FixedPages/Page14"));
const Page17 = lazy(() => import("../FixedPages/Page17"));
const MyDuty = lazy(() => import("../FixedPages/Page18"));
const ScreenTime = lazy(() => import("../FixedPages/Page19"));
const Bank = lazy(() => import("../FixedPages/Page20"));
const WeeklyReview = lazy(() => import("../FixedPages/Page21"));
const Portfolio = lazy(() => import("../FixedPages/Page22"));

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
      { path: "/about", element: <AboutPage /> },
      {
        path: "/focus",
        element: <FocusWellness />,
      },
      {
        path: "/salah-tracker",
        element: <Page17 />,
      },
      {
        path: "/screen-time",
        element: <ScreenTime />,
      },
      {
        path: "/bank",
        element: <Bank />,
      },
      {
        path: "/weekly-review",
        element: <WeeklyReview />,
      },
      {
        path: "/portfolio",
        element: (
          <AdminRoute>
            <Portfolio />
          </AdminRoute>
        ),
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
        path: "/my-duty",
        element: (
          <AdminRoute>
            <MyDuty />
          </AdminRoute>
        ),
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
      { path: "/page-15", ...legacyRedirects("/about") },
      { path: "/help", ...legacyRedirects("/about") },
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
