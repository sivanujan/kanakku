-- Kanakku (கணக்கு) — Expense/Income Reason, Necessity, Purpose & Private Receipts Bucket
-- Run this in the Supabase SQL Editor

-- 1. Add reason, necessity, purpose, receipt_path to transactions
alter table public.transactions
  add column if not exists reason text,
  add column if not exists necessity text,
  add column if not exists purpose text,
  add column if not exists receipt_path text;

alter table public.transactions
  drop constraint if exists transactions_reason_len_check;

alter table public.transactions
  add constraint transactions_reason_len_check
  check (reason is null or char_length(reason) <= 120);

alter table public.transactions
  drop constraint if exists transactions_necessity_check;

alter table public.transactions
  add constraint transactions_necessity_check
  check (necessity is null or necessity in ('need', 'want', 'investment'));

alter table public.transactions
  drop constraint if exists transactions_purpose_len_check;

alter table public.transactions
  add constraint transactions_purpose_len_check
  check (purpose is null or char_length(purpose) <= 40);

create index if not exists idx_transactions_purpose on public.transactions(user_id, purpose);
create index if not exists idx_transactions_necessity on public.transactions(user_id, necessity);

-- 2. Private Supabase Storage bucket "receipts"
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do update set public = false;

-- Drop existing policies if re-running
drop policy if exists "receipts_select_own" on storage.objects;
drop policy if exists "receipts_insert_own" on storage.objects;
drop policy if exists "receipts_update_own" on storage.objects;
drop policy if exists "receipts_delete_own" on storage.objects;

-- RLS policies: user can only access files under receipts/{user_id}/...
create policy "receipts_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "receipts_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "receipts_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "receipts_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
