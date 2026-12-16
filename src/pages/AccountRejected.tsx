import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { Icon } from "@iconify/react";
import useAuth from "../hooks/useAuth";
import { signoutUser } from "../lib/authApi";

export default function AccountRejected() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (user?.status === "approved") {
      navigate("/", { replace: true });
    } else if (user?.status === "pending") {
      navigate("/pending-approval", { replace: true });
    }
  }, [user?.status, navigate]);

  const logoutMutation = useMutation({
    mutationFn: signoutUser,
    onSettled: () => {
      localStorage.removeItem("userIdMydash");
      Cookies.remove("access_token");
      queryClient.clear();
      navigate("/sign-in", { replace: true });
    },
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-xl p-6 sm:p-8 space-y-6">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 dark:bg-neutral-900/40 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800">
          <Icon icon="mdi:close-circle-outline" className="text-sm" />
          Account Rejected
        </span>

        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-neutral-500/10 text-neutral-500 shrink-0">
            <Icon icon="mdi:shield-alert-outline" className="text-3xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Access Restricted
            </h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Your registration request was not approved by the administrator, or
              your access has been revoked. You do not have permission to access
              application features.
            </p>
            {user?.email && (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Account: <span className="font-medium">{user.email}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate("/sign-in")}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary_one text-[color:var(--primary-contrast)] text-sm font-semibold hover:bg-primary_one/90 transition-colors"
          >
            <Icon icon="mdi:login" className="text-lg" />
            Back to Login
          </button>

          {user && (
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Icon icon="mdi:logout" className="text-lg text-neutral-500" />
              {logoutMutation.isPending ? "Logging out..." : "Logout"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
