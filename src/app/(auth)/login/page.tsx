import { BookOpenCheck, ShieldCheck, Smartphone } from "lucide-react";
import { LoginBrandLogo } from "@/components/brand/LoginBrandLogo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="min-h-dvh grid md:grid-cols-2 bg-background relative">
      <div className="absolute right-4 top-4 z-10">
        <ThemeToggle compact />
      </div>

      {/* Left Brand Panel (Desktop) */}
      <section className="hidden md:flex flex-col justify-between border-r border-border bg-card p-10 lg:p-14">
        <div>
          <LoginBrandLogo markSize={40} textClassName="text-2xl" />
          <p className="mt-1.5 text-xs text-muted-foreground">
            கணக்கு · Personal Money Ledger
          </p>
        </div>

        <div className="space-y-6 max-w-md">
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight">
            Calm, modern accounting for everyday life in Sri Lanka.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Track income, expenses, mobile reloads, and personal loans in{" "}
            <span className="money-mono font-semibold text-foreground">
              Rs. LKR
            </span>{" "}
            with instant balances and WhatsApp reminders.
          </p>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <BookOpenCheck className="h-4 w-4 text-primary shrink-0" />
              <span>Double-entry clarity for reloads &amp; repayments</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
              <span>Private single-user workspace with Supabase RLS</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Smartphone className="h-4 w-4 text-primary shrink-0" />
              <span>Mobile-first PWA built for iPhone &amp; Desktop</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Asia/Colombo · Sri Lankan Rupees (LKR)
        </p>
      </section>

      {/* Right Form Panel */}
      <section className="flex flex-col items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex flex-col items-center text-center md:items-start md:text-left">
            <div className="mb-4 md:hidden">
              <LoginBrandLogo markSize={38} textClassName="text-2xl" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Welcome back</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to access your Kanakku ledger.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <LoginForm />
          </div>
        </div>
      </section>
    </main>
  );
}
