import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getColomboTodayISO } from "@/lib/format";

function escapeCsv(value: unknown): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) => r.map(escapeCsv).join(",")),
  ];
  return lines.join("\r\n");
}

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type");
  if (type !== "transactions" && type !== "credits" && type !== "repayments") {
    return NextResponse.json({ error: "Invalid export type" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let csv = "";

  if (type === "transactions") {
    const { data, error } = await supabase
      .from("transactions")
      .select("id, txn_date, type, amount, payment_method, note, created_at, categories(name)")
      .order("txn_date", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    csv = toCsv(
      ["ID", "Date", "Type", "Category", "Payment Method", "Amount (LKR)", "Note", "Created At"],
      (data ?? []).map((row) => {
        const cat = Array.isArray(row.categories)
          ? row.categories[0]?.name
          : (row.categories as { name?: string } | null)?.name;
        return [
          row.id,
          row.txn_date,
          row.type,
          cat ?? "Uncategorized",
          row.payment_method,
          row.amount,
          row.note ?? "",
          row.created_at,
        ];
      })
    );
  } else if (type === "credits") {
    const { data, error } = await supabase
      .from("credits")
      .select("id, credit_date, amount, kind, custom_kind, network, custom_network, due_date, note, created_at, people(name, phone)")
      .order("credit_date", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    csv = toCsv(
      ["ID", "Date", "Person", "Phone", "Kind", "Custom Kind", "Network", "Custom Network", "Amount (LKR)", "Due Date", "Note", "Created At"],
      (data ?? []).map((row) => {
        const person = Array.isArray(row.people)
          ? row.people[0]
          : (row.people as { name?: string; phone?: string | null } | null);
        return [
          row.id,
          row.credit_date,
          person?.name ?? "",
          person?.phone ?? "",
          row.kind,
          row.custom_kind ?? "",
          row.network ?? "",
          row.custom_network ?? "",
          row.amount,
          row.due_date ?? "",
          row.note ?? "",
          row.created_at,
        ];
      })
    );
  } else {
    const { data, error } = await supabase
      .from("repayments")
      .select("id, paid_date, amount, method, note, created_at, people(name, phone)")
      .order("paid_date", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    csv = toCsv(
      ["ID", "Date", "Person", "Phone", "Method", "Amount (LKR)", "Note", "Created At"],
      (data ?? []).map((row) => {
        const person = Array.isArray(row.people)
          ? row.people[0]
          : (row.people as { name?: string; phone?: string | null } | null);
        return [
          row.id,
          row.paid_date,
          person?.name ?? "",
          person?.phone ?? "",
          row.method,
          row.amount,
          row.note ?? "",
          row.created_at,
        ];
      })
    );
  }

  const filename = `kanakku-${type}-${getColomboTodayISO()}.csv`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
