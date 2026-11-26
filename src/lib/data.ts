import { createClient } from "@/lib/supabase/server";
import type {
  AccountBalanceRow,
  CategoryRow,
  UserSettingsRow,
} from "@/types/database";

export async function getOrSeedCategories(): Promise<CategoryRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: existing, error } = await supabase
    .from("categories")
    .select("*")
    .order("type", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  if (existing && existing.length > 0) {
    return existing as CategoryRow[];
  }

  await supabase.rpc("seed_default_categories");

  const { data: seeded, error: seededErr } = await supabase
    .from("categories")
    .select("*")
    .order("type", { ascending: true })
    .order("name", { ascending: true });

  if (seededErr) {
    throw new Error(seededErr.message);
  }

  return (seeded ?? []) as CategoryRow[];
}

export async function getOrSeedAccounts(): Promise<AccountBalanceRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: existing, error } = await supabase
    .from("account_balances")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  if (existing && existing.length > 0) {
    return existing as AccountBalanceRow[];
  }

  await supabase.rpc("seed_default_account");

  const { data: seeded, error: seededErr } = await supabase
    .from("account_balances")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (seededErr) {
    throw new Error(seededErr.message);
  }

  return (seeded ?? []) as AccountBalanceRow[];
}

export async function getOrSeedUserSettings(
  accounts: AccountBalanceRow[]
): Promise<UserSettingsRow | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: existing } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const defaultAccId =
    accounts.find((a) => a.is_default && !a.is_archived)?.account_id ??
    accounts.find((a) => a.name.toLowerCase() === "boc")?.account_id ??
    accounts[0]?.account_id ??
    null;

  if (existing) {
    return {
      user_id: existing.user_id,
      default_expense_account_id:
        existing.default_expense_account_id ?? defaultAccId,
      default_income_account_id:
        existing.default_income_account_id ?? defaultAccId,
      default_reload_account_id:
        existing.default_reload_account_id ?? defaultAccId,
      default_repayment_account_id:
        existing.default_repayment_account_id ?? defaultAccId,
      default_transfer_to_account_id:
        existing.default_transfer_to_account_id ?? defaultAccId,
      updated_at: existing.updated_at,
    } as UserSettingsRow;
  }

  const { data: inserted } = await supabase
    .from("user_settings")
    .upsert({
      user_id: user.id,
      default_expense_account_id: defaultAccId,
      default_income_account_id: defaultAccId,
      default_reload_account_id: defaultAccId,
      default_repayment_account_id: defaultAccId,
      default_transfer_to_account_id: defaultAccId,
    })
    .select("*")
    .maybeSingle();

  return (inserted as UserSettingsRow | null) ?? null;
}

export async function getCustomKindSuggestions(): Promise<string[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data } = await supabase
    .from("credits")
    .select("custom_kind")
    .not("custom_kind", "is", null);

  if (!data || data.length === 0) return [];

  const counts = new Map<string, number>();
  for (const row of data) {
    const val = (row.custom_kind as string | null)?.trim();
    if (!val) continue;
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([val]) => val);
}

export const DEFAULT_PURPOSES = [
  "Personal",
  "Farming",
  "Freelance",
  "Family",
  "Home",
];

export interface TransactionSuggestions {
  reasonsByCategory: Record<string, string[]>;
  purposes: string[];
}

export async function getTransactionSuggestions(): Promise<TransactionSuggestions> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { reasonsByCategory: {}, purposes: DEFAULT_PURPOSES };
  }

  const { data } = await supabase
    .from("transactions")
    .select("category_id, reason, purpose");

  const reasonCounts = new Map<string, Map<string, number>>();
  const purposeSet = new Set<string>(DEFAULT_PURPOSES);

  for (const row of data ?? []) {
    const catKey = (row.category_id as string | null) ?? "__uncategorized__";
    const reason = (row.reason as string | null)?.trim();
    if (reason) {
      const catMap = reasonCounts.get(catKey) ?? new Map<string, number>();
      catMap.set(reason, (catMap.get(reason) ?? 0) + 1);
      reasonCounts.set(catKey, catMap);
    }
    const purpose = (row.purpose as string | null)?.trim();
    if (purpose) {
      purposeSet.add(purpose);
    }
  }

  const reasonsByCategory: Record<string, string[]> = {};
  for (const [catKey, map] of reasonCounts.entries()) {
    reasonsByCategory[catKey] = Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([r]) => r);
  }

  return {
    reasonsByCategory,
    purposes: Array.from(purposeSet),
  };
}
