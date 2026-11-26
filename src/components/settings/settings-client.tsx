"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  LogOut,
  Smartphone,
  Users,
  BarChart3,
  ChevronRight,
} from "lucide-react";
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
  updateUserSettingsAction,
} from "@/app/(app)/actions";
import { signOutAction } from "@/app/(auth)/login/actions";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { getDefaultAccountId } from "@/components/accounts/account-selector";
import type {
  AccountBalanceRow,
  CategoryRow,
  CategoryType,
  UserSettingsRow,
} from "@/types/database";

const PRESET_COLORS = [
  "#10B981",
  "#F43F5E",
  "#F59E0B",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#64748B",
];

export function SettingsClient({
  email,
  categories,
  accounts,
  userSettings,
}: {
  email: string;
  categories: CategoryRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("expense");
  const [color, setColor] = useState("#10B981");
  const [isPending, startTransition] = useTransition();

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const [defExpense, setDefExpense] = useState(() =>
    getDefaultAccountId(accounts, userSettings, "expense")
  );
  const [defIncome, setDefIncome] = useState(() =>
    getDefaultAccountId(accounts, userSettings, "income")
  );
  const [defReload, setDefReload] = useState(() =>
    getDefaultAccountId(accounts, userSettings, "reload")
  );
  const [defRepayment, setDefRepayment] = useState(() =>
    getDefaultAccountId(accounts, userSettings, "repayment")
  );
  const [defTransferTo, setDefTransferTo] = useState(() =>
    getDefaultAccountId(accounts, userSettings, "transfer_to")
  );

  function handleSaveDefaults(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateUserSettingsAction({
        default_expense_account_id: defExpense || null,
        default_income_account_id: defIncome || null,
        default_reload_account_id: defReload || null,
        default_repayment_account_id: defRepayment || null,
        default_transfer_to_account_id: defTransferTo || null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Default accounts saved");
      router.refresh();
    });
  }

  function openAdd() {
    setEditing(null);
    setName("");
    setType("expense");
    setColor("#10B981");
    setModalOpen(true);
  }

  function openEdit(cat: CategoryRow) {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color);
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        name,
        type,
        icon: editing?.icon ?? "tag",
        color,
      };
      const res = editing
        ? await updateCategoryAction(editing.id, payload)
        : await createCategoryAction(payload);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Category updated" : "Category added");
      setModalOpen(false);
      router.refresh();
    });
  }

  function handleDelete(cat: CategoryRow) {
    if (!confirm(`Delete category "${cat.name}"?`)) return;
    startTransition(async () => {
      const res = await deleteCategoryAction(cat.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Category deleted");
      router.refresh();
    });
  }

  const incomeCats = categories.filter((c) => c.type === "income");
  const expenseCats = categories.filter((c) => c.type === "expense");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight">
          More &amp; Settings
        </h1>
        <p className="text-xs text-muted-foreground">
          People, reports, categories, appearance, and account
        </p>
      </div>

      {/* Quick Navigation for Mobile More Tab */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/people" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">People &amp; Credits</p>
                  <p className="text-xs text-muted-foreground">
                    Reloads, loans &amp; WhatsApp reminders
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/reports" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                  <BarChart3 className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Reports &amp; CSV</p>
                  <p className="text-xs text-muted-foreground">
                    Trends, breakdowns &amp; backups
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Account & Theme */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs text-muted-foreground">Signed in as</p>
              <p className="mt-0.5 text-sm font-semibold">{email}</p>
            </div>
            <form action={signOutAction}>
              <Button type="submit" variant="outline" size="sm" className="text-rose-500">
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-sm font-semibold">Appearance</p>
              <p className="text-xs text-muted-foreground">
                Modern Ledger Dark / Warm Paper Light
              </p>
            </div>
            <ThemeToggle />
          </CardContent>
        </Card>
      </div>

      {/* Default Accounts */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Default Accounts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveDefaults} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="def-exp">Expense</Label>
                <Select
                  id="def-exp"
                  value={defExpense}
                  onChange={(e) => setDefExpense(e.target.value)}
                >
                  {activeAccounts.map((a) => (
                    <option key={a.account_id} value={a.account_id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="def-inc">Income</Label>
                <Select
                  id="def-inc"
                  value={defIncome}
                  onChange={(e) => setDefIncome(e.target.value)}
                >
                  {activeAccounts.map((a) => (
                    <option key={a.account_id} value={a.account_id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="def-rel">Reload / Credit</Label>
                <Select
                  id="def-rel"
                  value={defReload}
                  onChange={(e) => setDefReload(e.target.value)}
                >
                  {activeAccounts.map((a) => (
                    <option key={a.account_id} value={a.account_id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="def-rep">Repayment Received</Label>
                <Select
                  id="def-rep"
                  value={defRepayment}
                  onChange={(e) => setDefRepayment(e.target.value)}
                >
                  {activeAccounts.map((a) => (
                    <option key={a.account_id} value={a.account_id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="def-tf">Transfer Target</Label>
                <Select
                  id="def-tf"
                  value={defTransferTo}
                  onChange={(e) => setDefTransferTo(e.target.value)}
                >
                  {activeAccounts.map((a) => (
                    <option key={a.account_id} value={a.account_id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Saving..." : "Save Default Accounts"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Categories */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Categories</h2>
        <Button type="button" size="sm" onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-emerald-500">
              Income Categories
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {incomeCats.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-sm font-medium">{cat.name}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(cat)}
                    aria-label={`Delete ${cat.name}`}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-rose-500">
              Expense Categories
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {expenseCats.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-sm font-medium">{cat.name}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(cat)}
                    aria-label={`Delete ${cat.name}`}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* PWA & Version */}
      <Card>
        <CardContent className="flex items-center justify-between gap-4 p-4">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="text-xs text-muted-foreground leading-relaxed">
              <p className="font-semibold text-foreground">Install on iPhone</p>
              Open in Safari → Share →{" "}
              <strong className="text-foreground">Add to Home Screen</strong>.
            </div>
          </div>
          <span className="money-mono text-xs text-muted-foreground shrink-0">
            v2.0.0
          </span>
        </CardContent>
      </Card>

      <ResponsiveModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? "Edit Category" : "Add Category"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Category Name</Label>
            <Input
              id="cat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Groceries"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cat-type">Type</Label>
            <Select
              id="cat-type"
              value={type}
              onChange={(e) => setType(e.target.value as CategoryType)}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Select color ${c}`}
                  className={`h-8 w-8 rounded-full border-2 transition-transform ${
                    color === c
                      ? "scale-110 border-foreground"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Saving..." : editing ? "Update Category" : "Save Category"}
          </Button>
        </form>
      </ResponsiveModal>
    </div>
  );
}
