export const BANK_ACCOUNT_TYPES = [
  "savings",
  "current",
  "salary",
  "other",
] as const;
export type BankAccountType = (typeof BANK_ACCOUNT_TYPES)[number];

export const BANK_ACCOUNT_TYPE_LABELS: Record<BankAccountType, string> = {
  savings: "Savings Account",
  current: "Current Account",
  salary: "Salary Account",
  other: "Other",
};

export const BANK_TX_TYPES = ["deposit", "withdrawal", "adjustment"] as const;
export type BankTxType = (typeof BANK_TX_TYPES)[number];

export interface BankAccount {
  _id: string;
  bankName: string;
  accountHolderName: string;
  accountType: BankAccountType;
  /** Masked only (****1234) — the full number never reaches the client. */
  maskedAccountNumber: string;
  branchName: string;
  routingNumber: string;
  note: string;
  currency: string;
  /** Integer minor units (poisha). */
  initialBalanceMinor: number;
  currentBalanceMinor: number;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface BankTransaction {
  _id: string;
  accountId: string;
  type: BankTxType;
  /** Signed integer minor units. */
  amountMinor: number;
  date: string;
  description: string;
  category: string;
  note: string;
  resultingBalanceMinor: number;
  reversesTxId: string;
  createdAt?: string;
}

export interface BankSummary {
  totalBalanceMinor: number;
  activeAccountCount: number;
  archivedAccountCount: number;
}

export interface BankTxListResult {
  transactions: BankTransaction[];
  total: number;
  page: number;
  totalPages: number;
  depositsMinor: number;
  withdrawalsMinor: number;
  adjustmentsMinor: number;
}

export interface CreateBankAccountInput {
  bankName: string;
  accountHolderName: string;
  accountType: BankAccountType;
  accountNumber: string;
  branchName?: string;
  routingNumber?: string;
  note?: string;
  initialBalanceMinor: number;
}

export interface TxFilters {
  type?: BankTxType;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
}

/** Parse a user-typed taka amount ("1,250.50") to integer poisha, or null. */
export const takaToMinor = (value: string): number | null => {
  const cleaned = value.replace(/,/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  const minor = Math.round(num * 100);
  if (!Number.isSafeInteger(minor)) return null;
  return minor;
};

/** ৳85,000.50 / ৳85,000 (no decimals when whole). */
export const formatTaka = (minor: number): string => {
  const taka = minor / 100;
  const hasFraction = Math.abs(taka % 1) > 0.0001;
  return `৳${taka.toLocaleString("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
};

export const formatSignedTaka = (minor: number): string =>
  `${minor < 0 ? "−" : "+"}${formatTaka(Math.abs(minor))}`;

/** Bank-name initials for the card avatar (max 2 letters). */
export const bankInitials = (bankName: string): string =>
  bankName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "B";
