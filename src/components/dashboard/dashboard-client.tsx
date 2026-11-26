"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import {
  ChevronLeft,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  HandCoins,
  Wallet,
  MessageCircle,
  Smartphone,
  Scale,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import { LogoMark } from "@/components/brand/LogoMark";
import { AccountTypeIcon } from "@/components/accounts/account-selector";
import {
  buildWhatsAppUrl,
  daysSinceDate,
  formatDateDisplay,
  getInitials,
  shiftMonthKey,
} from "@/lib/format";
import type { AccountBalanceRow, PersonBalanceRow } from "@/types/database";
import {
  DashboardCharts,
  type AccountSplitPoint,
  type CategorySlice,
  type DailySeriesPoint,
} from "./dashboard-charts";

export interface ActivityItem {
  id: string;
  kind: "income" | "expense" | "transfer" | "credit" | "repayment";
  title: string;
  subtitle: string;
  date: string;
  amount: number;
  isReconcile?: boolean;
}

interface DashboardClientProps {
  greeting: string;
  todayDisplay: string;
  monthKey: string;
  monthLabel: string;
  prevMonthShort: string;
  totalNetWorth: number;
  netWorthChangePct: number | null;
  sparkline30: Array<{ d: number; v: number }>;
  accounts: AccountBalanceRow[];
  totalIncome: number;
  incomeChangePct: number | null;
  totalExpense: number;
  expenseChangePct: number | null;
  netBalance: number;
  totalOutstanding: number;
  dailySeries: DailySeriesPoint[];
  categorySlices: CategorySlice[];
  accountSplit: AccountSplitPoint;
  necessityTotals: { need: number; want: number; investment: number };
  top5Owing: PersonBalanceRow[];
  recentActivity: ActivityItem[];
  todayISO: string;
}

function DeltaBadge({
  pct,
  label,
}: {
  pct: number | null;
  label: string;
}) {
  if (pct === null) {
    return null;
  }
  const positive = pct >= 0;
  return (
    <span
      className={`text-[11px] font-medium ${
        positive ? "text-emerald-500" : "text-rose-500"
      }`}
    >
      {positive ? "▲" : "▼"} {Math.abs(pct).toFixed(0)}% vs {label}
    </span>
  );
}

export function DashboardClient({
  greeting,
  todayDisplay,
  monthKey,
  monthLabel,
  prevMonthShort,
  totalNetWorth,
  netWorthChangePct,
  sparkline30,
  accounts,
  totalIncome,
  incomeChangePct,
  totalExpense,
  expenseChangePct,
  netBalance,
  totalOutstanding,
  dailySeries,
  categorySlices,
  accountSplit,
  necessityTotals,
  top5Owing,
  recentActivity,
  todayISO,
}: DashboardClientProps) {
  const prevMonth = shiftMonthKey(monthKey, -1);
  const nextMonth = shiftMonthKey(monthKey, 1);
  const activeAccounts = accounts.filter((a) => !a.is_archived);

  return (
    <div className="space-y-6">
      {/* Greeting + Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">
            {greeting}, Sivanujan
          </h1>
          <p className="text-xs text-muted-foreground">{todayDisplay}</p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
          <Link
            href={`/?month=${prevMonth}`}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="min-w-[126px] text-center text-sm font-semibold">
            {monthLabel}
          </span>
          <Link
            href={`/?month=${nextMonth}`}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Hero Total Balance Card: Available + To collect = Net worth */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
      >
        <Card className="overflow-hidden border-primary/25 bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.18),_transparent_60%)]">
          <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Net Worth (Available + To collect)
                </p>
                <div className="mt-1 text-3xl md:text-4xl font-bold">
                  <Money amount={totalNetWorth + totalOutstanding} sign="auto" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                <div>
                  <span className="text-muted-foreground">Available: </span>
                  <span className="font-semibold text-foreground">
                    <Money amount={totalNetWorth} sign="auto" />
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">+ To collect: </span>
                  <span className="font-semibold text-amber-500">
                    <Money amount={totalOutstanding} />
                  </span>
                </div>
                <DeltaBadge pct={netWorthChangePct} label={prevMonthShort} />
              </div>
            </div>

            {sparkline30.length > 1 && (
              <div className="h-16 w-full md:w-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparkline30}>
                    <defs>
                      <linearGradient id="heroSpark" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area
                      type="monotone"
                      dataKey="v"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#heroSpark)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Accounts Strip */}
      {activeAccounts.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Accounts
            </h2>
            <Link
              href="/accounts"
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage
            </Link>
          </div>
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 pb-1 md:mx-0 md:px-0 md:grid md:grid-cols-3 lg:grid-cols-4 md:overflow-visible">
            {activeAccounts.map((acc) => (
              <Link
                key={acc.account_id}
                href={`/accounts/${acc.account_id}`}
                className="w-[78%] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none block min-w-0"
              >
                <Card className="h-full transition-all hover:-translate-y-0.5 hover:border-primary/40">
                  <CardContent className="flex items-center gap-3 p-3.5 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: acc.color }}
                    >
                      <AccountTypeIcon type={acc.type} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-muted-foreground">
                        {acc.name}
                      </p>
                      <p className="text-xl font-bold money-tabular whitespace-nowrap">
                        <Money amount={acc.current_balance} sign="auto" />
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
      >
        <Card className="h-full transition-transform hover:-translate-y-0.5">
          <CardContent className="p-4 md:p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Income</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                <ArrowDownLeft className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-lg sm:text-xl md:text-2xl font-bold text-emerald-500">
              <Money amount={totalIncome} sign="income" />
            </p>
            <div className="mt-1">
              <DeltaBadge pct={incomeChangePct} label={prevMonthShort} />
            </div>
          </CardContent>
        </Card>

        <Card className="h-full transition-transform hover:-translate-y-0.5">
          <CardContent className="p-4 md:p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Expenses</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/15 text-rose-500">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-lg sm:text-xl md:text-2xl font-bold text-rose-500">
              <Money amount={totalExpense} sign="expense" />
            </p>
            <div className="mt-1">
              <DeltaBadge pct={expenseChangePct} label={prevMonthShort} />
            </div>
          </CardContent>
        </Card>

        <Card className="h-full transition-transform hover:-translate-y-0.5">
          <CardContent className="p-4 md:p-5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Net Cash Flow</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary text-foreground">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p
              className={`mt-2 text-lg sm:text-xl md:text-2xl font-bold ${
                netBalance >= 0 ? "text-foreground" : "text-rose-500"
              }`}
            >
              <Money amount={netBalance} sign="auto" />
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {monthLabel}
            </p>
          </CardContent>
        </Card>

        <Link href="/people" className="block h-full">
          <Card className="h-full transition-all hover:-translate-y-0.5 hover:border-amber-500/50">
            <CardContent className="p-4 md:p-5 h-full flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Others Owe Me</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500">
                  <HandCoins className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-lg sm:text-xl md:text-2xl font-bold text-amber-500">
                <Money amount={totalOutstanding} />
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {top5Owing.length} active balance
                {top5Owing.length === 1 ? "" : "s"}
              </p>
            </CardContent>
          </Card>
        </Link>
      </motion.div>

      {/* Charts */}
      <DashboardCharts
        dailySeries={dailySeries}
        categorySlices={categorySlices}
        accountSplit={accountSplit}
      />

      {/* Need vs Want this month */}
      {necessityTotals.need + necessityTotals.want + necessityTotals.investment > 0 && (() => {
        const sum =
          necessityTotals.need +
          necessityTotals.want +
          necessityTotals.investment;
        const pct = (v: number) => Math.round((v / sum) * 100);
        return (
          <Card>
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Need vs Want this month
                </span>
                <span className="text-xs text-muted-foreground">
                  <Money amount={sum} />
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-secondary">
                {necessityTotals.need > 0 && (
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${(necessityTotals.need / sum) * 100}%` }}
                  />
                )}
                {necessityTotals.want > 0 && (
                  <div
                    className="bg-amber-500 transition-all"
                    style={{ width: `${(necessityTotals.want / sum) * 100}%` }}
                  />
                )}
                {necessityTotals.investment > 0 && (
                  <div
                    className="bg-blue-500 transition-all"
                    style={{
                      width: `${(necessityTotals.investment / sum) * 100}%`,
                    }}
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Need: <Money amount={necessityTotals.need} /> ({pct(necessityTotals.need)}%)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Want: <Money amount={necessityTotals.want} /> ({pct(necessityTotals.want)}%)
                </span>
                {necessityTotals.investment > 0 && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                    Investment: <Money amount={necessityTotals.investment} /> (
                    {pct(necessityTotals.investment)}%)
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Who Owes Me & Recent Activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold">Who Owes Me</CardTitle>
            <Link
              href="/people"
              className="text-xs font-medium text-primary hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {top5Owing.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center text-sm text-muted-foreground">
                <LogoMark size={32} className="mb-2 opacity-40" />
                <span>All settled! Nobody owes you money right now.</span>
              </div>
            ) : (
              top5Owing.map((p) => {
                const given = Number(p.total_given) || 0;
                const repaid = Number(p.total_repaid) || 0;
                const progress =
                  given > 0 ? Math.min(100, Math.round((repaid / given) * 100)) : 0;
                const days = daysSinceDate(p.last_activity, todayISO);
                const ageColor =
                  days !== null && days >= 30
                    ? "text-rose-500"
                    : days !== null && days >= 14
                    ? "text-amber-500"
                    : "text-muted-foreground";
                const waUrl = buildWhatsAppUrl(
                  p.phone,
                  p.name,
                  Number(p.outstanding)
                );

                return (
                  <div
                    key={p.person_id}
                    className="rounded-xl border border-border/70 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <Link
                        href={`/people/${p.person_id}`}
                        className="flex items-center gap-3 min-w-0 flex-1"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-bold text-amber-500 ring-2 ring-amber-500/30">
                          {getInitials(p.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold hover:text-primary">
                            {p.name}
                          </p>
                          <p className={`text-[11px] ${ageColor}`}>
                            {days !== null
                              ? days === 0
                                ? "Today"
                                : `${days} days ago`
                              : "No activity"}
                          </p>
                        </div>
                      </Link>

                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-amber-500">
                          <Money amount={p.outstanding} />
                        </span>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Send WhatsApp reminder to ${p.name}`}
                            className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold">
              Recent Activity
            </CardTitle>
            <Link
              href="/transactions"
              className="text-xs font-medium text-primary hover:underline"
            >
              Ledger
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recentActivity.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center text-sm text-muted-foreground">
                <LogoMark size={32} className="mb-2 opacity-40" />
                <span>No recent activity yet. Tap + to add your first entry.</span>
              </div>
            ) : (
              recentActivity.map((item) => {
                const isPositive =
                  item.kind === "income" || item.kind === "repayment";
                const isCredit = item.kind === "credit";
                const isTransfer = item.kind === "transfer";
                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          item.isReconcile
                            ? "bg-amber-500/15 text-amber-500"
                            : isTransfer
                            ? "bg-blue-500/15 text-blue-500"
                            : isCredit
                            ? "bg-amber-500/15 text-amber-500"
                            : isPositive
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-rose-500/15 text-rose-500"
                        }`}
                      >
                        {item.isReconcile ? (
                          <Scale className="h-4 w-4" />
                        ) : isTransfer ? (
                          <ArrowLeftRight className="h-4 w-4" />
                        ) : isCredit ? (
                          <Smartphone className="h-4 w-4" />
                        ) : isPositive ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium">
                            {item.title}
                          </p>
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {item.kind === "credit" ? "reload" : item.kind}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDateDisplay(item.date)}
                          {item.subtitle ? ` · ${item.subtitle}` : ""}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 text-sm font-bold ${
                        isTransfer
                          ? "text-blue-500"
                          : isCredit
                          ? "text-amber-500"
                          : isPositive
                          ? "text-emerald-500"
                          : "text-rose-500"
                      }`}
                    >
                      <Money
                        amount={item.amount}
                        sign={
                          isTransfer ? "none" : isPositive ? "income" : "expense"
                        }
                      />
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
