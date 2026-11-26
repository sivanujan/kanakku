"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Home,
  ArrowLeftRight,
  Wallet,
  Users,
  BarChart3,
  Settings,
  Plus,
  X,
} from "lucide-react";
import type { AccountBalanceRow, PersonRow } from "@/types/database";
import type { QuickAddMode } from "./quick-add-modal";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: AccountBalanceRow[];
  people: Pick<PersonRow, "id" | "name" | "network">[];
  onQuickAdd: (mode: QuickAddMode) => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  accounts,
  people,
  onQuickAdd,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = [
      { id: "p-home", label: "Dashboard", group: "Pages", href: "/", icon: Home },
      {
        id: "p-tx",
        label: "Transactions",
        group: "Pages",
        href: "/transactions",
        icon: ArrowLeftRight,
      },
      {
        id: "p-acc",
        label: "Accounts & Wallets",
        group: "Pages",
        href: "/accounts",
        icon: Wallet,
      },
      {
        id: "p-ppl",
        label: "People & Credits",
        group: "Pages",
        href: "/people",
        icon: Users,
      },
      {
        id: "p-rep",
        label: "Reports & Exports",
        group: "Pages",
        href: "/reports",
        icon: BarChart3,
      },
      {
        id: "p-set",
        label: "Settings & Categories",
        group: "Pages",
        href: "/settings",
        icon: Settings,
      },
    ];

    const actions: Array<{
      id: string;
      label: string;
      group: string;
      mode: QuickAddMode;
    }> = [
      { id: "a-exp", label: "Add Expense", group: "Quick Actions", mode: "expense" },
      { id: "a-inc", label: "Add Income", group: "Quick Actions", mode: "income" },
      { id: "a-tf", label: "Transfer Between Accounts", group: "Quick Actions", mode: "transfer" },
      { id: "a-cr", label: "Give Reload / Credit", group: "Quick Actions", mode: "credit" },
      { id: "a-rp", label: "Record Repayment", group: "Quick Actions", mode: "repayment" },
    ];

    const accItems = accounts
      .filter((a) => !a.is_archived)
      .map((a) => ({
        id: `acc-${a.account_id}`,
        label: a.name,
        group: "Accounts",
        href: `/accounts/${a.account_id}`,
      }));

    const pplItems = people.map((p) => ({
      id: `ppl-${p.id}`,
      label: p.name,
      group: "People",
      href: `/people/${p.id}`,
    }));

    return {
      pages: pages.filter((x) => !q || x.label.toLowerCase().includes(q)),
      actions: actions.filter((x) => !q || x.label.toLowerCase().includes(q)),
      accounts: accItems.filter((x) => !q || x.label.toLowerCase().includes(q)),
      people: pplItems.filter((x) => !q || x.label.toLowerCase().includes(q)),
    };
  }, [query, accounts, people]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-xs pt-[12vh] px-4"
      onClick={() => onOpenChange(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, account, person, or action..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close search"
            className="rounded-lg p-1 text-muted-foreground hover:bg-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {items.actions.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick Actions
              </p>
              {items.actions.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onQuickAdd(a.mode);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-accent text-left"
                >
                  <Plus className="h-4 w-4 text-primary" />
                  <span>{a.label}</span>
                </button>
              ))}
            </div>
          )}

          {items.pages.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pages
              </p>
              {items.pages.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onOpenChange(false);
                      router.push(p.href);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-accent text-left"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {items.accounts.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Accounts
              </p>
              {items.accounts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    router.push(a.href);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-accent text-left"
                >
                  <Wallet className="h-4 w-4 text-emerald-500" />
                  <span>{a.label}</span>
                </button>
              ))}
            </div>
          )}

          {items.people.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                People
              </p>
              {items.people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    router.push(p.href);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-accent text-left"
                >
                  <Users className="h-4 w-4 text-amber-500" />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
