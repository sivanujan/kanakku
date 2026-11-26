-- Kanakku (கணக்கு) — Credit Custom Kind, Smart Network & Custom Network
-- Run this in the Supabase SQL Editor

-- 1. Expand credits.kind options: reload, data_package, cash_loan, bill_payment, other
alter table public.credits
  drop constraint if exists credits_kind_check;

alter table public.credits
  add constraint credits_kind_check
  check (kind in ('reload', 'data_package', 'cash_loan', 'bill_payment', 'other'));

-- 2. Add custom_kind (required, 1..40 chars when kind = 'other')
alter table public.credits
  add column if not exists custom_kind text;

alter table public.credits
  drop constraint if exists credits_custom_kind_check;

alter table public.credits
  add constraint credits_custom_kind_check
  check (
    kind <> 'other'
    or (custom_kind is not null and char_length(btrim(custom_kind)) between 1 and 40)
  );

-- 3. Make credits.network nullable (only used for reload / data_package)
alter table public.credits
  alter column network drop not null;

alter table public.credits
  alter column network drop default;

alter table public.credits
  drop constraint if exists credits_network_check;

alter table public.credits
  add constraint credits_network_check
  check (network is null or network in ('dialog', 'mobitel', 'airtel', 'hutch', 'other'));

-- 4. Add custom_network (required, 1..40 chars when network = 'other')
alter table public.credits
  add column if not exists custom_network text;

alter table public.credits
  drop constraint if exists credits_custom_network_check;

alter table public.credits
  add constraint credits_custom_network_check
  check (
    network is distinct from 'other'
    or (custom_network is not null and char_length(btrim(custom_network)) between 1 and 40)
  );
