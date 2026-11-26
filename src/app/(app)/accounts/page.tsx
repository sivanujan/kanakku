import { Suspense } from "react";
import { connection } from "next/server";
import { getOrSeedAccounts } from "@/lib/data";
import { Skeleton } from "@/components/ui/skeleton";
import { AccountsClient } from "@/components/accounts/accounts-client";

async function AccountsData() {
  await connection();
  const accounts = await getOrSeedAccounts();
  return <AccountsClient accounts={accounts} />;
}

export default function AccountsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-28" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        </div>
      }
    >
      <AccountsData />
    </Suspense>
  );
}
