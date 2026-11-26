-- Kanakku (கணக்கு) — Multi-Account & Transfers Migration
-- Run this in the Supabase SQL Editor

-- 1. Accounts Table
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash', 'bank', 'mobile_wallet', 'card', 'other')),
  bank_name text,
  last4 text,
  opening_balance numeric(12,2) not null default 0,
  color text not null default '#10B981',
  icon text not null default 'wallet',
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_accounts_user_sort on public.accounts(user_id, sort_order, created_at);

alter table public.accounts enable row level security;

create policy "accounts_select_own" on public.accounts for select using (user_id = auth.uid());
create policy "accounts_insert_own" on public.accounts for insert with check (user_id = auth.uid());
create policy "accounts_update_own" on public.accounts for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "accounts_delete_own" on public.accounts for delete using (user_id = auth.uid());

-- 2. Transfers Table
create table if not exists public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  from_account_id uuid not null references public.accounts(id) on delete cascade,
  to_account_id uuid not null references public.accounts(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  fee numeric(12,2) not null default 0 check (fee >= 0),
  transfer_date date not null default current_date,
  note text,
  created_at timestamptz not null default now(),
  constraint transfers_different_accounts check (from_account_id <> to_account_id)
);

create index if not exists idx_transfers_user_date on public.transfers(user_id, transfer_date desc);
create index if not exists idx_transfers_from on public.transfers(from_account_id);
create index if not exists idx_transfers_to on public.transfers(to_account_id);

alter table public.transfers enable row level security;

create policy "transfers_select_own" on public.transfers for select using (user_id = auth.uid());
create policy "transfers_insert_own" on public.transfers for insert with check (user_id = auth.uid());
create policy "transfers_update_own" on public.transfers for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "transfers_delete_own" on public.transfers for delete using (user_id = auth.uid());

-- 3. Add nullable account_id to transactions, credits, repayments
alter table public.transactions
  add column if not exists account_id uuid references public.accounts(id) on delete restrict;

alter table public.credits
  add column if not exists account_id uuid references public.accounts(id) on delete restrict;

alter table public.repayments
  add column if not exists account_id uuid references public.accounts(id) on delete restrict;

-- 4. Create default "Cash" account for every existing user & backfill rows
do $$
declare
  u record;
  cash_id uuid;
begin
  for u in select id from auth.users loop
    select id into cash_id
    from public.accounts
    where user_id = u.id and lower(name) = 'cash'
    limit 1;

    if cash_id is null then
      insert into public.accounts (user_id, name, type, opening_balance, color, icon, sort_order)
      values (u.id, 'Cash', 'cash', 0, '#10B981', 'banknote', 0)
      returning id into cash_id;
    end if;

    update public.transactions set account_id = cash_id where user_id = u.id and account_id is null;
    update public.credits set account_id = cash_id where user_id = u.id and account_id is null;
    update public.repayments set account_id = cash_id where user_id = u.id and account_id is null;
  end loop;
end;
$$;

-- 5. Enforce NOT NULL on account_id
alter table public.transactions alter column account_id set not null;
alter table public.credits alter column account_id set not null;
alter table public.repayments alter column account_id set not null;

create index if not exists idx_transactions_account on public.transactions(account_id);
create index if not exists idx_credits_account on public.credits(account_id);
create index if not exists idx_repayments_account on public.repayments(account_id);

-- 6. View: account_balances
create or replace view public.account_balances
with (security_invoker = true) as
select
  a.id as account_id,
  a.user_id,
  a.name,
  a.type,
  a.bank_name,
  a.last4,
  a.opening_balance,
  a.color,
  a.icon,
  a.is_archived,
  a.sort_order,
  a.created_at,
  (
    a.opening_balance
    + coalesce(t.total_income, 0)
    - coalesce(t.total_expense, 0)
    - coalesce(c.total_credits, 0)
    + coalesce(r.total_repayments, 0)
    - coalesce(tout.total_out, 0)
    - coalesce(tout.total_fees, 0)
    + coalesce(tin.total_in, 0)
  )::numeric(12,2) as current_balance
from public.accounts a
left join (
  select
    account_id,
    sum(case when type = 'income' then amount else 0 end) as total_income,
    sum(case when type = 'expense' then amount else 0 end) as total_expense
  from public.transactions
  group by account_id
) t on t.account_id = a.id
left join (
  select account_id, sum(amount) as total_credits
  from public.credits
  group by account_id
) c on c.account_id = a.id
left join (
  select account_id, sum(amount) as total_repayments
  from public.repayments
  group by account_id
) r on r.account_id = a.id
left join (
  select from_account_id as account_id, sum(amount) as total_out, sum(fee) as total_fees
  from public.transfers
  group by from_account_id
) tout on tout.account_id = a.id
left join (
  select to_account_id as account_id, sum(amount) as total_in
  from public.transfers
  group by to_account_id
) tin on tin.account_id = a.id;

-- 7. Helper to seed default Cash account for new users
create or replace function public.seed_default_account()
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
  if not exists (select 1 from public.accounts where user_id = uid) then
    insert into public.accounts (user_id, name, type, opening_balance, color, icon, sort_order)
    values (uid, 'Cash', 'cash', 0, '#10B981', 'banknote', 0);
  end if;
end;
$$;

-- 8. Grants for authenticated role
grant select, insert, update, delete on public.accounts, public.transfers to authenticated;
grant select on public.account_balances to authenticated;
grant execute on function public.seed_default_account() to authenticated;
