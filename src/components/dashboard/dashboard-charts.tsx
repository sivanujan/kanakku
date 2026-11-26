"use client";

import Link from "next/link";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Plus, BarChart2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatLKR } from "@/lib/format";

export interface DailySeriesPoint {
  day: string;
  income: number;
  expense: number;
}

export interface CategorySlice {
  name: string;
  value: number;
  color: string;
}

export interface AccountSplitPoint {
  label: string;
  bank: number;
  cash: number;
  wallet: number;
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-36 flex-col items-center justify-center gap-2 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground/50">
        <BarChart2 className="h-5 w-5" />
      </div>
      <p className="text-xs text-muted-foreground">{message}</p>
      <Link
        href="/transactions"
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium hover:bg-accent"
      >
        <Plus className="h-3.5 w-3.5 text-primary" />
        Add transaction
      </Link>
    </div>
  );
}

export function DashboardCharts({
  dailySeries,
  categorySlices,
  accountSplit,
}: {
  dailySeries: DailySeriesPoint[];
  categorySlices: CategorySlice[];
  accountSplit: AccountSplitPoint;
}) {
  const hasSplit =
    accountSplit.bank > 0 || accountSplit.cash > 0 || accountSplit.wallet > 0;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Daily Cash Flow */}
      <Card className="lg:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Daily Cash Flow
          </CardTitle>
        </CardHeader>
        <CardContent>
          {dailySeries.length === 0 ? (
            <EmptyChart message="No cash flow recorded this month yet." />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dailySeries}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                    strokeOpacity={0.5}
                  />
                  <XAxis
                    dataKey="day"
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
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke="#10B981"
                    strokeWidth={2}
                    fill="url(#incGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name="Expense"
                    stroke="#F43F5E"
                    strokeWidth={2}
                    fill="url(#expGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Expense by Category + Bank vs Cash vs Wallet */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Expenses Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {categorySlices.length === 0 ? (
            <EmptyChart message="No expenses this month." />
          ) : (
            <>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categorySlices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={62}
                      paddingAngle={2}
                    >
                      {categorySlices.map((slice) => (
                        <Cell key={slice.name} fill={slice.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                      formatter={(val) => formatLKR(Number(val ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {hasSplit && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Bank vs Cash vs Wallet
                  </p>
                  <div className="h-8 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[accountSplit]}
                        layout="vertical"
                        margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
                      >
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="label" hide />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--card)",
                            borderColor: "var(--border)",
                            borderRadius: "0.75rem",
                            fontSize: "12px",
                          }}
                          formatter={(val) => formatLKR(Number(val ?? 0))}
                        />
                        <Bar dataKey="bank" name="Bank" stackId="a" fill="#3B82F6" radius={[4, 0, 0, 4]} />
                        <Bar dataKey="cash" name="Cash" stackId="a" fill="#10B981" />
                        <Bar dataKey="wallet" name="Wallet/Other" stackId="a" fill="#F59E0B" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="space-y-1 max-h-20 overflow-y-auto pr-1">
                {categorySlices.slice(0, 4).map((s) => (
                  <div
                    key={s.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate text-muted-foreground">
                        {s.name}
                      </span>
                    </div>
                    <span className="money-tabular font-semibold">
                      {formatLKR(s.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
