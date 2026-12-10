import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Cookies from "js-cookie";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import useAuth from "../hooks/useAuth";
import { signoutUser } from "../lib/authApi";

const DEMO_EMAIL = "test-dash@gmail.com";
const DEMO_PASSWORD = "test@A123";

export default function PendingApproval() {
  const { user, refetch } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [copiedField, setCopiedField] = useState<"email" | "password" | null>(
    null
  );

  useEffect(() => {
    if (user?.status === "approved") {
      navigate("/", { replace: true });
    } else if (user?.status === "rejected") {
      navigate("/account-rejected", { replace: true });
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

  const handleCopy = async (value: string, field: "email" | "password") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success(
        `${field === "email" ? "Email" : "Password"} copied to clipboard`
      );
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4 py-10">
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-xl p-6 sm:p-8 space-y-6">
        {/* Status Indicator */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            Pending Approval
          </span>

          {user && (
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-primary_one dark:text-gray-400 transition-colors"
            >
              <Icon icon="mdi:refresh" className="text-base" />
              Check Status
            </button>
          )}
        </div>

        {/* Main Message */}
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 shrink-0">
            <Icon icon="mdi:clock-check-outline" className="text-3xl" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Your Account Is Waiting for Approval
            </h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Thank you for registering! Your account has been successfully
              created. Our admin will review your request. Once your account is
              approved, you will be able to access the application.
            </p>
            {user?.email && (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Signed in as <span className="font-medium">{user.email}</span>
              </p>
            )}
          </div>
        </div>

        {/* Public Demo Credentials Box */}
        <div className="rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Icon
                icon="mdi:account-key-outline"
                className="text-lg text-primary_one"
              />
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                Explore with Demo Account
              </h2>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
              Shared Demo
            </span>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400">
            Want to try the app while waiting? Use these public demo credentials
            (demo workspace is shared and isolated from private user accounts):
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-gray-400">
                  Email
                </p>
                <p className="text-xs font-mono font-medium text-gray-800 dark:text-gray-200 truncate">
                  {DEMO_EMAIL}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(DEMO_EMAIL, "email")}
                className="ml-2 p-1.5 rounded-lg text-gray-500 hover:text-primary_one hover:bg-primary_one/10 transition-colors"
                aria-label="Copy demo email"
              >
                <Icon
                  icon={
                    copiedField === "email" ? "mdi:check" : "mdi:content-copy"
                  }
                  className="text-base"
                />
              </button>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-gray-400">
                  Password
                </p>
                <p className="text-xs font-mono font-medium text-gray-800 dark:text-gray-200 truncate">
                  {DEMO_PASSWORD}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(DEMO_PASSWORD, "password")}
                className="ml-2 p-1.5 rounded-lg text-gray-500 hover:text-primary_one hover:bg-primary_one/10 transition-colors"
                aria-label="Copy demo password"
              >
                <Icon
                  icon={
                    copiedField === "password"
                      ? "mdi:check"
                      : "mdi:content-copy"
                  }
                  className="text-base"
                />
              </button>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate("/sign-in")}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary_one text-white text-sm font-semibold hover:bg-primary_one/90 transition-colors"
          >
            <Icon icon="mdi:login" className="text-lg" />
            Go to Login
          </button>

          {user && (
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Icon icon="mdi:logout" className="text-lg text-red-500" />
              {logoutMutation.isPending ? "Logging out..." : "Logout"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
