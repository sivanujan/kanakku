"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createCreditAction, updateCreditAction } from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  AccountSelector,
  getDefaultAccountId,
} from "@/components/accounts/account-selector";
import {
  CREDIT_KIND_LABELS,
  NETWORK_LABELS,
  getColomboTodayISO,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  AccountBalanceRow,
  CreditKind,
  CreditRow,
  NetworkType,
  PersonRow,
  UserSettingsRow,
} from "@/types/database";

const QUICK_AMOUNTS = [100, 200, 500, 1000];
const CREDIT_KINDS: CreditKind[] = [
  "reload",
  "data_package",
  "cash_loan",
  "bill_payment",
  "other",
];
const NETWORKS: NetworkType[] = [
  "dialog",
  "mobitel",
  "airtel",
  "hutch",
  "other",
];

interface CreditFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fixedPerson?: Pick<PersonRow, "id" | "name" | "network">;
  people?: Pick<PersonRow, "id" | "name" | "network">[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  customKindSuggestions: string[];
  editingCredit?: CreditRow | null;
}

export function CreditFormModal({
  open,
  onOpenChange,
  fixedPerson,
  people = [],
  accounts,
  userSettings,
  customKindSuggestions,
  editingCredit,
}: CreditFormModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const today = getColomboTodayISO();

  const initialPersonId =
    editingCredit?.person_id ?? fixedPerson?.id ?? people[0]?.id ?? "";
  const initialPerson =
    fixedPerson ?? people.find((p) => p.id === initialPersonId);

  const [personId, setPersonId] = useState(initialPersonId);
  const [accountId, setAccountId] = useState(
    editingCredit?.account_id ??
      getDefaultAccountId(accounts, userSettings, "reload")
  );
  const [amount, setAmount] = useState(
    editingCredit ? String(editingCredit.amount) : ""
  );
  const [creditDate, setCreditDate] = useState(
    editingCredit?.credit_date ?? today
  );
  const [kind, setKind] = useState<CreditKind>(
    editingCredit?.kind ?? "reload"
  );
  const [customKind, setCustomKind] = useState(
    editingCredit?.custom_kind ?? ""
  );
  const [network, setNetwork] = useState<NetworkType>(
    editingCredit?.network ?? initialPerson?.network ?? "dialog"
  );
  const [customNetwork, setCustomNetwork] = useState(
    editingCredit?.custom_network ?? ""
  );
  const [note, setNote] = useState(editingCredit?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const showNetwork = kind === "reload" || kind === "data_package";

  function handlePersonChange(nextId: string) {
    setPersonId(nextId);
    const p = people.find((x) => x.id === nextId);
    if (p) setNetwork(p.network);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Enter a valid amount greater than 0");
      return;
    }
    if (kind === "other" && !customKind.trim()) {
      setError("Please specify the type");
      return;
    }
    if (showNetwork && network === "other" && !customNetwork.trim()) {
      setError("Please specify the network");
      return;
    }

    startTransition(async () => {
      const payload = {
        person_id: personId,
        account_id: accountId,
        amount: numAmount,
        credit_date: creditDate,
        kind,
        custom_kind: kind === "other" ? customKind.trim() : null,
        network: showNetwork ? network : null,
        custom_network:
          showNetwork && network === "other" ? customNetwork.trim() : null,
        note: note.trim() || null,
      };

      const res = editingCredit
        ? await updateCreditAction(editingCredit.id, payload)
        : await createCreditAction(payload);

      if (res.error) {
        setError(res.error);
        toast.error(res.error);
        return;
      }

      toast.success(
        editingCredit ? "Credit updated" : "Reload / credit recorded"
      );
      onOpenChange(false);
      router.refresh();
    });
  }

  const title = editingCredit
    ? `Edit Entry${fixedPerson ? ` — ${fixedPerson.name}` : ""}`
    : `Give Reload / Loan${fixedPerson ? ` — ${fixedPerson.name}` : ""}`;

  return (
    <ResponsiveModal open={open} onOpenChange={onOpenChange} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {!fixedPerson && people.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="cf-person">Person</Label>
            <Select
              id="cf-person"
              value={personId}
              onChange={(e) => handlePersonChange(e.target.value)}
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
        )}

        {/* Amount with Rs. prefix + Quick Amount Chips */}
        <div className="space-y-2">
          <Label htmlFor="cf-amount">Amount</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground">
              Rs.
            </span>
            <Input
              id="cf-amount"
              type="number"
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="500.00"
              className="money-tabular h-14 pl-12 text-2xl font-bold"
              required
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmount(String(val))}
                className={cn(
                  "h-8 rounded-lg border px-3 text-xs font-semibold transition-colors",
                  Number(amount) === val
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                Rs. {val}
              </button>
            ))}
          </div>
        </div>

        {/* TYPE Pill Toggles */}
        <div className="space-y-1.5">
          <Label>Type</Label>
          <div className="flex flex-wrap gap-2">
            {CREDIT_KINDS.map((k) => {
              const active = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={cn(
                    "inline-flex h-10 items-center rounded-xl border px-3 text-xs font-semibold transition-all active:scale-[0.97]",
                    active
                      ? "border-primary bg-primary/15 text-primary shadow-xs"
                      : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {CREDIT_KIND_LABELS[k]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Smoothly Reveal Custom Type Input when TYPE = "Other" */}
        <AnimatePresence initial={false}>
          {kind === "other" && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="space-y-2 pt-0.5">
                <Label htmlFor="cf-custom-kind">Specify type</Label>
                <Input
                  id="cf-custom-kind"
                  autoFocus
                  maxLength={40}
                  value={customKind}
                  onChange={(e) => setCustomKind(e.target.value)}
                  placeholder="e.g. Data pack, Bill payment, Cash loan"
                />
                {customKindSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customKindSuggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setCustomKind(s)}
                        className="rounded-full border border-border bg-secondary/70 px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/50 hover:bg-primary/10"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Smart NETWORK Pill Toggles (only for Reload or Data Package) */}
        <AnimatePresence initial={false}>
          {showNetwork && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="space-y-2 pt-0.5">
                <Label>Network</Label>
                <div className="flex flex-wrap gap-2">
                  {NETWORKS.map((net) => {
                    const active = network === net;
                    return (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setNetwork(net)}
                        className={cn(
                          "inline-flex h-10 items-center rounded-xl border px-3 text-xs font-semibold transition-all active:scale-[0.97]",
                          active
                            ? "border-primary bg-primary/15 text-primary shadow-xs"
                            : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {NETWORK_LABELS[net]}
                      </button>
                    );
                  })}
                </div>

                {network === "other" && (
                  <div className="pt-1 space-y-1.5">
                    <Label htmlFor="cf-custom-net">Specify network</Label>
                    <Input
                      id="cf-custom-net"
                      maxLength={40}
                      value={customNetwork}
                      onChange={(e) => setCustomNetwork(e.target.value)}
                      placeholder="e.g. SLT, Lanka Bell"
                    />
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AccountSelector
          accounts={accounts}
          value={accountId}
          onChange={setAccountId}
          label="Paid From Account"
        />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="cf-date">Date</Label>
            <Input
              id="cf-date"
              type="date"
              value={creditDate}
              onChange={(e) => setCreditDate(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cf-note">Note (optional)</Label>
            <Input
              id="cf-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note..."
            />
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending
            ? "Saving..."
            : editingCredit
            ? "Update Entry"
            : "Save Entry"}
        </Button>
      </form>
    </ResponsiveModal>
  );
}
