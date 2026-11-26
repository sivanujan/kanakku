import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getOrSeedAccounts,
  getOrSeedCategories,
  getOrSeedUserSettings,
} from "@/lib/data";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsClient } from "@/components/settings/settings-client";

async function SettingsData() {
  await connection();
  const supabase = await createClient();
  const [{ data: userData }, categories, accounts] = await Promise.all([
    supabase.auth.getUser(),
    getOrSeedCategories(),
    getOrSeedAccounts(),
  ]);
  const userSettings = await getOrSeedUserSettings(accounts);

  return (
    <SettingsClient
      email={userData.user?.email ?? "Unknown"}
      categories={categories}
      accounts={accounts}
      userSettings={userSettings}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
        </div>
      }
    >
      <SettingsData />
    </Suspense>
  );
}
