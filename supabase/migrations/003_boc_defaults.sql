-- Kanakku (கணக்கு) — BOC Default Account & User Settings Migration
-- Run this in the Supabase SQL Editor

-- 1. Add is_default to accounts (only one true per user)
alter table public.accounts
  add column if not exists is_default boolean not null default false;

create unique index if not exists idx_accounts_one_default_per_user
  on public.accounts(user_id)
  where is_default = true;

-- 2. User Settings table for per-action default accounts
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  default_expense_account_id uuid references public.accounts(id) on delete set null,
  default_income_account_id uuid references public.accounts(id) on delete set null,
  default_reload_account_id uuid references public.accounts(id) on delete set null,
  default_repayment_account_id uuid references public.accounts(id) on delete set null,
  default_transfer_to_account_id uuid references public.accounts(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

create policy "user_settings_select_own" on public.user_settings for select using (user_id = auth.uid());
create policy "user_settings_insert_own" on public.user_settings for insert with check (user_id = auth.uid());
create policy "user_settings_update_own" on public.user_settings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "user_settings_delete_own" on public.user_settings for delete using (user_id = auth.uid());

grant select, insert, update, delete on public.user_settings to authenticated;

-- 3. Update account_balances view to include is_default
drop view if exists public.account_balances;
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
  a.is_default,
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

grant select on public.account_balances to authenticated;

-- 4. Seed BOC (default) + Cash for existing users & populate user_settings
do $$
declare
  u record;
  boc_id uuid;
  cash_id uuid;
begin
  for u in select id from auth.users loop
    -- Ensure BOC exists
    select id into boc_id
    from public.accounts
    where user_id = u.id and lower(name) = 'boc'
    limit 1;

    -- Clear any existing default before setting BOC as default
    update public.accounts set is_default = false where user_id = u.id and is_default = true;

    if boc_id is null then
      insert into public.accounts (user_id, name, type, bank_name, opening_balance, color, icon, is_default, sort_order)
      values (u.id, 'BOC', 'bank', 'Bank of Ceylon', 0, '#FFC20E', 'building-2', true, 0)
      returning id into boc_id;
    else
      update public.accounts set is_default = true, sort_order = 0 where id = boc_id;
    end if;

    -- Ensure Cash exists
    select id into cash_id
    from public.accounts
    where user_id = u.id and lower(name) = 'cash'
    limit 1;

    if cash_id is null then
      insert into public.accounts (user_id, name, type, opening_balance, color, icon, is_default, sort_order)
      values (u.id, 'Cash', 'cash', 0, '#10B981', 'banknote', false, 1)
      returning id into cash_id;
    end if;

    -- Ensure user_settings defaults all to BOC
    insert into public.user_settings (
      user_id,
      default_expense_account_id,
      default_income_account_id,
      default_reload_account_id,
      default_repayment_account_id,
      default_transfer_to_account_id
    ) values (u.id, boc_id, boc_id, boc_id, boc_id, boc_id)
    on conflict (user_id) do update set
      default_expense_account_id = coalesce(public.user_settings.default_expense_account_id, boc_id),
      default_income_account_id = coalesce(public.user_settings.default_income_account_id, boc_id),
      default_reload_account_id = coalesce(public.user_settings.default_reload_account_id, boc_id),
      default_repayment_account_id = coalesce(public.user_settings.default_repayment_account_id, boc_id),
      default_transfer_to_account_id = coalesce(public.user_settings.default_transfer_to_account_id, boc_id);
  end loop;
end;
$$;

-- 5. Update seed_default_account() for new users: creates BOC (default) + Cash + user_settings
create or replace function public.seed_default_account()
returns void
language plpgsql
security invoker
as $$
declare
  uid uuid := auth.uid();
  boc_id uuid;
begin
  if uid is null then
    return;
  end if;

  if not exists (select 1 from public.accounts where user_id = uid and lower(name) = 'boc') then
    insert into public.accounts (user_id, name, type, bank_name, opening_balance, color, icon, is_default, sort_order)
    values (uid, 'BOC', 'bank', 'Bank of Ceylon', 0, '#FFC20E', 'building-2', true, 0)
    returning id into boc_id;
  else
    select id into boc_id from public.accounts where user_id = uid and lower(name) = 'boc' limit 1;
  end if;

  if not exists (select 1 from public.accounts where user_id = uid and lower(name) = 'cash') then
    insert into public.accounts (user_id, name, type, opening_balance, color, icon, is_default, sort_order)
    values (uid, 'Cash', 'cash', 0, '#10B981', 'banknote', false, 1);
  end if;

  insert into public.user_settings (
    user_id,
    default_expense_account_id,
    default_income_account_id,
    default_reload_account_id,
    default_repayment_account_id,
    default_transfer_to_account_id
  ) values (uid, boc_id, boc_id, boc_id, boc_id, boc_id)
  on conflict (user_id) do nothing;
end;
$$;
