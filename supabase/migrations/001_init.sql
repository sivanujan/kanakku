-- Kanakku (கணக்கு) — Personal Money Tracker Schema
-- Run this in the Supabase SQL Editor

create extension if not exists pgcrypto;

-- Clean up any prior schema objects so this migration is idempotent
drop view if exists public.person_balances cascade;
drop table if exists public.repayments cascade;
drop table if exists public.credits cascade;
drop table if exists public.transactions cascade;
drop table if exists public.people cascade;
drop table if exists public.categories cascade;

-- 1. Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  icon text not null default 'tag',
  color text not null default '#10B981',
  created_at timestamptz not null default now(),
  constraint categories_user_name_type_unique unique (user_id, name, type)
);

-- 2. Transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12,2) not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  txn_date date not null default current_date,
  note text,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'bank', 'ez_cash', 'mcash', 'card', 'other')),
  created_at timestamptz not null default now()
);

-- 3. People
create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  phone text,
  network text not null default 'other' check (network in ('dialog', 'mobitel', 'airtel', 'hutch', 'other')),
  note text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Credits (money / reload given)
create table if not exists public.credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  credit_date date not null default current_date,
  kind text not null default 'reload' check (kind in ('reload', 'cash_loan', 'other')),
  network text not null default 'other' check (network in ('dialog', 'mobitel', 'airtel', 'hutch', 'other')),
  note text,
  due_date date,
  created_at timestamptz not null default now()
);

-- 5. Repayments
create table if not exists public.repayments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  paid_date date not null default current_date,
  method text not null default 'cash' check (method in ('cash', 'bank', 'ez_cash', 'mcash', 'card', 'other')),
  note text,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_categories_user_id on public.categories(user_id);
create index if not exists idx_transactions_user_date on public.transactions(user_id, txn_date desc);
create index if not exists idx_transactions_category on public.transactions(category_id);
create index if not exists idx_people_user_id on public.people(user_id);
create index if not exists idx_credits_user_date on public.credits(user_id, credit_date desc);
create index if not exists idx_credits_person on public.credits(person_id, credit_date desc);
create index if not exists idx_repayments_user_date on public.repayments(user_id, paid_date desc);
create index if not exists idx_repayments_person on public.repayments(person_id, paid_date desc);

-- Enable Row Level Security
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.people enable row level security;
alter table public.credits enable row level security;
alter table public.repayments enable row level security;

-- RLS Policies (SELECT / INSERT / UPDATE / DELETE)
create policy "categories_select_own" on public.categories for select using (user_id = auth.uid());
create policy "categories_insert_own" on public.categories for insert with check (user_id = auth.uid());
create policy "categories_update_own" on public.categories for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "categories_delete_own" on public.categories for delete using (user_id = auth.uid());

create policy "transactions_select_own" on public.transactions for select using (user_id = auth.uid());
create policy "transactions_insert_own" on public.transactions for insert with check (user_id = auth.uid());
create policy "transactions_update_own" on public.transactions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "transactions_delete_own" on public.transactions for delete using (user_id = auth.uid());

create policy "people_select_own" on public.people for select using (user_id = auth.uid());
create policy "people_insert_own" on public.people for insert with check (user_id = auth.uid());
create policy "people_update_own" on public.people for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "people_delete_own" on public.people for delete using (user_id = auth.uid());

create policy "credits_select_own" on public.credits for select using (user_id = auth.uid());
create policy "credits_insert_own" on public.credits for insert with check (user_id = auth.uid());
create policy "credits_update_own" on public.credits for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "credits_delete_own" on public.credits for delete using (user_id = auth.uid());

create policy "repayments_select_own" on public.repayments for select using (user_id = auth.uid());
create policy "repayments_insert_own" on public.repayments for insert with check (user_id = auth.uid());
create policy "repayments_update_own" on public.repayments for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "repayments_delete_own" on public.repayments for delete using (user_id = auth.uid());

-- View: person_balances
create or replace view public.person_balances
with (security_invoker = true) as
select
  p.id as person_id,
  p.user_id,
  p.name,
  p.phone,
  p.network,
  p.note,
  p.is_archived,
  coalesce(c.total_given, 0)::numeric(12,2) as total_given,
  coalesce(r.total_repaid, 0)::numeric(12,2) as total_repaid,
  (coalesce(c.total_given, 0) - coalesce(r.total_repaid, 0))::numeric(12,2) as outstanding,
  nullif(
    greatest(
      coalesce(c.last_credit_date, date '1900-01-01'),
      coalesce(r.last_repaid_date, date '1900-01-01')
    ),
    date '1900-01-01'
  ) as last_activity
from public.people p
left join (
  select person_id, sum(amount) as total_given, max(credit_date) as last_credit_date
  from public.credits
  group by person_id
) c on c.person_id = p.id
left join (
  select person_id, sum(amount) as total_repaid, max(paid_date) as last_repaid_date
  from public.repayments
  group by person_id
) r on r.person_id = p.id;

-- Seed default categories for the authenticated user if none exist
create or replace function public.seed_default_categories()
returns void
language plpgsql
security invoker
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return;
  end if;

  if exists (select 1 from public.categories where user_id = uid) then
    return;
  end if;

  insert into public.categories (user_id, name, type, icon, color) values
    (uid, 'Salary', 'income', 'briefcase', '#10B981'),
    (uid, 'Freelance', 'income', 'laptop', '#059669'),
    (uid, 'Farm Sales', 'income', 'sprout', '#22C55E'),
    (uid, 'Gift', 'income', 'gift', '#14B8A6'),
    (uid, 'Other', 'income', 'plus-circle', '#64748B'),
    (uid, 'Food', 'expense', 'utensils', '#F43F5E'),
    (uid, 'Internet & Mobile', 'expense', 'wifi', '#3B82F6'),
    (uid, 'Fuel & Transport', 'expense', 'fuel', '#F97316'),
    (uid, 'Bills', 'expense', 'receipt', '#EAB308'),
    (uid, 'Farming', 'expense', 'tractor', '#84CC16'),
    (uid, 'Shopping', 'expense', 'shopping-bag', '#EC4899'),
    (uid, 'Health', 'expense', 'heart-pulse', '#EF4444'),
    (uid, 'Education', 'expense', 'graduation-cap', '#8B5CF6'),
    (uid, 'Reload Given', 'expense', 'smartphone', '#F59E0B'),
    (uid, 'Other', 'expense', 'circle-dot', '#64748B')
  on conflict (user_id, name, type) do nothing;
end;
$$;

-- Ensure authenticated role has table, view, and function grants
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.categories, public.transactions, public.people, public.credits, public.repayments to authenticated;
grant select on public.person_balances to authenticated;
grant execute on function public.seed_default_categories() to authenticated;
