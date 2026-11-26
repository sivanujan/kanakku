"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, ArrowLeftRight, Archive, ChevronRight } from "lucide-react";
import {
  createAccountAction,
  createTransferAction,
} from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import { AccountTypeIcon } from "@/components/accounts/account-selector";
import { ACCOUNT_TYPE_LABELS, getColomboTodayISO } from "@/lib/format";
import type { AccountBalanceRow } from "@/types/database";

const PRESET_COLORS = [
  "#10B981",
  "#3B82F6",
  "#8B5CF6",
  "#F59E0B",
  "#F43F5E",
  "#14B8A6",
  "#6366F1",
  "#64748B",
];

const accountFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50),
  type: z.enum(["cash", "wallet", "bank", "mobile_wallet", "card", "other"]),
  bank_name: z.string().trim().max(60).optional(),
  last4: z.string().trim().max(4).optional(),
  opening_balance: z.coerce.number().default(0),
  color: z.string().default("#10B981"),
});

const transferFormSchema = z.object({
  from_account_id: z.string().uuid("Select source account"),
  to_account_id: z.string().uuid("Select destination account"),
  amount: z.coerce.number().positive("Amount must be > 0"),
  fee: z.coerce.number().min(0).default(0),
  transfer_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().optional(),
});

type AccountInput = z.input<typeof accountFormSchema>;
type TransferInput = z.input<typeof transferFormSchema>;

export function AccountsClient({ accounts }: { accounts: AccountBalanceRow[] }) {
  const router = useRouter();
  const [modal, setModal] = useState<"none" | "create" | "transfer">("none");
  const [showArchived, setShowArchived] = useState(false);
  const [color, setColor] = useState("#10B981");
  const [isPending, startTransition] = useTransition();

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const displayed = showArchived ? accounts : activeAccounts;

  const netWorth = activeAccounts.reduce(
    (sum, a) => sum + (Number(a.current_balance) || 0),
    0
  );

  const accForm = useForm<AccountInput>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: {
      name: "",
      type: "bank",
      bank_name: "",
      last4: "",
      opening_balance: 0,
      color: "#10B981",
    },
  });

  const tfForm = useForm<TransferInput>({
    resolver: zodResolver(transferFormSchema),
    defaultValues: {
      from_account_id: activeAccounts[0]?.account_id ?? "",
      to_account_id:
        activeAccounts[1]?.account_id ?? activeAccounts[0]?.account_id ?? "",
      fee: 0,
      transfer_date: getColomboTodayISO(),
      note: "",
    },
  });

  function applyTransferPreset(preset: "atm" | "deposit") {
    const bank = activeAccounts.find((a) => a.type === "bank") ?? activeAccounts[0];
    const cash = activeAccounts.find((a) => a.type === "cash") ?? activeAccounts[1] ?? activeAccounts[0];
    if (!bank || !cash) return;

    if (preset === "atm") {
      tfForm.setValue("from_account_id", bank.account_id);
      tfForm.setValue("to_account_id", cash.account_id);
      tfForm.setValue("note", "ATM withdrawal");
    } else {
      tfForm.setValue("from_account_id", cash.account_id);
      tfForm.setValue("to_account_id", bank.account_id);
      tfForm.setValue("note", "Deposit to bank");
    }
  }

  function onCreateAccount(values: AccountInput) {
    const parsed = accountFormSchema.parse(values);
    startTransition(async () => {
      const res = await createAccountAction({
        name: parsed.name,
        type: parsed.type,
        bank_name: parsed.bank_name || null,
        last4: parsed.last4 || null,
        opening_balance: parsed.opening_balance,
        color,
        icon: parsed.type === "cash" ? "banknote" : "wallet",
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Account created");
      accForm.reset();
      setModal("none");
      router.refresh();
    });
  }

  function onCreateTransfer(values: TransferInput) {
    const parsed = transferFormSchema.parse(values);
    startTransition(async () => {
      const res = await createTransferAction({
        from_account_id: parsed.from_account_id,
        to_account_id: parsed.to_account_id,
        amount: parsed.amount,
        fee: parsed.fee,
        transfer_date: parsed.transfer_date,
        note: parsed.note || null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Transfer recorded");
      tfForm.reset({
        from_account_id: activeAccounts[0]?.account_id ?? "",
        to_account_id: activeAccounts[1]?.account_id ?? "",
        fee: 0,
        transfer_date: getColomboTodayISO(),
        note: "",
      });
      setModal("none");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">
            Accounts &amp; Wallets
          </h1>
          <p className="text-xs text-muted-foreground">
            Net worth across {activeAccounts.length} active account
            {activeAccounts.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeAccounts.length >= 2 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setModal("transfer")}
            >
              <ArrowLeftRight className="h-4 w-4" />
              Transfer
            </Button>
          )}
          <Button type="button" onClick={() => setModal("create")}>
            <Plus className="h-4 w-4" />
            Add Account
          </Button>
        </div>
      </div>

      {/* Total Net Worth Hero */}
      <Card className="overflow-hidden border-primary/25 bg-gradient-to-br from-emerald-500/15 via-card to-card">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 md:p-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Net Worth
            </p>
            <div className="mt-1.5 text-3xl md:text-4xl font-bold">
              <Money amount={netWorth} />
            </div>
          </div>
          <Button
            type="button"
            variant={showArchived ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowArchived((v) => !v)}
          >
            <Archive className="h-4 w-4" />
            {showArchived ? "Showing Archived" : "Show Archived"}
          </Button>
        </CardContent>
      </Card>

      {/* Wallet / Bank Cards: Horizontal Swipe Carousel on Mobile, Grid on Desktop */}
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 pb-2 md:mx-0 md:px-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:overflow-visible md:pb-0">
        {displayed.map((acc) => (
          <Link
            key={acc.account_id}
            href={`/accounts/${acc.account_id}`}
            className="w-[78%] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none block group min-w-0"
          >
            <div
              className="relative h-44 rounded-2xl p-5 text-white shadow-md transition-transform duration-200 group-hover:-translate-y-0.5 flex flex-col justify-between overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${acc.color}ee 0%, ${acc.color}99 55%, #0B1210 100%)`,
              }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold tracking-tight">
                      {acc.name}
                    </span>
                    {acc.is_archived && (
                      <Badge className="bg-black/30 text-white text-[10px]">
                        Archived
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-white/75">
                    {acc.bank_name || ACCOUNT_TYPE_LABELS[acc.type]}
                    {acc.last4 ? ` · •••• ${acc.last4}` : ""}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                  <AccountTypeIcon type={acc.type} className="h-4 w-4" />
                </span>
              </div>

              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-white/70">
                    Current Balance
                  </p>
                  <div className="mt-0.5 text-2xl font-bold">
                    <Money
                      amount={acc.current_balance}
                      currencyClassName="text-white/75"
                    />
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-white/70 transition-transform group-hover:translate-x-0.5" />
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Add Account Modal */}
      <ResponsiveModal
        open={modal === "create"}
        onOpenChange={(o) => !o && setModal("none")}
        title="New Account / Wallet"
      >
        <form
          onSubmit={accForm.handleSubmit(onCreateAccount)}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="acc-name">Account Name</Label>
              <Input
                id="acc-name"
                placeholder="BOC Savings, Cash..."
                {...accForm.register("name")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acc-type">Type</Label>
              <Select id="acc-type" {...accForm.register("type")}>
                {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="acc-bank">Bank / Provider (opt.)</Label>
              <Input
                id="acc-bank"
                placeholder="Commercial Bank, FriMi..."
                {...accForm.register("bank_name")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acc-last4">Last 4 Digits (opt.)</Label>
              <Input
                id="acc-last4"
                maxLength={4}
                inputMode="numeric"
                placeholder="4821"
                {...accForm.register("last4")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="acc-open">Opening Balance (LKR)</Label>
            <Input
              id="acc-open"
              type="number"
              step="0.01"
              inputMode="decimal"
              {...accForm.register("opening_balance")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Card Color</Label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-8 w-8 rounded-full border-2 transition-transform ${
                    color === c
                      ? "scale-110 border-foreground"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Creating..." : "Create Account"}
          </Button>
        </form>
      </ResponsiveModal>

      {/* Transfer Modal */}
      <ResponsiveModal
        open={modal === "transfer"}
        onOpenChange={(o) => !o && setModal("none")}
        title="Transfer Between Accounts"
      >
        <form
          onSubmit={tfForm.handleSubmit(onCreateTransfer)}
          className="space-y-3.5"
        >
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => applyTransferPreset("atm")}
            >
              ATM withdrawal
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => applyTransferPreset("deposit")}
            >
              Deposit to bank
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tf-from">From</Label>
              <Select id="tf-from" {...tfForm.register("from_account_id")}>
                {activeAccounts.map((a) => (
                  <option key={a.account_id} value={a.account_id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-to">To</Label>
              <Select id="tf-to" {...tfForm.register("to_account_id")}>
                {activeAccounts.map((a) => (
                  <option key={a.account_id} value={a.account_id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1.5">
              <Label htmlFor="tf-amt">Amount</Label>
              <Input
                id="tf-amt"
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="5000"
                {...tfForm.register("amount")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-fee">Fee (LKR)</Label>
              <Input
                id="tf-fee"
                type="number"
                step="0.01"
                inputMode="decimal"
                {...tfForm.register("fee")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tf-date">Date</Label>
              <Input
                id="tf-date"
                type="date"
                {...tfForm.register("transfer_date")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tf-note">Note (optional)</Label>
            <Input
              id="tf-note"
              placeholder="ATM withdrawal, bank transfer..."
              {...tfForm.register("note")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Transferring..." : "Record Transfer"}
          </Button>
        </form>
      </ResponsiveModal>
    </div>
  );
}
