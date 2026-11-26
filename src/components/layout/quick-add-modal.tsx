"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Smartphone,
  HandCoins,
} from "lucide-react";
import {
  createCreditAction,
  createRepaymentAction,
  createTransactionAction,
  createTransferAction,
} from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  AccountSelector,
  RepaymentAccountToggle,
  getDefaultAccountId,
} from "@/components/accounts/account-selector";
import {
  NETWORK_LABELS,
  PAYMENT_METHOD_LABELS,
  getColomboTodayISO,
} from "@/lib/format";
import type {
  AccountBalanceRow,
  CategoryRow,
  PersonRow,
  UserSettingsRow,
} from "@/types/database";

export type QuickAddMode =
  | "income"
  | "expense"
  | "transfer"
  | "credit"
  | "repayment";

const txFormSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  category_id: z.string().optional(),
  txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date required"),
  payment_method: z.enum(["cash", "bank", "ez_cash", "mcash", "card", "other"]),
  note: z.string().optional(),
});

const transferFormSchema = z.object({
  from_account_id: z.string().uuid("Select source account"),
  to_account_id: z.string().uuid("Select destination account"),
  amount: z.coerce.number().positive("Amount must be > 0"),
  fee: z.coerce.number().min(0).default(0),
  transfer_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().optional(),
});

const fastReloadSchema = z.object({
  person_id: z.string().uuid("Select a person"),
  amount: z.coerce.number().positive("Enter reload amount"),
  note: z.string().optional(),
});

const repayFormSchema = z.object({
  person_id: z.string().uuid("Select a person"),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date required"),
  method: z.enum(["cash", "bank", "ez_cash", "mcash", "card", "other"]),
  note: z.string().optional(),
});

type TxFormInput = z.input<typeof txFormSchema>;
type TransferFormInput = z.input<typeof transferFormSchema>;
type FastReloadInput = z.input<typeof fastReloadSchema>;
type RepayFormInput = z.input<typeof repayFormSchema>;

export function QuickAddModal({
  open,
  onOpenChange,
  initialMode = "expense",
  categories,
  accounts,
  userSettings,
  people,
  customKindSuggestions = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: QuickAddMode;
  categories: CategoryRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  people: Pick<PersonRow, "id" | "name" | "network">[];
  customKindSuggestions?: string[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<QuickAddMode>(initialMode);
  const [txAccountId, setTxAccountId] = useState<string>(() =>
    getDefaultAccountId(
      accounts,
      userSettings,
      initialMode === "income" ? "income" : "expense"
    )
  );
  const [reloadAccountId, setReloadAccountId] = useState<string>(() =>
    getDefaultAccountId(accounts, userSettings, "reload")
  );
  const [repayAccountId, setRepayAccountId] = useState<string>(() =>
    getDefaultAccountId(accounts, userSettings, "repayment")
  );
  const [reloadKind, setReloadKind] = useState<
    "reload" | "data_package" | "cash_loan" | "bill_payment" | "other"
  >("reload");
  const [reloadCustomKind, setReloadCustomKind] = useState("");
  const [reloadNetwork, setReloadNetwork] = useState<
    "dialog" | "mobitel" | "airtel" | "hutch" | "other"
  >(people[0]?.network ?? "dialog");
  const [reloadCustomNetwork, setReloadCustomNetwork] = useState("");
  const [reloadAmountVal, setReloadAmountVal] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const today = getColomboTodayISO();
  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const defaultTransferTo = getDefaultAccountId(
    accounts,
    userSettings,
    "transfer_to"
  );
  const defaultFrom =
    activeAccounts.find((a) => a.account_id !== defaultTransferTo)?.account_id ??
    activeAccounts[0]?.account_id ??
    "";

  function switchMode(next: QuickAddMode) {
    setMode(next);
    if (next === "income") {
      setTxAccountId(getDefaultAccountId(accounts, userSettings, "income"));
    } else if (next === "expense") {
      setTxAccountId(getDefaultAccountId(accounts, userSettings, "expense"));
    } else if (next === "credit") {
      setReloadAccountId(getDefaultAccountId(accounts, userSettings, "reload"));
    } else if (next === "repayment") {
      setRepayAccountId(
        getDefaultAccountId(accounts, userSettings, "repayment")
      );
    }
  }

  const txForm = useForm<TxFormInput>({
    resolver: zodResolver(txFormSchema),
    defaultValues: {
      txn_date: today,
      payment_method: "bank",
      category_id: "",
      note: "",
    },
  });

  const tfForm = useForm<TransferFormInput>({
    resolver: zodResolver(transferFormSchema),
    defaultValues: {
      from_account_id: defaultFrom,
      to_account_id: defaultTransferTo,
      fee: 0,
      transfer_date: today,
      note: "",
    },
  });

  const reloadForm = useForm<FastReloadInput>({
    resolver: zodResolver(fastReloadSchema),
    defaultValues: {
      person_id: people[0]?.id ?? "",
      note: "",
    },
  });

  const repayForm = useForm<RepayFormInput>({
    resolver: zodResolver(repayFormSchema),
    defaultValues: {
      person_id: people[0]?.id ?? "",
      paid_date: today,
      method: "bank",
      note: "",
    },
  });

  const filteredCategories = categories.filter(
    (c) => c.type === (mode === "income" ? "income" : "expense")
  );

  function applyTransferPreset(preset: "atm" | "deposit") {
    const bank =
      activeAccounts.find((a) => a.type === "bank") ?? activeAccounts[0];
    const cash =
      activeAccounts.find((a) => a.type === "cash") ??
      activeAccounts[1] ??
      activeAccounts[0];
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

  async function onSubmitTx(values: TxFormInput) {
    setSubmitting(true);
    const parsed = txFormSchema.parse(values);
    const res = await createTransactionAction({
      type: mode === "income" ? "income" : "expense",
      amount: parsed.amount,
      category_id: parsed.category_id || null,
      account_id: txAccountId,
      txn_date: parsed.txn_date,
      payment_method: parsed.payment_method,
      note: parsed.note || null,
    });
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(mode === "income" ? "Income recorded" : "Expense recorded");
    txForm.reset({
      txn_date: today,
      payment_method: "bank",
      category_id: "",
      note: "",
    });
    onOpenChange(false);
    router.refresh();
  }

  async function onSubmitTransfer(values: TransferFormInput) {
    setSubmitting(true);
    const parsed = transferFormSchema.parse(values);
    const res = await createTransferAction({
      from_account_id: parsed.from_account_id,
      to_account_id: parsed.to_account_id,
      amount: parsed.amount,
      fee: parsed.fee,
      transfer_date: parsed.transfer_date,
      note: parsed.note || null,
    });
    setSubmitting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Transfer recorded");
    onOpenChange(false);
    router.refresh();
  }

  async function onSubmitFastReload(values: FastReloadInput) {
    const parsed = fastReloadSchema.safeParse({
      ...values,
      amount: reloadAmountVal || values.amount,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Enter reload amount");
      return;
    }
    if (reloadKind === "other" && !reloadCustomKind.trim()) {
      toast.error("Please specify the type");
      return;
    }
    const needsNet = reloadKind === "reload" || reloadKind === "data_package";
    if (needsNet && reloadNetwork === "other" && !reloadCustomNetwork.trim()) {
      toast.error("Please specify the network");
      return;
    }
    setSubmitting(true);
    const person = people.find((p) => p.id === parsed.data.person_id);
    const res = await createCreditAction({
      person_id: parsed.data.person_id,
      account_id: reloadAccountId,
      amount: parsed.data.amount,
      credit_date: today,
      kind: reloadKind,
      custom_kind: reloadKind === "other" ? reloadCustomKind.trim() : null,
      network: needsNet ? reloadNetwork : null,
      custom_network:
        needsNet && reloadNetwork === "other"
          ? reloadCustomNetwork.trim()
          : null,
      note: parsed.data.note || null,
    });
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Saved for ${person?.name ?? "person"}`);
    reloadForm.reset({ person_id: people[0]?.id ?? "", note: "" });
    setReloadAmountVal("");
    setReloadCustomKind("");
    setReloadCustomNetwork("");
    onOpenChange(false);
    router.refresh();
  }

  async function onSubmitRepay(values: RepayFormInput) {
    setSubmitting(true);
    const parsed = repayFormSchema.parse(values);
    const res = await createRepaymentAction({
      person_id: parsed.person_id,
      account_id: repayAccountId,
      amount: parsed.amount,
      paid_date: parsed.paid_date,
      method: parsed.method,
      note: parsed.note || null,
    });
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Repayment recorded");
    onOpenChange(false);
    router.refresh();
  }

  const tabs: Array<{
    id: QuickAddMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "expense", label: "Expense", icon: ArrowUpRight },
    { id: "income", label: "Income", icon: ArrowDownLeft },
    { id: "credit", label: "Reload", icon: Smartphone },
    { id: "repayment", label: "Repay", icon: HandCoins },
    { id: "transfer", label: "Transfer", icon: ArrowLeftRight },
  ];

  const reloadAccountName =
    activeAccounts.find((a) => a.account_id === reloadAccountId)?.name ?? "BOC";

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title="Quick Entry"
      description="Record a transaction, reload, repayment, or transfer"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-secondary p-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchMode(tab.id)}
                className={`flex h-9 items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-all ${
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {(mode === "income" || mode === "expense") && (
          <form onSubmit={txForm.handleSubmit(onSubmitTx)} className="space-y-3.5">
            <AccountSelector
              accounts={accounts}
              value={txAccountId}
              onChange={setTxAccountId}
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="qa-tx-amount">Amount (LKR)</Label>
                <Input
                  id="qa-tx-amount"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="1250.00"
                  className="money-tabular"
                  {...txForm.register("amount")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-tx-date">Date</Label>
                <Input
                  id="qa-tx-date"
                  type="date"
                  {...txForm.register("txn_date")}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="qa-tx-cat">Category</Label>
                <Select id="qa-tx-cat" {...txForm.register("category_id")}>
                  <option value="">Uncategorized</option>
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-tx-method">Method</Label>
                <Select id="qa-tx-method" {...txForm.register("payment_method")}>
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-tx-note">Note (optional)</Label>
              <Input
                id="qa-tx-note"
                placeholder="Lunch, Dialog fiber, Farm harvest..."
                {...txForm.register("note")}
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? "Saving..."
                : mode === "income"
                ? "Save Income"
                : "Save Expense"}
            </Button>
          </form>
        )}

        {/* Fast Reload Screen */}
        {mode === "credit" && (
          people.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Add a person in the People tab first.
            </p>
          ) : (
            <form
              onSubmit={reloadForm.handleSubmit(onSubmitFastReload)}
              className="space-y-3.5"
            >
              <div className="space-y-1.5">
                <Label htmlFor="qa-rl-person">Person</Label>
                <Select
                  id="qa-rl-person"
                  {...reloadForm.register("person_id", {
                    onChange: (e) => {
                      const p = people.find((x) => x.id === e.target.value);
                      if (p) setReloadNetwork(p.network);
                    },
                  })}
                >
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({NETWORK_LABELS[p.network]})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qa-rl-amount">Amount</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground">
                    Rs.
                  </span>
                  <Input
                    id="qa-rl-amount"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    autoFocus
                    value={reloadAmountVal}
                    onChange={(e) => {
                      setReloadAmountVal(e.target.value);
                      reloadForm.setValue("amount", Number(e.target.value) || 0);
                    }}
                    placeholder="500"
                    className="money-tabular h-14 pl-12 text-2xl font-bold"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[100, 200, 500, 1000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setReloadAmountVal(String(v));
                        reloadForm.setValue("amount", v);
                      }}
                      className="h-8 rounded-lg border border-border bg-secondary/50 px-2.5 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      Rs. {v}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Type</Label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["reload", "Reload"],
                      ["data_package", "Data Package"],
                      ["cash_loan", "Cash Loan"],
                      ["bill_payment", "Bill Payment"],
                      ["other", "Other"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setReloadKind(k)}
                      className={`h-9 rounded-xl border px-2.5 text-xs font-semibold ${
                        reloadKind === k
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {reloadKind === "other" && (
                <div className="space-y-1.5">
                  <Label htmlFor="qa-rl-ck">Specify type</Label>
                  <Input
                    id="qa-rl-ck"
                    autoFocus
                    maxLength={40}
                    value={reloadCustomKind}
                    onChange={(e) => setReloadCustomKind(e.target.value)}
                    placeholder="e.g. Data pack, Bill payment, Cash loan"
                  />
                  {customKindSuggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {customKindSuggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setReloadCustomKind(s)}
                          className="rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 text-[11px]"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(reloadKind === "reload" || reloadKind === "data_package") && (
                <div className="space-y-1.5">
                  <Label>Network</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      ["dialog", "mobitel", "airtel", "hutch", "other"] as const
                    ).map((net) => (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setReloadNetwork(net)}
                        className={`h-9 rounded-xl border px-2.5 text-xs font-semibold ${
                          reloadNetwork === net
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border bg-card text-muted-foreground"
                        }`}
                      >
                        {NETWORK_LABELS[net]}
                      </button>
                    ))}
                  </div>
                  {reloadNetwork === "other" && (
                    <Input
                      maxLength={40}
                      value={reloadCustomNetwork}
                      onChange={(e) => setReloadCustomNetwork(e.target.value)}
                      placeholder="Specify network..."
                    />
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="qa-rl-note">Note (optional)</Label>
                <Input
                  id="qa-rl-note"
                  placeholder="Optional note..."
                  {...reloadForm.register("note")}
                />
              </div>

              <p className="text-center text-xs text-muted-foreground">
                From <strong className="text-foreground">{reloadAccountName}</strong> · Today
              </p>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? "Saving..." : "Save Entry"}
              </Button>
            </form>
          )
        )}

        {mode === "repayment" && (
          people.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Add a person in the People tab first.
            </p>
          ) : (
            <form
              onSubmit={repayForm.handleSubmit(onSubmitRepay)}
              className="space-y-3.5"
            >
              <RepaymentAccountToggle
                accounts={accounts}
                value={repayAccountId}
                onChange={setRepayAccountId}
              />

              <div className="space-y-1.5">
                <Label htmlFor="qa-rp-person">Person</Label>
                <Select id="qa-rp-person" {...repayForm.register("person_id")}>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qa-rp-amount">Amount (LKR)</Label>
                  <Input
                    id="qa-rp-amount"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    className="money-tabular"
                    {...repayForm.register("amount")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qa-rp-date">Date</Label>
                  <Input
                    id="qa-rp-date"
                    type="date"
                    {...repayForm.register("paid_date")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qa-rp-method">Method</Label>
                  <Select id="qa-rp-method" {...repayForm.register("method")}>
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qa-rp-note">Note (optional)</Label>
                  <Input id="qa-rp-note" {...repayForm.register("note")} />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Saving..." : "Save Repayment"}
              </Button>
            </form>
          )
        )}

        {mode === "transfer" && (
          activeAccounts.length < 2 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Create at least two accounts in Accounts to record transfers.
            </p>
          ) : (
            <form
              onSubmit={tfForm.handleSubmit(onSubmitTransfer)}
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
                  <Label htmlFor="qa-tf-from">From</Label>
                  <Select id="qa-tf-from" {...tfForm.register("from_account_id")}>
                    {activeAccounts.map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qa-tf-to">To</Label>
                  <Select id="qa-tf-to" {...tfForm.register("to_account_id")}>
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
                  <Label htmlFor="qa-tf-amt">Amount</Label>
                  <Input
                    id="qa-tf-amt"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    {...tfForm.register("amount")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qa-tf-fee">Fee</Label>
                  <Input
                    id="qa-tf-fee"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    {...tfForm.register("fee")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qa-tf-date">Date</Label>
                  <Input
                    id="qa-tf-date"
                    type="date"
                    {...tfForm.register("transfer_date")}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qa-tf-note">Note (optional)</Label>
                <Input id="qa-tf-note" {...tfForm.register("note")} />
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Transferring..." : "Record Transfer"}
              </Button>
            </form>
          )
        )}
      </div>
    </ResponsiveModal>
  );
}
