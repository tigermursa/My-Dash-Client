import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../utils/apiError";
import type {
  BankAccount,
  BankSummary,
  BankTxListResult,
  CreateBankAccountInput,
  TxFilters,
} from "../types/BankTypes";

const BASE_URL_FROM_ENV = import.meta.env.VITE_BASE_URL;
const BASE_URL = `${BASE_URL_FROM_ENV}/api/v20/bank`;

// Identity is derived from the auth cookie BE-side — no userId is sent,
// and the full account number only ever travels TO the server (create/
// update), never back.
async function apiRequest<T>(
  endpoint: string,
  method: string,
  body?: object,
): Promise<T> {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    credentials: "include",
    // no-store: Electron's app:// renderer otherwise surfaces empty 304s
    // from heuristic cache (same fix as authApi).
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => null)) as
    | (Record<string, unknown> & { message?: string; code?: string })
    | null;
  if (!response.ok) {
    throw new ApiError(
      data?.message || `API request failed: ${response.statusText}`,
      data?.code,
      response.status,
    );
  }
  return data as unknown as T;
}

export interface CreateTxInput {
  amountMinor: number;
  date: string;
  description: string;
  category?: string;
  note?: string;
  /** Idempotency key generated per submit attempt. */
  clientTxId: string;
}

const ACCOUNTS_KEY = ["bank-accounts"] as const;
const SUMMARY_KEY = ["bank-summary"] as const;
const txKey = (accountId: string, filters: TxFilters) =>
  ["bank-transactions", accountId, filters] as const;

export const fetchBankAccounts = async (
  includeArchived = false,
): Promise<{ accounts: BankAccount[]; totalBalanceMinor: number }> => {
  const response = await apiRequest<{
    message: string;
    accounts: BankAccount[];
    totalBalanceMinor: number;
  }>(`/accounts${includeArchived ? "?includeArchived=true" : ""}`, "GET");
  return {
    accounts: response.accounts ?? [],
    totalBalanceMinor: response.totalBalanceMinor ?? 0,
  };
};

export const fetchBankSummary = async (): Promise<BankSummary> => {
  const response = await apiRequest<{ message: string; summary: BankSummary }>(
    "/summary",
    "GET",
  );
  return response.summary;
};

export const createBankAccount = async (
  input: CreateBankAccountInput,
): Promise<BankAccount> => {
  const response = await apiRequest<{ message: string; account: BankAccount }>(
    "/accounts",
    "POST",
    input,
  );
  return response.account;
};

export const updateBankAccount = async (
  id: string,
  input: Partial<CreateBankAccountInput>,
): Promise<BankAccount> => {
  const response = await apiRequest<{ message: string; account: BankAccount }>(
    `/accounts/${id}`,
    "PUT",
    input,
  );
  return response.account;
};

export const archiveBankAccount = async (id: string): Promise<BankAccount> => {
  const response = await apiRequest<{ message: string; account: BankAccount }>(
    `/accounts/${id}/archive`,
    "POST",
  );
  return response.account;
};

export const restoreBankAccount = async (id: string): Promise<BankAccount> => {
  const response = await apiRequest<{ message: string; account: BankAccount }>(
    `/accounts/${id}/restore`,
    "POST",
  );
  return response.account;
};

export const deleteBankAccount = async (id: string): Promise<void> => {
  await apiRequest<{ message: string; success: boolean }>(
    `/accounts/${id}`,
    "DELETE",
  );
};

export const fetchBankTransactions = async (
  accountId: string,
  filters: TxFilters = {},
): Promise<BankTxListResult> => {
  const params = new URLSearchParams();
  if (filters.type) params.set("type", filters.type);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.search) params.set("search", filters.search);
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  const qs = params.toString();
  const response = await apiRequest<BankTxListResult>(
    `/accounts/${accountId}/transactions${qs ? `?${qs}` : ""}`,
    "GET",
  );
  return {
    transactions: response.transactions ?? [],
    total: response.total ?? 0,
    page: response.page ?? 1,
    totalPages: response.totalPages ?? 1,
    depositsMinor: response.depositsMinor ?? 0,
    withdrawalsMinor: response.withdrawalsMinor ?? 0,
    adjustmentsMinor: response.adjustmentsMinor ?? 0,
  };
};

export const createBankDeposit = async (
  accountId: string,
  input: CreateTxInput,
): Promise<{ transactionId: string; account: BankAccount }> => {
  const response = await apiRequest<{
    message: string;
    transaction: { _id: string };
    account: BankAccount;
  }>(`/accounts/${accountId}/deposits`, "POST", input);
  return { transactionId: response.transaction._id, account: response.account };
};

export const createBankWithdrawal = async (
  accountId: string,
  input: CreateTxInput,
): Promise<{ transactionId: string; account: BankAccount }> => {
  const response = await apiRequest<{
    message: string;
    transaction: { _id: string };
    account: BankAccount;
  }>(`/accounts/${accountId}/withdrawals`, "POST", input);
  return { transactionId: response.transaction._id, account: response.account };
};

export const createBankCorrection = async (
  accountId: string,
  input: { originalTxId: string; date: string; note?: string; clientTxId: string },
): Promise<{ transactionId: string; account: BankAccount }> => {
  const response = await apiRequest<{
    message: string;
    transaction: { _id: string };
    account: BankAccount;
  }>(`/accounts/${accountId}/corrections`, "POST", input);
  return { transactionId: response.transaction._id, account: response.account };
};

/** Generate a per-submit idempotency key (prevents double-posting). */
export const newClientTxId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `tx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const useInvalidateBank = () => {
  const queryClient = useQueryClient();
  return (accountId?: string) => {
    queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });
    queryClient.invalidateQueries({ queryKey: SUMMARY_KEY });
    if (accountId) {
      queryClient.invalidateQueries({ queryKey: ["bank-transactions", accountId] });
    }
  };
};

export const useBankAccounts = (includeArchived: boolean, enabled = true) =>
  useQuery({
    queryKey: [...ACCOUNTS_KEY, includeArchived],
    queryFn: () => fetchBankAccounts(includeArchived),
    enabled,
  });

export const useBankSummary = (enabled = true) =>
  useQuery<BankSummary, Error>({
    queryKey: SUMMARY_KEY,
    queryFn: fetchBankSummary,
    enabled,
  });

export const useBankTransactions = (
  accountId: string | null,
  filters: TxFilters,
  enabled = true,
) =>
  useQuery<BankTxListResult, Error>({
    queryKey: accountId ? txKey(accountId, filters) : ["bank-transactions", "none"],
    queryFn: () => fetchBankTransactions(accountId as string, filters),
    enabled: enabled && !!accountId,
  });

export const useCreateBankAccount = () => {
  const invalidate = useInvalidateBank();
  return useMutation<BankAccount, Error, CreateBankAccountInput>({
    mutationFn: createBankAccount,
    onSuccess: () => invalidate(),
  });
};

export const useUpdateBankAccount = () => {
  const invalidate = useInvalidateBank();
  return useMutation<
    BankAccount,
    Error,
    { id: string; input: Partial<CreateBankAccountInput> }
  >({
    mutationFn: ({ id, input }) => updateBankAccount(id, input),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });
};

export const useArchiveBankAccount = () => {
  const invalidate = useInvalidateBank();
  return useMutation<BankAccount, Error, string>({
    mutationFn: archiveBankAccount,
    onSuccess: (_d, id) => invalidate(id),
  });
};

export const useRestoreBankAccount = () => {
  const invalidate = useInvalidateBank();
  return useMutation<BankAccount, Error, string>({
    mutationFn: restoreBankAccount,
    onSuccess: (_d, id) => invalidate(id),
  });
};

export const useDeleteBankAccount = () => {
  const invalidate = useInvalidateBank();
  return useMutation<void, Error, string>({
    mutationFn: deleteBankAccount,
    onSuccess: (_d, id) => invalidate(id),
  });
};

export const useCreateBankTx = () => {
  const invalidate = useInvalidateBank();
  return useMutation<
    { transactionId: string; account: BankAccount },
    Error,
    {
      accountId: string;
      kind: "deposit" | "withdrawal";
      input: CreateTxInput;
    }
  >({
    mutationFn: ({ accountId, kind, input }) =>
      kind === "deposit"
        ? createBankDeposit(accountId, input)
        : createBankWithdrawal(accountId, input),
    onSuccess: (_d, vars) => invalidate(vars.accountId),
  });
};

export const useCreateBankCorrection = () => {
  const invalidate = useInvalidateBank();
  return useMutation<
    { transactionId: string; account: BankAccount },
    Error,
    { accountId: string; originalTxId: string; date: string; note?: string; clientTxId: string }
  >({
    mutationFn: ({ accountId, ...input }) =>
      createBankCorrection(accountId, input),
    onSuccess: (_d, vars) => invalidate(vars.accountId),
  });
};
