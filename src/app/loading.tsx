import { LogoMark } from "@/components/brand/LogoMark";

export default function Loading() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-background">
      <div className="relative flex items-center justify-center">
        <div className="absolute h-20 w-20 rounded-full bg-emerald-500/20 blur-xl animate-pulse" />
        <LogoMark size={48} className="relative animate-pulse" />
      </div>
    </div>
  );
}
