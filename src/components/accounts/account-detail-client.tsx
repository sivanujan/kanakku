"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowLeftRight,
  Scale,
  Pencil,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  FolderInput,
  CheckSquare,
  Square,
} from "lucide-react";
import {
  bulkMoveEntriesAction,
  createTransferAction,
  deleteTransferAction,
  reconcileAccountAction,
  toggleArchiveAccountAction,
  updateAccountAction,
} from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import { AccountTypeIcon } from "@/components/accounts/account-selector";
import {
  ACCOUNT_TYPE_LABELS,
  formatDateDisplay,
  getColomboTodayISO,
} from "@/lib/format";
import type { AccountBalanceRow } from "@/types/database";

export interface AccountLedgerItem {
  id: string;
  kind:
    | "opening"
    | "income"
    | "expense"
    | "credit"
    | "repayment"
    | "transfer_in"
    | "transfer_out";
  title: string;
  subtitle: string;
  date: string;
  delta: number;
  runningBalance: number;
  transferId?: string;
  isReconcile?: boolean;
  movableKind?: "transaction" | "credit" | "repayment";
}

const editAccountSchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(["cash", "wallet", "bank", "mobile_wallet", "card", "other"]),
  bank_name: z.string().trim().optional(),
  last4: z.string().trim().max(4).optional(),
  opening_balance: z.coerce.number(),
});

const reconcileFormSchema = z.object({
  actual_balance: z.coerce.number(),
  note: z.string().optional(),
});

const transferFormSchema = z.object({
  to_account_id: z.string().uuid("Select destination"),
  amount: z.coerce.number().positive(),
  fee: z.coerce.number().min(0).default(0),
  transfer_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().optional(),
});

type EditAccountInput = z.input<typeof editAccountSchema>;
type ReconcileInput = z.input<typeof reconcileFormSchema>;
type TransferInput = z.input<typeof transferFormSchema>;

export function AccountDetailClient({
  account,
  allAccounts,
  ledger,
}: {
  account: AccountBalanceRow;
  allAccounts: AccountBalanceRow[];
  ledger: AccountLedgerItem[];
}) {
  const router = useRouter();
  const [modal, setModal] = useState<
    "none" | "transfer" | "reconcile" | "edit" | "move"
  >("none");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [moveTargetId, setMoveTargetId] = useState<string>(() => {
    const other = allAccounts.find(
      (a) => !a.is_archived && a.account_id !== account.account_id
    );
    return other?.account_id ?? "";
  });
  const [actualInput, setActualInput] = useState<string>(
    String(Number(account.current_balance) || 0)
  );
  const [isPending, startTransition] = useTransition();

  const otherAccounts = allAccounts.filter(
    (a) => !a.is_archived && a.account_id !== account.account_id
  );

  const editForm = useForm<EditAccountInput>({
    resolver: zodResolver(editAccountSchema),
    defaultValues: {
      name: account.name,
      type: account.type,
      bank_name: account.bank_name ?? "",
      last4: account.last4 ?? "",
      opening_balance: Number(account.opening_balance),
    },
  });

  const recForm = useForm<ReconcileInput>({
    resolver: zodResolver(reconcileFormSchema),
    defaultValues: {
      actual_balance: Number(account.current_balance),
      note: "",
    },
  });

  const tfForm = useForm<TransferInput>({
    resolver: zodResolver(transferFormSchema),
    defaultValues: {
      to_account_id: otherAccounts[0]?.account_id ?? "",
      fee: 0,
      transfer_date: getColomboTodayISO(),
      note: "",
    },
  });

  const currentBal = Number(account.current_balance) || 0;
  const parsedActual = Number(actualInput);
  const reconcileDiff = Number.isFinite(parsedActual)
    ? Number((parsedActual - currentBal).toFixed(2))
    : 0;

  function toggleSelect(key: string) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleBulkMove(e: React.FormEvent) {
    e.preventDefault();
    if (!moveTargetId || selectedKeys.size === 0) return;

    const txIds: string[] = [];
    const crIds: string[] = [];
    const rpIds: string[] = [];

    for (const item of ledger) {
      const key = `${item.kind}-${item.id}`;
      if (!selectedKeys.has(key) || !item.movableKind) continue;
      if (item.movableKind === "transaction") txIds.push(item.id);
      else if (item.movableKind === "credit") crIds.push(item.id);
      else if (item.movableKind === "repayment") rpIds.push(item.id);
    }

    startTransition(async () => {
      const res = await bulkMoveEntriesAction({
        target_account_id: moveTargetId,
        transaction_ids: txIds,
        credit_ids: crIds,
        repayment_ids: rpIds,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Moved ${selectedKeys.size} entries`);
      setSelectedKeys(new Set());
      setModal("none");
      router.refresh();
    });
  }

  function onEditSubmit(values: EditAccountInput) {
    const parsed = editAccountSchema.parse(values);
    startTransition(async () => {
      const res = await updateAccountAction(account.account_id, {
        name: parsed.name,
        type: parsed.type,
        bank_name: parsed.bank_name || null,
        last4: parsed.last4 || null,
        opening_balance: parsed.opening_balance,
        color: account.color,
        icon: account.icon,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Account updated");
      setModal("none");
      router.refresh();
    });
  }

  function onReconcileSubmit(values: ReconcileInput) {
    const parsed = reconcileFormSchema.parse(values);
    startTransition(async () => {
      const res = await reconcileAccountAction({
        account_id: account.account_id,
        actual_balance: parsed.actual_balance,
        note: parsed.note || null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Balance adjusted");
      setModal("none");
      router.refresh();
    });
  }

  function onTransferSubmit(values: TransferInput) {
    const parsed = transferFormSchema.parse(values);
    startTransition(async () => {
      const res = await createTransferAction({
        from_account_id: account.account_id,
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
      setModal("none");
      router.refresh();
    });
  }

  function handleArchive() {
    startTransition(async () => {
      const res = await toggleArchiveAccountAction(
        account.account_id,
        !account.is_archived
      );
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(account.is_archived ? "Account restored" : "Account archived");
      router.refresh();
    });
  }

  function handleDeleteTransfer(transferId: string) {
    if (!confirm("Delete this transfer?")) return;
    startTransition(async () => {
      const res = await deleteTransferAction(transferId, account.account_id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Transfer deleted");
      router.refresh();
    });
  }

  const isBankOrDefault =
    account.name.toLowerCase() === "boc" || account.type === "bank";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/accounts"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All Accounts
        </Link>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setModal("edit")}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleArchive}
          >
            <Archive className="h-3.5 w-3.5" />
            {account.is_archived ? "Unarchive" : "Archive"}
          </Button>
        </div>
      </div>

      {/* Hero Card */}
      <div
        className="rounded-2xl p-6 text-white shadow-md"
        style={{
          background: `linear-gradient(135deg, ${account.color}ee 0%, ${account.color}99 55%, #0B1210 100%)`,
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <AccountTypeIcon type={account.type} className="h-6 w-6" />
            </span>
            <div>
              <h1 className="text-xl font-bold">{account.name}</h1>
              <p className="text-xs text-white/75">
                {account.bank_name || ACCOUNT_TYPE_LABELS[account.type]}
                {account.last4 ? ` · •••• ${account.last4}` : ""}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-[11px] uppercase tracking-wider text-white/75">
              {isBankOrDefault ? "Kanakku balance" : "Current Balance"}
            </p>
            <div className="mt-0.5 text-3xl font-bold">
              <Money
                amount={account.current_balance}
                sign="auto"
                currencyClassName="text-white/75"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/15 pt-4">
          <div>
            <p className="text-[11px] text-white/70">This Month In</p>
            <div className="mt-0.5 text-sm sm:text-base font-semibold">
              <Money
                amount={account.month_in}
                sign="income"
                currencyClassName="text-white/70"
              />
            </div>
          </div>
          <div>
            <p className="text-[11px] text-white/70">This Month Out</p>
            <div className="mt-0.5 text-sm sm:text-base font-semibold">
              <Money
                amount={account.month_out}
                sign="expense"
                currencyClassName="text-white/70"
              />
            </div>
          </div>
          <Link
            href={`/people?account=${account.account_id}`}
            className="block rounded-xl bg-white/10 px-2.5 py-1 hover:bg-white/20 transition-colors"
          >
            <p className="text-[11px] text-white/80">To collect →</p>
            <div className="mt-0.5 text-sm sm:text-base font-semibold">
              <Money
                amount={account.receivable}
                currencyClassName="text-white/70"
              />
            </div>
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {otherAccounts.length > 0 && (
            <Button
              type="button"
              size="sm"
              className="bg-white/20 text-white hover:bg-white/30"
              onClick={() => setModal("transfer")}
            >
              <ArrowLeftRight className="h-4 w-4" />
              Transfer
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            className="bg-white/20 text-white hover:bg-white/30"
            onClick={() => {
              setActualInput(String(currentBal));
              recForm.setValue("actual_balance", currentBal);
              setModal("reconcile");
            }}
          >
            <Scale className="h-4 w-4" />
            {isBankOrDefault ? "Match with bank app" : "Reconcile"}
          </Button>
        </div>
      </div>

      {/* Bulk Move Bar */}
      {selectedKeys.size > 0 && otherAccounts.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-2.5">
          <span className="text-xs font-semibold">
            {selectedKeys.size} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setSelectedKeys(new Set())}
            >
              Clear
            </Button>
            <Button type="button" size="sm" onClick={() => setModal("move")}>
              <FolderInput className="h-3.5 w-3.5" />
              Move to account…
            </Button>
          </div>
        </div>
      )}

      {/* Full Ledger */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Account Ledger ({ledger.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {ledger.map((item) => {
            const key = `${item.kind}-${item.id}`;
            const isOpening = item.kind === "opening";
            const positive = item.delta >= 0;
            const checked = selectedKeys.has(key);

            return (
              <div
                key={key}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.movableKind && otherAccounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => toggleSelect(key)}
                      aria-label={`Select ${item.title}`}
                      className="text-muted-foreground hover:text-primary shrink-0"
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-primary" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  )}

                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      item.isReconcile
                        ? "bg-amber-500/15 text-amber-500"
                        : isOpening
                        ? "bg-secondary text-muted-foreground"
                        : positive
                        ? "bg-emerald-500/15 text-emerald-500"
                        : "bg-rose-500/15 text-rose-500"
                    }`}
                  >
                    {item.isReconcile || isOpening ? (
                      <Scale className="h-4 w-4" />
                    ) : positive ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold">
                        {item.title}
                      </p>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {item.kind === "credit"
                          ? "reload"
                          : item.kind.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {isOpening ? "Initial" : formatDateDisplay(item.date)}
                      {item.subtitle ? ` · ${item.subtitle}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    {!isOpening && (
                      <p
                        className={`text-sm font-semibold ${
                          positive ? "text-emerald-500" : "text-rose-500"
                        }`}
                      >
                        <Money
                          amount={Math.abs(item.delta)}
                          sign={positive ? "income" : "expense"}
                        />
                      </p>
                    )}
                    <p
                      className={`text-[11px] ${
                        item.runningBalance < 0
                          ? "text-rose-500 font-semibold"
                          : "text-muted-foreground"
                      }`}
                    >
                      Bal: <Money amount={item.runningBalance} sign="auto" />
                    </p>
                  </div>
                  {item.transferId && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteTransfer(item.transferId!)}
                      aria-label="Delete transfer"
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Bulk Move Modal */}
      <ResponsiveModal
        open={modal === "move"}
        onOpenChange={(o) => !o && setModal("none")}
        title={`Move ${selectedKeys.size} Entries`}
        description="Select the destination account"
      >
        <form onSubmit={handleBulkMove} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="bulk-target">Destination Account</Label>
            <Select
              id="bulk-target"
              value={moveTargetId}
              onChange={(e) => setMoveTargetId(e.target.value)}
            >
              {otherAccounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Moving..." : "Move Entries"}
          </Button>
        </form>
      </ResponsiveModal>

      {/* Reconcile Modal */}
      <ResponsiveModal
        open={modal === "reconcile"}
        onOpenChange={(o) => !o && setModal("none")}
        title={isBankOrDefault ? "Match with bank app" : "Reconcile Balance"}
        description="Enter your actual balance now; Kanakku will create a Balance Adjustment entry."
      >
        <form
          onSubmit={recForm.handleSubmit(onReconcileSubmit)}
          className="space-y-3.5"
        >
          <div className="space-y-1.5">
            <Label htmlFor="rec-bal">Actual balance now (LKR)</Label>
            <Input
              id="rec-bal"
              type="number"
              step="0.01"
              inputMode="decimal"
              {...recForm.register("actual_balance", {
                onChange: (e) => setActualInput(e.target.value),
              })}
            />
          </div>

          <div className="rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5 text-xs flex items-center justify-between">
            <span className="text-muted-foreground">Difference to adjust</span>
            <span
              className={`font-semibold ${
                reconcileDiff >= 0 ? "text-emerald-500" : "text-rose-500"
              }`}
            >
              <Money
                amount={Math.abs(reconcileDiff)}
                sign={
                  Math.abs(reconcileDiff) < 0.01
                    ? "none"
                    : reconcileDiff > 0
                    ? "income"
                    : "expense"
                }
              />
            </span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rec-note">Note (optional)</Label>
            <Input
              id="rec-note"
              placeholder="BOC app check / cash count"
              {...recForm.register("note")}
            />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Adjusting..." : "Save Balance Adjustment"}
          </Button>
        </form>
      </ResponsiveModal>

      {/* Transfer Modal */}
      <ResponsiveModal
        open={modal === "transfer"}
        onOpenChange={(o) => !o && setModal("none")}
        title={`Transfer from ${account.name}`}
      >
        <form
          onSubmit={tfForm.handleSubmit(onTransferSubmit)}
          className="space-y-3.5"
        >
          <div className="space-y-1.5">
            <Label htmlFor="ad-tf-to">To Account</Label>
            <Select id="ad-tf-to" {...tfForm.register("to_account_id")}>
              {otherAccounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1.5">
              <Label htmlFor="ad-tf-amt">Amount</Label>
              <Input
                id="ad-tf-amt"
                type="number"
                step="0.01"
                inputMode="decimal"
                {...tfForm.register("amount")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ad-tf-fee">Fee</Label>
              <Input
                id="ad-tf-fee"
                type="number"
                step="0.01"
                inputMode="decimal"
                {...tfForm.register("fee")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ad-tf-date">Date</Label>
              <Input
                id="ad-tf-date"
                type="date"
                {...tfForm.register("transfer_date")}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ad-tf-note">Note</Label>
            <Input id="ad-tf-note" {...tfForm.register("note")} />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Saving..." : "Record Transfer"}
          </Button>
        </form>
      </ResponsiveModal>

      {/* Edit Account Modal */}
      <ResponsiveModal
        open={modal === "edit"}
        onOpenChange={(o) => !o && setModal("none")}
        title="Edit Account"
      >
        <form
          onSubmit={editForm.handleSubmit(onEditSubmit)}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ed-acc-name">Name</Label>
              <Input id="ed-acc-name" {...editForm.register("name")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-acc-type">Type</Label>
              <Select id="ed-acc-type" {...editForm.register("type")}>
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
              <Label htmlFor="ed-acc-bank">Bank / Provider</Label>
              <Input id="ed-acc-bank" {...editForm.register("bank_name")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-acc-last4">Last 4</Label>
              <Input
                id="ed-acc-last4"
                maxLength={4}
                {...editForm.register("last4")}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ed-acc-open">Opening Balance (LKR)</Label>
            <Input
              id="ed-acc-open"
              type="number"
              step="0.01"
              {...editForm.register("opening_balance")}
            />
            <p className="text-[11px] text-muted-foreground">
              Balance before your first entry in Kanakku
            </p>
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Updating..." : "Save Changes"}
          </Button>
        </form>
      </ResponsiveModal>
    </div>
  );
}
