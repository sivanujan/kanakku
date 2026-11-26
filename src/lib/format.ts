import { differenceInCalendarDays, format, parseISO } from "date-fns";
import type {
  AccountType,
  CreditKind,
  CreditRow,
  NetworkType,
  PaymentMethod,
} from "@/types/database";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  bank: "Bank Transfer",
  ez_cash: "eZ Cash",
  mcash: "mCash",
  card: "Card",
  other: "Other",
};

export const NETWORK_LABELS: Record<NetworkType, string> = {
  dialog: "Dialog",
  mobitel: "Mobitel",
  airtel: "Airtel",
  hutch: "Hutch",
  other: "Other",
};

export const CREDIT_KIND_LABELS: Record<CreditKind, string> = {
  reload: "Reload",
  data_package: "Data Package",
  cash_loan: "Cash Loan",
  bill_payment: "Bill Payment",
  other: "Other",
};

export function getCreditKindLabel(
  kind: CreditKind,
  customKind?: string | null
): string {
  if (kind === "other" && customKind?.trim()) {
    return customKind.trim();
  }
  return CREDIT_KIND_LABELS[kind] ?? "Reload";
}

export function getCreditNetworkLabel(
  network: NetworkType | null | undefined,
  customNetwork?: string | null
): string | null {
  if (!network) return null;
  if (network === "other" && customNetwork?.trim()) {
    return customNetwork.trim();
  }
  return NETWORK_LABELS[network] ?? null;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: "Cash",
  wallet: "Wallet",
  bank: "Bank",
  mobile_wallet: "Mobile Wallet",
  card: "Card",
  other: "Other",
};

export function formatNumberLKR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? Math.abs(num) : 0;
  return new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatLKR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const formatted = formatNumberLKR(safe);
  return safe < 0 ? `-Rs. ${formatted}` : `Rs. ${formatted}`;
}

export function formatDateDisplay(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = parseISO(dateStr.slice(0, 10));
    return format(d, "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

export function daysSinceDate(
  dateStr: string | null | undefined,
  todayISO: string
): number | null {
  if (!dateStr) return null;
  try {
    return differenceInCalendarDays(
      parseISO(todayISO.slice(0, 10)),
      parseISO(dateStr.slice(0, 10))
    );
  } catch {
    return null;
  }
}

export function getColomboTodayISO(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function getColomboHour(): number {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    hour: "numeric",
    hour12: false,
  })
    .formatToParts(new Date())
    .find((p) => p.type === "hour")?.value;
  return Number(part ?? 12);
}

export function getGreeting(): string {
  const h = getColomboHour();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function getColomboMonthKey(): string {
  return getColomboTodayISO().slice(0, 7);
}

export function getMonthBounds(monthKey: string): {
  start: string;
  end: string;
  label: string;
  shortLabel: string;
} {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  const label = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
  const shortLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
  }).format(new Date(y, m - 1, 1));
  return {
    start: `${yStr}-${mStr}-01`,
    end: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
    label,
    shortLabel,
  };
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function normalizeSriLankaPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  if (!digits) return null;
  if (digits.startsWith("94") && digits.length >= 11) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `94${digits.slice(1)}`;
  if (digits.length === 9) return `94${digits}`;
  return digits;
}

export function buildWhatsAppUrl(
  phone: string | null | undefined,
  name: string,
  outstanding: number
): string | null {
  const normalized = normalizeSriLankaPhone(phone);
  if (!normalized) return null;
  const amountText = formatLKR(outstanding);
  const msg = `வணக்கம் ${name} / Hi ${name},\n\nFriendly reminder regarding your pending balance of ${amountText} (நிலுவைத் தொகை: ${amountText}).\n\nThank you / நன்றி!`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
}

export type CreditStatus = "Paid" | "Partial" | "Unpaid";

export function computeCreditStatuses(
  credits: CreditRow[],
  totalRepaid: number
): Map<string, { status: CreditStatus; paidAmount: number; remainingAmount: number }> {
  const result = new Map<
    string,
    { status: CreditStatus; paidAmount: number; remainingAmount: number }
  >();
  const chronological = [...credits].sort((a, b) => {
    const cmp = a.credit_date.localeCompare(b.credit_date);
    return cmp !== 0 ? cmp : a.created_at.localeCompare(b.created_at);
  });

  let pool = Math.max(0, Number(totalRepaid) || 0);

  for (const c of chronological) {
    const amt = Math.max(0, Number(c.amount) || 0);
    if (pool >= amt - 0.005) {
      pool = Math.max(0, pool - amt);
      result.set(c.id, { status: "Paid", paidAmount: amt, remainingAmount: 0 });
    } else if (pool > 0.005) {
      const paid = Number(pool.toFixed(2));
      const rem = Number((amt - paid).toFixed(2));
      pool = 0;
      result.set(c.id, { status: "Partial", paidAmount: paid, remainingAmount: rem });
    } else {
      result.set(c.id, { status: "Unpaid", paidAmount: 0, remainingAmount: amt });
    }
  }

  return result;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
