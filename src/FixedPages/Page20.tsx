import { useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "react-toastify";
import useAuth from "../hooks/useAuth";
import { toastApiError } from "../utils/apiError";
import { formatDateOnly, getAppTodayISO } from "../utils/dateUtils";
import {
  BANK_ACCOUNT_TYPE_LABELS,
  BANK_ACCOUNT_TYPES,
  bankInitials,
  formatSignedTaka,
  formatTaka,
  takaToMinor,
  type BankAccount,
  type BankAccountType,
  type BankTxType,
} from "../types/BankTypes";
import {
  newClientTxId,
  useArchiveBankAccount,
  useBankAccounts,
  useBankSummary,
  useBankTransactions,
  useCreateBankAccount,
  useCreateBankCorrection,
  useCreateBankTx,
  useDeleteBankAccount,
  useRestoreBankAccount,
  useUpdateBankAccount,
} from "../lib/bankApi";

/* ---------------- Account form (add / edit) ---------------- */

interface AccountFormProps {
  initial?: BankAccount | null;
  onClose: () => void;
  onSaved: () => void;
}

const AccountForm: React.FC<AccountFormProps> = ({
  initial,
  onClose,
  onSaved,
}) => {
  const isEdit = !!initial;
  const createMutation = useCreateBankAccount();
  const updateMutation = useUpdateBankAccount();
  const pending = createMutation.isPending || updateMutation.isPending;

  const [bankName, setBankName] = useState(initial?.bankName ?? "");
  const [holder, setHolder] = useState(initial?.accountHolderName ?? "");
  const [type, setType] = useState<BankAccountType>(
    initial?.accountType ?? "savings",
  );
  const [number, setNumber] = useState("");
  const [branch, setBranch] = useState(initial?.branchName ?? "");
  const [routing, setRouting] = useState(initial?.routingNumber ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [initialBalance, setInitialBalance] = useState(
    initial ? String(initial.initialBalanceMinor / 100) : "",
  );

  const submit = async () => {
    if (!bankName.trim()) return toast.error("Bank name is required.");
    if (!holder.trim()) return toast.error("Account holder name is required.");
    if (!isEdit && number.replace(/[\s-]/g, "").length < 4)
      return toast.error("Enter a valid account number (at least 4 characters).");
    if (number && number.replace(/[\s-]/g, "").length < 4)
      return toast.error("Enter a valid account number (at least 4 characters).");

    try {
      if (isEdit) {
        await updateMutation.mutateAsync({
          id: initial!._id,
          input: {
            bankName: bankName.trim(),
            accountHolderName: holder.trim(),
            accountType: type,
            branchName: branch.trim(),
            routingNumber: routing.trim(),
            note: note.trim(),
            ...(number.trim() ? { accountNumber: number.trim() } : {}),
          },
        });
        toast.success("Account updated");
      } else {
        const minor = takaToMinor(initialBalance || "0");
        if (minor === null)
          return toast.error("Enter a valid initial balance.");
        await createMutation.mutateAsync({
          bankName: bankName.trim(),
          accountHolderName: holder.trim(),
          accountType: type,
          accountNumber: number.trim(),
          branchName: branch.trim(),
          routingNumber: routing.trim(),
          note: note.trim(),
          initialBalanceMinor: minor,
        });
        toast.success("Bank account added");
      }
      onSaved();
    } catch (error) {
      toastApiError(error, "Could not save the account");
    }
  };

  const inputCls = "ds-input mt-1 w-full";
  const labelCls =
    "block text-xs font-semibold text-gray-600 dark:text-gray-300";

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Bank name *
          <input
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Dutch-Bangla Bank"
            className={inputCls}
          />
        </label>
        <label className={labelCls}>
          Account holder name *
          <input
            value={holder}
            onChange={(e) => setHolder(e.target.value)}
            placeholder="Full name on the account"
            className={inputCls}
          />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Account type *
          <select
            value={type}
            onChange={(e) => setType(e.target.value as BankAccountType)}
            className={inputCls}
          >
            {BANK_ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t}>
                {BANK_ACCOUNT_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Account number *{isEdit ? " (leave blank to keep current)" : ""}
          <input
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder={isEdit ? initial?.maskedAccountNumber : "e.g. 1234567890"}
            autoComplete="off"
            inputMode="numeric"
            className={inputCls}
          />
        </label>
      </div>
      {!isEdit && (
        <label className={labelCls}>
          Initial balance (৳) *
          <input
            value={initialBalance}
            onChange={(e) => setInitialBalance(e.target.value)}
            placeholder="0"
            inputMode="decimal"
            className={inputCls}
          />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Branch name (optional)
          <input
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className={labelCls}>
          Routing number (optional)
          <input
            value={routing}
            onChange={(e) => setRouting(e.target.value)}
            autoComplete="off"
            className={inputCls}
          />
        </label>
      </div>
      <label className={labelCls}>
        Note (optional)
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={500}
          className="ds-input mt-1 w-full resize-none"
        />
      </label>
      <p className="flex items-start gap-1.5 text-[11px] text-gray-400 dark:text-gray-500">
        <Icon icon="mdi:lock-outline" className="mt-0.5 shrink-0" />
        Your account number is encrypted on the server and only ever shown
        masked (****1234). Never enter online-banking passwords, ATM PINs,
        card CVV, or OTP codes here.
      </p>
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          disabled={pending}
          onClick={() => void submit()}
          className="ds-btn-primary flex-1 justify-center disabled:opacity-50"
        >
          <Icon
            icon={pending ? "mdi:loading" : "mdi:content-save-outline"}
            className={pending ? "animate-spin" : ""}
          />
          {isEdit ? "Save changes" : "Add account"}
        </button>
        <button type="button" onClick={onClose} className="ds-btn-ghost">
          Cancel
        </button>
      </div>
    </div>
  );
};

/* ---------------- Deposit / Withdraw form ---------------- */

const TxForm: React.FC<{ account: BankAccount; kind: "deposit" | "withdrawal" }> = ({
  account,
  kind,
}) => {
  const txMutation = useCreateBankTx();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(getAppTodayISO());
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [clientTxId, setClientTxId] = useState(newClientTxId);

  const submit = async () => {
    const minor = takaToMinor(amount);
    if (minor === null || minor <= 0)
      return toast.error("Enter an amount greater than zero.");
    if (!description.trim()) return toast.error("Description is required.");
    // Same clientTxId on retry → server dedupes instead of double-posting.
    try {
      await txMutation.mutateAsync({
        accountId: account._id,
        kind,
        input: {
          amountMinor: minor,
          date,
          description: description.trim(),
          category: category.trim(),
          note: note.trim(),
          clientTxId,
        },
      });
      toast.success(
        kind === "deposit" ? "Deposit recorded" : "Withdrawal recorded",
      );
      setAmount("");
      setDescription("");
      setCategory("");
      setNote("");
      setClientTxId(newClientTxId());
    } catch (error) {
      toastApiError(error, "Could not record the transaction");
    }
  };

  const inputCls = "ds-input mt-1 w-full";
  const labelCls =
    "block text-xs font-semibold text-gray-600 dark:text-gray-300";
  const isDeposit = kind === "deposit";

  return (
    <div className="space-y-3">
      <label className={labelCls}>
        Amount (৳) *
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="10,000"
          inputMode="decimal"
          className={inputCls}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Date *
          <input
            type="date"
            value={date}
            max={getAppTodayISO()}
            onChange={(e) => setDate(e.target.value)}
            className="ds-input mt-1 w-full [color-scheme:light] dark:[color-scheme:dark]"
          />
        </label>
        <label className={labelCls}>
          {isDeposit ? "Source / description *" : "Purpose *"}
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              isDeposit ? "Monthly Salary" : "Monthly Shopping"
            }
            className={inputCls}
          />
        </label>
      </div>
      {!isDeposit && (
        <label className={labelCls}>
          Category (optional)
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Food, Transport, Bills"
            className={inputCls}
          />
        </label>
      )}
      <label className={labelCls}>
        Note (optional)
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          className={inputCls}
        />
      </label>
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        disabled={txMutation.isPending}
        onClick={() => void submit()}
        className={`w-full justify-center disabled:opacity-50 ${
          isDeposit ? "ds-btn-primary" : "ds-btn-ghost"
        } inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
          isDeposit
            ? ""
            : "border border-neutral-300 text-neutral-600 hover:border-neutral-400 dark:border-neutral-500/40 dark:text-neutral-400"
        }`}
      >
        <Icon
          icon={
            txMutation.isPending
              ? "mdi:loading"
              : isDeposit
                ? "mdi:plus-circle-outline"
                : "mdi:minus-circle-outline"
          }
          className={txMutation.isPending ? "animate-spin" : ""}
        />
        {isDeposit ? "Add money" : "Withdraw money"}
      </motion.button>
    </div>
  );
};

/* ---------------- Account detail + history ---------------- */

const AccountDetail: React.FC<{
  account: BankAccount;
  onEdit: (a: BankAccount) => void;
  onClose: () => void;
}> = ({ account, onEdit, onClose }) => {
  const archiveMutation = useArchiveBankAccount();
  const restoreMutation = useRestoreBankAccount();
  const deleteMutation = useDeleteBankAccount();
  const correctionMutation = useCreateBankCorrection();

  const [tab, setTab] = useState<"deposit" | "withdrawal">("deposit");
  const [typeFilter, setTypeFilter] = useState<BankTxType | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [correctingId, setCorrectingId] = useState<string | null>(null);

  const filters = useMemo(
    () => ({
      ...(typeFilter ? { type: typeFilter } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(search ? { search } : {}),
      page,
      limit: 20,
    }),
    [typeFilter, from, to, search, page],
  );
  const { data, isPending } = useBankTransactions(account._id, filters);

  const handleCorrect = async (txId: string) => {
    try {
      await correctionMutation.mutateAsync({
        accountId: account._id,
        originalTxId: txId,
        date: getAppTodayISO(),
        note: "Correction via Bank detail view",
        clientTxId: newClientTxId(),
      });
      toast.success("Correction recorded — original entry preserved");
      setCorrectingId(null);
    } catch (error) {
      toastApiError(error, "Could not record the correction");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(account._id);
      toast.success("Account deleted");
      onClose();
    } catch (error) {
      toastApiError(error, "Could not delete the account");
    }
  };

  const tx = data?.transactions ?? [];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="ds-card space-y-5 p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary_one/10 font-bold text-primary_one ring-1 ring-primary_one/20">
            {bankInitials(account.bankName)}
          </span>
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              {account.bankName}
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {account.accountHolderName} ·{" "}
              {BANK_ACCOUNT_TYPE_LABELS[account.accountType]} ·{" "}
              {account.maskedAccountNumber}
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Balance{" "}
              <span className="font-bold text-gray-900 dark:text-white">
                {formatTaka(account.currentBalanceMinor)}
              </span>
              {account.branchName ? ` · ${account.branchName} branch` : ""}
              {account.createdAt
                ? ` · Added ${formatDateOnly(account.createdAt)}`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onEdit(account)}
            className="ds-btn-ghost text-sm"
          >
            <Icon icon="mdi:pencil-outline" /> Edit
          </button>
          {account.isArchived ? (
            <button
              type="button"
              disabled={restoreMutation.isPending}
              onClick={() =>
                restoreMutation.mutateAsync(account._id).then(() =>
                  toast.success("Account restored"),
                ).catch((e) => toastApiError(e, "Could not restore"))
              }
              className="ds-btn-ghost text-sm disabled:opacity-50"
            >
              <Icon icon="mdi:archive-arrow-up-outline" /> Restore
            </button>
          ) : (
            <button
              type="button"
              disabled={archiveMutation.isPending}
              onClick={() =>
                archiveMutation.mutateAsync(account._id).then(() =>
                  toast.success("Account archived"),
                ).catch((e) => toastApiError(e, "Could not archive"))
              }
              className="ds-btn-ghost text-sm disabled:opacity-50"
            >
              <Icon icon="mdi:archive-outline" /> Archive
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmDelete((v) => !v)}
            className="ds-btn-ghost text-sm text-neutral-500 hover:text-neutral-600"
          >
            <Icon icon="mdi:trash-can-outline" /> Delete
          </button>
          <button type="button" onClick={onClose} className="ds-btn-ghost text-sm">
            <Icon icon="mdi:close" /> Close
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-3 text-sm text-neutral-700 dark:border-neutral-500/40 dark:bg-neutral-950/30 dark:text-neutral-300">
          Delete this account permanently? Accounts with transaction history
          cannot be deleted (archive instead). This cannot be undone.
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => void handleDelete()}
              className="rounded-lg bg-neutral-500 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Yes, delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="ds-btn-ghost text-sm"
            >
              Keep account
            </button>
          </div>
        </div>
      )}

      {!account.isArchived && (
        <div>
          <div className="flex gap-1 rounded-xl border border-gray-200 bg-white p-1 dark:border-white/10 dark:bg-gray-800/70">
            {(["deposit", "withdrawal"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                aria-pressed={tab === k}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  tab === k
                    ? k === "deposit"
                      ? "bg-emerald-500 text-white shadow-sm pd:bg-neutral-100 pd:text-neutral-950"
                      : "bg-red-500 text-white shadow-sm pd:bg-neutral-600 pd:text-white"
                    : "text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                }`}
              >
                <Icon
                  icon={
                    k === "deposit"
                      ? "mdi:plus-circle-outline"
                      : "mdi:minus-circle-outline"
                  }
                  className="mr-1 align-[-2px]"
                />
                {k === "deposit" ? "Add Money" : "Withdraw"}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <TxForm key={`${account._id}-${tab}`} account={account} kind={tab} />
          </div>
        </div>
      )}

      {/* History filters */}
      <div>
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
          Transaction history
        </h3>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setSearch(searchInput.trim());
                setPage(1);
              }
            }}
            placeholder="Search description, note, category…"
            aria-label="Search transactions"
            className="ds-input min-w-44 flex-1"
          />
          <button
            type="button"
            onClick={() => {
              setSearch(searchInput.trim());
              setPage(1);
            }}
            className="ds-btn-ghost text-sm"
          >
            <Icon icon="mdi:magnify" /> Search
          </button>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            Type
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as BankTxType | "");
                setPage(1);
              }}
              className="ds-input ml-1"
            >
              <option value="">All</option>
              <option value="deposit">Deposits</option>
              <option value="withdrawal">Withdrawals</option>
              <option value="adjustment">Adjustments</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            From
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="ds-input ml-1 [color-scheme:light] dark:[color-scheme:dark]"
            />
          </label>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            To
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="ds-input ml-1 [color-scheme:light] dark:[color-scheme:dark]"
            />
          </label>
        </div>

        {data && (
          <p className="mt-2 text-xs font-medium text-gray-500 dark:text-gray-400">
            Period totals — Deposits {formatTaka(data.depositsMinor)} ·
            Withdrawals {formatTaka(data.withdrawalsMinor)} · Adjustments{" "}
            {formatSignedTaka(data.adjustmentsMinor)}
          </p>
        )}

        {isPending ? (
          <p className="flex items-center gap-2 py-8 text-sm text-gray-400">
            <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
            history…
          </p>
        ) : tx.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400 dark:text-gray-500">
            No transactions match these filters.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-100 dark:divide-white/5">
            {tx.map((t) => (
              <li key={t._id} className="flex flex-wrap items-center gap-3 py-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ${
                    t.type === "deposit"
                      ? "bg-emerald-500/10 text-emerald-600 ring-emerald-500/25 dark:text-emerald-400 pd:bg-neutral-100/10 pd:text-neutral-100 pd:ring-neutral-500/25"
                      : t.type === "withdrawal"
                        ? "bg-red-500/10 text-red-600 ring-red-500/25 dark:text-red-400 pd:bg-neutral-800/60 pd:text-neutral-300 pd:ring-neutral-600/40"
                        : "bg-slate-500/10 text-slate-600 ring-slate-500/25 dark:text-slate-300"
                  }`}
                >
                  <Icon
                    icon={
                      t.type === "deposit"
                        ? "mdi:arrow-down-bold"
                        : t.type === "withdrawal"
                          ? "mdi:arrow-up-bold"
                          : "mdi:swap-horizontal"
                    }
                  />
                </span>
                <div className="min-w-40 flex-1">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {t.description}
                  </p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    {formatDateOnly(t.date)}
                    {t.category ? ` · ${t.category}` : ""}
                    {t.note ? ` · ${t.note}` : ""}
                    {t.reversesTxId ? " · Correction entry" : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-sm font-bold tabular-nums ${
                      t.amountMinor > 0
                        ? "text-emerald-600 dark:text-emerald-400 pd:text-neutral-100"
                        : t.amountMinor < 0
                          ? "text-red-600 dark:text-red-400 pd:text-neutral-400"
                          : "text-gray-500"
                    }`}
                  >
                    {formatSignedTaka(t.amountMinor)}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Balance {formatTaka(t.resultingBalanceMinor)}
                  </p>
                </div>
                {t.type !== "adjustment" && !account.isArchived && (
                  correctingId === t._id ? (
                    <span className="flex items-center gap-1 text-xs">
                      <button
                        type="button"
                        disabled={correctionMutation.isPending}
                        onClick={() => void handleCorrect(t._id)}
                        className="rounded-lg bg-primary_one px-2.5 py-1.5 font-semibold text-[color:var(--primary-contrast)] disabled:opacity-50"
                      >
                        Confirm correction
                      </button>
                      <button
                        type="button"
                        onClick={() => setCorrectingId(null)}
                        className="ds-btn-ghost px-2 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCorrectingId(t._id)}
                      title="Append an offsetting correction (original is preserved)"
                      className="text-xs font-semibold text-primary_one hover:underline"
                    >
                      Correct
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <div className="mt-3 flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="ds-btn-ghost disabled:opacity-40"
            >
              <Icon icon="mdi:chevron-left" /> Prev
            </button>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Page {data.page} of {data.totalPages} ({data.total} entries)
            </span>
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="ds-btn-ghost disabled:opacity-40"
            >
              Next <Icon icon="mdi:chevron-right" />
            </button>
          </div>
        )}
      </div>
    </motion.section>
  );
};

/* ---------------- Page ---------------- */

const BankPage: React.FC = () => {
  const { user } = useAuth();
  const isDemo = user?.isDemo === true || user?.role === "demo";
  const [showArchived, setShowArchived] = useState(false);
  const { data, isPending, isError, refetch } = useBankAccounts(
    showArchived,
    !isDemo,
  );
  const { data: summary } = useBankSummary(!isDemo);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BankAccount | null>(null);

  const accounts = useMemo(() => data?.accounts ?? [], [data]);
  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.isArchived),
    [accounts],
  );
  const archivedAccounts = useMemo(
    () => accounts.filter((a) => a.isArchived),
    [accounts],
  );
  const selected = accounts.find((a) => a._id === selectedId) ?? null;
  const totalBalanceMinor =
    summary?.totalBalanceMinor ?? data?.totalBalanceMinor ?? 0;

  if (isDemo) {
    return (
      <div className="h-full overflow-y-auto p-4 md:p-8">
        <div className="mx-auto max-w-3xl">
          <div className="ds-card p-8 text-center">
            <Icon icon="mdi:bank-off" className="mx-auto text-4xl text-neutral-500" />
            <h1 className="mt-3 text-lg font-bold text-gray-900 dark:text-white">
              Bank is not available in Demo Mode
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500 dark:text-gray-400">
              This action is not available in Demo Mode. Create your own
              account to unlock this feature.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const openAdd = () => {
    setEditing(null);
    setShowForm(true);
  };
  const openEdit = (a: BankAccount) => {
    setEditing(a);
    setShowForm(true);
  };

  return (
    <div className="h-full overflow-y-auto ds-scroll p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="ds-page-title">Bank Accounts</h1>
            <p className="mt-1 max-w-xl text-sm text-gray-500 dark:text-gray-400">
              Track your balances and every deposit and withdrawal. Bank
              movements stay separate from Income/Expenses.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={openAdd}
            className="ds-btn-primary"
          >
            <Icon icon="mdi:plus" /> Add Bank Account
          </motion.button>
        </div>

        {/* Total balance hero */}
        <div className="overflow-hidden rounded-3xl border border-primary_one/30 bg-gradient-to-br from-primary_one/15 via-white to-primary_one/5 p-5 shadow-sm dark:from-primary_one/20 dark:via-gray-900 dark:to-primary_one/10 sm:p-6">
          <div className="flex flex-wrap items-center gap-5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary_one text-[color:var(--primary-contrast)] shadow-sm">
              <Icon icon="mdi:bank" className="text-3xl" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary_one">
                Total Bank Balance
              </p>
              <p className="mt-0.5 text-3xl font-extrabold tabular-nums text-gray-900 dark:text-white sm:text-4xl">
                {isPending ? "…" : formatTaka(totalBalanceMinor)}
              </p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Bank Accounts: {summary?.activeAccountCount ?? activeAccounts.length}
                {summary && summary.archivedAccountCount > 0
                  ? ` · Archived: ${summary.archivedAccountCount} (excluded from total)`
                  : ""}
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-gray-300">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="h-4 w-4 accent-primary_one"
              />
              Show archived
            </label>
          </div>
        </div>

        {isPending ? (
          <p className="flex items-center justify-center gap-2 py-16 text-sm text-gray-400">
            <Icon icon="mdi:loading" className="animate-spin text-xl" /> Loading
            accounts…
          </p>
        ) : isError ? (
          <div className="ds-card p-8 text-center">
            <p className="text-sm text-neutral-500">Could not load your bank accounts.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="ds-btn-primary mt-3 text-sm"
            >
              Try again
            </button>
          </div>
        ) : accounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white/60 px-6 py-16 text-center dark:border-white/10 dark:bg-gray-800/40">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary_one/10 text-primary_one">
              <Icon icon="mdi:bank-outline" className="text-3xl" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
              No bank accounts yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
              Add your first account to start tracking balances and
              transactions.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="ds-btn-primary mt-5"
            >
              <Icon icon="mdi:plus" /> Add Bank Account
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {activeAccounts.map((a) => (
                <motion.button
                  key={a._id}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() =>
                    setSelectedId((cur) => (cur === a._id ? null : a._id))
                  }
                  aria-pressed={selectedId === a._id}
                  className={`rounded-3xl border p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${
                    selectedId === a._id
                      ? "border-primary_one/60 ring-2 ring-primary_one/30"
                      : "border-gray-200/80 hover:border-primary_one/40 dark:border-white/10"
                  } bg-gradient-to-br from-white to-primary_one/5 dark:from-gray-800/80 dark:to-primary_one/10`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary_one/10 font-bold text-primary_one ring-1 ring-primary_one/20">
                      {bankInitials(a.bankName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-gray-900 dark:text-white">
                        {a.bankName}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {BANK_ACCOUNT_TYPE_LABELS[a.accountType]}
                      </p>
                    </div>
                    <Icon
                      icon="mdi:chevron-right"
                      className="shrink-0 text-gray-300 dark:text-gray-600"
                    />
                  </div>
                  <p className="mt-3 truncate text-sm text-gray-600 dark:text-gray-300">
                    {a.accountHolderName}
                  </p>
                  <p className="text-xs tabular-nums text-gray-400 dark:text-gray-500">
                    {a.maskedAccountNumber}
                    {a.branchName ? ` · ${a.branchName}` : ""}
                  </p>
                  <p className="mt-3 text-2xl font-extrabold tabular-nums text-gray-900 dark:text-white">
                    {formatTaka(a.currentBalanceMinor)}
                  </p>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
                    Current balance
                  </p>
                </motion.button>
              ))}
            </div>

            {archivedAccounts.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  Archived accounts
                </h2>
                <div className="mt-2 space-y-2">
                  {archivedAccounts.map((a) => (
                    <button
                      key={a._id}
                      type="button"
                      onClick={() =>
                        setSelectedId((cur) => (cur === a._id ? null : a._id))
                      }
                      className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-gray-200 px-4 py-3 text-left opacity-80 transition hover:border-primary_one/40 dark:border-white/10"
                    >
                      <Icon icon="mdi:archive-outline" className="text-primary_one" />
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {a.bankName}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {a.maskedAccountNumber} ·{" "}
                        {BANK_ACCOUNT_TYPE_LABELS[a.accountType]}
                      </span>
                      <span className="ml-auto font-bold tabular-nums text-gray-700 dark:text-gray-200">
                        {formatTaka(a.currentBalanceMinor)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <AnimatePresence>
          {selected && (
            <AccountDetail
              key={selected._id}
              account={selected}
              onEdit={openEdit}
              onClose={() => setSelectedId(null)}
            />
          )}
        </AnimatePresence>

        {/* Add / Edit modal */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowForm(false)}
            >
              <motion.div
                className="ds-scroll max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-700 dark:bg-gray-800"
                initial={{ scale: 0.96, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.96, opacity: 0, y: 12 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {editing ? "Edit Bank Account" : "Add Bank Account"}
                    </h2>
                    <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                      {editing
                        ? "Update details. Balance changes only via deposits/withdrawals."
                        : "Your number is stored encrypted and shown masked."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    aria-label="Close"
                    className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5 dark:hover:text-gray-200"
                  >
                    <Icon icon="mdi:close" className="text-2xl" />
                  </button>
                </div>
                <AccountForm
                  key={editing?._id ?? "new"}
                  initial={editing}
                  onClose={() => setShowForm(false)}
                  onSaved={() => setShowForm(false)}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default BankPage;
