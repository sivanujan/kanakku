import { cn } from "@/lib/utils";
import { formatNumberLKR } from "@/lib/format";

interface MoneyProps {
  amount: number | string | null | undefined;
  sign?: "auto" | "income" | "expense" | "none";
  className?: string;
  currencyClassName?: string;
}

/**
 * Formats LKR amounts using Plus Jakarta Sans tabular-nums:
 * "Rs." smaller and muted, single normal space, number large and semibold.
 * Hides +/- sign when the amount is 0.
 */
export function Money({
  amount,
  sign = "none",
  className,
  currencyClassName,
}: MoneyProps) {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const isZero = Math.abs(safe) < 0.005;

  let prefix = "";
  if (!isZero) {
    if (sign === "income") prefix = "+";
    else if (sign === "expense") prefix = "−";
    else if (sign === "auto") {
      if (safe < 0) prefix = "−";
    }
  }

  return (
    <span className={cn("money-tabular inline-flex items-baseline", className)}>
      {prefix && <span>{prefix}</span>}
      <span
        className={cn(
          "text-[0.72em] font-medium text-muted-foreground mr-1",
          currencyClassName
        )}
      >
        Rs.
      </span>
      <span>{formatNumberLKR(safe)}</span>
    </span>
  );
}
