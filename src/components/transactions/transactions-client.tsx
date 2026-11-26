"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search, ArrowUpDown } from "lucide-react";
import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import { LogoMark } from "@/components/brand/LogoMark";
import {
  AccountSelector,
  getDefaultAccountId,
} from "@/components/accounts/account-selector";
import {
  PAYMENT_METHOD_LABELS,
  formatDateDisplay,
  getColomboTodayISO,
} from "@/lib/format";
import type {
  AccountBalanceRow,
  CategoryRow,
  CategoryType,
  TransactionWithCategory,
  UserSettingsRow,
} from "@/types/database";

const txSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  category_id: z.string().optional(),
  txn_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date required"),
  payment_method: z.enum(["cash", "bank", "ez_cash", "mcash", "card", "other"]),
  note: z.string().optional(),
});

type TxInput = z.input<typeof txSchema>;

interface Props {
  transactions: TransactionWithCategory[];
  categories: CategoryRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  monthFilter: string;
}

const PAGE_SIZE = 15;

export function TransactionsClient({
  transactions,
  categories,
  accounts,
  userSettings,
  monthFilter,
}: Props) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionWithCategory | null>(null);
  const [accountId, setAccountId] = useState<string>(() =>
    getDefaultAccountId(accounts, userSettings, "expense")
  );
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  const form = useForm<TxInput>({
    resolver: zodResolver(txSchema),
    defaultValues: {
      type: "expense",
      txn_date: getColomboTodayISO(),
      payment_method: "cash",
      category_id: "",
      note: "",
    },
  });

  const [selectedType, setSelectedType] = useState<CategoryType>("expense");
  const formCategories = categories.filter((c) => c.type === selectedType);

  function openCreate() {
    setEditing(null);
    setSelectedType("expense");
    setAccountId(getDefaultAccountId(accounts, userSettings, "expense"));
    form.reset({
      type: "expense",
      amount: undefined,
      category_id: "",
      txn_date: getColomboTodayISO(),
      payment_method: "cash",
      note: "",
    });
    setModalOpen(true);
  }

  function openEdit(tx: TransactionWithCategory) {
    setEditing(tx);
    setSelectedType(tx.type);
    setAccountId(tx.account_id);
    form.reset({
      type: tx.type,
      amount: Number(tx.amount),
      category_id: tx.category_id ?? "",
      txn_date: tx.txn_date,
      payment_method: tx.payment_method,
      note: tx.note ?? "",
    });
    setModalOpen(true);
  }

  async function onSubmit(values: TxInput) {
    const parsed = txSchema.parse(values);
    const payload = {
      type: parsed.type,
      amount: parsed.amount,
      category_id: parsed.category_id || null,
      account_id: accountId,
      txn_date: parsed.txn_date,
      payment_method: parsed.payment_method,
      note: parsed.note || null,
    };

    startTransition(async () => {
      const res = editing
        ? await updateTransactionAction(editing.id, payload)
        : await createTransactionAction(payload);

      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Transaction updated" : "Transaction saved");
      setModalOpen(false);
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    if (!confirm("Delete this transaction?")) return;
    startTransition(async () => {
      const res = await deleteTransactionAction(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Transaction deleted");
      router.refresh();
    });
  }

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (typeFilter !== "all" && t.type !== typeFilter) return false;
        if (categoryFilter !== "all" && t.category_id !== categoryFilter)
          return false;
        if (accountFilter !== "all" && t.account_id !== accountFilter)
          return false;
        if (methodFilter !== "all" && t.payment_method !== methodFilter)
          return false;
        if (q) {
          const noteMatch = (t.note ?? "").toLowerCase().includes(q);
          const catMatch = (t.categories?.name ?? "").toLowerCase().includes(q);
          if (!noteMatch && !catMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp =
          sortBy === "date"
            ? a.txn_date.localeCompare(b.txn_date)
            : Number(a.amount) - Number(b.amount);
        return sortAsc ? cmp : -cmp;
      });
  }, [
    transactions,
    typeFilter,
    categoryFilter,
    accountFilter,
    methodFilter,
    searchQuery,
    sortBy,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const totalIncome = filtered
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount), 0);
  const totalExpense = filtered
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount), 0);

  function toggleSort(col: "date" | "amount") {
    if (sortBy === col) {
      setSortAsc((v) => !v);
    } else {
      setSortBy(col);
      setSortAsc(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">
            Transactions
          </h1>
          <p className="text-xs text-muted-foreground">
            {filtered.length} entries
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Entry
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-2 gap-2.5 p-3.5 md:grid-cols-6">
          <div className="space-y-1">
            <Label htmlFor="f-month" className="text-[10px]">
              Month
            </Label>
            <Input
              id="f-month"
              type="month"
              value={monthFilter === "all" ? "" : monthFilter}
              onChange={(e) => {
                const val = e.target.value || "all";
                router.push(`/transactions?month=${val}`);
              }}
              className="h-10 text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="f-acc" className="text-[10px]">
              Account
            </Label>
            <Select
              id="f-acc"
              value={accountFilter}
              onChange={(e) => {
                setAccountFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 text-xs"
            >
              <option value="all">All Accounts</option>
              {accounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="f-type" className="text-[10px]">
              Type
            </Label>
            <Select
              id="f-type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 text-xs"
            >
              <option value="all">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="f-cat" className="text-[10px]">
              Category
            </Label>
            <Select
              id="f-cat"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 text-xs"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="f-method" className="text-[10px]">
              Method
            </Label>
            <Select
              id="f-method"
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 text-xs"
            >
              <option value="all">All Methods</option>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="f-search" className="text-[10px]">
              Search Note
            </Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="f-search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search..."
                className="h-10 pl-8 text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Running Totals */}
      <div className="grid grid-cols-3 gap-2.5">
        <Card>
          <CardContent className="p-3">
            <p className="text-[10px] uppercase text-muted-foreground">Income</p>
            <p className="mt-0.5 text-sm md:text-base font-bold text-emerald-500">
              <Money amount={totalIncome} sign="income" />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-[10px] uppercase text-muted-foreground">Expense</p>
            <p className="mt-0.5 text-sm md:text-base font-bold text-rose-500">
              <Money amount={totalExpense} sign="expense" />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-[10px] uppercase text-muted-foreground">Net</p>
            <p className="mt-0.5 text-sm md:text-base font-bold">
              <Money amount={totalIncome - totalExpense} sign="auto" />
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <LogoMark size={36} className="opacity-45" />
            <p className="mt-3 text-sm font-medium">No transactions found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try adjusting your filters or add a new entry.
            </p>
            <Button type="button" size="sm" className="mt-4" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Transaction
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {paginated.map((tx) => (
              <Card key={tx.id}>
                <CardContent className="flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold">
                        {tx.categories?.name ?? "Uncategorized"}
                      </span>
                      {tx.accounts && (
                        <Badge variant="outline" className="text-[10px]">
                          {tx.accounts.name}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {formatDateDisplay(tx.txn_date)}
                      {tx.note ? ` · ${tx.note}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <span
                      className={`text-sm font-bold ${
                        tx.type === "income"
                          ? "text-emerald-500"
                          : "text-rose-500"
                      }`}
                    >
                      <Money amount={tx.amount} sign={tx.type} />
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(tx)}
                      aria-label="Edit transaction"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(tx.id)}
                      aria-label="Delete transaction"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">
                      <button
                        type="button"
                        onClick={() => toggleSort("date")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-foreground"
                      >
                        Date <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left">Account</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-left">Note</th>
                    <th className="px-4 py-3 text-left">Method</th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("amount")}
                        className="inline-flex items-center gap-1 font-semibold hover:text-foreground"
                      >
                        Amount <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginated.map((tx) => (
                    <tr key={tx.id} className="hover:bg-accent/40">
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateDisplay(tx.txn_date)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">
                          {tx.accounts?.name ?? "Cash"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: tx.categories?.color ?? "#64748B",
                            }}
                          />
                          <span>{tx.categories?.name ?? "Uncategorized"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">
                        {tx.note || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">
                          {PAYMENT_METHOD_LABELS[tx.payment_method]}
                        </Badge>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold whitespace-nowrap ${
                          tx.type === "income"
                            ? "text-emerald-500"
                            : "text-rose-500"
                        }`}
                      >
                        <Money amount={tx.amount} sign={tx.type} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(tx)}
                            aria-label="Edit"
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDelete(tx.id)}
                            aria-label="Delete"
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Page {safePage} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <ResponsiveModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? "Edit Transaction" : "Add Transaction"}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedType("expense");
                form.setValue("type", "expense");
                if (!editing) {
                  setAccountId(
                    getDefaultAccountId(accounts, userSettings, "expense")
                  );
                }
              }}
              className={`h-10 rounded-xl text-sm font-semibold border transition-colors ${
                selectedType === "expense"
                  ? "bg-rose-500 text-white border-rose-500"
                  : "bg-card text-foreground border-border"
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedType("income");
                form.setValue("type", "income");
                if (!editing) {
                  setAccountId(
                    getDefaultAccountId(accounts, userSettings, "income")
                  );
                }
              }}
              className={`h-10 rounded-xl text-sm font-semibold border transition-colors ${
                selectedType === "income"
                  ? "bg-emerald-500 text-slate-950 border-emerald-500"
                  : "bg-card text-foreground border-border"
              }`}
            >
              Income
            </button>
          </div>

          <AccountSelector
            accounts={accounts}
            value={accountId}
            onChange={setAccountId}
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tx-amount">Amount (LKR)</Label>
              <Input
                id="tx-amount"
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="1250.00"
                className="money-tabular"
                {...form.register("amount")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tx-date">Date</Label>
              <Input id="tx-date" type="date" {...form.register("txn_date")} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tx-cat">Category</Label>
              <Select id="tx-cat" {...form.register("category_id")}>
                <option value="">Uncategorized</option>
                {formCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tx-method">Payment Method</Label>
              <Select id="tx-method" {...form.register("payment_method")}>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-note">Note (optional)</Label>
            <Input
              id="tx-note"
              placeholder="Details..."
              {...form.register("note")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending
              ? "Saving..."
              : editing
              ? "Update Transaction"
              : "Save Transaction"}
          </Button>
        </form>
      </ResponsiveModal>
    </div>
  );
}
