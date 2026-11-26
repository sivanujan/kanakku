import { cn } from "@/lib/utils";
import { LogoMark } from "./LogoMark";

interface LogoProps {
  markSize?: number;
  className?: string;
  textClassName?: string;
}

export function Logo({
  markSize = 32,
  className,
  textClassName,
}: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={markSize} />
      <span
        className={cn(
          "font-sans text-lg font-semibold tracking-tight text-foreground",
          textClassName
        )}
      >
        Kanakku
      </span>
    </span>
  );
}
