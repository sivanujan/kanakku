"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  ArrowUpDown,
  Paperclip,
} from "lucide-react";
import { deleteTransactionAction } from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import { LogoMark } from "@/components/brand/LogoMark";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { ReceiptLightbox } from "@/components/transactions/receipt-lightbox";
import type { TransactionSuggestions } from "@/lib/data";
import { PAYMENT_METHOD_LABELS, formatDateDisplay } from "@/lib/format";
import type {
  AccountBalanceRow,
  CategoryRow,
  NecessityType,
  TransactionWithCategory,
  UserSettingsRow,
} from "@/types/database";

interface Props {
  transactions: TransactionWithCategory[];
  categories: CategoryRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  suggestions: TransactionSuggestions;
  monthFilter: string;
}

const PAGE_SIZE = 15;

function NecessityDot({ necessity }: { necessity: NecessityType | null }) {
  if (!necessity) return null;
  const color =
    necessity === "need"
      ? "bg-emerald-500"
      : necessity === "want"
      ? "bg-amber-500"
      : "bg-blue-500";
  return (
    <span
      title={necessity}
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${color}`}
    />
  );
}

export function TransactionsClient({
  transactions,
  categories,
  accounts,
  userSettings,
  suggestions,
  monthFilter,
}: Props) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionWithCategory | null>(null);
  const [lightboxPath, setLightboxPath] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [necessityFilter, setNecessityFilter] = useState<string>("all");
  const [purposeFilter, setPurposeFilter] = useState<string>("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "amount">("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(tx: TransactionWithCategory) {
    setEditing(tx);
    setModalOpen(true);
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
        if (necessityFilter !== "all" && t.necessity !== necessityFilter)
          return false;
        if (purposeFilter !== "all" && t.purpose !== purposeFilter)
          return false;
        if (methodFilter !== "all" && t.payment_method !== methodFilter)
          return false;
        if (q) {
          const reasonMatch = (t.reason ?? "").toLowerCase().includes(q);
          const noteMatch = (t.note ?? "").toLowerCase().includes(q);
          const purposeMatch = (t.purpose ?? "").toLowerCase().includes(q);
          const catMatch = (t.categories?.name ?? "").toLowerCase().includes(q);
          if (!reasonMatch && !noteMatch && !purposeMatch && !catMatch)
            return false;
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
    necessityFilter,
    purposeFilter,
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
        <CardContent className="grid grid-cols-2 gap-2.5 p-3.5 md:grid-cols-4 lg:grid-cols-8">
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
            <Label htmlFor="f-nec" className="text-[10px]">
              Necessity
            </Label>
            <Select
              id="f-nec"
              value={necessityFilter}
              onChange={(e) => {
                setNecessityFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 text-xs"
            >
              <option value="all">All</option>
              <option value="need">Need</option>
              <option value="want">Want</option>
              <option value="investment">Investment</option>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="f-purp" className="text-[10px]">
              Purpose
            </Label>
            <Select
              id="f-purp"
              value={purposeFilter}
              onChange={(e) => {
                setPurposeFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 text-xs"
            >
              <option value="all">All</option>
              {suggestions.purposes.map((p) => (
                <option key={p} value={p}>
                  {p}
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
              Search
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
                placeholder="Reason, note..."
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
            {paginated.map((tx) => {
              const catName = tx.categories?.name ?? "Uncategorized";
              const title = tx.reason?.trim() || catName;
              return (
                <Card key={tx.id}>
                  <CardContent className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <NecessityDot necessity={tx.necessity} />
                        <span className="truncate text-sm font-semibold">
                          {title}
                        </span>
                        {tx.receipt_path && (
                          <button
                            type="button"
                            onClick={() => setLightboxPath(tx.receipt_path)}
                            aria-label="View receipt"
                            className="text-primary hover:opacity-80"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <Badge variant="outline" className="text-[10px]">
                          {catName}
                        </Badge>
                        {tx.accounts && (
                          <Badge variant="outline" className="text-[10px]">
                            {tx.accounts.name}
                          </Badge>
                        )}
                        {tx.purpose && (
                          <Badge variant="outline" className="text-[10px]">
                            {tx.purpose}
                          </Badge>
                        )}
                        <span>{formatDateDisplay(tx.txn_date)}</span>
                      </div>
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
              );
            })}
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
                    <th className="px-4 py-3 text-left">Reason &amp; Category</th>
                    <th className="px-4 py-3 text-left">Account</th>
                    <th className="px-4 py-3 text-left">Purpose</th>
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
                  {paginated.map((tx) => {
                    const catName = tx.categories?.name ?? "Uncategorized";
                    const title = tx.reason?.trim() || catName;
                    return (
                      <tr key={tx.id} className="hover:bg-accent/40">
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                          {formatDateDisplay(tx.txn_date)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <NecessityDot necessity={tx.necessity} />
                            <span className="font-semibold">{title}</span>
                            {tx.receipt_path && (
                              <button
                                type="button"
                                onClick={() => setLightboxPath(tx.receipt_path)}
                                aria-label="View receipt"
                                className="text-primary hover:opacity-80"
                              >
                                <Paperclip className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <Badge variant="outline" className="text-[10px]">
                              {catName}
                            </Badge>
                            {tx.note && (
                              <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                                {tx.note}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline">
                            {tx.accounts?.name ?? "Cash"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {tx.purpose || "—"}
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
                    );
                  })}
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
        <TransactionForm
          key={editing?.id ?? "new"}
          categories={categories}
          accounts={accounts}
          userSettings={userSettings}
          suggestions={suggestions}
          editing={editing}
          onSuccess={() => setModalOpen(false)}
        />
      </ResponsiveModal>

      <ReceiptLightbox
        receiptPath={lightboxPath}
        onClose={() => setLightboxPath(null)}
      />
    </div>
  );
}
