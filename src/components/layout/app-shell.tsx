"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Home,
  ArrowLeftRight,
  Wallet,
  Users,
  BarChart3,
  Settings,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Search,
  ChevronUp,
  Sun,
  Moon,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/app/(auth)/login/actions";
import { Logo } from "@/components/brand/Logo";
import { LogoMark } from "@/components/brand/LogoMark";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { QuickAddModal, type QuickAddMode } from "./quick-add-modal";
import { CommandPalette } from "./command-palette";
import type { TransactionSuggestions } from "@/lib/data";
import type {
  AccountBalanceRow,
  CategoryRow,
  PersonRow,
  UserSettingsRow,
} from "@/types/database";

const SIDEBAR_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/people", label: "People", icon: Users },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

function getPageTitle(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname.startsWith("/transactions")) return "Ledger";
  if (pathname.startsWith("/accounts/")) return "Account";
  if (pathname.startsWith("/accounts")) return "Accounts";
  if (pathname.startsWith("/people/")) return "Person";
  if (pathname.startsWith("/people")) return "People";
  if (pathname.startsWith("/reports")) return "Reports";
  if (pathname.startsWith("/settings")) return "Settings";
  return "Kanakku";
}

function AppShellInner({
  userEmail,
  categories,
  accounts,
  userSettings,
  people,
  customKindSuggestions,
  txSuggestions,
  children,
}: {
  userEmail: string;
  categories: CategoryRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  people: Pick<PersonRow, "id" | "name" | "network">[];
  customKindSuggestions: string[];
  txSuggestions: TransactionSuggestions;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<QuickAddMode>("expense");
  const [cmdOpen, setCmdOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "n" && e.key !== "N") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (target?.isContentEditable) return;
      e.preventDefault();
      setQuickAddMode("expense");
      setQuickAddOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const title = getPageTitle(pathname);
  const initials = (userEmail.split("@")[0] || "S").slice(0, 2).toUpperCase();
  const isDark = resolvedTheme !== "light";

  function openQuickAdd(mode: QuickAddMode = "expense") {
    setQuickAddMode(mode);
    setQuickAddOpen(true);
  }

  return (
    <div className="min-h-dvh w-full flex bg-background text-foreground">
      {/* Desktop Collapsible Sidebar (>= 768px) */}
      <aside
        className={cn(
          "hidden md:flex flex-col shrink-0 border-r border-border bg-card transition-all duration-200 sticky top-0 h-dvh",
          collapsed ? "w-[76px]" : "w-64"
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-16 items-center border-b border-border",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          <Link
            href="/"
            title="Kanakku"
            className="flex items-center overflow-hidden"
          >
            {collapsed ? <LogoMark size={28} /> : <Logo markSize={30} />}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Quick Add + Search */}
        <div className="px-3 pt-4 pb-2 space-y-2">
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="flex h-10 w-full items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => openQuickAdd("expense")}
            title="Quick Add (N)"
            aria-label="Quick Add"
            className={cn(
              "flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-xs transition-transform hover:opacity-95 active:scale-[0.97]",
              collapsed ? "px-0" : "px-3.5"
            )}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!collapsed && (
              <>
                <span>Quick Add</span>
                <kbd className="ml-auto rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-mono">
                  N
                </kbd>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            title="Search (⌘K)"
            aria-label="Search"
            className={cn(
              "flex h-10 w-full items-center gap-2 rounded-xl border border-border bg-background/60 text-xs text-muted-foreground hover:bg-accent hover:text-foreground",
              collapsed ? "justify-center px-0" : "px-3"
            )}
          >
            <Search className="h-4 w-4 shrink-0" />
            {!collapsed && (
              <>
                <span>Search...</span>
                <kbd className="ml-auto rounded bg-secondary px-1.5 py-0.5 text-[10px] font-mono">
                  ⌘K
                </kbd>
              </>
            )}
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 space-y-1 px-3 py-2 overflow-y-auto">
          {SIDEBAR_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                className={cn(
                  "relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? collapsed
                      ? "bg-emerald-500/15 text-primary font-semibold"
                      : "bg-emerald-500/12 text-primary font-semibold before:absolute before:left-0 before:inset-y-2 before:w-[3px] before:rounded-r-full before:bg-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer User Card */}
        <div className="relative border-t border-border p-3">
          {userMenuOpen && (
            <div className="absolute bottom-16 left-3 right-3 z-50 rounded-2xl border border-border bg-card p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setTheme(isDark ? "light" : "dark");
                  setUserMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium hover:bg-accent"
              >
                {isDark ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-600" />
                )}
                <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
              </button>
              <Link
                href="/settings"
                onClick={() => setUserMenuOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium hover:bg-accent"
              >
                <Settings className="h-4 w-4 text-muted-foreground" />
                <span>Settings</span>
              </Link>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </form>
            </div>
          )}

          <button
            type="button"
            onClick={() => setUserMenuOpen((v) => !v)}
            title={userEmail}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl border border-border bg-background/50 p-2 text-left transition-colors hover:bg-accent",
              collapsed && "justify-center p-1.5"
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-bold text-primary">
              {initials}
            </span>
            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">Sivanujan</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {userEmail}
                  </p>
                </div>
                <ChevronUp
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform",
                    userMenuOpen && "rotate-180"
                  )}
                />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Sticky Top App Bar with Safe Area Inset Top */}
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md pt-safe md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <LogoMark size={26} />
              <h1 className="truncate text-base font-bold tracking-tight">
                {title}
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Search"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent"
              >
                <Search className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(true)}
                aria-label="Open menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-xs font-bold text-primary"
              >
                {initials}
              </button>
            </div>
          </div>
        </header>

        <main className="w-full min-w-0 max-w-[1400px] flex-1 px-4 py-4 pb-[calc(96px+env(safe-area-inset-bottom))] md:px-6 lg:px-10 md:py-7 md:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar: Home, People, [+], Accounts, Ledger */}
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/90 backdrop-blur-xl pb-safe md:hidden">
        <div className="grid grid-cols-5 items-end px-1">
          <Link
            href="/"
            className={cn(
              "flex min-h-[52px] flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium",
              pathname === "/" ? "text-primary" : "text-muted-foreground"
            )}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </Link>

          <Link
            href="/people"
            className={cn(
              "flex min-h-[52px] flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium",
              pathname.startsWith("/people")
                ? "text-primary"
                : "text-muted-foreground"
            )}
          >
            <Users className="h-5 w-5" />
            <span>People</span>
          </Link>

          {/* Raised Center "+" Button */}
          <div className="flex flex-col items-center justify-center pb-1.5">
            <button
              type="button"
              onClick={() => openQuickAdd("expense")}
              aria-label="Quick add"
              className="-mt-5 flex h-13 w-13 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-emerald-950/35 ring-4 ring-background transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6 stroke-[2.5]" />
            </button>
          </div>

          <Link
            href="/accounts"
            className={cn(
              "flex min-h-[52px] flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium",
              pathname.startsWith("/accounts")
                ? "text-primary"
                : "text-muted-foreground"
            )}
          >
            <Wallet className="h-5 w-5" />
            <span>Accounts</span>
          </Link>

          <Link
            href="/transactions"
            className={cn(
              "flex min-h-[52px] flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium",
              pathname.startsWith("/transactions")
                ? "text-primary"
                : "text-muted-foreground"
            )}
          >
            <ArrowLeftRight className="h-5 w-5" />
            <span>Ledger</span>
          </Link>
        </div>
      </nav>

      {/* Mobile "More" Sheet opened from top-right avatar */}
      <ResponsiveModal
        open={moreSheetOpen}
        onOpenChange={setMoreSheetOpen}
        title="Kanakku Menu"
        description={userEmail}
      >
        <div className="space-y-2">
          <Link
            href="/reports"
            onClick={() => setMoreSheetOpen(false)}
            className="flex min-h-[48px] items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-accent"
          >
            <BarChart3 className="h-5 w-5 text-emerald-500" />
            <span>Reports &amp; Analytics</span>
          </Link>

          <Link
            href="/settings"
            onClick={() => setMoreSheetOpen(false)}
            className="flex min-h-[48px] items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-accent"
          >
            <Settings className="h-5 w-5 text-primary" />
            <span>Settings &amp; Categories</span>
          </Link>

          <a
            href="/api/export?type=transactions"
            onClick={() => setMoreSheetOpen(false)}
            className="flex min-h-[48px] items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-accent"
          >
            <Download className="h-5 w-5 text-muted-foreground" />
            <span>Export Transactions CSV</span>
          </a>

          <button
            type="button"
            onClick={() => {
              setTheme(isDark ? "light" : "dark");
            }}
            className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-accent text-left"
          >
            {isDark ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-slate-600" />
            )}
            <span>Switch to {isDark ? "Light" : "Dark"} Mode</span>
          </button>

          <form action={signOutAction} className="pt-2">
            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-500"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </form>
        </div>
      </ResponsiveModal>

      <QuickAddModal
        key={quickAddMode}
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        initialMode={quickAddMode}
        categories={categories}
        accounts={accounts}
        userSettings={userSettings}
        people={people}
        customKindSuggestions={customKindSuggestions}
        txSuggestions={txSuggestions}
      />

      <CommandPalette
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        accounts={accounts}
        people={people}
        onQuickAdd={openQuickAdd}
      />
    </div>
  );
}

export function AppShell(props: {
  userEmail: string;
  categories: CategoryRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  people: Pick<PersonRow, "id" | "name" | "network">[];
  customKindSuggestions: string[];
  txSuggestions: TransactionSuggestions;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <AppShellInner {...props} />
    </Suspense>
  );
}
