"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  Phone,
  MessageCircle,
  Smartphone,
  HandCoins,
  Pencil,
  Archive,
  Trash2,
} from "lucide-react";
import {
  createCreditAction,
  createRepaymentAction,
  deleteCreditAction,
  deleteRepaymentAction,
  toggleArchivePersonAction,
  updateCreditAction,
  updatePersonAction,
  updateRepaymentAction,
} from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import {
  AccountSelector,
  RepaymentAccountToggle,
  getDefaultAccountId,
} from "@/components/accounts/account-selector";
import {
  CREDIT_KIND_LABELS,
  NETWORK_LABELS,
  PAYMENT_METHOD_LABELS,
  buildWhatsAppUrl,
  computeCreditStatuses,
  formatDateDisplay,
  formatLKR,
  getColomboTodayISO,
  getInitials,
} from "@/lib/format";
import type {
  AccountBalanceRow,
  CreditRow,
  PersonBalanceRow,
  RepaymentRow,
  UserSettingsRow,
} from "@/types/database";

const creditFormSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  credit_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["reload", "cash_loan", "other"]),
  network: z.enum(["dialog", "mobitel", "airtel", "hutch", "other"]),
  due_date: z.string().optional(),
  note: z.string().optional(),
});

const repayFormSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  method: z.enum(["cash", "bank", "ez_cash", "mcash", "card", "other"]),
  note: z.string().optional(),
});

const editPersonSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  phone: z.string().trim().optional(),
  network: z.enum(["dialog", "mobitel", "airtel", "hutch", "other"]),
  note: z.string().trim().optional(),
});

type CreditFormInput = z.input<typeof creditFormSchema>;
type RepayFormInput = z.input<typeof repayFormSchema>;
type EditPersonInput = z.input<typeof editPersonSchema>;

export function PersonDetailClient({
  person,
  credits,
  repayments,
  accounts,
  userSettings,
}: {
  person: PersonBalanceRow;
  credits: CreditRow[];
  repayments: RepaymentRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
}) {
  const router = useRouter();
  const [modal, setModal] = useState<
    "none" | "credit" | "repay" | "edit" | "edit_credit" | "edit_repay"
  >("none");
  const [editingCredit, setEditingCredit] = useState<CreditRow | null>(null);
  const [editingRepay, setEditingRepay] = useState<RepaymentRow | null>(null);
  const [reloadAccountId, setReloadAccountId] = useState<string>(() =>
    getDefaultAccountId(accounts, userSettings, "reload")
  );
  const [repayAccountId, setRepayAccountId] = useState<string>(() =>
    getDefaultAccountId(accounts, userSettings, "repayment")
  );
  const [isPending, startTransition] = useTransition();
  const today = getColomboTodayISO();

  const totalGiven = Number(person.total_given) || 0;
  const totalRepaid = Number(person.total_repaid) || 0;
  const outstanding = Number(person.outstanding) || 0;

  const statusMap = useMemo(
    () => computeCreditStatuses(credits, totalRepaid),
    [credits, totalRepaid]
  );

  // Build chronological timeline with running balance, then reverse for newest first
  const timeline = useMemo(() => {
    type Entry =
      | {
        id: string;
        entryType: "credit";
        date: string;
        created_at: string;
        amount: number;
        raw: CreditRow;
      }
      | {
        id: string;
        entryType: "repayment";
        date: string;
        created_at: string;
        amount: number;
        raw: RepaymentRow;
      };

    const all: Entry[] = [
      ...credits.map((c) => ({
        id: c.id,
        entryType: "credit" as const,
        date: c.credit_date,
        created_at: c.created_at,
        amount: Number(c.amount),
        raw: c,
      })),
      ...repayments.map((r) => ({
        id: r.id,
        entryType: "repayment" as const,
        date: r.paid_date,
        created_at: r.created_at,
        amount: Number(r.amount),
        raw: r,
      })),
    ].sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      return cmp !== 0 ? cmp : a.created_at.localeCompare(b.created_at);
    });

    const withBalance = all.reduce<Array<Entry & { runningBalance: number }>>(
      (acc, item) => {
        const prevBalance = acc.length > 0 ? acc[acc.length - 1].runningBalance : 0;
        const runningBalance =
          item.entryType === "credit"
            ? prevBalance + item.amount
            : prevBalance - item.amount;
        acc.push({ ...item, runningBalance });
        return acc;
      },
      []
    );

    return withBalance.reverse();
  }, [credits, repayments]);

  const waUrl = buildWhatsAppUrl(person.phone, person.name, outstanding);

  const creditForm = useForm<CreditFormInput>({
    resolver: zodResolver(creditFormSchema),
    defaultValues: {
      credit_date: today,
      kind: "reload",
      network: person.network,
      due_date: "",
      note: "",
    },
  });

  const repayForm = useForm<RepayFormInput>({
    resolver: zodResolver(repayFormSchema),
    defaultValues: {
      amount: outstanding > 0 ? outstanding : undefined,
      paid_date: today,
      method: "cash",
      note: "",
    },
  });

  const editForm = useForm<EditPersonInput>({
    resolver: zodResolver(editPersonSchema),
    defaultValues: {
      name: person.name,
      phone: person.phone ?? "",
      network: person.network,
      note: person.note ?? "",
    },
  });

  function openEditCredit(c: CreditRow) {
    setEditingCredit(c);
    setReloadAccountId(c.account_id);
    creditForm.reset({
      amount: Number(c.amount),
      credit_date: c.credit_date,
      kind: c.kind,
      network: c.network,
      due_date: c.due_date ?? "",
      note: c.note ?? "",
    });
    setModal("edit_credit");
  }

  function openEditRepay(r: RepaymentRow) {
    setEditingRepay(r);
    setRepayAccountId(r.account_id);
    repayForm.reset({
      amount: Number(r.amount),
      paid_date: r.paid_date,
      method: r.method,
      note: r.note ?? "",
    });
    setModal("edit_repay");
  }

  function onCreditSubmit(values: CreditFormInput) {
    const parsed = creditFormSchema.parse(values);
    startTransition(async () => {
      const payload = {
        person_id: person.person_id,
        account_id: reloadAccountId,
        amount: parsed.amount,
        credit_date: parsed.credit_date,
        kind: parsed.kind,
        network: parsed.network,
        due_date: parsed.due_date || null,
        note: parsed.note || null,
      };
      const res =
        modal === "edit_credit" && editingCredit
          ? await updateCreditAction(editingCredit.id, payload)
          : await createCreditAction(payload);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        modal === "edit_credit" ? "Credit updated" : "Credit / reload recorded"
      );
      setEditingCredit(null);
      creditForm.reset({
        credit_date: today,
        kind: "reload",
        network: person.network,
        due_date: "",
        note: "",
      });
      setModal("none");
      router.refresh();
    });
  }

  function onRepaySubmit(values: RepayFormInput) {
    const parsed = repayFormSchema.parse(values);
    startTransition(async () => {
      const payload = {
        person_id: person.person_id,
        account_id: repayAccountId,
        amount: parsed.amount,
        paid_date: parsed.paid_date,
        method: parsed.method,
        note: parsed.note || null,
      };
      const res =
        modal === "edit_repay" && editingRepay
          ? await updateRepaymentAction(editingRepay.id, payload)
          : await createRepaymentAction(payload);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        modal === "edit_repay" ? "Repayment updated" : "Repayment recorded"
      );
      setEditingRepay(null);
      setModal("none");
      router.refresh();
    });
  }

  function onEditSubmit(values: EditPersonInput) {
    const parsed = editPersonSchema.parse(values);
    startTransition(async () => {
      const res = await updatePersonAction(person.person_id, {
        name: parsed.name,
        phone: parsed.phone || null,
        network: parsed.network,
        note: parsed.note || null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Person updated");
      setModal("none");
      router.refresh();
    });
  }

  function handleArchiveToggle() {
    startTransition(async () => {
      const res = await toggleArchivePersonAction(
        person.person_id,
        !person.is_archived
      );
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(person.is_archived ? "Person restored" : "Person archived");
      router.refresh();
    });
  }

  function handleDeleteEntry(type: "credit" | "repayment", id: string) {
    if (!confirm(`Delete this ${type}?`)) return;
    startTransition(async () => {
      const res =
        type === "credit"
          ? await deleteCreditAction(id, person.person_id)
          : await deleteRepaymentAction(id, person.person_id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Entry deleted");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/people"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to People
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
            onClick={handleArchiveToggle}
          >
            <Archive className="h-3.5 w-3.5" />
            {person.is_archived ? "Unarchive" : "Archive"}
          </Button>
        </div>
      </div>

      {/* Header Card */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary text-lg font-bold">
                {getInitials(person.name)}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight">
                    {person.name}
                  </h1>
                  <Badge variant="outline">
                    {NETWORK_LABELS[person.network]}
                  </Badge>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  {person.phone ? (
                    <a
                      href={`tel:${person.phone}`}
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {person.phone}
                    </a>
                  ) : (
                    <span>No phone number</span>
                  )}
                  {person.note && <span>· {person.note}</span>}
                </div>
              </div>
            </div>

            <div className="text-left md:text-right">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Outstanding
              </p>
              <p
                className={`text-2xl md:text-3xl font-bold ${outstanding > 0 ? "text-amber-500" : "text-emerald-500"
                  }`}
              >
                <Money amount={outstanding} />
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Given{" "}
                <span className="money-mono font-medium">
                  {formatLKR(totalGiven)}
                </span>{" "}
                · Repaid{" "}
                <span className="money-mono font-medium text-emerald-500">
                  {formatLKR(totalRepaid)}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
            <Button type="button" onClick={() => setModal("credit")}>
              <Smartphone className="h-4 w-4" />
              Give Reload / Loan
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModal("repay")}
            >
              <HandCoins className="h-4 w-4" />
              Record Payment
            </Button>
            {waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Reminder
              </a>
            ) : (
              <Button type="button" variant="secondary" disabled>
                <MessageCircle className="h-4 w-4" />
                Add Phone for WhatsApp
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Timeline */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Ledger Timeline ({timeline.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {timeline.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No credits or repayments recorded yet.
            </p>
          ) : (
            timeline.map((item) => {
              if (item.entryType === "credit") {
                const st = statusMap.get(item.id) ?? {
                  status: "Unpaid",
                  remainingAmount: item.amount,
                };
                const badgeVariant =
                  st.status === "Paid"
                    ? "success"
                    : st.status === "Partial"
                      ? "warning"
                      : "danger";
                return (
                  <div
                    key={`cr-${item.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">
                          {CREDIT_KIND_LABELS[item.raw.kind]}
                        </span>
                        <Badge variant={badgeVariant}>{st.status}</Badge>
                        <Badge variant="outline">
                          {NETWORK_LABELS[item.raw.network]}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateDisplay(item.date)}
                        {item.raw.note ? ` · ${item.raw.note}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <p className="money-mono text-sm font-bold text-amber-500">
                          +{formatLKR(item.amount)}
                        </p>
                        <p className="money-mono text-[11px] text-muted-foreground">
                          Bal: {formatLKR(item.runningBalance)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditCredit(item.raw)}
                        aria-label="Edit credit"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDeleteEntry("credit", item.id)}
                        aria-label="Delete credit"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={`rp-${item.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">Repayment</span>
                      <Badge variant="outline">
                        {PAYMENT_METHOD_LABELS[item.raw.method]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDateDisplay(item.date)}
                      {item.raw.note ? ` · ${item.raw.note}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="text-right">
                      <p className="money-mono text-sm font-bold text-emerald-500">
                        −{formatLKR(item.amount)}
                      </p>
                      <p className="money-mono text-[11px] text-muted-foreground">
                        Bal: {formatLKR(item.runningBalance)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditRepay(item.raw)}
                      aria-label="Edit repayment"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteEntry("repayment", item.id)}
                      aria-label="Delete repayment"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <ResponsiveModal
        open={modal === "credit" || modal === "edit_credit"}
        onOpenChange={(o) => !o && setModal("none")}
        title={
          modal === "edit_credit"
            ? `Edit Credit — ${person.name}`
            : `Give Reload / Loan — ${person.name}`
        }
      >
        <form
          onSubmit={creditForm.handleSubmit(onCreditSubmit)}
          className="space-y-3.5"
        >
          <AccountSelector
            accounts={accounts}
            value={reloadAccountId}
            onChange={setReloadAccountId}
            label="Paid From Account"
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pd-cr-amt">Amount (LKR)</Label>
              <Input
                id="pd-cr-amt"
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="500.00"
                className="money-mono"
                {...creditForm.register("amount")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-cr-date">Date</Label>
              <Input
                id="pd-cr-date"
                type="date"
                {...creditForm.register("credit_date")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pd-cr-kind">Type</Label>
              <Select id="pd-cr-kind" {...creditForm.register("kind")}>
                {Object.entries(CREDIT_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-cr-net">Network</Label>
              <Select id="pd-cr-net" {...creditForm.register("network")}>
                {Object.entries(NETWORK_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pd-cr-note">Note (optional)</Label>
            <Input
              id="pd-cr-note"
              placeholder="Data pack, cash loan..."
              {...creditForm.register("note")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Saving..." : "Save Credit"}
          </Button>
        </form>
      </ResponsiveModal>

      <ResponsiveModal
        open={modal === "repay" || modal === "edit_repay"}
        onOpenChange={(o) => !o && setModal("none")}
        title={
          modal === "edit_repay"
            ? `Edit Payment — ${person.name}`
            : `Record Payment — ${person.name}`
        }
      >
        <form
          onSubmit={repayForm.handleSubmit(onRepaySubmit)}
          className="space-y-3.5"
        >
          <RepaymentAccountToggle
            accounts={accounts}
            value={repayAccountId}
            onChange={setRepayAccountId}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pd-rp-amt">Amount (LKR)</Label>
              <Input
                id="pd-rp-amt"
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="500.00"
                className="money-mono"
                {...repayForm.register("amount")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-rp-date">Date</Label>
              <Input
                id="pd-rp-date"
                type="date"
                {...repayForm.register("paid_date")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pd-rp-method">Method</Label>
            <Select id="pd-rp-method" {...repayForm.register("method")}>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pd-rp-note">Note (optional)</Label>
            <Input
              id="pd-rp-note"
              placeholder="Partial payment..."
              {...repayForm.register("note")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Saving..." : "Save Repayment"}
          </Button>
        </form>
      </ResponsiveModal>

      <ResponsiveModal
        open={modal === "edit"}
        onOpenChange={(o) => !o && setModal("none")}
        title="Edit Person"
      >
        <form
          onSubmit={editForm.handleSubmit(onEditSubmit)}
          className="space-y-3.5"
        >
          <div className="space-y-1.5">
            <Label htmlFor="pd-ed-name">Name</Label>
            <Input id="pd-ed-name" {...editForm.register("name")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pd-ed-phone">Phone</Label>
              <Input id="pd-ed-phone" type="tel" {...editForm.register("phone")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pd-ed-net">Network</Label>
              <Select id="pd-ed-net" {...editForm.register("network")}>
                {Object.entries(NETWORK_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pd-ed-note">Note</Label>
            <Input id="pd-ed-note" {...editForm.register("note")} />
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Updating..." : "Update Person"}
          </Button>
        </form>
      </ResponsiveModal>
    </div>
  );
}
