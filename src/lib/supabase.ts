import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  ActivityCategory,
  ActivityLog,
  ActivitySeverity,
  AppLanguage,
  AppStateData,
  SizeExchangeRecord,
  StaffRole,
  StaffUser,
} from '../types';

export const DEFAULT_SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';

export const DEFAULT_SUPABASE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  '';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function resolveSupabaseConfig(url?: string, key?: string) {
  const resolvedUrl = (url || DEFAULT_SUPABASE_URL || '').trim();
  const resolvedKey = (key || DEFAULT_SUPABASE_KEY || '').trim();
  return { resolvedUrl, resolvedKey };
}

export function getSupabaseClient(url?: string, key?: string): SupabaseClient | null {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(url, key);

  if (!resolvedUrl || !resolvedKey || resolvedUrl.includes('your-project-ref')) {
    return null;
  }

  const signature = `${resolvedUrl}::${resolvedKey}`;
  if (cachedClient && cachedKey === signature) {
    return cachedClient;
  }

  cachedClient = createClient(resolvedUrl, resolvedKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  cachedKey = signature;
  return cachedClient;
}

function dedupeById<T extends { id: string }>(arr: T[]): T[] {
  const m = new Map<string, T>();
  for (const item of arr) {
    if (item && item.id) m.set(item.id, item);
  }
  return [...m.values()];
}

function safePgDate(val: string | undefined | null, allowNull: true): string | null;
function safePgDate(val: string | undefined | null, allowNull?: false): string;
function safePgDate(val: string | undefined | null, allowNull = false): string | null {
  const s = String(val || '').trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return allowNull ? null : new Date().toISOString().slice(0, 10);
}

function isMissingTableError(err: { code?: string; message?: string }): boolean {
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

export async function testSupabaseConnection(
  url: string,
  key: string,
  lang: AppLanguage = 'my'
): Promise<{ ok: boolean; schemaMissing?: boolean; message: string }> {
  const client = getSupabaseClient(url, key);
  if (!client) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? 'Please enter a valid Supabase Project URL and Publishable Key.'
          : 'Supabase URL နှင့် Publishable Key ကို မှန်ကန်စွာ ထည့်သွင်းပေးပါ။',
    };
  }
  try {
    const { error } = await client.from('app_settings').select('id').limit(1);
    if (error) {
      if (isMissingTableError(error)) {
        return {
          ok: false,
          schemaMissing: true,
          message:
            lang === 'en'
              ? 'Connected to Supabase, but tables are missing. Please run supabase/schema.sql in Supabase SQL Editor first.'
              : 'Supabase ချိတ်ဆက်မှုရသော်လည်း Table မရှိသေးပါ။ Supabase SQL Editor တွင် supabase/schema.sql ကို အရင် Run ပေးပါ။',
        };
      }
      return {
        ok: false,
        message:
          lang === 'en'
            ? `Connection failed: ${error.message}`
            : `ချိတ်ဆက်မှုမအောင်မြင်ပါ: ${error.message}`,
      };
    }
    return {
      ok: true,
      message:
        lang === 'en'
          ? 'Connected to Supabase Cloud successfully!'
          : 'Supabase Cloud နှင့် အောင်မြင်စွာ ချိတ်ဆက်ပြီးပါပြီ!',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? `Connection error: ${err instanceof Error ? err.message : String(err)}`
          : `ချိတ်ဆက်မှု Error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function deleteRowFromSupabase(
  table: 'batch_costs' | 'cash_transactions' | 'sales',
  id: string,
  url?: string,
  key?: string
): Promise<void> {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(url, key);
  const client = getSupabaseClient(resolvedUrl, resolvedKey);
  if (!client) return;
  try {
    await client.from(table).delete().eq('id', id);
  } catch {
    // Silent fallback when offline
  }
}

/**
 * Push one or more ActivityLog entries to Supabase activity_logs table (failsafe if table missing)
 */
export async function upsertActivityLogsToSupabase(
  logs: ActivityLog[],
  url?: string,
  key?: string
): Promise<boolean> {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(url, key);
  const client = getSupabaseClient(resolvedUrl, resolvedKey);
  if (!client || logs.length === 0) return false;
  try {
    const { error } = await client.from('activity_logs').upsert(
      dedupeById(logs).map((l) => ({
        id: l.id,
        timestamp: l.timestamp,
        actor_name: l.actorName,
        actor_role: l.actorRole,
        action: l.action,
        category: l.category || 'sales',
        ref_no: l.refNo || '',
        detail: l.detail,
        severity: l.severity || 'normal',
      }))
    );
    return !error;
  } catch {
    return false;
  }
}

/**
 * Fetch latest ActivityLog entries from Supabase activity_logs table (returns null gracefully if unavailable/missing)
 */
export async function fetchActivityLogsFromSupabase(
  url?: string,
  key?: string
): Promise<ActivityLog[] | null> {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(url, key);
  const client = getSupabaseClient(resolvedUrl, resolvedKey);
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('activity_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(300);
    if (error || !data) return null;
    return data.map((row) => ({
      id: String(row.id),
      timestamp: String(row.timestamp),
      actorName: String(row.actor_name || ''),
      actorRole: (row.actor_role || 'sales') as StaffRole,
      action: String(row.action || ''),
      detail: String(row.detail || ''),
      category: (row.category || undefined) as ActivityCategory | undefined,
      refNo: row.ref_no ? String(row.ref_no) : undefined,
      severity: (row.severity === 'high' ? 'high' : 'normal') as ActivitySeverity,
    }));
  } catch {
    return null;
  }
}

/**
 * Push one or more SizeExchangeRecord entries to Supabase size_exchanges table (failsafe if table missing)
 */
export async function upsertSizeExchangesToSupabase(
  exchanges: SizeExchangeRecord[],
  url?: string,
  key?: string
): Promise<boolean> {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(url, key);
  const client = getSupabaseClient(resolvedUrl, resolvedKey);
  if (!client || exchanges.length === 0) return false;
  try {
    const { error } = await client.from('size_exchanges').upsert(
      dedupeById(exchanges).map((ex) => ({
        id: ex.id,
        sale_id: ex.saleId,
        invoice_no: ex.invoiceNo,
        customer_name: ex.customerName,
        exchange_date: safePgDate(ex.exchangeDate),
        from_variant_id: ex.fromVariantId,
        from_size: ex.fromSize,
        from_batch_id: ex.fromBatchId,
        from_batch_label: ex.fromBatchLabel,
        to_variant_id: ex.toVariantId,
        to_size: ex.toSize,
        to_batch_id: ex.toBatchId,
        to_batch_label: ex.toBatchLabel,
        warehouse_id: ex.warehouseId,
        warehouse_name: ex.warehouseName,
        qty: ex.qty,
        condition: ex.condition,
        handled_by: ex.handledBy,
        note: ex.note || '',
      }))
    );
    return !error;
  } catch {
    return false;
  }
}

/**
 * Fetch SizeExchangeRecord entries from Supabase size_exchanges table (returns null gracefully if missing)
 */
export async function fetchSizeExchangesFromSupabase(
  url?: string,
  key?: string
): Promise<SizeExchangeRecord[] | null> {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(url, key);
  const client = getSupabaseClient(resolvedUrl, resolvedKey);
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('size_exchanges')
      .select('*')
      .order('exchange_date', { ascending: false })
      .limit(300);
    if (error || !data) return null;
    return data.map((row) => ({
      id: String(row.id),
      saleId: String(row.sale_id || ''),
      invoiceNo: String(row.invoice_no || ''),
      customerName: String(row.customer_name || ''),
      exchangeDate: String(row.exchange_date || ''),
      fromVariantId: String(row.from_variant_id || ''),
      fromSize: String(row.from_size || ''),
      fromBatchId: String(row.from_batch_id || ''),
      fromBatchLabel: String(row.from_batch_label || ''),
      toVariantId: String(row.to_variant_id || ''),
      toSize: String(row.to_size || ''),
      toBatchId: String(row.to_batch_id || ''),
      toBatchLabel: String(row.to_batch_label || ''),
      warehouseId: String(row.warehouse_id || ''),
      warehouseName: String(row.warehouse_name || ''),
      qty: Number(row.qty || 1),
      condition: row.condition === 'damaged' ? 'damaged' : 'good',
      handledBy: String(row.handled_by || 'Staff'),
      note: String(row.note || ''),
    }));
  } catch {
    return null;
  }
}

/**
 * Fetch all staff_users directly from Supabase Database (for Login & User Management)
 */
export async function fetchStaffUsersFromSupabase(
  url?: string,
  key?: string
): Promise<{ ok: boolean; users?: StaffUser[]; empty?: boolean; error?: string }> {
  const client = getSupabaseClient(url, key);
  if (!client) return { ok: false, error: 'Supabase not configured' };
  try {
    const { data, error } = await client
      .from('staff_users')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) return { ok: false, error: error.message };
    if (!data || data.length === 0) return { ok: true, empty: true, users: [] };
    const users: StaffUser[] = data.map((u) => ({
      id: u.id,
      name: u.name,
      phone: u.phone || '',
      role: u.role,
      pinCode: u.pin_code || '',
      canViewCostProfit: Boolean(u.can_view_cost_profit),
      active: u.active !== false,
    }));
    return { ok: true, users };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Upsert one or more staff_users directly to Supabase Database
 */
export async function upsertStaffUsersToSupabase(
  users: StaffUser[],
  url?: string,
  key?: string
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient(url, key);
  if (!client) return { ok: false, error: 'Supabase not configured' };
  if (users.length === 0) return { ok: true };
  try {
    const { error } = await client.from('staff_users').upsert(
      users.map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phone || '',
        role: u.role,
        pin_code: u.pinCode,
        can_view_cost_profit: u.canViewCostProfit,
        active: u.active,
      }))
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Push current state to Supabase tables (Upsert)
 */
export async function pushStateToSupabase(
  state: AppStateData,
  lang: AppLanguage = 'my'
): Promise<{ ok: boolean; schemaMissing?: boolean; message: string }> {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(
    state.settings.supabaseUrl,
    state.settings.supabaseAnonKey
  );
  const client = getSupabaseClient(resolvedUrl, resolvedKey);
  if (!client) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? 'Supabase URL / Key is not configured yet.'
          : 'Supabase URL / Key မထည့်ရသေးပါ။',
    };
  }

  try {
    const whIds = new Set(state.warehouses.map((w) => w.id));
    const contactIds = new Set(state.contacts.map((c) => c.id));
    const productIds = new Set(state.products.map((p) => p.id));
    const variantIds = new Set(state.variants.map((v) => v.id));
    const batchIds = new Set(state.batches.map((b) => b.id));
    const saleIds = new Set(state.sales.map((s) => s.id));
    const seenBatchCodes = new Set<string>();
    const ops = [
      client.from('app_settings').upsert({
        id: state.settings.id || 'default',
        company_name: state.settings.companyName,
        cost_rounding_mode: state.settings.costRoundingMode,
        default_currency: state.settings.defaultCurrency,
        low_stock_threshold: state.settings.lowStockThreshold,
        is_staging: state.settings.isStaging,
      }),
      client.from('staff_users').upsert(
        dedupeById(state.staffUsers).map((u) => ({
          id: u.id,
          name: u.name,
          phone: u.phone,
          role: u.role,
          pin_code: u.pinCode,
          can_view_cost_profit: u.canViewCostProfit,
          active: u.active,
        }))
      ),
      client.from('warehouses').upsert(
        dedupeById(state.warehouses).map((w) => ({
          id: w.id,
          name: w.name,
          code: w.code,
          address: w.address,
          is_default: w.isDefault,
          active: w.active,
        }))
      ),
      client.from('contacts').upsert(
        dedupeById(state.contacts).map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          contact_type: c.contactType,
          channel: c.channel,
          address: c.address,
          default_credit_days: c.defaultCreditDays,
          notes: c.notes,
          active: c.active,
        }))
      ),
      client.from('products').upsert(
        dedupeById(state.products).map((p) => ({
          id: p.id,
          sku_code: p.skuCode,
          name: p.name,
          category: p.category,
          unit: p.unit,
          has_sizes: p.hasSizes,
          default_sell_price: p.defaultSellPrice,
          image_url: p.imageUrl || '',
          active: p.active,
        }))
      ),
      client.from('product_variants').upsert(
        dedupeById(state.variants).map((v) => ({
          id: v.id,
          product_id: v.productId,
          size_label: v.sizeLabel,
          barcode: v.barcode || '',
          sort_order: v.sortOrder,
        }))
      ),
    ];

    for (const res of await Promise.all(ops)) {
      if (res.error) {
        if (isMissingTableError(res.error)) {
          return {
            ok: false,
            schemaMissing: true,
            message:
              lang === 'en'
                ? 'Please run supabase/schema.sql in Supabase SQL Editor first.'
                : 'Supabase SQL Editor တွင် supabase/schema.sql ကို အရင် Run ပေးပါ။',
          };
        }
        throw new Error(res.error.message);
      }
    }

    const uniqueBatches = dedupeById(state.batches);
    if (uniqueBatches.length > 0) {
      const bRes = await client.from('batches').upsert(
        uniqueBatches.map((b) => {
          let code = (b.batchCode || b.id).trim();
          if (seenBatchCodes.has(code)) code = `${code} (${b.id})`;
          seenBatchCodes.add(code);
          return {
            id: b.id,
            batch_code: code,
            round_label: b.roundLabel,
            product_id: productIds.has(b.productId) ? b.productId : state.products[0]?.id || 'prod_vanguard',
            supplier_id: b.supplierId && contactIds.has(b.supplierId) ? b.supplierId : null,
            order_date: safePgDate(b.orderDate, true),
            arrival_date: safePgDate(b.arrivalDate, true),
            status: b.status,
            split_method: b.splitMethod,
            total_ordered_qty: b.totalOrderedQty,
            total_received_qty: b.totalReceivedQty,
            notes: b.notes,
          };
        })
      );
      if (bRes.error) throw new Error(bRes.error.message);
    }

    const validBatchItems = dedupeById(
      state.batchItems.filter((i) => batchIds.has(i.batchId) && variantIds.has(i.variantId))
    );
    if (validBatchItems.length > 0) {
      const biRes = await client.from('batch_items').upsert(
        validBatchItems.map((i) => ({
          id: i.id,
          batch_id: i.batchId,
          variant_id: i.variantId,
          warehouse_id: i.warehouseId && whIds.has(i.warehouseId) ? i.warehouseId : null,
          ordered_qty: i.orderedQty,
          received_qty: i.receivedQty,
          base_unit_price_original: i.baseUnitPriceOriginal,
          original_currency: i.originalCurrency,
          applied_rate: i.appliedRate,
        }))
      );
      if (biRes.error) throw new Error(biRes.error.message);
    }

    const validBatchCosts = dedupeById(state.batchCosts.filter((c) => batchIds.has(c.batchId)));
    if (validBatchCosts.length > 0) {
      const bcRes = await client.from('batch_costs').upsert(
        validBatchCosts.map((c) => ({
          id: c.id,
          batch_id: c.batchId,
          cost_group: c.costGroup,
          label: c.label,
          paid_date: safePgDate(c.paidDate),
          original_currency: c.originalCurrency,
          original_amount: c.originalAmount,
          fx_rate_used: c.fxRateUsed,
          amount_mmk: c.amountMmk,
          note: c.note,
        }))
      );
      if (bcRes.error) throw new Error(bcRes.error.message);
    }

    const dedupBalancesMap = new Map<string, (typeof state.stockBalances)[number]>();
    for (const s of state.stockBalances) {
      if (!variantIds.has(s.variantId) || !batchIds.has(s.batchId) || !whIds.has(s.warehouseId)) {
        continue;
      }
      const key = `${s.variantId}::${s.batchId}::${s.warehouseId}`;
      const prevBal = dedupBalancesMap.get(key);
      if (prevBal) {
        dedupBalancesMap.set(key, { ...prevBal, qtyOnHand: prevBal.qtyOnHand + s.qtyOnHand });
      } else {
        dedupBalancesMap.set(key, s);
      }
    }
    const dedupBalances = dedupeById([...dedupBalancesMap.values()]);
    if (dedupBalances.length > 0) {
      const sbRes = await client.from('stock_balances').upsert(
        dedupBalances.map((s) => ({
          id: s.id,
          variant_id: s.variantId,
          batch_id: s.batchId,
          warehouse_id: s.warehouseId,
          qty_on_hand: s.qtyOnHand,
        })),
        { onConflict: 'variant_id,batch_id,warehouse_id' }
      );
      if (sbRes.error) throw new Error(sbRes.error.message);
    }

    const validMoves = dedupeById(state.stockMovements.filter((m) => variantIds.has(m.variantId)));
    if (validMoves.length > 0) {
      const smRes = await client.from('stock_movements').upsert(
        validMoves.map((m) => ({
          id: m.id,
          move_date: safePgDate(m.moveDate),
          move_type: m.moveType,
          variant_id: m.variantId,
          batch_id: m.batchId && batchIds.has(m.batchId) ? m.batchId : null,
          from_warehouse_id: m.fromWarehouseId && whIds.has(m.fromWarehouseId) ? m.fromWarehouseId : null,
          to_warehouse_id: m.toWarehouseId && whIds.has(m.toWarehouseId) ? m.toWarehouseId : null,
          qty: m.qty,
          ref_no: m.refNo,
          note: m.note,
          created_by: m.createdBy,
        }))
      );
      if (smRes.error) throw new Error(smRes.error.message);
    }

    const uniqueSales = dedupeById(state.sales);
    const uniqueSaleIds = new Set(uniqueSales.map((s) => s.id));
    if (uniqueSales.length > 0) {
      const sRes = await client.from('sales').upsert(
        uniqueSales.map((s) => ({
          id: s.id,
          invoice_no: s.invoiceNo,
          doc_type: s.docType,
          status: s.status,
          sale_date: safePgDate(s.saleDate),
          customer_id: s.customerId && contactIds.has(s.customerId) ? s.customerId : null,
          customer_name: s.customerName,
          warehouse_id: s.warehouseId && whIds.has(s.warehouseId) ? s.warehouseId : null,
          batch_id: s.batchId && batchIds.has(s.batchId) ? s.batchId : null,
          total_qty: s.totalQty,
          unit_sell_price_mmk: s.unitSellPriceMmk,
          total_sale_mmk: s.totalSaleMmk,
          total_cost_mmk: s.totalCostMmk,
          cashback_mmk: s.cashbackMmk,
          gross_profit_mmk: s.grossProfitMmk,
          paid_mmk: s.paidMmk,
          unpaid_mmk: s.unpaidMmk,
          credit_due_date: safePgDate(s.creditDueDate, true),
          delivery_site: s.deliverySite || '',
          notes: s.notes,
          created_by: s.createdBy,
        }))
      );
      if (sRes.error) throw new Error(sRes.error.message);

      const allItems = dedupeById(
        uniqueSales
          .flatMap((s) => s.items)
          .filter((it) => variantIds.has(it.variantId) && uniqueSaleIds.has(it.saleId))
      );
      if (allItems.length > 0) {
        const siRes = await client.from('sale_items').upsert(
          allItems.map((it) => ({
            id: it.id,
            sale_id: it.saleId,
            variant_id: it.variantId,
            batch_id: it.batchId && batchIds.has(it.batchId) ? it.batchId : null,
            qty: it.qty,
            returned_qty: it.returnedQty,
            sell_price_mmk: it.sellPriceMmk,
            unit_cost_mmk: it.unitCostMmk,
            line_total_mmk: it.lineTotalMmk,
            line_profit_mmk: it.lineProfitMmk,
          }))
        );
        if (siRes.error) throw new Error(siRes.error.message);
      }
    }

    const uniqueRfqs = dedupeById(state.rfqProjects);
    if (uniqueRfqs.length > 0) {
      const rRes = await client.from('rfq_projects').upsert(
        uniqueRfqs.map((r) => ({
          id: r.id,
          rfq_ref: r.rfqRef,
          quote_no: r.quoteNo,
          customer_id: r.customerId && contactIds.has(r.customerId) ? r.customerId : null,
          customer_name: r.customerName,
          revision_no: r.revisionNo,
          deadline: safePgDate(r.deadline, true),
          delivery_site: r.deliverySite,
          scope_summary: r.scopeSummary,
          annex_ready: r.annexReady,
          datasheet_ready: r.datasheetReady,
          warranty_terms: r.warrantyTerms,
          installation_status: r.installationStatus,
          estimated_amount_mmk: r.estimatedAmountMmk,
          notes: r.notes,
        }))
      );
      if (rRes.error) throw new Error(rRes.error.message);
    }

    const uniqueCash = dedupeById(state.cashTransactions);
    if (uniqueCash.length > 0) {
      const ctRes = await client.from('cash_transactions').upsert(
        uniqueCash.map((t) => ({
          id: t.id,
          tx_date: safePgDate(t.txDate),
          direction: t.direction,
          category: t.category,
          amount_mmk: t.amountMmk,
          linked_batch_id: t.linkedBatchId && batchIds.has(t.linkedBatchId) ? t.linkedBatchId : null,
          linked_sale_id: t.linkedSaleId && saleIds.has(t.linkedSaleId) ? t.linkedSaleId : null,
          note: t.note,
          extra_ref: t.extraRef || '',
          created_by: t.createdBy,
        }))
      );
      if (ctRes.error) throw new Error(ctRes.error.message);
    }

    // Failsafe v2 cloud extensions (Company Profile columns, Google Sheet sync config, size_exchanges, activity_logs)
    // Wrapped so core sync still succeeds gracefully if migration SQL hasn't been run yet
    try {
      await client
        .from('app_settings')
        .update({
          company_logo_data_url: state.settings.companyLogoDataUrl || '',
          company_address: state.settings.companyAddress || '',
          company_phone: state.settings.companyPhone || '',
          company_email: state.settings.companyEmail || '',
          company_bank_info: state.settings.companyBankInfo || '',
          invoice_terms: state.settings.invoiceTerms || '',
          quotation_terms: state.settings.quotationTerms || '',
        })
        .eq('id', state.settings.id || 'default');
    } catch {
      // Columns added by migration_v2_full_db.sql
    }
    try {
      const gsPatch: Record<string, unknown> = {
        google_sheet_auto_sync: state.settings.googleSheetAutoSync !== false,
      };
      if (state.settings.googleSheetSyncUrl?.trim()) {
        gsPatch.google_sheet_sync_url = state.settings.googleSheetSyncUrl.trim();
      }
      if (state.settings.googleSheetSyncKey?.trim()) {
        gsPatch.google_sheet_sync_key = state.settings.googleSheetSyncKey.trim();
      }
      if (state.settings.googleSheetLastSyncAt) {
        gsPatch.google_sheet_last_sync_at = state.settings.googleSheetLastSyncAt;
      }
      await client
        .from('app_settings')
        .update(gsPatch)
        .eq('id', state.settings.id || 'default');
    } catch {
      // Google Sheet sync columns added by migration_v2_full_db.sql
    }
    if (state.sizeExchanges && state.sizeExchanges.length > 0) {
      await upsertSizeExchangesToSupabase(state.sizeExchanges, resolvedUrl, resolvedKey);
    }
    if (state.activityLogs && state.activityLogs.length > 0) {
      await upsertActivityLogsToSupabase(
        state.activityLogs.slice(0, 200),
        resolvedUrl,
        resolvedKey
      );
    }

    return {
      ok: true,
      message:
        lang === 'en'
          ? 'All data synced to Supabase Cloud successfully!'
          : 'Data အားလုံးကို Supabase Cloud သို့ Sync ပို့ပြီးပါပြီ!',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? `Supabase sync failed: ${err instanceof Error ? err.message : String(err)}`
          : `Supabase Sync မအောင်မြင်ပါ: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Pull full data from Supabase Cloud into the app
 */
export async function pullStateFromSupabase(
  url: string,
  key: string,
  fallback: AppStateData,
  lang: AppLanguage = 'my'
): Promise<{
  ok: boolean;
  empty?: boolean;
  schemaMissing?: boolean;
  data?: AppStateData;
  message: string;
}> {
  const { resolvedUrl, resolvedKey } = resolveSupabaseConfig(url, key);
  const client = getSupabaseClient(resolvedUrl, resolvedKey);
  if (!client) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? 'Supabase URL / Key is missing.'
          : 'Supabase URL / Key မရှိသေးပါ။',
    };
  }

  try {
    const [
      settingsRes,
      usersRes,
      whRes,
      contactsRes,
      productsRes,
      variantsRes,
      batchesRes,
      batchItemsRes,
      batchCostsRes,
      balancesRes,
      movesRes,
      salesRes,
      saleItemsRes,
      rfqRes,
      cashRes,
    ] = await Promise.all([
      client.from('app_settings').select('*').limit(1),
      client.from('staff_users').select('*'),
      client.from('warehouses').select('*'),
      client.from('contacts').select('*'),
      client.from('products').select('*'),
      client.from('product_variants').select('*').order('sort_order'),
      client.from('batches').select('*').order('order_date', { ascending: false }),
      client.from('batch_items').select('*'),
      client.from('batch_costs').select('*').order('paid_date', { ascending: false }),
      client.from('stock_balances').select('*'),
      client.from('stock_movements').select('*').order('move_date', { ascending: false }),
      client.from('sales').select('*').order('sale_date', { ascending: false }),
      client.from('sale_items').select('*'),
      client.from('rfq_projects').select('*'),
      client.from('cash_transactions').select('*').order('tx_date', { ascending: false }),
    ]);

    if (batchesRes.error) {
      if (isMissingTableError(batchesRes.error)) {
        return {
          ok: false,
          schemaMissing: true,
          message:
            lang === 'en'
              ? 'Tables not found in Supabase. Please run supabase/schema.sql in SQL Editor first.'
              : 'Supabase တွင် Table မရှိသေးပါ။ SQL Editor တွင် schema.sql ကို အရင် Run ပေးပါ။',
        };
      }
      throw new Error(batchesRes.error.message);
    }

    if (!productsRes.data || productsRes.data.length === 0) {
      return {
        ok: false,
        empty: true,
        message:
          lang === 'en'
            ? 'No data in Supabase yet.'
            : 'Supabase တွင် Data မရှိသေးပါ။',
      };
    }

    const sRow = settingsRes.data?.[0];
    const itemsBySale = new Map<string, (typeof fallback.sales)[number]['items']>();
    for (const row of saleItemsRes.data || []) {
      const list = itemsBySale.get(row.sale_id) || [];
      list.push({
        id: row.id,
        saleId: row.sale_id,
        variantId: row.variant_id,
        batchId: row.batch_id || undefined,
        qty: Number(row.qty),
        returnedQty: Number(row.returned_qty || 0),
        sellPriceMmk: Number(row.sell_price_mmk),
        unitCostMmk: Number(row.unit_cost_mmk),
        lineTotalMmk: Number(row.line_total_mmk),
        lineProfitMmk: Number(row.line_profit_mmk),
      });
      itemsBySale.set(row.sale_id, list);
    }

    const [cloudLogs, cloudExchanges] = await Promise.all([
      fetchActivityLogsFromSupabase(resolvedUrl, resolvedKey),
      fetchSizeExchangesFromSupabase(resolvedUrl, resolvedKey),
    ]);
    const mergedLogsMap = new Map<string, ActivityLog>();
    for (const l of cloudLogs || []) mergedLogsMap.set(l.id, l);
    for (const l of fallback.activityLogs || []) {
      if (!mergedLogsMap.has(l.id)) mergedLogsMap.set(l.id, l);
    }
    const mergedActivityLogs = [...mergedLogsMap.values()]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 500);

    const mergedExMap = new Map<string, SizeExchangeRecord>();
    for (const ex of cloudExchanges || []) mergedExMap.set(ex.id, ex);
    for (const ex of fallback.sizeExchanges || []) {
      if (!mergedExMap.has(ex.id)) mergedExMap.set(ex.id, ex);
    }
    const mergedExchanges = [...mergedExMap.values()].sort((a, b) =>
      b.exchangeDate.localeCompare(a.exchangeDate)
    );

    const pulled: AppStateData = {
      settings: sRow
        ? {
            id: sRow.id,
            companyName: sRow.company_name,
            language: (sRow.language === 'en' ? 'en' : fallback.settings.language || 'my'),
            costRoundingMode: sRow.cost_rounding_mode,
            defaultCurrency: 'MMK',
            lowStockThreshold: Number(sRow.low_stock_threshold || 15),
            isStaging: Boolean(sRow.is_staging),
            supabaseUrl: resolvedUrl,
            supabaseAnonKey: resolvedKey,
            googleSheetSyncUrl:
              (sRow.google_sheet_sync_url as string) || fallback.settings.googleSheetSyncUrl || '',
            googleSheetSyncKey:
              (sRow.google_sheet_sync_key as string) || fallback.settings.googleSheetSyncKey || '',
            googleSheetAutoSync:
              sRow.google_sheet_auto_sync !== undefined && sRow.google_sheet_auto_sync !== null
                ? Boolean(sRow.google_sheet_auto_sync)
                : fallback.settings.googleSheetAutoSync !== false,
            googleSheetLastSyncAt:
              (sRow.google_sheet_last_sync_at as string) || fallback.settings.googleSheetLastSyncAt,
            companyLogoDataUrl:
              (sRow.company_logo_data_url as string) || fallback.settings.companyLogoDataUrl,
            companyAddress:
              (sRow.company_address as string) || fallback.settings.companyAddress,
            companyPhone:
              (sRow.company_phone as string) || fallback.settings.companyPhone,
            companyEmail:
              (sRow.company_email as string) || fallback.settings.companyEmail,
            companyBankInfo:
              (sRow.company_bank_info as string) || fallback.settings.companyBankInfo,
            invoiceTerms:
              (sRow.invoice_terms as string) || fallback.settings.invoiceTerms,
            quotationTerms:
              (sRow.quotation_terms as string) || fallback.settings.quotationTerms,
          }
        : { ...fallback.settings, supabaseUrl: resolvedUrl, supabaseAnonKey: resolvedKey },
      activityLogs: mergedActivityLogs,
      sizeExchanges: mergedExchanges,
      staffUsers: (usersRes.data || []).map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phone || '',
        role: u.role,
        pinCode: u.pin_code || '1234',
        canViewCostProfit: Boolean(u.can_view_cost_profit),
        active: Boolean(u.active),
      })),
      warehouses: (whRes.data || []).map((w) => ({
        id: w.id,
        name: w.name,
        code: w.code,
        address: w.address || '',
        isDefault: Boolean(w.is_default),
        active: Boolean(w.active),
      })),
      contacts: (contactsRes.data || []).map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone || '',
        contactType: c.contact_type,
        channel: c.channel || 'wholesale',
        address: c.address || '',
        defaultCreditDays: Number(c.default_credit_days || 0),
        notes: c.notes || '',
        active: Boolean(c.active),
      })),
      products: (productsRes.data || []).map((p) => ({
        id: p.id,
        skuCode: p.sku_code,
        name: p.name,
        category: p.category,
        unit: p.unit,
        hasSizes: Boolean(p.has_sizes),
        defaultSellPrice: Number(p.default_sell_price),
        imageUrl: p.image_url || '',
        active: Boolean(p.active),
      })),
      variants: (variantsRes.data || []).map((v) => ({
        id: v.id,
        productId: v.product_id,
        sizeLabel: v.size_label,
        barcode: v.barcode || '',
        sortOrder: Number(v.sort_order || 0),
      })),
      batches: (batchesRes.data || []).map((b) => ({
        id: b.id,
        batchCode: b.batch_code,
        roundLabel: b.round_label || '',
        productId: b.product_id,
        supplierId: b.supplier_id || undefined,
        orderDate: b.order_date || '',
        arrivalDate: b.arrival_date || undefined,
        status: b.status,
        splitMethod: b.split_method || 'by_quantity',
        totalOrderedQty: Number(b.total_ordered_qty || 0),
        totalReceivedQty: Number(b.total_received_qty || 0),
        notes: b.notes || '',
      })),
      batchItems: (batchItemsRes.data || []).map((i) => ({
        id: i.id,
        batchId: i.batch_id,
        variantId: i.variant_id,
        warehouseId: i.warehouse_id || undefined,
        orderedQty: Number(i.ordered_qty || 0),
        receivedQty: Number(i.received_qty || 0),
        baseUnitPriceOriginal: Number(i.base_unit_price_original || 0),
        originalCurrency: i.original_currency || 'CNY',
        appliedRate: Number(i.applied_rate || 1),
      })),
      batchCosts: (batchCostsRes.data || []).map((c) => ({
        id: c.id,
        batchId: c.batch_id,
        costGroup: c.cost_group,
        label: c.label,
        paidDate: c.paid_date,
        originalCurrency: c.original_currency || 'MMK',
        originalAmount: Number(c.original_amount || 0),
        fxRateUsed: Number(c.fx_rate_used || 1),
        amountMmk: Number(c.amount_mmk || 0),
        note: c.note || '',
      })),
      stockBalances: (balancesRes.data || []).map((s) => ({
        id: s.id,
        variantId: s.variant_id,
        batchId: s.batch_id,
        warehouseId: s.warehouse_id,
        qtyOnHand: Number(s.qty_on_hand || 0),
      })),
      stockMovements: (movesRes.data || []).map((m) => ({
        id: m.id,
        moveDate: m.move_date,
        moveType: m.move_type,
        variantId: m.variant_id,
        batchId: m.batch_id || undefined,
        fromWarehouseId: m.from_warehouse_id || undefined,
        toWarehouseId: m.to_warehouse_id || undefined,
        qty: Number(m.qty || 0),
        refNo: m.ref_no || '',
        note: m.note || '',
        createdBy: m.created_by || 'Owner',
      })),
      sales: (salesRes.data || []).map((s) => ({
        id: s.id,
        invoiceNo: s.invoice_no,
        docType: s.doc_type,
        status: s.status,
        saleDate: s.sale_date,
        customerId: s.customer_id || undefined,
        customerName: s.customer_name,
        warehouseId: s.warehouse_id || undefined,
        batchId: s.batch_id || undefined,
        totalQty: Number(s.total_qty || 0),
        unitSellPriceMmk: Number(s.unit_sell_price_mmk || 0),
        totalSaleMmk: Number(s.total_sale_mmk || 0),
        totalCostMmk: Number(s.total_cost_mmk || 0),
        cashbackMmk: Number(s.cashback_mmk || 0),
        grossProfitMmk: Number(s.gross_profit_mmk || 0),
        paidMmk: Number(s.paid_mmk || 0),
        unpaidMmk: Number(s.unpaid_mmk || 0),
        creditDueDate: s.credit_due_date || undefined,
        deliverySite: s.delivery_site || '',
        notes: s.notes || '',
        createdBy: s.created_by || 'Owner',
        items: itemsBySale.get(s.id) || [],
      })),
      rfqProjects: (rfqRes.data || []).map((r) => ({
        id: r.id,
        rfqRef: r.rfq_ref,
        quoteNo: r.quote_no,
        customerId: r.customer_id || undefined,
        customerName: r.customer_name,
        revisionNo: Number(r.revision_no || 1),
        deadline: r.deadline || '',
        deliverySite: r.delivery_site || '',
        scopeSummary: r.scope_summary || '',
        annexReady: Boolean(r.annex_ready),
        datasheetReady: Boolean(r.datasheet_ready),
        warrantyTerms: r.warranty_terms || '',
        installationStatus: r.installation_status,
        estimatedAmountMmk: Number(r.estimated_amount_mmk || 0),
        notes: r.notes || '',
      })),
      cashTransactions: (cashRes.data || []).map((t) => ({
        id: t.id,
        txDate: t.tx_date,
        direction: t.direction,
        category: t.category,
        amountMmk: Number(t.amount_mmk || 0),
        linkedBatchId: t.linked_batch_id || undefined,
        linkedSaleId: t.linked_sale_id || undefined,
        note: t.note || '',
        extraRef: t.extra_ref || '',
        createdBy: t.created_by || 'Owner',
      })),
    };

    return {
      ok: true,
      data: pulled,
      message:
        lang === 'en'
          ? 'Latest data pulled from Supabase Cloud!'
          : 'Supabase Cloud မှ နောက်ဆုံး Data ဆွဲယူပြီးပါပြီ!',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? `Pull error: ${err instanceof Error ? err.message : String(err)}`
          : `Data ဆွဲယူရာတွင် Error ဖြစ်နေသည်: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
