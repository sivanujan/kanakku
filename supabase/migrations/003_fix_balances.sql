-- Kanakku (கணக்கு) — Fix Account Balances View, Month In/Out, Receivables & Wallet Type
-- Run this in the Supabase SQL Editor

-- 1. Allow 'wallet' in accounts.type
alter table public.accounts
  drop constraint if exists accounts_type_check;

alter table public.accounts
  add constraint accounts_type_check
  check (type in ('cash', 'wallet', 'bank', 'mobile_wallet', 'card', 'other'));

-- 2. Recreate account_balances with scalar subqueries (no JOIN fan-out)
drop view if exists public.account_balances;

create or replace view public.account_balances
with (security_invoker = true) as
with colombo_month as (
  select
    date_trunc('month', now() at time zone 'Asia/Colombo')::date as m_start,
    (date_trunc('month', now() at time zone 'Asia/Colombo') + interval '1 month - 1 day')::date as m_end
)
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
    coalesce(a.opening_balance, 0)
    + coalesce((select sum(amount) from public.transactions t where t.account_id = a.id and t.type = 'income'), 0)
    - coalesce((select sum(amount) from public.transactions t where t.account_id = a.id and t.type = 'expense'), 0)
    - coalesce((select sum(amount) from public.credits c where c.account_id = a.id), 0)
    + coalesce((select sum(amount) from public.repayments r where r.account_id = a.id), 0)
    - coalesce((select sum(amount) from public.transfers tf where tf.from_account_id = a.id), 0)
    - coalesce((select sum(fee) from public.transfers tf where tf.from_account_id = a.id), 0)
    + coalesce((select sum(amount) from public.transfers tf where tf.to_account_id = a.id), 0)
  )::numeric(12,2) as current_balance,
  (
    coalesce((select sum(amount) from public.transactions t, colombo_month cm where t.account_id = a.id and t.type = 'income' and t.txn_date between cm.m_start and cm.m_end), 0)
    + coalesce((select sum(amount) from public.repayments r, colombo_month cm where r.account_id = a.id and r.paid_date between cm.m_start and cm.m_end), 0)
    + coalesce((select sum(amount) from public.transfers tf, colombo_month cm where tf.to_account_id = a.id and tf.transfer_date between cm.m_start and cm.m_end), 0)
  )::numeric(12,2) as month_in,
  (
    coalesce((select sum(amount) from public.transactions t, colombo_month cm where t.account_id = a.id and t.type = 'expense' and t.txn_date between cm.m_start and cm.m_end), 0)
    + coalesce((select sum(amount) from public.credits c, colombo_month cm where c.account_id = a.id and c.credit_date between cm.m_start and cm.m_end), 0)
    + coalesce((select sum(amount + fee) from public.transfers tf, colombo_month cm where tf.from_account_id = a.id and tf.transfer_date between cm.m_start and cm.m_end), 0)
  )::numeric(12,2) as month_out,
  coalesce((
    select sum(
      case
        when pb.outstanding <= 0 or pb.total_given <= 0 then 0
        else round(pb.outstanding * (ca.acc_given / pb.total_given), 2)
      end
    )
    from (
      select person_id, sum(amount) as acc_given
      from public.credits
      where account_id = a.id
      group by person_id
    ) ca
    join public.person_balances pb on pb.person_id = ca.person_id
  ), 0)::numeric(12,2) as receivable
from public.accounts a;

grant select on public.account_balances to authenticated;
