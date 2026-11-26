# Kanakku (கணக்கு) — Personal Money Ledger

A modern, mobile-first personal money, reload/credit, and repayment ledger PWA for Sri Lanka (`Rs. LKR`, `Asia/Colombo`), built with Next.js (App Router, TypeScript), Tailwind CSS, Recharts, Framer Motion, and Supabase.

## Features

- **Modern Ledger Design**: Plus Jakarta Sans + JetBrains Mono (`tabular-nums`) + Noto Sans Tamil; deep ink dark mode (`#0B1210`) and warm paper light mode (`#F7F5EF`).
- **Responsive Mobile & Desktop**:
  - Mobile (`< 768px`): Bottom tab bar, floating `+` quick-add button, `vaul` bottom-sheet drawers, swipe-friendly cards, iPhone safe-area padding.
  - Desktop (`>= 768px`): Collapsible left sidebar, centered dialogs, sortable/paginated data table, keyboard shortcut `N` for quick-add.
- **Dashboard**: Month selector, animated KPI cards, daily cash flow area chart, expense-by-category donut, top 5 people who owe you (with one-tap WhatsApp reminder), and merged recent activity feed.
- **Transactions**: Full CRUD with filters (month, type, category, payment method, note search) and running totals.
- **People, Reloads & Repayments**: Track Dialog/Mobitel/Airtel/Hutch/Other reloads and cash loans, partial/full repayments, running balance timeline, auto-computed credit status (`Unpaid` / `Partial` / `Paid`), and Tamil + English WhatsApp reminders (`wa.me/94XXXXXXXXX`).
- **Reports & Settings**: Date range reports, 12-month trend chart, category/method breakdowns, one-click CSV backups, and category management.

## Setup

### 1. Run Migration in Supabase SQL Editor

1. Open your Supabase project → **SQL Editor**.
2. Paste [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) and click **Run**.

### 2. Configure Environment Variables

Ensure `.env.local` has:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Run Locally

```bash
npm install
npm run dev
```

### 4. Deploy to Vercel

1. Push to GitHub/GitLab/Bitbucket and import into [Vercel](https://vercel.com).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel **Settings → Environment Variables**.
3. Deploy.

### 5. Cloudflare Custom Domain

1. Add `kanakku.<yourdomain>` in Vercel **Settings → Domains**.
2. In Cloudflare DNS, add a `CNAME` record:
   - **Type**: `CNAME`
   - **Name**: `kanakku`
   - **Target**: `cname.vercel-dns.com`
   - **Proxy status**: **DNS only** (grey cloud)
