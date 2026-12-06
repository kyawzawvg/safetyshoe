-- ============================================================================
-- Vanguard Safety Shoes Business App — Supabase PostgreSQL Schema
-- Zero Accounting Jargon | Landed Cost WITHOUT Gain/Loss or FX Variance
-- Run this script once in Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. App Settings (Rounding Rule, Company Name, Language, Staging Flag)
create table if not exists app_settings (
  id text primary key default 'default',
  company_name text not null default 'Vanguard Safety Shoes',
  language text not null default 'my' check (language in ('my', 'en')),
  cost_rounding_mode text not null default 'round_up_100'
    check (cost_rounding_mode in ('exact_2', 'exact_int', 'round_up_100')),
  default_currency text not null default 'MMK',
  low_stock_threshold integer not null default 15,
  is_staging boolean not null default true,
  company_logo_data_url text default '',
  company_address text default '',
  company_phone text default '',
  company_email text default '',
  company_bank_info text default '',
  invoice_terms text default '',
  quotation_terms text default '',
  google_sheet_sync_url text default '',
  google_sheet_sync_key text default '',
  google_sheet_auto_sync boolean not null default true,
  google_sheet_last_sync_at text default '',
  updated_at timestamptz not null default now()
);

-- 2. Staff & Permissions (Simple Roles - No complex ERP ACLs)
create table if not exists staff_users (
  id text primary key,
  name text not null,
  phone text,
  role text not null check (role in ('owner', 'manager', 'sales', 'warehouse')),
  pin_code text not null default '1234',
  can_view_cost_profit boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Warehouses (e.g., Dagon Sait Kan, Ahlone)
create table if not exists warehouses (
  id text primary key,
  name text not null,
  code text not null unique,
  address text default '',
  is_default boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Contacts (Customers & Suppliers)
create table if not exists contacts (
  id text primary key,
  name text not null,
  phone text default '',
  contact_type text not null check (contact_type in ('customer', 'supplier', 'both')),
  channel text default 'wholesale' check (channel in ('wholesale', 'retail', 'facebook', 'corporate_rfq', 'supplier')),
  address text default '',
  default_credit_days integer not null default 0,
  notes text default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Products & Size Variants (Shoes Size 36-45 + PPE/Safety Equipment)
create table if not exists products (
  id text primary key,
  sku_code text not null unique,
  name text not null,
  category text not null default 'Safety Footwear',
  unit text not null default 'Pair',
  has_sizes boolean not null default true,
  default_sell_price numeric(14,2) not null default 0,
  image_url text default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists product_variants (
  id text primary key,
  product_id text not null references products(id) on delete cascade,
  size_label text not null,
  barcode text default '',
  sort_order integer not null default 0,
  unique (product_id, size_label)
);

-- 6. Batches / Purchases (Unified PO + Shipment + Lot + Landed Cost Header)
create table if not exists batches (
  id text primary key,
  batch_code text not null unique,
  round_label text default '',
  product_id text not null references products(id),
  supplier_id text references contacts(id),
  order_date date,
  arrival_date date,
  status text not null default 'ordered' check (status in ('ordered', 'arrived', 'sold_out')),
  split_method text not null default 'by_quantity' check (split_method in ('by_quantity', 'by_value')),
  total_ordered_qty integer not null default 0,
  total_received_qty integer not null default 0,
  total_purchase_mmk numeric(16,2) not null default 0,
  total_extra_cost_mmk numeric(16,2) not null default 0,
  total_landed_cost_mmk numeric(16,2) not null default 0,
  unit_landed_cost_raw numeric(16,4) not null default 0,
  unit_landed_cost_mmk numeric(16,2) not null default 0,
  notes text default '',
  created_at timestamptz not null default now()
);

create table if not exists batch_items (
  id text primary key,
  batch_id text not null references batches(id) on delete cascade,
  variant_id text not null references product_variants(id),
  warehouse_id text references warehouses(id),
  ordered_qty integer not null default 0,
  received_qty integer not null default 0,
  base_unit_price_original numeric(14,2) not null default 0,
  original_currency text not null default 'CNY',
  applied_rate numeric(14,4) not null default 1,
  base_total_mmk numeric(16,2) not null default 0,
  allocated_extra_mmk numeric(16,2) not null default 0,
  final_unit_cost_mmk numeric(16,2) not null default 0
);

-- 7. Batch Costs (Purchase Payments + Shipping/Extra Costs — NO FX Gain/Loss)
create table if not exists batch_costs (
  id text primary key,
  batch_id text not null references batches(id) on delete cascade,
  cost_group text not null check (
    cost_group in (
      'deposit_30',
      'balance_70',
      'purchase_full',
      'china_delivery',
      'border_to_mdy',
      'mdy_to_ygn',
      'to_warehouse',
      'tax_license',
      'other_extra'
    )
  ),
  label text not null,
  paid_date date not null default current_date,
  original_currency text not null default 'MMK',
  original_amount numeric(16,2) not null default 0,
  fx_rate_used numeric(14,4) not null default 1,
  amount_mmk numeric(16,2) not null default 0,
  note text default '',
  created_at timestamptz not null default now()
);

-- 8. Stock Balances & Stock Movement Audit Trail
create table if not exists stock_balances (
  id text primary key,
  variant_id text not null references product_variants(id) on delete cascade,
  batch_id text not null references batches(id) on delete cascade,
  warehouse_id text not null references warehouses(id) on delete cascade,
  qty_on_hand integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (variant_id, batch_id, warehouse_id)
);

create table if not exists stock_movements (
  id text primary key,
  move_date date not null default current_date,
  move_type text not null check (move_type in ('in', 'sale_out', 'transfer', 'return_in', 'lost', 'count_adjust')),
  variant_id text not null references product_variants(id),
  batch_id text references batches(id),
  from_warehouse_id text references warehouses(id),
  to_warehouse_id text references warehouses(id),
  qty integer not null,
  ref_no text default '',
  note text default '',
  created_by text default 'Owner',
  created_at timestamptz not null default now()
);

-- 9. Sales, Quotations, Samples & Gifts
create table if not exists sales (
  id text primary key,
  invoice_no text not null,
  doc_type text not null default 'sale' check (doc_type in ('sale', 'quotation', 'sample', 'gift')),
  status text not null default 'completed' check (status in ('draft', 'sent', 'confirmed', 'completed', 'cancelled')),
  sale_date date not null default current_date,
  customer_id text references contacts(id),
  customer_name text not null,
  warehouse_id text references warehouses(id),
  batch_id text references batches(id),
  total_qty integer not null default 0,
  unit_sell_price_mmk numeric(14,2) not null default 0,
  total_sale_mmk numeric(16,2) not null default 0,
  total_cost_mmk numeric(16,2) not null default 0,
  cashback_mmk numeric(16,2) not null default 0,
  gross_profit_mmk numeric(16,2) not null default 0,
  paid_mmk numeric(16,2) not null default 0,
  unpaid_mmk numeric(16,2) not null default 0,
  credit_due_date date,
  delivery_site text default '',
  notes text default '',
  created_by text default 'Owner',
  created_at timestamptz not null default now()
);

create table if not exists sale_items (
  id text primary key,
  sale_id text not null references sales(id) on delete cascade,
  variant_id text not null references product_variants(id),
  batch_id text references batches(id),
  qty integer not null default 0,
  returned_qty integer not null default 0,
  sell_price_mmk numeric(14,2) not null default 0,
  unit_cost_mmk numeric(14,2) not null default 0,
  line_total_mmk numeric(16,2) not null default 0,
  line_profit_mmk numeric(16,2) not null default 0
);

-- 10. Corporate Bulk Quote / RFQ Orders
create table if not exists rfq_projects (
  id text primary key,
  rfq_ref text not null,
  quote_no text not null,
  customer_id text references contacts(id),
  customer_name text not null,
  revision_no integer not null default 1,
  deadline date,
  delivery_site text not null default '',
  scope_summary text default '',
  annex_ready boolean not null default false,
  datasheet_ready boolean not null default false,
  warranty_terms text default '',
  installation_status text not null default 'quoting'
    check (installation_status in ('quoting', 'submitted', 'awarded', 'site_survey', 'installing', 'handed_over', 'lost')),
  estimated_amount_mmk numeric(16,2) not null default 0,
  notes text default '',
  created_at timestamptz not null default now()
);

-- 11. Daily Cash Book (Cash In / Cash Out — Simple Non-Accounting Money Tracker)
create table if not exists cash_transactions (
  id text primary key,
  tx_date date not null default current_date,
  direction text not null check (direction in ('in', 'out')),
  category text not null check (
    category in (
      'sale_payment',
      'purchase_payment',
      'shipping_cost',
      'cashback',
      'car_gas_worker',
      'marketing_fb',
      'salary_rent',
      'packaging_office',
      'capital_transfer',
      'profit_share',
      'other'
    )
  ),
  amount_mmk numeric(16,2) not null default 0,
  linked_batch_id text references batches(id) on delete set null,
  linked_sale_id text references sales(id) on delete set null,
  note text not null default '',
  extra_ref text default '',
  created_by text default 'Owner',
  created_at timestamptz not null default now()
);

-- 12. Activity / Audit Log (Synced across devices for Michael / Owner)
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

-- 13. Size Exchanges (Synced across devices & Google Sheet)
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

-- Enable Row Level Security (Staging permissive policy; tighten with Supabase Auth for production)
alter table app_settings enable row level security;
alter table staff_users enable row level security;
alter table warehouses enable row level security;
alter table contacts enable row level security;
alter table products enable row level security;
alter table product_variants enable row level security;
alter table batches enable row level security;
alter table batch_items enable row level security;
alter table batch_costs enable row level security;
alter table stock_balances enable row level security;
alter table stock_movements enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table rfq_projects enable row level security;
alter table cash_transactions enable row level security;
alter table activity_logs enable row level security;
alter table size_exchanges enable row level security;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'app_settings', 'staff_users', 'warehouses', 'contacts', 'products',
    'product_variants', 'batches', 'batch_items', 'batch_costs',
    'stock_balances', 'stock_movements', 'sales', 'sale_items',
    'rfq_projects', 'cash_transactions', 'activity_logs', 'size_exchanges'
  ]
  loop
    execute format('drop policy if exists "Allow staging access %1$s" on %1$s;', tbl);
    execute format('create policy "Allow staging access %1$s" on %1$s for all using (true) with check (true);', tbl);
  end loop;
end $$;
