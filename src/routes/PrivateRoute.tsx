import React, { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";
import { DashboardSkeleton } from "../components/Ui/Loader/Skeletons";

interface PrivateRouteProps {
  children: ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (!user) {
    return <Navigate to="/sign-in" replace />;
  }

  if (user.status === "pending") {
    return <Navigate to="/pending-approval" replace />;
  }

  if (user.status === "rejected") {
    return <Navigate to="/account-rejected" replace />;
  }

  return <>{children}</>;
};

export const AdminRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (!user) {
    return <Navigate to="/sign-in" replace />;
  }

  if (user.status === "pending") {
    return <Navigate to="/pending-approval" replace />;
  }

  if (user.status === "rejected") {
    return <Navigate to="/account-rejected" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default PrivateRoute;
