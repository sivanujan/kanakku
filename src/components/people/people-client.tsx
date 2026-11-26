"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  UserPlus,
  Search,
  Smartphone,
  MessageCircle,
  ArrowUpDown,
  Check,
} from "lucide-react";
import { LogoMark } from "@/components/brand/LogoMark";
import { createCreditAction, createPersonAction } from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Money } from "@/components/ui/money";
import { getDefaultAccountId } from "@/components/accounts/account-selector";
import {
  NETWORK_LABELS,
  buildWhatsAppUrl,
  daysSinceDate,
  formatLKR,
  getColomboTodayISO,
  getInitials,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  AccountBalanceRow,
  PersonBalanceRow,
  UserSettingsRow,
} from "@/types/database";

const personFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  phone: z.string().trim().max(25).optional(),
  network: z.enum(["dialog", "mobitel", "airtel", "hutch", "other"]),
  note: z.string().trim().max(300).optional(),
});

type PersonFormInput = z.input<typeof personFormSchema>;
type FilterChip = "all" | "owing" | "settled" | "archived";
type SortOption = "outstanding" | "name" | "recent";

export function PeopleClient({
  people,
  accounts,
  userSettings,
  filterAccountName,
}: {
  people: PersonBalanceRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  filterAccountName?: string | null;
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [reloadTarget, setReloadTarget] = useState<PersonBalanceRow | null>(
    null
  );
  const [reloadAmount, setReloadAmount] = useState("");
  const [reloadNote, setReloadNote] = useState("");
  const [query, setQuery] = useState("");
  const [filterChip, setFilterChip] = useState<FilterChip>("all");
  const [sortBy, setSortBy] = useState<SortOption>("outstanding");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const todayISO = getColomboTodayISO();

  const defaultReloadAccountId = getDefaultAccountId(
    accounts,
    userSettings,
    "reload"
  );
  const defaultReloadAccountName =
    accounts.find((a) => a.account_id === defaultReloadAccountId)?.name ??
    "BOC";

  const form = useForm<PersonFormInput>({
    resolver: zodResolver(personFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      network: "dialog",
      note: "",
    },
  });

  function onFastReloadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reloadTarget) return;
    const amt = Number(reloadAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a valid reload amount");
      return;
    }
    startTransition(async () => {
      const res = await createCreditAction({
        person_id: reloadTarget.person_id,
        account_id: defaultReloadAccountId,
        amount: amt,
        credit_date: todayISO,
        kind: "reload",
        network: reloadTarget.network,
        note: reloadNote.trim() || null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Reload saved for ${reloadTarget.name}`);
      setReloadTarget(null);
      setReloadAmount("");
      setReloadNote("");
      router.refresh();
    });
  }

  function onSubmit(values: PersonFormInput) {
    const parsed = personFormSchema.parse(values);
    startTransition(async () => {
      const res = await createPersonAction({
        name: parsed.name,
        phone: parsed.phone || null,
        network: parsed.network,
        note: parsed.note || null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Person added");
      form.reset({ name: "", phone: "", network: "dialog", note: "" });
      setModalOpen(false);
      router.refresh();
    });
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .filter((p) => {
        const out = Number(p.outstanding) || 0;
        if (filterChip === "archived") return p.is_archived;
        if (p.is_archived) return false;
        if (filterChip === "owing") return out > 0;
        if (filterChip === "settled") return out <= 0;
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.phone ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "recent") {
          return (b.last_activity ?? "").localeCompare(a.last_activity ?? "");
        }
        return Number(b.outstanding) - Number(a.outstanding);
      });
  }, [people, query, filterChip, sortBy]);

  const totalOutstanding = people
    .filter((p) => !p.is_archived)
    .reduce((sum, p) => sum + Math.max(0, Number(p.outstanding) || 0), 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">People</h1>
          <p className="text-xs text-muted-foreground">
            Total outstanding:{" "}
            <span className="money-tabular font-semibold text-amber-500">
              {formatLKR(totalOutstanding)}
            </span>
            {filterAccountName && (
              <>
                {" · "}Filtered by <strong>{filterAccountName}</strong>{" "}
                <Link href="/people" className="text-primary underline">
                  Clear
                </Link>
              </>
            )}
          </p>
        </div>

        <Button
          type="button"
          size="icon"
          onClick={() => setModalOpen(true)}
          aria-label="Add Person"
          className="h-11 w-11 md:hidden shrink-0"
        >
          <UserPlus className="h-5 w-5" />
        </Button>
        <Button
          type="button"
          onClick={() => setModalOpen(true)}
          className="hidden md:inline-flex shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          Add Person
        </Button>
      </div>

      {/* Search + Filter Chips + Sort Icon Menu */}
      <div className="space-y-2.5">
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or phone..."
            className="pl-10 w-full"
          />
        </div>

        <div className="flex items-center justify-between gap-2 relative">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 min-w-0">
            {(
              [
                ["all", "All"],
                ["owing", "Owes me"],
                ["settled", "Settled"],
                ["archived", "Archived"],
              ] as const
            ).map(([chip, label]) => (
              <button
                key={chip}
                type="button"
                onClick={() => setFilterChip(chip)}
                className={cn(
                  "h-9 shrink-0 rounded-xl border px-3 text-xs font-semibold transition-colors",
                  filterChip === chip
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setSortMenuOpen((v) => !v)}
              aria-label="Sort people"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>

            {sortMenuOpen && (
              <div className="absolute right-0 top-12 z-30 w-40 rounded-xl border border-border bg-card p-1 shadow-xl">
                {(
                  [
                    ["outstanding", "Outstanding"],
                    ["name", "Name"],
                    ["recent", "Recent"],
                  ] as const
                ).map(([opt, label]) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSortBy(opt);
                      setSortMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium hover:bg-accent"
                  >
                    <span>{label}</span>
                    {sortBy === opt && (
                      <Check className="h-3.5 w-3.5 text-primary" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <LogoMark size={36} className="opacity-45" />
            <p className="mt-3 text-sm font-medium">No people found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add people you give mobile reloads or cash loans to.
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-4"
              onClick={() => setModalOpen(true)}
            >
              <UserPlus className="h-4 w-4" />
              Add Person
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((p) => {
            const given = Number(p.total_given) || 0;
            const repaid = Number(p.total_repaid) || 0;
            const outstanding = Number(p.outstanding) || 0;
            const hasPartial = repaid > 0 && outstanding > 0 && given > 0;
            const progress = hasPartial
              ? Math.min(100, Math.round((repaid / given) * 100))
              : 0;
            const days = daysSinceDate(p.last_activity, todayISO);
            const activityLabel =
              days === null
                ? "No activity"
                : days === 0
                ? "Today"
                : days === 1
                ? "1 day ago"
                : `${days} days ago`;
            const waUrl = buildWhatsAppUrl(p.phone, p.name, outstanding);

            return (
              <Card
                key={p.person_id}
                className="transition-colors hover:border-primary/50"
              >
                <CardContent className="p-3.5 space-y-2">
                  {/* Line 1: avatar · name · network ............ amount / Settled */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <Link
                      href={`/people/${p.person_id}`}
                      className="flex items-center gap-2.5 min-w-0 flex-1"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-xs font-bold">
                        {getInitials(p.name)}
                      </span>
                      <span className="truncate text-sm font-semibold">
                        {p.name}
                      </span>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {NETWORK_LABELS[p.network]}
                      </Badge>
                    </Link>

                    <Link
                      href={`/people/${p.person_id}`}
                      className="shrink-0"
                    >
                      {outstanding > 0 ? (
                        <span className="text-sm font-bold text-amber-500">
                          <Money amount={outstanding} />
                        </span>
                      ) : (
                        <Badge variant="success">Settled</Badge>
                      )}
                    </Link>
                  </div>

                  {/* Line 2: phone · last activity ............ Reload & WhatsApp buttons */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <Link
                      href={`/people/${p.person_id}`}
                      className="min-w-0 flex-1 truncate text-xs text-muted-foreground pl-11"
                    >
                      {p.phone || "No phone"} · {activityLabel}
                    </Link>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setReloadTarget(p);
                          setReloadAmount("");
                          setReloadNote("");
                        }}
                        aria-label={`Quick reload ${p.name}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary/70 text-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
                      >
                        <Smartphone className="h-4 w-4" />
                      </button>
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp ${p.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Progress bar ONLY when partial repayments exist */}
                  {hasPartial && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Person Modal */}
      <ResponsiveModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Add Person"
        description="Track reloads and loans for this contact"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="p-name">Full Name</Label>
            <Input
              id="p-name"
              placeholder="Kamal Perera"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-rose-500">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-phone">Phone (WhatsApp)</Label>
              <Input
                id="p-phone"
                type="tel"
                inputMode="tel"
                placeholder="0771234567"
                {...form.register("phone")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-network">Default Network</Label>
              <Select id="p-network" {...form.register("network")}>
                {Object.entries(NETWORK_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-note">Note (optional)</Label>
            <Input
              id="p-note"
              placeholder="Friend, neighbour..."
              {...form.register("note")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Saving..." : "Save Person"}
          </Button>
        </form>
      </ResponsiveModal>

      {/* Fast 1-Screen Reload Modal */}
      <ResponsiveModal
        open={Boolean(reloadTarget)}
        onOpenChange={(o) => !o && setReloadTarget(null)}
        title={
          reloadTarget
            ? `Fast Reload — ${reloadTarget.name}`
            : "Fast Reload"
        }
        description={
          reloadTarget
            ? `${NETWORK_LABELS[reloadTarget.network]} · From ${defaultReloadAccountName} · Today`
            : undefined
        }
      >
        <form onSubmit={onFastReloadSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fast-rl-amt">Amount (LKR)</Label>
            <Input
              id="fast-rl-amt"
              type="number"
              step="0.01"
              inputMode="decimal"
              autoFocus
              value={reloadAmount}
              onChange={(e) => setReloadAmount(e.target.value)}
              placeholder="500"
              className="money-tabular h-16 text-center text-3xl font-bold"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fast-rl-note">Note (optional)</Label>
            <Input
              id="fast-rl-note"
              value={reloadNote}
              onChange={(e) => setReloadNote(e.target.value)}
              placeholder="Data pack..."
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Saving..." : "Save Reload"}
          </Button>
        </form>
      </ResponsiveModal>
    </div>
  );
}
