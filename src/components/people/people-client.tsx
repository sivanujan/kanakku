"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { UserPlus, Search, ChevronRight, Archive, Smartphone } from "lucide-react";
import { LogoMark } from "@/components/brand/LogoMark";
import { createCreditAction, createPersonAction } from "@/app/(app)/actions";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { getDefaultAccountId } from "@/components/accounts/account-selector";
import {
  NETWORK_LABELS,
  formatDateDisplay,
  formatLKR,
  getColomboTodayISO,
  getInitials,
} from "@/lib/format";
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
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<"outstanding" | "name">("outstanding");
  const [isPending, startTransition] = useTransition();

  const defaultReloadAccountId = getDefaultAccountId(
    accounts,
    userSettings,
    "reload"
  );
  const defaultReloadAccountName =
    accounts.find((a) => a.account_id === defaultReloadAccountId)?.name ??
    "BOC";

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
        credit_date: getColomboTodayISO(),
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

  const form = useForm<PersonFormInput>({
    resolver: zodResolver(personFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      network: "dialog",
      note: "",
    },
  });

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
      .filter((p) => (showArchived ? true : !p.is_archived))
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.phone ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        return Number(b.outstanding) - Number(a.outstanding);
      });
  }, [people, query, showArchived, sortBy]);

  const totalOutstanding = people
    .filter((p) => !p.is_archived)
    .reduce((sum, p) => sum + Math.max(0, Number(p.outstanding) || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">
            People &amp; Credits
          </h1>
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
        <Button type="button" onClick={() => setModalOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Add Person
        </Button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or phone..."
            className="pl-10"
          />
        </div>
        <Select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "outstanding" | "name")}
          className="w-40"
        >
          <option value="outstanding">Sort: Outstanding</option>
          <option value="name">Sort: Name</option>
        </Select>
        <Button
          type="button"
          variant={showArchived ? "secondary" : "outline"}
          size="default"
          onClick={() => setShowArchived((v) => !v)}
        >
          <Archive className="h-4 w-4" />
          {showArchived ? "Showing Archived" : "Archived"}
        </Button>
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
            const outstanding = Number(p.outstanding) || 0;
            return (
              <Card key={p.person_id} className="h-full transition-colors hover:border-primary/50">
                <CardContent className="flex items-center justify-between gap-2 p-4">
                  <Link
                    href={`/people/${p.person_id}`}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-sm font-bold">
                      {getInitials(p.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold">
                          {p.name}
                        </p>
                        <Badge variant="outline" className="text-[10px]">
                          {NETWORK_LABELS[p.network]}
                        </Badge>
                        {p.is_archived && (
                          <Badge variant="default" className="text-[10px]">
                            Archived
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {p.phone || "No phone"}
                        {p.last_activity
                          ? ` · Last ${formatDateDisplay(p.last_activity)}`
                          : ""}
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setReloadTarget(p);
                        setReloadAmount("");
                        setReloadNote("");
                      }}
                      aria-label={`Quick reload ${p.name}`}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-secondary/70 px-2.5 text-xs font-semibold text-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>Reload</span>
                    </button>
                    <Link
                      href={`/people/${p.person_id}`}
                      className="flex items-center gap-1"
                    >
                      {outstanding > 0 ? (
                        <Badge variant="warning" className="money-tabular">
                          {formatLKR(outstanding)}
                        </Badge>
                      ) : (
                        <Badge variant="success">Settled</Badge>
                      )}
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                  </div>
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
