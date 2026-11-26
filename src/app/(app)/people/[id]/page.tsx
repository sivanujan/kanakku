import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getCustomKindSuggestions,
  getOrSeedAccounts,
  getOrSeedUserSettings,
} from "@/lib/data";
import { Skeleton } from "@/components/ui/skeleton";
import { PersonDetailClient } from "@/components/people/person-detail-client";
import type { CreditRow, PersonBalanceRow, RepaymentRow } from "@/types/database";

async function PersonDetailData({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();

  const [personRes, creditsRes, repaymentsRes, accounts, suggestions] =
    await Promise.all([
      supabase
        .from("person_balances")
        .select("*")
        .eq("person_id", id)
        .maybeSingle(),
      supabase
        .from("credits")
        .select("*")
        .eq("person_id", id)
        .order("credit_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("repayments")
        .select("*")
        .eq("person_id", id)
        .order("paid_date", { ascending: false })
        .order("created_at", { ascending: false }),
      getOrSeedAccounts(),
      getCustomKindSuggestions(),
    ]);

  if (!personRes.data) {
    notFound();
  }

  const userSettings = await getOrSeedUserSettings(accounts);

  return (
    <PersonDetailClient
      person={personRes.data as PersonBalanceRow}
      credits={(creditsRes.data ?? []) as CreditRow[]}
      repayments={(repaymentsRes.data ?? []) as RepaymentRow[]}
      accounts={accounts}
      userSettings={userSettings}
      customKindSuggestions={suggestions}
    />
  );
}

export default function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-44" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      <PersonDetailData params={params} />
    </Suspense>
  );
}
