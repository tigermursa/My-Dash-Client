import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Icon } from "@iconify/react";
import { toast } from "react-toastify";
import {
  approveUserRequest,
  fetchAdminUsers,
  rejectUserRequest,
} from "../lib/adminApi";
import { IUser, UserStatus } from "../types/AuthTypes";
import SimpleLoader from "../components/Ui/Loader/SimpleLoader";

type ConfirmAction = {
  type: "approve" | "reject";
  user: IUser;
} | null;

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<UserStatus>("pending");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => fetchAdminUsers(),
  });

  const approveMutation = useMutation({
    mutationFn: approveUserRequest,
    onSuccess: (res) => {
      toast.success(res.message || "User approved");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setConfirmAction(null);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to approve user");
    },
  });

  const rejectMutation = useMutation({
    mutationFn: rejectUserRequest,
    onSuccess: (res) => {
      toast.success(res.message || "User rejected");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setConfirmAction(null);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to reject user");
    },
  });

  const allUsers = data?.data ?? [];

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const u of allUsers) {
      if (u.status === "pending") pending += 1;
      else if (u.status === "approved") approved += 1;
      else if (u.status === "rejected") rejected += 1;
    }
    return { pending, approved, rejected };
  }, [allUsers]);

  const filteredUsers = useMemo(
    () => allUsers.filter((u) => (u.status ?? "approved") === activeTab),
    [allUsers, activeTab]
  );

  const isMutating = approveMutation.isPending || rejectMutation.isPending;

  const handleConfirm = () => {
    if (!confirmAction || isMutating) return;
    if (confirmAction.type === "approve") {
      approveMutation.mutate(confirmAction.user._id);
    } else {
      rejectMutation.mutate(confirmAction.user._id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[320px]">
        <SimpleLoader />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-500 font-medium mb-3">
          {error instanceof Error ? error.message : "Failed to load users"}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 rounded-xl bg-primary_one text-white text-sm font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="h-full p-4 md:p-6 lg:p-8 dark:bg-gray-900 bg-gray-50 rounded-3xl mt-20 md:mt-10 lg:mt-0 overflow-y-auto scrollbar-none space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Review registration requests and manage user access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:border-primary_one transition-colors"
        >
          <Icon icon="mdi:refresh" className="text-base" />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: "Pending Requests",
            value: counts.pending,
            icon: "mdi:clock-outline",
            color: "text-amber-500 bg-amber-500/10",
            tab: "pending" as UserStatus,
          },
          {
            label: "Approved Users",
            value: counts.approved,
            icon: "mdi:check-circle-outline",
            color: "text-emerald-500 bg-emerald-500/10",
            tab: "approved" as UserStatus,
          },
          {
            label: "Rejected Users",
            value: counts.rejected,
            icon: "mdi:close-circle-outline",
            color: "text-red-500 bg-red-500/10",
            tab: "rejected" as UserStatus,
          },
        ].map((stat) => (
          <button
            key={stat.tab}
            type="button"
            onClick={() => setActiveTab(stat.tab)}
            className={`text-left p-4 rounded-2xl border transition-all bg-white dark:bg-gray-800/70 ${
              activeTab === stat.tab
                ? "border-primary_one shadow-sm"
                : "border-gray-200 dark:border-gray-700/80 hover:border-gray-300 dark:hover:border-gray-600"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {stat.label}
              </span>
              <span className={`p-2 rounded-xl ${stat.color}`}>
                <Icon icon={stat.icon} className="text-lg" />
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">
              {stat.value}
            </p>
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700/80 pb-3">
        {(
          [
            { id: "pending", label: `Pending (${counts.pending})` },
            { id: "approved", label: `Approved (${counts.approved})` },
            { id: "rejected", label: `Rejected (${counts.rejected})` },
          ] as { id: UserStatus; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? "bg-primary_one text-white shadow-sm"
                : "text-gray-600 dark:text-gray-300 hover:bg-gray-200/60 dark:hover:bg-gray-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Users List */}
      {filteredUsers.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 bg-white/60 dark:bg-gray-800/30">
          <Icon
            icon="mdi:account-group-outline"
            className="text-4xl text-gray-400 mx-auto mb-2"
          />
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            No {activeTab} users
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredUsers.map((u) => {
            const isAdminAccount = u.role === "admin";
            const initials = (u.username || u.email || "U")
              .slice(0, 2)
              .toUpperCase();
            const registeredDate = u.createdAt
              ? new Date(u.createdAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : "Existing user";

            return (
              <div
                key={u._id}
                className="p-5 rounded-2xl bg-white dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700/80 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  {u.profileImage ? (
                    <img
                      src={u.profileImage}
                      alt={u.username}
                      className="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-primary_one/15 text-primary_one font-bold text-sm flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                        {u.username}
                      </h3>
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                        {u.role || "user"}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                      {u.email}
                    </p>
                    <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">
                      Registered: {registeredDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700/60">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${
                      u.status === "approved"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                        : u.status === "rejected"
                        ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                    }`}
                  >
                    {u.status || "approved"}
                  </span>

                  {!isAdminAccount && (
                    <div className="flex items-center gap-2">
                      {u.status !== "approved" && (
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            setConfirmAction({ type: "approve", user: u })
                          }
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          Approve
                        </button>
                      )}
                      {u.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            setConfirmAction({ type: "reject", user: u })
                          }
                          className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isMutating && setConfirmAction(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              {confirmAction.type === "approve"
                ? "Approve User?"
                : "Reject User?"}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {confirmAction.type === "approve"
                ? `Allow ${confirmAction.user.username} (${confirmAction.user.email}) to access the application?`
                : `Reject ${confirmAction.user.username} (${confirmAction.user.email}) and revoke any active sessions?`}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={handleConfirm}
                className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                  confirmAction.type === "approve"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {isMutating
                  ? "Processing..."
                  : confirmAction.type === "approve"
                  ? "Confirm Approve"
                  : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
