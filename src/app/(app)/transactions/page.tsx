import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getOrSeedAccounts,
  getOrSeedCategories,
  getOrSeedUserSettings,
  getTransactionSuggestions,
} from "@/lib/data";
import { getColomboMonthKey, getMonthBounds } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionsClient } from "@/components/transactions/transactions-client";
import type { TransactionWithCategory } from "@/types/database";

async function TransactionsData({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const monthFilter = params.month ?? getColomboMonthKey();

  const supabase = await createClient();
  const [categories, accounts, suggestions] = await Promise.all([
    getOrSeedCategories(),
    getOrSeedAccounts(),
    getTransactionSuggestions(),
  ]);

  let query = supabase
    .from("transactions")
    .select(
      "*, categories(id, name, type, icon, color), accounts(id, name, type, color)"
    )
    .order("txn_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (monthFilter !== "all" && /^\d{4}-\d{2}$/.test(monthFilter)) {
    const { start, end } = getMonthBounds(monthFilter);
    query = query.gte("txn_date", start).lte("txn_date", end);
  }

  const { data } = await query;
  const transactions = (data ?? []) as TransactionWithCategory[];
  const userSettings = await getOrSeedUserSettings(accounts);

  return (
    <TransactionsClient
      transactions={transactions}
      categories={categories}
      accounts={accounts}
      userSettings={userSettings}
      suggestions={suggestions}
      monthFilter={monthFilter}
    />
  );
}

export default function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      <TransactionsData searchParams={searchParams} />
    </Suspense>
  );
}
