-- ============================================================================
-- Vanguard Safety Shoes — Idempotent Full-DB Sync Upgrade (v2)
-- Safe to re-run anytime in Supabase Dashboard -> SQL Editor (zero data loss)
-- ============================================================================

-- 1. Add Company Profile, Logo, Bank & Invoice/Quotation Terms to app_settings
alter table app_settings add column if not exists company_logo_data_url text default '';
alter table app_settings add column if not exists company_address text default '';
alter table app_settings add column if not exists company_phone text default '';
alter table app_settings add column if not exists company_email text default '';
alter table app_settings add column if not exists company_bank_info text default '';
alter table app_settings add column if not exists invoice_terms text default '';
alter table app_settings add column if not exists quotation_terms text default '';
alter table app_settings add column if not exists google_sheet_sync_url text default '';
alter table app_settings add column if not exists google_sheet_sync_key text default '';
alter table app_settings add column if not exists google_sheet_auto_sync boolean not null default true;
alter table app_settings add column if not exists google_sheet_last_sync_at text default '';

-- 2. Audit & Activity Log Table
create table if not exists activity_logs (
  id text primary key,
  timestamp timestamptz not null default now(),
  actor_name text not null,
  actor_role text not null,
  action text not null,
  category text not null default 'sales',
  ref_no text default '',
  detail text not null default '',
  severity text not null default 'normal'
);
alter table activity_logs enable row level security;
drop policy if exists "Allow staging access activity_logs" on activity_logs;
create policy "Allow staging access activity_logs" on activity_logs for all using (true) with check (true);

-- 3. Size Exchanges Table
create table if not exists size_exchanges (
  id text primary key,
  sale_id text not null,
  invoice_no text not null,
  customer_name text not null,
  exchange_date date not null default current_date,
  from_variant_id text not null,
  from_size text not null,
  from_batch_id text not null,
  from_batch_label text not null,
  to_variant_id text not null,
  to_size text not null,
  to_batch_id text not null,
  to_batch_label text not null,
  warehouse_id text not null,
  warehouse_name text not null,
  qty integer not null default 1,
  condition text not null default 'good',
  handled_by text not null default 'Staff',
  note text default '',
  created_at timestamptz not null default now()
);
alter table size_exchanges enable row level security;
drop policy if exists "Allow staging access size_exchanges" on size_exchanges;
create policy "Allow staging access size_exchanges" on size_exchanges for all using (true) with check (true);
