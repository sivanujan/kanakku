import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getCustomKindSuggestions,
  getOrSeedAccounts,
  getOrSeedCategories,
  getOrSeedUserSettings,
  getTransactionSuggestions,
} from "@/lib/data";
import { AppShell } from "@/components/layout/app-shell";
import type { PersonRow } from "@/types/database";

async function ShellWithData({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [categories, accounts, peopleRes, customKindSuggestions, txSuggestions] =
    await Promise.all([
      getOrSeedCategories(),
      getOrSeedAccounts(),
      supabase
        .from("people")
        .select("id, name, network")
        .eq("is_archived", false)
        .order("name", { ascending: true }),
      getCustomKindSuggestions(),
      getTransactionSuggestions(),
    ]);

  const userSettings = await getOrSeedUserSettings(accounts);

  const people = (peopleRes.data ?? []) as Pick<
    PersonRow,
    "id" | "name" | "network"
  >[];

  return (
    <AppShell
      userEmail={user.email ?? "user@kanakku"}
      categories={categories}
      accounts={accounts}
      userSettings={userSettings}
      people={people}
      customKindSuggestions={customKindSuggestions}
      txSuggestions={txSuggestions}
    >
      {children}
    </AppShell>
  );
}

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <ShellWithData>{children}</ShellWithData>
    </Suspense>
  );
}
