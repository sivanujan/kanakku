import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOrSeedAccounts } from "@/lib/data";
import { getCreditKindLabel } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AccountDetailClient,
  type AccountLedgerItem,
} from "@/components/accounts/account-detail-client";
import type {
  CreditRow,
  RepaymentRow,
  TransactionWithCategory,
  TransferWithAccounts,
} from "@/types/database";

async function AccountDetailData({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const allAccounts = await getOrSeedAccounts();
  const account = allAccounts.find((a) => a.account_id === id);

  if (!account) {
    notFound();
  }

  const [txRes, crRes, rpRes, tfRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("*, categories(id, name, type, icon, color)")
      .eq("account_id", id),
    supabase
      .from("credits")
      .select("*, people(name)")
      .eq("account_id", id),
    supabase
      .from("repayments")
      .select("*, people(name)")
      .eq("account_id", id),
    supabase
      .from("transfers")
      .select(
        "*, from_account:accounts!transfers_from_account_id_fkey(id, name, type, color), to_account:accounts!transfers_to_account_id_fkey(id, name, type, color)"
      )
      .or(`from_account_id.eq.${id},to_account_id.eq.${id}`),
  ]);

  const txs = (txRes.data ?? []) as TransactionWithCategory[];
  const credits = (crRes.data ?? []) as Array<
    CreditRow & { people: { name: string } | null }
  >;
  const repays = (rpRes.data ?? []) as Array<
    RepaymentRow & { people: { name: string } | null }
  >;
  const transfers = (tfRes.data ?? []) as TransferWithAccounts[];

  type RawItem = Omit<AccountLedgerItem, "runningBalance"> & { createdAt: string };
  const raw: RawItem[] = [];

  for (const t of txs) {
    const amt = Number(t.amount) || 0;
    const catName = t.categories?.name ?? "Uncategorized";
    raw.push({
      id: t.id,
      kind: t.type,
      title: catName,
      subtitle: t.note ?? "",
      date: t.txn_date,
      delta: t.type === "income" ? amt : -amt,
      createdAt: t.created_at,
      isReconcile: catName === "Balance Adjustment",
      movableKind: "transaction",
    });
  }

  for (const c of credits) {
    const amt = Number(c.amount) || 0;
    const kindLabel = getCreditKindLabel(c.kind, c.custom_kind);
    raw.push({
      id: c.id,
      kind: "credit",
      title: `${kindLabel} → ${c.people?.name ?? "Person"}`,
      subtitle: c.note ?? "",
      date: c.credit_date,
      delta: -amt,
      createdAt: c.created_at,
      movableKind: "credit",
    });
  }

  for (const r of repays) {
    const amt = Number(r.amount) || 0;
    raw.push({
      id: r.id,
      kind: "repayment",
      title: `Repayment ← ${r.people?.name ?? "Person"}`,
      subtitle: r.note ?? "",
      date: r.paid_date,
      delta: amt,
      createdAt: r.created_at,
      movableKind: "repayment",
    });
  }

  for (const tf of transfers) {
    const amt = Number(tf.amount) || 0;
    const fee = Number(tf.fee) || 0;
    if (tf.to_account_id === id) {
      raw.push({
        id: tf.id,
        kind: "transfer_in",
        title: `Transfer from ${tf.from_account?.name ?? "Account"}`,
        subtitle: tf.note ?? "",
        date: tf.transfer_date,
        delta: amt,
        createdAt: tf.created_at,
        transferId: tf.id,
      });
    }
    if (tf.from_account_id === id) {
      raw.push({
        id: tf.id,
        kind: "transfer_out",
        title: `Transfer to ${tf.to_account?.name ?? "Account"}`,
        subtitle:
          (fee > 0 ? `Fee: Rs. ${fee.toFixed(2)}` : "") +
          (tf.note ? `${fee > 0 ? " · " : ""}${tf.note}` : ""),
        date: tf.transfer_date,
        delta: -(amt + fee),
        createdAt: tf.created_at,
        transferId: tf.id,
      });
    }
  }

  raw.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.createdAt.localeCompare(b.createdAt);
  });

  const opening = Number(account.opening_balance) || 0;

  const withBalance = raw.reduce<AccountLedgerItem[]>((acc, item) => {
    const prev =
      acc.length > 0 ? acc[acc.length - 1].runningBalance : opening;
    const runningBalance = Number((prev + item.delta).toFixed(2));
    acc.push({
      id: item.id,
      kind: item.kind,
      title: item.title,
      subtitle: item.subtitle,
      date: item.date,
      delta: item.delta,
      runningBalance,
      transferId: item.transferId,
      isReconcile: item.isReconcile,
      movableKind: item.movableKind,
    });
    return acc;
  }, []);

  const openingRow: AccountLedgerItem = {
    id: "opening-balance",
    kind: "opening",
    title: "Opening balance",
    subtitle: "Balance before your first entry in Kanakku",
    date: account.created_at.slice(0, 10),
    delta: opening,
    runningBalance: opening,
  };

  return (
    <AccountDetailClient
      account={account}
      allAccounts={allAccounts}
      ledger={[...withBalance.reverse(), openingRow]}
    />
  );
}

export default function AccountDetailPage({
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
      <AccountDetailData params={params} />
    </Suspense>
  );
}
