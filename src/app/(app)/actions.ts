"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getColomboTodayISO } from "@/lib/format";
import {
  accountSchema,
  categorySchema,
  creditSchema,
  personSchema,
  reconcileSchema,
  repaymentSchema,
  transactionSchema,
  transferSchema,
  userSettingsSchema,
} from "@/lib/validators";

export interface MutationResult {
  error?: string;
  success?: boolean;
}

function revalidateAll() {
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/accounts");
  revalidatePath("/people");
  revalidatePath("/reports");
  revalidatePath("/settings");
}

// ---------- Accounts & Transfers ----------

export async function createAccountAction(input: {
  name: string;
  type: "cash" | "wallet" | "bank" | "mobile_wallet" | "card" | "other";
  bank_name?: string | null;
  last4?: string | null;
  opening_balance: number;
  color: string;
  icon: string;
}): Promise<MutationResult> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid account" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("accounts").insert({
    name: parsed.data.name,
    type: parsed.data.type,
    bank_name: parsed.data.bank_name || null,
    last4: parsed.data.last4 || null,
    opening_balance: parsed.data.opening_balance,
    color: parsed.data.color,
    icon: parsed.data.icon,
  });

  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

export async function updateAccountAction(
  id: string,
  input: {
    name: string;
    type: "cash" | "wallet" | "bank" | "mobile_wallet" | "card" | "other";
    bank_name?: string | null;
    last4?: string | null;
    opening_balance: number;
    color: string;
    icon: string;
  }
): Promise<MutationResult> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid account" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("accounts")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      bank_name: parsed.data.bank_name || null,
      last4: parsed.data.last4 || null,
      opening_balance: parsed.data.opening_balance,
      color: parsed.data.color,
      icon: parsed.data.icon,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/accounts/${id}`);
  return { success: true };
}

export async function toggleArchiveAccountAction(
  id: string,
  isArchived: boolean
): Promise<MutationResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("accounts")
    .update({ is_archived: isArchived })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/accounts/${id}`);
  return { success: true };
}

export async function createTransferAction(input: {
  from_account_id: string;
  to_account_id: string;
  amount: number;
  fee: number;
  transfer_date: string;
  note?: string | null;
}): Promise<MutationResult> {
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid transfer" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("transfers").insert({
    from_account_id: parsed.data.from_account_id,
    to_account_id: parsed.data.to_account_id,
    amount: parsed.data.amount,
    fee: parsed.data.fee,
    transfer_date: parsed.data.transfer_date,
    note: parsed.data.note || null,
  });

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/accounts/${parsed.data.from_account_id}`);
  revalidatePath(`/accounts/${parsed.data.to_account_id}`);
  return { success: true };
}

export async function deleteTransferAction(
  id: string,
  accountId?: string
): Promise<MutationResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("transfers").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateAll();
  if (accountId) revalidatePath(`/accounts/${accountId}`);
  return { success: true };
}

export async function reconcileAccountAction(input: {
  account_id: string;
  actual_balance: number;
  note?: string | null;
}): Promise<MutationResult> {
  const parsed = reconcileSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid balance" };
  }

  const supabase = await createClient();
  const { data: balRow, error: balErr } = await supabase
    .from("account_balances")
    .select("current_balance")
    .eq("account_id", parsed.data.account_id)
    .maybeSingle();

  if (balErr || !balRow) {
    return { error: balErr?.message ?? "Account not found" };
  }

  const current = Number(balRow.current_balance) || 0;
  const diff = Number((parsed.data.actual_balance - current).toFixed(2));

  if (Math.abs(diff) < 0.01) {
    return { error: "Account balance already matches actual balance." };
  }

  const adjType = diff > 0 ? "income" : "expense";
  const adjAmount = Math.abs(diff);

  // Ensure system category "Balance Adjustment" exists for this type
  const { data: existingCat } = await supabase
    .from("categories")
    .select("id")
    .eq("name", "Balance Adjustment")
    .eq("type", adjType)
    .maybeSingle();

  let categoryId = existingCat?.id ?? null;
  if (!categoryId) {
    const { data: createdCat } = await supabase
      .from("categories")
      .insert({
        name: "Balance Adjustment",
        type: adjType,
        icon: "scale",
        color: adjType === "income" ? "#10B981" : "#F59E0B",
      })
      .select("id")
      .single();
    categoryId = createdCat?.id ?? null;
  }

  const { error: txErr } = await supabase.from("transactions").insert({
    type: adjType,
    amount: adjAmount,
    category_id: categoryId,
    account_id: parsed.data.account_id,
    txn_date: getColomboTodayISO(),
    payment_method: "other",
    note: parsed.data.note?.trim() || "Balance Adjustment (Reconcile)",
  });

  if (txErr) return { error: txErr.message };
  revalidateAll();
  revalidatePath(`/accounts/${parsed.data.account_id}`);
  return { success: true };
}

// ---------- Transactions ----------

export async function createTransactionAction(input: {
  id?: string;
  type: "income" | "expense";
  amount: number;
  category_id: string | null;
  account_id: string;
  txn_date: string;
  payment_method: string;
  note?: string | null;
  reason?: string | null;
  necessity?: "need" | "want" | "investment" | null;
  purpose?: string | null;
  receipt_path?: string | null;
}): Promise<MutationResult> {
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid transaction" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("transactions").insert({
    ...(parsed.data.id ? { id: parsed.data.id } : {}),
    type: parsed.data.type,
    amount: parsed.data.amount,
    category_id: parsed.data.category_id || null,
    account_id: parsed.data.account_id,
    txn_date: parsed.data.txn_date,
    payment_method: parsed.data.payment_method,
    note: parsed.data.note || null,
    reason: parsed.data.reason || null,
    necessity:
      parsed.data.type === "expense" ? parsed.data.necessity || null : null,
    purpose: parsed.data.purpose || null,
    receipt_path: parsed.data.receipt_path || null,
  });

  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

export async function updateTransactionAction(
  id: string,
  input: {
    type: "income" | "expense";
    amount: number;
    category_id: string | null;
    account_id: string;
    txn_date: string;
    payment_method: string;
    note?: string | null;
    reason?: string | null;
    necessity?: "need" | "want" | "investment" | null;
    purpose?: string | null;
    receipt_path?: string | null;
  }
): Promise<MutationResult> {
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid transaction" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("transactions")
    .update({
      type: parsed.data.type,
      amount: parsed.data.amount,
      category_id: parsed.data.category_id || null,
      account_id: parsed.data.account_id,
      txn_date: parsed.data.txn_date,
      payment_method: parsed.data.payment_method,
      note: parsed.data.note || null,
      reason: parsed.data.reason || null,
      necessity:
        parsed.data.type === "expense" ? parsed.data.necessity || null : null,
      purpose: parsed.data.purpose || null,
      receipt_path: parsed.data.receipt_path ?? null,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

export async function deleteTransactionAction(id: string): Promise<MutationResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

// ---------- People, Credits, Repayments ----------

export async function createPersonAction(input: {
  name: string;
  phone?: string | null;
  network: string;
  note?: string | null;
}): Promise<MutationResult> {
  const parsed = personSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid person details" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("people").insert({
    name: parsed.data.name,
    phone: parsed.data.phone || null,
    network: parsed.data.network,
    note: parsed.data.note || null,
  });

  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

export async function updatePersonAction(
  id: string,
  input: {
    name: string;
    phone?: string | null;
    network: string;
    note?: string | null;
  }
): Promise<MutationResult> {
  const parsed = personSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid person details" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("people")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      network: parsed.data.network,
      note: parsed.data.note || null,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${id}`);
  return { success: true };
}

export async function toggleArchivePersonAction(
  id: string,
  isArchived: boolean
): Promise<MutationResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("people")
    .update({ is_archived: isArchived })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${id}`);
  return { success: true };
}

export async function createCreditAction(input: {
  person_id: string;
  account_id: string;
  amount: number;
  credit_date: string;
  kind: string;
  custom_kind?: string | null;
  network?: string | null;
  custom_network?: string | null;
  due_date?: string | null;
  note?: string | null;
}): Promise<MutationResult> {
  const parsed = creditSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid credit details" };
  }

  const needsNetwork =
    parsed.data.kind === "reload" || parsed.data.kind === "data_package";
  const network = needsNetwork ? parsed.data.network ?? "other" : null;
  const customNetwork =
    needsNetwork && network === "other"
      ? parsed.data.custom_network?.trim() || null
      : null;
  const customKind =
    parsed.data.kind === "other"
      ? parsed.data.custom_kind?.trim() || null
      : null;

  const supabase = await createClient();
  const { error } = await supabase.from("credits").insert({
    person_id: parsed.data.person_id,
    account_id: parsed.data.account_id,
    amount: parsed.data.amount,
    credit_date: parsed.data.credit_date,
    kind: parsed.data.kind,
    custom_kind: customKind,
    network,
    custom_network: customNetwork,
    due_date: parsed.data.due_date || null,
    note: parsed.data.note || null,
  });

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${parsed.data.person_id}`);
  return { success: true };
}

export async function deleteCreditAction(
  id: string,
  personId: string
): Promise<MutationResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("credits").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${personId}`);
  return { success: true };
}

export async function createRepaymentAction(input: {
  person_id: string;
  account_id: string;
  amount: number;
  paid_date: string;
  method: string;
  note?: string | null;
}): Promise<MutationResult> {
  const parsed = repaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid repayment" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("repayments").insert({
    person_id: parsed.data.person_id,
    account_id: parsed.data.account_id,
    amount: parsed.data.amount,
    paid_date: parsed.data.paid_date,
    method: parsed.data.method,
    note: parsed.data.note || null,
  });

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${parsed.data.person_id}`);
  return { success: true };
}

export async function deleteRepaymentAction(
  id: string,
  personId: string
): Promise<MutationResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("repayments").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${personId}`);
  return { success: true };
}

export async function updateCreditAction(
  id: string,
  input: {
    person_id: string;
    account_id: string;
    amount: number;
    credit_date: string;
    kind: string;
    custom_kind?: string | null;
    network?: string | null;
    custom_network?: string | null;
    due_date?: string | null;
    note?: string | null;
  }
): Promise<MutationResult> {
  const parsed = creditSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid credit details" };
  }

  const needsNetwork =
    parsed.data.kind === "reload" || parsed.data.kind === "data_package";
  const network = needsNetwork ? parsed.data.network ?? "other" : null;
  const customNetwork =
    needsNetwork && network === "other"
      ? parsed.data.custom_network?.trim() || null
      : null;
  const customKind =
    parsed.data.kind === "other"
      ? parsed.data.custom_kind?.trim() || null
      : null;

  const supabase = await createClient();
  const { error } = await supabase
    .from("credits")
    .update({
      person_id: parsed.data.person_id,
      account_id: parsed.data.account_id,
      amount: parsed.data.amount,
      credit_date: parsed.data.credit_date,
      kind: parsed.data.kind,
      custom_kind: customKind,
      network,
      custom_network: customNetwork,
      due_date: parsed.data.due_date || null,
      note: parsed.data.note || null,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${parsed.data.person_id}`);
  return { success: true };
}

export async function updateRepaymentAction(
  id: string,
  input: {
    person_id: string;
    account_id: string;
    amount: number;
    paid_date: string;
    method: string;
    note?: string | null;
  }
): Promise<MutationResult> {
  const parsed = repaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid repayment" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("repayments")
    .update({
      person_id: parsed.data.person_id,
      account_id: parsed.data.account_id,
      amount: parsed.data.amount,
      paid_date: parsed.data.paid_date,
      method: parsed.data.method,
      note: parsed.data.note || null,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  revalidatePath(`/people/${parsed.data.person_id}`);
  return { success: true };
}

export async function bulkMoveEntriesAction(input: {
  target_account_id: string;
  transaction_ids: string[];
  credit_ids: string[];
  repayment_ids: string[];
}): Promise<MutationResult> {
  if (!input.target_account_id) {
    return { error: "Select a destination account" };
  }

  const supabase = await createClient();

  if (input.transaction_ids.length > 0) {
    const { error } = await supabase
      .from("transactions")
      .update({ account_id: input.target_account_id })
      .in("id", input.transaction_ids);
    if (error) return { error: error.message };
  }

  if (input.credit_ids.length > 0) {
    const { error } = await supabase
      .from("credits")
      .update({ account_id: input.target_account_id })
      .in("id", input.credit_ids);
    if (error) return { error: error.message };
  }

  if (input.repayment_ids.length > 0) {
    const { error } = await supabase
      .from("repayments")
      .update({ account_id: input.target_account_id })
      .in("id", input.repayment_ids);
    if (error) return { error: error.message };
  }

  revalidateAll();
  revalidatePath(`/accounts/${input.target_account_id}`);
  return { success: true };
}

// ---------- Categories ----------

export async function createCategoryAction(input: {
  name: string;
  type: "income" | "expense";
  icon: string;
  color: string;
}): Promise<MutationResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid category" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("categories").insert(parsed.data);
  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

export async function updateCategoryAction(
  id: string,
  input: {
    name: string;
    type: "income" | "expense";
    icon: string;
    color: string;
  }
): Promise<MutationResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid category" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .update(parsed.data)
    .eq("id", id);

  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

export async function deleteCategoryAction(id: string): Promise<MutationResult> {
  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id);

  if (countError) return { error: countError.message };
  if ((count ?? 0) > 0) {
    return { error: "Category is in use by existing transactions." };
  }

  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}

// ---------- User Settings ----------

export async function updateUserSettingsAction(input: {
  default_expense_account_id: string | null;
  default_income_account_id: string | null;
  default_reload_account_id: string | null;
  default_repayment_account_id: string | null;
  default_transfer_to_account_id: string | null;
}): Promise<MutationResult> {
  const parsed = userSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid settings" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase.from("user_settings").upsert({
    user_id: user.id,
    ...parsed.data,
    updated_at: new Date().toISOString(),
  });

  if (error) return { error: error.message };
  revalidateAll();
  return { success: true };
}
