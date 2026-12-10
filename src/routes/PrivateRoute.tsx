import React, { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";
import Loader from "../components/Ui/Loader/Loader";

interface PrivateRouteProps {
  children: ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <Loader />;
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
    return <Loader />;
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
