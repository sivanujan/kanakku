"use client";

import {
  Banknote,
  Building2,
  Smartphone,
  CreditCard,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  AccountBalanceRow,
  AccountType,
  UserSettingsRow,
} from "@/types/database";

export function AccountTypeIcon({
  type,
  className,
}: {
  type: AccountType;
  className?: string;
}) {
  switch (type) {
    case "cash":
      return <Banknote className={className} />;
    case "wallet":
      return <Wallet className={className} />;
    case "bank":
      return <Building2 className={className} />;
    case "mobile_wallet":
      return <Smartphone className={className} />;
    case "card":
      return <CreditCard className={className} />;
    default:
      return <Wallet className={className} />;
  }
}

export type DefaultAccountAction =
  | "expense"
  | "income"
  | "reload"
  | "repayment"
  | "transfer_to";

export function getDefaultAccountId(
  accounts: AccountBalanceRow[],
  settings?: UserSettingsRow | null,
  action: DefaultAccountAction = "expense"
): string {
  const active = accounts.filter((a) => !a.is_archived);
  const fromSettings = settings
    ? action === "expense"
      ? settings.default_expense_account_id
      : action === "income"
      ? settings.default_income_account_id
      : action === "reload"
      ? settings.default_reload_account_id
      : action === "repayment"
      ? settings.default_repayment_account_id
      : settings.default_transfer_to_account_id
    : null;

  if (fromSettings && active.some((a) => a.account_id === fromSettings)) {
    return fromSettings;
  }

  const def = active.find((a) => a.is_default);
  if (def) return def.account_id;

  const boc = active.find((a) => a.name.toLowerCase() === "boc");
  if (boc) return boc.account_id;

  return active[0]?.account_id ?? "";
}

export function AccountSelector({
  accounts,
  value,
  onChange,
  label = "Account",
}: {
  accounts: AccountBalanceRow[];
  value: string;
  onChange: (accountId: string) => void;
  label?: string;
}) {
  const activeAccounts = accounts.filter((a) => !a.is_archived);

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground block">
        {label}
      </span>
      <div className="flex flex-wrap gap-2">
        {activeAccounts.map((acc) => {
          const selected = acc.account_id === value;
          return (
            <button
              key={acc.account_id}
              type="button"
              onClick={() => onChange(acc.account_id)}
              className={cn(
                "inline-flex h-11 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-all active:scale-[0.97]",
                selected
                  ? "border-primary bg-primary/15 text-primary shadow-xs"
                  : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-md text-white"
                style={{ backgroundColor: acc.color }}
              >
                <AccountTypeIcon type={acc.type} className="h-3 w-3" />
              </span>
              <span>{acc.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Big toggle buttons for Repayment ("Received in BOC / Received in Cash" etc.)
 */
export function RepaymentAccountToggle({
  accounts,
  value,
  onChange,
}: {
  accounts: AccountBalanceRow[];
  value: string;
  onChange: (accountId: string) => void;
}) {
  const activeAccounts = accounts.filter((a) => !a.is_archived);

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground block">
        Where was the money received?
      </span>
      <div className="grid grid-cols-2 gap-2.5">
        {activeAccounts.map((acc) => {
          const selected = acc.account_id === value;
          return (
            <button
              key={acc.account_id}
              type="button"
              onClick={() => onChange(acc.account_id)}
              className={cn(
                "flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all active:scale-[0.98]",
                selected
                  ? "border-primary bg-primary/15 text-primary shadow-xs ring-1 ring-primary/40"
                  : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: acc.color }}
              >
                <AccountTypeIcon type={acc.type} className="h-3.5 w-3.5" />
              </span>
              <span className="truncate">Received in {acc.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
