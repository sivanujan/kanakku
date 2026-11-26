import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOrSeedAccounts } from "@/lib/data";
import {
  formatDateDisplay,
  getColomboMonthKey,
  getColomboTodayISO,
  getCreditKindLabel,
  getGreeting,
  getMonthBounds,
  shiftMonthKey,
} from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DashboardClient,
  type ActivityItem,
} from "@/components/dashboard/dashboard-client";
import type {
  CreditRow,
  PersonBalanceRow,
  RepaymentRow,
  TransactionWithCategory,
  TransferWithAccounts,
} from "@/types/database";

function calcPct(curr: number, prev: number): number | null {
  if (prev <= 0) return null;
  return ((curr - prev) / prev) * 100;
}

async function DashboardData({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const monthKey =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : getColomboMonthKey();
  const prevKey = shiftMonthKey(monthKey, -1);
  const { start, end, label } = getMonthBounds(monthKey);
  const prevBounds = getMonthBounds(prevKey);
  const todayISO = getColomboTodayISO();

  const supabase = await createClient();
  const accounts = await getOrSeedAccounts();

  const [
    monthTxRes,
    prevTxRes,
    recentTxRes,
    recentCreditsRes,
    recentRepayRes,
    recentTfRes,
    balancesRes,
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("*, categories(id, name, type, icon, color), accounts(id, name, type, color)")
      .gte("txn_date", start)
      .lte("txn_date", end)
      .order("txn_date", { ascending: true }),
    supabase
      .from("transactions")
      .select("type, amount")
      .gte("txn_date", prevBounds.start)
      .lte("txn_date", prevBounds.end),
    supabase
      .from("transactions")
      .select("*, categories(id, name, type, icon, color)")
      .order("txn_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("credits")
      .select("*, people(name)")
      .order("credit_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("repayments")
      .select("*, people(name)")
      .order("paid_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("transfers")
      .select(
        "*, from_account:accounts!transfers_from_account_id_fkey(id, name, type, color), to_account:accounts!transfers_to_account_id_fkey(id, name, type, color)"
      )
      .order("transfer_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("person_balances")
      .select("*")
      .eq("is_archived", false)
      .gt("outstanding", 0)
      .order("outstanding", { ascending: false }),
  ]);

  const monthTxs = (monthTxRes.data ?? []) as TransactionWithCategory[];
  const prevTxs = (prevTxRes.data ?? []) as Array<{
    type: "income" | "expense";
    amount: number;
  }>;

  let prevIncome = 0;
  let prevExpense = 0;
  for (const pt of prevTxs) {
    const amt = Number(pt.amount) || 0;
    if (pt.type === "income") prevIncome += amt;
    else prevExpense += amt;
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let bankExp = 0;
  let cashExp = 0;
  let walletExp = 0;
  let needTotal = 0;
  let wantTotal = 0;
  let investmentTotal = 0;

  const dayMap = new Map<string, { income: number; expense: number }>();
  const catMap = new Map<string, { name: string; value: number; color: string }>();

  for (const tx of monthTxs) {
    const amt = Number(tx.amount) || 0;
    const day = tx.txn_date.slice(8, 10);
    const existingDay = dayMap.get(day) ?? { income: 0, expense: 0 };

    if (tx.type === "income") {
      totalIncome += amt;
      existingDay.income += amt;
    } else {
      totalExpense += amt;
      existingDay.expense += amt;

      if (tx.necessity === "need") needTotal += amt;
      else if (tx.necessity === "want") wantTotal += amt;
      else if (tx.necessity === "investment") investmentTotal += amt;

      const accType = tx.accounts?.type ?? "cash";
      if (accType === "bank" || accType === "card") bankExp += amt;
      else if (accType === "cash") cashExp += amt;
      else walletExp += amt;

      const catName = tx.categories?.name ?? "Uncategorized";
      const catColor = tx.categories?.color ?? "#64748B";
      const prevCat = catMap.get(catName) ?? {
        name: catName,
        value: 0,
        color: catColor,
      };
      prevCat.value += amt;
      catMap.set(catName, prevCat);
    }
    dayMap.set(day, existingDay);
  }

  const dailySeries = Array.from(dayMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, vals]) => ({
      day,
      income: vals.income,
      expense: vals.expense,
    }));

  const categorySlices = Array.from(catMap.values()).sort(
    (a, b) => b.value - a.value
  );

  const totalNetWorth = accounts
    .filter((a) => !a.is_archived)
    .reduce((sum, a) => sum + (Number(a.current_balance) || 0), 0);

  const sparkline30 = dailySeries.map((d, i) => ({
    d: i,
    v: d.income - d.expense,
  }));

  const owingPeople = (balancesRes.data ?? []) as PersonBalanceRow[];
  const totalOutstanding = owingPeople.reduce(
    (sum, p) => sum + (Number(p.outstanding) || 0),
    0
  );

  const recentTxs = (recentTxRes.data ?? []) as TransactionWithCategory[];
  const recentCredits = (recentCreditsRes.data ?? []) as Array<
    CreditRow & { people: { name: string } | null }
  >;
  const recentRepays = (recentRepayRes.data ?? []) as Array<
    RepaymentRow & { people: { name: string } | null }
  >;
  const recentTfs = (recentTfRes.data ?? []) as TransferWithAccounts[];

  const mergedActivity: ActivityItem[] = [
    ...recentTxs.map((t) => {
      const catName = t.categories?.name ?? "Entry";
      const isReconcile = catName === "Balance Adjustment";
      return {
        id: t.id,
        kind: t.type,
        title: isReconcile
          ? "Balance adjustment"
          : t.reason?.trim() || catName,
        subtitle: isReconcile
          ? t.note ?? ""
          : (t.reason?.trim() ? catName : "") +
            (t.note ? `${t.reason?.trim() ? " · " : ""}${t.note}` : ""),
        date: t.txn_date,
        amount: Number(t.amount),
        isReconcile,
      };
    }),
    ...recentTfs.map((tf) => ({
      id: tf.id,
      kind: "transfer" as const,
      title: `${tf.from_account?.name ?? "Account"} → ${tf.to_account?.name ?? "Account"
        }`,
      subtitle: tf.note ?? "",
      date: tf.transfer_date,
      amount: Number(tf.amount),
    })),
    ...recentCredits.map((c) => ({
      id: c.id,
      kind: "credit" as const,
      title: `${getCreditKindLabel(c.kind, c.custom_kind)} → ${c.people?.name ?? "Person"
        }`,
      subtitle: c.note ?? "",
      date: c.credit_date,
      amount: Number(c.amount),
    })),
    ...recentRepays.map((r) => ({
      id: r.id,
      kind: "repayment" as const,
      title: `Repaid ← ${r.people?.name ?? "Person"}`,
      subtitle: r.note ?? "",
      date: r.paid_date,
      amount: Number(r.amount),
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  return (
    <DashboardClient
      greeting={getGreeting()}
      todayDisplay={formatDateDisplay(todayISO)}
      monthKey={monthKey}
      monthLabel={label}
      prevMonthShort={prevBounds.shortLabel}
      totalNetWorth={totalNetWorth}
      netWorthChangePct={calcPct(totalIncome - totalExpense, prevIncome - prevExpense)}
      sparkline30={sparkline30}
      accounts={accounts}
      totalIncome={totalIncome}
      incomeChangePct={calcPct(totalIncome, prevIncome)}
      totalExpense={totalExpense}
      expenseChangePct={calcPct(totalExpense, prevExpense)}
      netBalance={totalIncome - totalExpense}
      totalOutstanding={totalOutstanding}
      dailySeries={dailySeries}
      categorySlices={categorySlices}
      accountSplit={{
        label: "Split",
        bank: bankExp,
        cash: cashExp,
        wallet: walletExp,
      }}
      necessityTotals={{
        need: needTotal,
        want: wantTotal,
        investment: investmentTotal,
      }}
      top5Owing={owingPeople.slice(0, 5)}
      recentActivity={mergedActivity}
      todayISO={todayISO}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-32" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardData searchParams={searchParams} />
    </Suspense>
  );
}
