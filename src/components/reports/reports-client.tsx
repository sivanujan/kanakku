"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Download, CalendarRange } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Money } from "@/components/ui/money";
import { formatLKR } from "@/lib/format";

export interface BreakdownItem {
  name: string;
  amount: number;
  color?: string;
}

export interface MonthlyTrendPoint {
  month: string;
  income: number;
  expense: number;
  cashSpend: number;
  bankSpend: number;
  need: number;
  want: number;
  investment: number;
}

interface ReportsClientProps {
  fromDate: string;
  toDate: string;
  totalIncome: number;
  totalExpense: number;
  totalCreditsGiven: number;
  totalRepaid: number;
  byCategory: BreakdownItem[];
  byAccount: BreakdownItem[];
  byPurpose: BreakdownItem[];
  topReasons: BreakdownItem[];
  byMethod: BreakdownItem[];
  monthlyTrend: MonthlyTrendPoint[];
  necessityTrend6m: MonthlyTrendPoint[];
}

export function ReportsClient({
  fromDate,
  toDate,
  totalIncome,
  totalExpense,
  totalCreditsGiven,
  totalRepaid,
  byCategory,
  byAccount,
  byPurpose,
  topReasons,
  byMethod,
  monthlyTrend,
  necessityTrend6m,
}: ReportsClientProps) {
  const router = useRouter();
  const [from, setFrom] = useState(fromDate);
  const [to, setTo] = useState(toDate);

  function applyRange(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/reports?from=${from}&to=${to}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">
            Reports &amp; Exports
          </h1>
          <p className="text-xs text-muted-foreground">
            Analyze cash flow, account spending, and download CSV backups
          </p>
        </div>

        <form
          onSubmit={applyRange}
          className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-card p-3"
        >
          <div className="space-y-1">
            <Label htmlFor="r-from" className="text-[10px]">
              From
            </Label>
            <Input
              id="r-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9 w-36 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="r-to" className="text-[10px]">
              To
            </Label>
            <Input
              id="r-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 w-36 text-xs"
            />
          </div>
          <Button type="submit" size="sm" className="h-9">
            <CalendarRange className="h-3.5 w-3.5" />
            Apply
          </Button>
        </form>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Income (Range)</p>
            <p className="mt-1 text-lg font-bold text-emerald-500">
              <Money amount={totalIncome} sign="income" />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Expenses (Range)</p>
            <p className="mt-1 text-lg font-bold text-rose-500">
              <Money amount={totalExpense} sign="expense" />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Credits Given</p>
            <p className="mt-1 text-lg font-bold text-amber-500">
              <Money amount={totalCreditsGiven} />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Repayments Received</p>
            <p className="mt-1 text-lg font-bold text-emerald-500">
              <Money amount={totalRepaid} />
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 12-Month Trend & Cash vs Bank Trend */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              12-Month Income vs Expense
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyTrend}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                    strokeOpacity={0.5}
                  />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                    }}
                    formatter={(val) => formatLKR(Number(val ?? 0))}
                  />
                  <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" name="Expense" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Monthly Cash vs Bank Spending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyTrend}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                    strokeOpacity={0.5}
                  />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                    }}
                    formatter={(val) => formatLKR(Number(val ?? 0))}
                  />
                  <Bar dataKey="cashSpend" name="Cash" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="bankSpend" name="Bank / Card" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Breakdowns */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Expenses by Category
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {byCategory.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No expenses in this range.
              </p>
            ) : (
              byCategory.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.color ?? "#64748B" }}
                    />
                    <span className="font-medium">{item.name}</span>
                  </div>
                  <Money amount={item.amount} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Spending per Account
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {byAccount.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No account spending in this range.
              </p>
            ) : (
              byAccount.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.color ?? "#10B981" }}
                    />
                    <span className="font-medium">{item.name}</span>
                  </div>
                  <Money amount={item.amount} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              By Payment Method
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {byMethod.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No transactions in this range.
              </p>
            ) : (
              byMethod.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium">{item.name}</span>
                  <Money amount={item.amount} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* 6-Month Need / Want / Investment Trend */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            6-Month Need / Want / Investment Trend
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={necessityTrend6m}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                  strokeOpacity={0.5}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                  }}
                  formatter={(val) => formatLKR(Number(val ?? 0))}
                />
                <Bar dataKey="need" name="Need" stackId="nwi" fill="#10B981" />
                <Bar dataKey="want" name="Want" stackId="nwi" fill="#F59E0B" />
                <Bar
                  dataKey="investment"
                  name="Investment"
                  stackId="nwi"
                  fill="#3B82F6"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Spending by Purpose & Top 10 Reasons */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Spending by Purpose
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {byPurpose.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No purpose tags recorded in this range.
              </p>
            ) : (
              byPurpose.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium">{item.name}</span>
                  <Money amount={item.amount} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Top 10 Reasons
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {topReasons.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No reasons recorded in this range.
              </p>
            ) : (
              topReasons.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3.5 py-2.5 text-sm"
                >
                  <span className="truncate font-medium pr-3">{item.name}</span>
                  <Money amount={item.amount} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* CSV Exports */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            One-Click CSV Backups
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2.5 sm:grid-cols-3">
          <a
            href="/api/export?type=transactions"
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-secondary/50 px-4 text-sm font-medium hover:bg-accent"
          >
            <Download className="h-4 w-4 text-primary" />
            Transactions CSV
          </a>
          <a
            href="/api/export?type=credits"
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-secondary/50 px-4 text-sm font-medium hover:bg-accent"
          >
            <Download className="h-4 w-4 text-primary" />
            Credits CSV
          </a>
          <a
            href="/api/export?type=repayments"
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-secondary/50 px-4 text-sm font-medium hover:bg-accent"
          >
            <Download className="h-4 w-4 text-primary" />
            Repayments CSV
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
