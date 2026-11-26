"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  ChevronDown,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/app/(app)/actions";
import { createClient } from "@/lib/supabase/client";
import { compressReceiptImage } from "@/lib/image-compress";
import type { TransactionSuggestions } from "@/lib/data";
import {
  PAYMENT_METHOD_LABELS,
  getColomboTodayISO,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  AccountSelector,
  getDefaultAccountId,
} from "@/components/accounts/account-selector";
import type {
  AccountBalanceRow,
  CategoryRow,
  CategoryType,
  NecessityType,
  PaymentMethod,
  TransactionWithCategory,
  UserSettingsRow,
} from "@/types/database";

const MORE_OPEN_KEY = "kanakku-tx-more-open";

interface TransactionFormProps {
  categories: CategoryRow[];
  accounts: AccountBalanceRow[];
  userSettings: UserSettingsRow | null;
  suggestions: TransactionSuggestions;
  initialType?: CategoryType;
  editing?: TransactionWithCategory | null;
  onSuccess: () => void;
}

export function TransactionForm({
  categories,
  accounts,
  userSettings,
  suggestions,
  initialType = "expense",
  editing,
  onSuccess,
}: TransactionFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPending, startTransition] = useTransition();
  const today = getColomboTodayISO();

  const [type, setType] = useState<CategoryType>(
    editing?.type ?? initialType
  );
  const [accountId, setAccountId] = useState<string>(
    editing?.account_id ??
      getDefaultAccountId(
        accounts,
        userSettings,
        (editing?.type ?? initialType) === "income" ? "income" : "expense"
      )
  );
  const [amount, setAmount] = useState(
    editing ? String(editing.amount) : ""
  );
  const [categoryId, setCategoryId] = useState(editing?.category_id ?? "");
  const [reason, setReason] = useState(editing?.reason ?? "");
  const [necessity, setNecessity] = useState<NecessityType | null>(
    editing?.necessity ?? null
  );
  const [purpose, setPurpose] = useState<string>(editing?.purpose ?? "");
  const [customPurposeMode, setCustomPurposeMode] = useState(false);
  const [txnDate, setTxnDate] = useState(editing?.txn_date ?? today);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editing?.payment_method ?? "bank"
  );
  const [note, setNote] = useState(editing?.note ?? "");
  const [moreOpen, setMoreOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(MORE_OPEN_KEY) === "1";
  });

  // Receipt state
  const existingReceiptPath = editing?.receipt_path ?? null;
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removedReceipt, setRemovedReceipt] = useState(false);

  // Load signed URL preview for existing receipt
  useEffect(() => {
    if (!existingReceiptPath || previewUrl) return;
    let active = true;
    const supabase = createClient();
    supabase.storage
      .from("receipts")
      .createSignedUrl(existingReceiptPath, 300)
      .then(({ data }) => {
        if (active && data?.signedUrl) setPreviewUrl(data.signedUrl);
      });
    return () => {
      active = false;
    };
  }, [existingReceiptPath, previewUrl]);

  function toggleMore() {
    setMoreOpen((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(MORE_OPEN_KEY, next ? "1" : "0");
      }
      return next;
    });
  }

  function handleTypeSwitch(next: CategoryType) {
    setType(next);
    if (!editing) {
      setAccountId(
        getDefaultAccountId(
          accounts,
          userSettings,
          next === "income" ? "income" : "expense"
        )
      );
      setCategoryId("");
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressReceiptImage(file, 1600, 0.82);
      setPendingBlob(compressed);
      setRemovedReceipt(false);
      setPreviewUrl(URL.createObjectURL(compressed));
    } catch {
      toast.error("Could not process image");
    }
  }

  function handleRemoveReceipt() {
    setPendingBlob(null);
    setPreviewUrl(null);
    setRemovedReceipt(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const filteredCategories = categories.filter((c) => c.type === type);
  const reasonChips =
    suggestions.reasonsByCategory[categoryId || "__uncategorized__"] ?? [];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      toast.error("Enter a valid amount greater than 0");
      return;
    }

    startTransition(async () => {
      const txId = editing?.id ?? crypto.randomUUID();
      let finalReceiptPath = existingReceiptPath;

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (removedReceipt && existingReceiptPath) {
        await supabase.storage
          .from("receipts")
          .remove([existingReceiptPath]);
        finalReceiptPath = null;
      }

      if (pendingBlob && user) {
        const path = `${user.id}/${txId}.jpg`;
        const { error: upErr } = await supabase.storage
          .from("receipts")
          .upload(path, pendingBlob, {
            upsert: true,
            contentType: "image/jpeg",
          });
        if (upErr) {
          toast.error(`Receipt upload failed: ${upErr.message}`);
          return;
        }
        finalReceiptPath = path;
      }

      const payload = {
        id: editing ? undefined : txId,
        type,
        amount: numAmount,
        category_id: categoryId || null,
        account_id: accountId,
        txn_date: txnDate,
        payment_method: paymentMethod,
        note: note.trim() || null,
        reason: reason.trim() || null,
        necessity: type === "expense" ? necessity : null,
        purpose: purpose.trim() || null,
        receipt_path: finalReceiptPath,
      };

      const res = editing
        ? await updateTransactionAction(editing.id, payload)
        : await createTransactionAction(payload);

      if (res.error) {
        toast.error(res.error);
        return;
      }

      toast.success(
        editing
          ? "Transaction updated"
          : type === "income"
          ? "Income recorded"
          : "Expense recorded"
      );
      onSuccess();
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {/* Type Toggle */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleTypeSwitch("expense")}
          className={cn(
            "h-10 rounded-xl text-sm font-semibold border transition-colors",
            type === "expense"
              ? "bg-rose-500 text-white border-rose-500"
              : "bg-card text-foreground border-border"
          )}
        >
          Expense
        </button>
        <button
          type="button"
          onClick={() => handleTypeSwitch("income")}
          className={cn(
            "h-10 rounded-xl text-sm font-semibold border transition-colors",
            type === "income"
              ? "bg-emerald-500 text-slate-950 border-emerald-500"
              : "bg-card text-foreground border-border"
          )}
        >
          Income
        </button>
      </div>

      {/* Amount */}
      <div className="space-y-1.5">
        <Label htmlFor="txf-amount">Amount</Label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
            Rs.
          </span>
          <Input
            id="txf-amount"
            type="number"
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="1250.00"
            className="money-tabular h-12 pl-11 text-xl font-bold"
            required
          />
        </div>
      </div>

      {/* Account */}
      <AccountSelector
        accounts={accounts}
        value={accountId}
        onChange={setAccountId}
      />

      {/* Category */}
      <div className="space-y-1.5">
        <Label htmlFor="txf-cat">Category</Label>
        <Select
          id="txf-cat"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="">Uncategorized</option>
          {filteredCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {/* Reason / Source details + Suggestion Chips */}
      <div className="space-y-2">
        <Label htmlFor="txf-reason">
          {type === "expense"
            ? "Reason — why did you spend?"
            : "Source details"}
        </Label>
        <Input
          id="txf-reason"
          maxLength={120}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={
            type === "expense"
              ? "e.g. Fertilizer for chilli plants"
              : "e.g. Website project for KFA"
          }
        />
        {reasonChips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {reasonChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setReason(chip)}
                className="rounded-full border border-border bg-secondary/70 px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/50 hover:bg-primary/10"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Expandable "More details" */}
      <div className="rounded-xl border border-border bg-secondary/30">
        <button
          type="button"
          onClick={toggleMore}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <span>More details</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform",
              moreOpen && "rotate-180"
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {moreOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="space-y-3.5 border-t border-border px-3.5 py-3">
                {/* Need / Want / Investment (Expense only) */}
                {type === "expense" && (
                  <div className="space-y-1.5">
                    <Label>Necessity (optional)</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          {
                            id: "need",
                            label: "Need",
                            active:
                              "border-emerald-500 bg-emerald-500/15 text-emerald-500",
                          },
                          {
                            id: "want",
                            label: "Want",
                            active:
                              "border-amber-500 bg-amber-500/15 text-amber-500",
                          },
                          {
                            id: "investment",
                            label: "Investment",
                            active:
                              "border-blue-500 bg-blue-500/15 text-blue-500",
                          },
                        ] as const
                      ).map((opt) => {
                        const selected = necessity === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setNecessity(selected ? null : opt.id)
                            }
                            className={cn(
                              "h-9 rounded-xl border text-xs font-semibold transition-colors",
                              selected
                                ? opt.active
                                : "border-border bg-card text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Purpose Pills + Add New */}
                <div className="space-y-1.5">
                  <Label>Purpose (optional)</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.purposes.map((p) => {
                      const active = purpose === p && !customPurposeMode;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setCustomPurposeMode(false);
                            setPurpose(active ? "" : p);
                          }}
                          className={cn(
                            "h-8 rounded-xl border px-2.5 text-xs font-semibold transition-colors",
                            active
                              ? "border-primary bg-primary/15 text-primary"
                              : "border-border bg-card text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {p}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setCustomPurposeMode((v) => !v);
                        if (!customPurposeMode) setPurpose("");
                      }}
                      className={cn(
                        "inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold",
                        customPurposeMode
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-dashed border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Plus className="h-3 w-3" />
                      Add new
                    </button>
                  </div>
                  {customPurposeMode && (
                    <Input
                      autoFocus
                      maxLength={40}
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      placeholder="Custom purpose (e.g. Side Hustle)"
                      className="mt-1.5"
                    />
                  )}
                </div>

                {/* Attach Receipt */}
                <div className="space-y-1.5">
                  <Label>Receipt (optional)</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {previewUrl ? (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt="Receipt preview"
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                      <div className="flex-1 text-xs text-muted-foreground">
                        Receipt attached
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveReceipt}
                        aria-label="Remove receipt"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full"
                    >
                      <Camera className="h-4 w-4" />
                      Attach receipt
                    </Button>
                  )}
                </div>

                {/* Date & Payment Method */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="txf-date">Date</Label>
                    <Input
                      id="txf-date"
                      type="date"
                      value={txnDate}
                      onChange={(e) => setTxnDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="txf-method">Method</Label>
                    <Select
                      id="txf-method"
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as PaymentMethod)
                      }
                    >
                      {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {/* Note */}
                <div className="space-y-1.5">
                  <Label htmlFor="txf-note">Note (optional)</Label>
                  <Input
                    id="txf-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Additional note..."
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {isPending
          ? "Saving..."
          : editing
          ? "Update Transaction"
          : type === "income"
          ? "Save Income"
          : "Save Expense"}
      </Button>
    </form>
  );
}
