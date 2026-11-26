import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOrSeedAccounts, getOrSeedUserSettings } from "@/lib/data";
import { Skeleton } from "@/components/ui/skeleton";
import { PeopleClient } from "@/components/people/people-client";
import type { PersonBalanceRow } from "@/types/database";

async function PeopleData({
  searchParams,
}: {
  searchParams: Promise<{ account?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const accountFilter = params.account ?? null;
  const supabase = await createClient();
  const [balancesRes, accounts, creditsForAccountRes] = await Promise.all([
    supabase
      .from("person_balances")
      .select("*")
      .order("outstanding", { ascending: false })
      .order("name", { ascending: true }),
    getOrSeedAccounts(),
    accountFilter
      ? supabase
          .from("credits")
          .select("person_id")
          .eq("account_id", accountFilter)
      : Promise.resolve({ data: null }),
  ]);
  const userSettings = await getOrSeedUserSettings(accounts);

  let people = (balancesRes.data ?? []) as PersonBalanceRow[];
  if (accountFilter && creditsForAccountRes.data) {
    const allowedIds = new Set(
      creditsForAccountRes.data.map((r: { person_id: string }) => r.person_id)
    );
    people = people.filter((p) => allowedIds.has(p.person_id));
  }
  const filterAccountName = accountFilter
    ? accounts.find((a) => a.account_id === accountFilter)?.name ?? null
    : null;

  return (
    <PeopleClient
      people={people}
      accounts={accounts}
      userSettings={userSettings}
      filterAccountName={filterAccountName}
    />
  );
}

export default function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        </div>
      }
    >
      <PeopleData searchParams={searchParams} />
    </Suspense>
  );
}
