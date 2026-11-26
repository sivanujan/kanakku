import { Suspense } from "react";
import { connection } from "next/server";
import { format, subMonths } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import {
  PAYMENT_METHOD_LABELS,
  getColomboMonthKey,
  getMonthBounds,
} from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { ReportsClient } from "@/components/reports/reports-client";
import type {
  AccountType,
  CreditRow,
  RepaymentRow,
  TransactionWithCategory,
} from "@/types/database";

async function ReportsData({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const currentBounds = getMonthBounds(getColomboMonthKey());
  const fromDate =
    params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)
      ? params.from
      : currentBounds.start;
  const toDate =
    params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to)
      ? params.to
      : currentBounds.end;

  const twelveMonthsAgo = format(subMonths(new Date(), 11), "yyyy-MM-01");
  const supabase = await createClient();

  const [rangeTxRes, rangeCrRes, rangeRpRes, trendTxRes] = await Promise.all([
    supabase
      .from("transactions")
      .select(
        "*, categories(id, name, type, icon, color), accounts(id, name, type, color)"
      )
      .gte("txn_date", fromDate)
      .lte("txn_date", toDate),
    supabase
      .from("credits")
      .select("*")
      .gte("credit_date", fromDate)
      .lte("credit_date", toDate),
    supabase
      .from("repayments")
      .select("*")
      .gte("paid_date", fromDate)
      .lte("paid_date", toDate),
    supabase
      .from("transactions")
      .select("type, amount, txn_date, necessity, accounts(type)")
      .gte("txn_date", twelveMonthsAgo),
  ]);

  const rangeTxs = (rangeTxRes.data ?? []) as TransactionWithCategory[];
  const rangeCredits = (rangeCrRes.data ?? []) as CreditRow[];
  const rangeRepays = (rangeRpRes.data ?? []) as RepaymentRow[];
  const trendTxs = (trendTxRes.data ?? []) as unknown as Array<{
    type: "income" | "expense";
    amount: number;
    txn_date: string;
    necessity: "need" | "want" | "investment" | null;
    accounts: { type: AccountType } | Array<{ type: AccountType }> | null;
  }>;

  let totalIncome = 0;
  let totalExpense = 0;
  const catMap = new Map<string, { name: string; amount: number; color: string }>();
  const accMap = new Map<string, { name: string; amount: number; color: string }>();
  const purposeMap = new Map<string, number>();
  const reasonMap = new Map<string, number>();
  const methodMap = new Map<string, number>();

  for (const tx of rangeTxs) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === "income") {
      totalIncome += amt;
    } else {
      totalExpense += amt;

      const catName = tx.categories?.name ?? "Uncategorized";
      const catColor = tx.categories?.color ?? "#64748B";
      const prevCat = catMap.get(catName) ?? {
        name: catName,
        amount: 0,
        color: catColor,
      };
      prevCat.amount += amt;
      catMap.set(catName, prevCat);

      const accName = tx.accounts?.name ?? "Cash";
      const accColor = tx.accounts?.color ?? "#10B981";
      const prevAcc = accMap.get(accName) ?? {
        name: accName,
        amount: 0,
        color: accColor,
      };
      prevAcc.amount += amt;
      accMap.set(accName, prevAcc);

      if (tx.purpose?.trim()) {
        const p = tx.purpose.trim();
        purposeMap.set(p, (purposeMap.get(p) ?? 0) + amt);
      }
      if (tx.reason?.trim()) {
        const r = tx.reason.trim();
        reasonMap.set(r, (reasonMap.get(r) ?? 0) + amt);
      }
    }
    const methodLabel = PAYMENT_METHOD_LABELS[tx.payment_method] ?? "Other";
    methodMap.set(methodLabel, (methodMap.get(methodLabel) ?? 0) + amt);
  }

  const totalCreditsGiven = rangeCredits.reduce(
    (s, c) => s + (Number(c.amount) || 0),
    0
  );
  const totalRepaid = rangeRepays.reduce(
    (s, r) => s + (Number(r.amount) || 0),
    0
  );

  const trendBuckets = new Map<
    string,
    {
      month: string;
      income: number;
      expense: number;
      cashSpend: number;
      bankSpend: number;
      need: number;
      want: number;
      investment: number;
    }
  >();
  for (let i = 11; i >= 0; i--) {
    const d = subMonths(new Date(), i);
    const key = format(d, "yyyy-MM");
    trendBuckets.set(key, {
      month: format(d, "MMM"),
      income: 0,
      expense: 0,
      cashSpend: 0,
      bankSpend: 0,
      need: 0,
      want: 0,
      investment: 0,
    });
  }

  for (const t of trendTxs) {
    const key = t.txn_date.slice(0, 7);
    const bucket = trendBuckets.get(key);
    if (!bucket) continue;
    const amt = Number(t.amount) || 0;
    if (t.type === "income") {
      bucket.income += amt;
    } else {
      bucket.expense += amt;
      if (t.necessity === "need") bucket.need += amt;
      else if (t.necessity === "want") bucket.want += amt;
      else if (t.necessity === "investment") bucket.investment += amt;
      const accType = Array.isArray(t.accounts)
        ? t.accounts[0]?.type
        : t.accounts?.type;
      if (accType === "cash") bucket.cashSpend += amt;
      else if (accType === "bank" || accType === "card")
        bucket.bankSpend += amt;
    }
  }

  const allTrend = Array.from(trendBuckets.values());

  return (
    <ReportsClient
      fromDate={fromDate}
      toDate={toDate}
      totalIncome={totalIncome}
      totalExpense={totalExpense}
      totalCreditsGiven={totalCreditsGiven}
      totalRepaid={totalRepaid}
      byCategory={Array.from(catMap.values()).sort((a, b) => b.amount - a.amount)}
      byAccount={Array.from(accMap.values()).sort((a, b) => b.amount - a.amount)}
      byPurpose={Array.from(purposeMap.entries())
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount)}
      topReasons={Array.from(reasonMap.entries())
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10)}
      byMethod={Array.from(methodMap.entries())
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount)}
      monthlyTrend={allTrend}
      necessityTrend6m={allTrend.slice(-6)}
    />
  );
}

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-52" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      <ReportsData searchParams={searchParams} />
    </Suspense>
  );
}
