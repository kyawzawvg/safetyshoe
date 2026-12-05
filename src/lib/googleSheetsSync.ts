import {
  AppLanguage,
  AppStateData,
  Batch,
  BatchCost,
  BatchItem,
  CashCategory,
  CashTransaction,
  Contact,
  ContactChannel,
  CostRoundingMode,
  Sale,
  SaleDocType,
  SaleItem,
  SizeExchangeRecord,
  StockBalance,
} from '../types';

export const DEFAULT_GSHEET_SYNC_URL =
  (import.meta.env.VITE_GSHEET_SYNC_URL || '').trim();
export const DEFAULT_GSHEET_SYNC_KEY =
  (import.meta.env.VITE_GSHEET_SYNC_KEY || '').trim();

export const VANGUARD_MASTER_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1crrb-AwMtzUwQFIs1htBuNilbKNrRMO13HDSPX_RBEs/edit';

const QUEUE_STORAGE_KEY = 'vanguard_gsheet_queue_v1';
const SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'];

export type GSheetSyncStatus = 'unconfigured' | 'connected' | 'syncing' | 'pending' | 'error';

export interface SheetStockRow {
  size: string;
  dagon: number;
  ahlone: number;
}

export interface SheetBatchPayload {
  id: string;
  roundLabel: string;
  batchCode: string;
  orderDate: string;
  arrivalDate: string;
  status: string;
  totalPairs?: number;
  deposit30: number;
  balance70: number;
  chinaDelivery: number;
  borderToMdy: number;
  mdyToYgn: number;
  toWarehouse: number;
  otherExtra: number;
  sizes: number[];
  soldPlusLost?: number;
  operatingExpense: number;
  notes: string;
}

export interface SheetSalePayload {
  id: string;
  date: string;
  invoiceNo: string;
  batch: string;
  customerName: string;
  phone: string;
  type: 'Sale' | 'Sample' | 'Gift' | 'Lost';
  warehouse: string;
  sizes: number[];
  totalQty?: number;
  sellRate: number;
  totalSale?: number;
  unitCost?: number;
  totalCost?: number;
  cashback: number;
  grossProfit?: number;
  paid: number;
  unpaid?: number;
  creditDueDate?: string;
  paymentStatus?: string;
  notes: string;
}

export interface SheetCashPayload {
  id: string;
  date: string;
  direction?: 'in' | 'out';
  category: string;
  description: string;
  cashIn: number;
  cashOut: number;
  ref: string;
  notes: string;
}

export interface SheetCustomerPayload {
  id: string;
  name: string;
  phone: string;
  channel: string;
  notes: string;
}

export interface SheetExchangePayload {
  id: string;
  date: string;
  invoiceNo: string;
  customerName: string;
  fromSize: string;
  fromBatch: string;
  toSize: string;
  toBatch: string;
  warehouse: string;
  qty: number;
  condition: 'good' | 'damaged';
  handledBy: string;
  note: string;
}

export interface GoogleSheetSnapshot {
  ok: boolean;
  error?: string;
  updatedAt: string;
  settings: {
    roundingMode: string;
    lowStockThreshold: number;
  };
  stock: SheetStockRow[];
  batches: SheetBatchPayload[];
  customers: SheetCustomerPayload[];
  sales: SheetSalePayload[];
  cashbook: SheetCashPayload[];
  exchanges?: SheetExchangePayload[];
}

export type GoogleSheetOp =
  | { action: 'update_settings'; data: { roundingMode: string; lowStockThreshold: number } }
  | { action: 'update_stock'; data: SheetStockRow[] }
  | { action: 'upsert_batch'; data: SheetBatchPayload }
  | { action: 'upsert_exchange'; data: SheetExchangePayload }
  | { action: 'upsert_sale'; data: SheetSalePayload }
  | { action: 'void_sale'; data: { invoiceNo: string } }
  | { action: 'upsert_cash'; data: SheetCashPayload }
  | { action: 'upsert_customer'; data: SheetCustomerPayload };

// =========================================================================
// QUEUE PERSISTENCE (Offline-safe for Android APK & Web)
// =========================================================================
export function loadQueuedOps(): GoogleSheetOp[] {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQueuedOps(ops: GoogleSheetOp[]): void {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(ops));
  } catch {
    // Ignore storage quota errors
  }
}

export function isGoogleSheetConfigured(url?: string, key?: string): boolean {
  const u = (url || '').trim();
  const k = (key || '').trim();
  return u.startsWith('https://') && k.length >= 4;
}

// =========================================================================
// CATEGORY & CHANNEL MAPPINGS (Bidirectional App <-> Google Sheet)
// =========================================================================
export function appCashCatToSheet(cat: CashCategory, direction: 'in' | 'out'): string {
  switch (cat) {
    case 'sale_payment':
      return 'Sale Payment';
    case 'purchase_payment':
      return 'Purchase (30%/70%)';
    case 'shipping_cost':
      return 'Shipping & Cargo';
    case 'cashback':
      return 'Cashback / Commission';
    case 'car_gas_worker':
      return 'Car Gas & Transport';
    case 'marketing_fb':
      return 'FB Boost & Marketing';
    case 'salary_rent':
      return 'Salary & Bonus';
    case 'packaging_office':
      return 'Packaging & Office';
    case 'capital_transfer':
      return direction === 'in' ? 'Capital Injection' : 'Internal Transfer (S4D)';
    case 'profit_share':
      return 'Profit Share';
    default:
      return 'Other Expense';
  }
}

export function sheetCashCatToApp(sheetCat: string): CashCategory {
  const low = (sheetCat || '').toLowerCase();
  if (low.includes('sale')) return 'sale_payment';
  if (low.includes('purchase') || low.includes('30%') || low.includes('70%')) return 'purchase_payment';
  if (low.includes('shipping') || low.includes('cargo')) return 'shipping_cost';
  if (low.includes('cashback') || low.includes('commission')) return 'cashback';
  if (low.includes('car') || low.includes('gas') || low.includes('worker') || low.includes('warehouse')) return 'car_gas_worker';
  if (low.includes('boost') || low.includes('marketing') || low.includes('fb')) return 'marketing_fb';
  if (low.includes('salary') || low.includes('bonus') || low.includes('rent')) return 'salary_rent';
  if (low.includes('pack') || low.includes('office') || low.includes('box')) return 'packaging_office';
  if (low.includes('capital') || low.includes('transfer') || low.includes('s4d') || low.includes('loan')) return 'capital_transfer';
  if (low.includes('profit') || low.includes('share')) return 'profit_share';
  return 'other';
}

function appChannelToSheet(ch: ContactChannel): string {
  if (ch === 'wholesale') return 'Wholesale';
  if (ch === 'retail' || ch === 'facebook') return 'Retail / FB';
  return 'Corporate';
}

function sheetChannelToApp(ch: string): ContactChannel {
  const low = (ch || '').toLowerCase();
  if (low.includes('wholesale')) return 'wholesale';
  if (low.includes('fb') || low.includes('facebook')) return 'facebook';
  if (low.includes('retail')) return 'retail';
  return 'corporate_rfq';
}

function appRoundingToSheet(mode: CostRoundingMode): string {
  return mode === 'round_up_100' ? 'Round Up 100' : 'Exact';
}

function sheetRoundingToApp(val: string, fallback: CostRoundingMode): CostRoundingMode {
  const low = (val || '').toLowerCase();
  if (low.includes('exact')) return fallback === 'exact_int' ? 'exact_int' : 'exact_2';
  return 'round_up_100';
}

// =========================================================================
// BUILD PAYLOADS: App State -> Google Sheet Ops
// =========================================================================
export function buildSheetSettingsOp(
  roundingMode: CostRoundingMode,
  lowStockThreshold: number
): GoogleSheetOp {
  return {
    action: 'update_settings',
    data: {
      roundingMode: appRoundingToSheet(roundingMode),
      lowStockThreshold,
    },
  };
}

export function buildSheetStockRows(state: AppStateData): SheetStockRow[] {
  const dagonWh =
    state.warehouses.find((w) => w.id === 'wh_dsk' || /dagon/i.test(w.name))?.id || 'wh_dsk';
  const ahloneWh =
    state.warehouses.find((w) => w.id === 'wh_ahlone' || /ahlone/i.test(w.name))?.id || 'wh_ahlone';

  return SIZES.map((sz) => {
    const varIds = new Set(
      state.variants
        .filter((v) => v.productId === 'prod_vanguard' && v.sizeLabel === sz)
        .map((v) => v.id)
    );
    varIds.add(`var_vgd_${sz}`);

    let dagon = 0;
    let ahlone = 0;
    for (const sb of state.stockBalances) {
      if (!varIds.has(sb.variantId)) continue;
      if (sb.warehouseId === dagonWh) dagon += sb.qtyOnHand;
      else if (sb.warehouseId === ahloneWh) ahlone += sb.qtyOnHand;
    }
    return { size: sz, dagon, ahlone };
  });
}

export function buildSheetBatchPayload(
  batch: Batch,
  batchItems: BatchItem[],
  batchCosts: BatchCost[]
): SheetBatchPayload {
  const items = batchItems.filter((i) => i.batchId === batch.id);
  const costs = batchCosts.filter((c) => c.batchId === batch.id);

  const sizes = SIZES.map((sz) => {
    const matched = items.find((i) => i.variantId === `var_vgd_${sz}` || i.variantId.endsWith(`_${sz}`));
    return matched ? matched.orderedQty : 0;
  });

  let deposit30 = 0;
  let balance70 = 0;
  let chinaDelivery = 0;
  let borderToMdy = 0;
  let mdyToYgn = 0;
  let toWarehouse = 0;
  let otherExtra = 0;

  for (const c of costs) {
    switch (c.costGroup) {
      case 'deposit_30':
        deposit30 += c.amountMmk;
        break;
      case 'balance_70':
      case 'purchase_full':
        balance70 += c.amountMmk;
        break;
      case 'china_delivery':
        chinaDelivery += c.amountMmk;
        break;
      case 'border_to_mdy':
        borderToMdy += c.amountMmk;
        break;
      case 'mdy_to_ygn':
        mdyToYgn += c.amountMmk;
        break;
      case 'to_warehouse':
        toWarehouse += c.amountMmk;
        break;
      default:
        otherExtra += c.amountMmk;
        break;
    }
  }

  return {
    id: batch.id,
    roundLabel: batch.roundLabel,
    batchCode: batch.batchCode,
    orderDate: batch.orderDate || '',
    arrivalDate: batch.arrivalDate || '',
    status: batch.status === 'ordered' ? 'Ordered' : 'Arrived',
    deposit30,
    balance70,
    chinaDelivery,
    borderToMdy,
    mdyToYgn,
    toWarehouse,
    otherExtra,
    sizes,
    operatingExpense: batch.periodExpenseMmk || 0,
    notes: batch.notes || '',
  };
}

export function buildSheetSalePayload(
  sale: Sale,
  state: AppStateData
): SheetSalePayload {
  return buildSheetSalePayloads(sale, state)[0];
}

// Splits a mixed-batch voucher into 1 Google Sheet payload per distinct batch (same Invoice No!)
export function buildSheetSalePayloads(
  sale: Sale,
  state: AppStateData
): SheetSalePayload[] {
  const wh = state.warehouses.find((w) => w.id === sale.warehouseId);
  const contact =
    state.contacts.find((c) => c.id === sale.customerId) ||
    state.contacts.find((c) => c.name.toLowerCase() === sale.customerName.toLowerCase());

  const typeMap: Record<SaleDocType, 'Sale' | 'Sample' | 'Gift'> = {
    sale: 'Sale',
    quotation: 'Sale',
    sample: 'Sample',
    gift: 'Gift',
  };

  const noteParts = [sale.notes || ''];
  if (sale.creditDueDate && !sale.notes?.includes(sale.creditDueDate)) {
    noteParts.push(`Due: ${sale.creditDueDate}`);
  }
  if (sale.deliverySite && !sale.notes?.includes(sale.deliverySite)) {
    noteParts.push(`Site: ${sale.deliverySite}`);
  }
  const baseNote = noteParts.filter(Boolean).join(' | ');

  // Group items by batchId
  const byBatch = new Map<string, SaleItem[]>();
  for (const item of sale.items) {
    const bId = item.batchId || sale.batchId || 'bat_8';
    const arr = byBatch.get(bId) || [];
    arr.push(item);
    byBatch.set(bId, arr);
  }
  if (byBatch.size === 0) {
    byBatch.set(sale.batchId || 'bat_8', []);
  }

  const totalNetQty = sale.items.reduce((sum, i) => sum + Math.max(0, i.qty - i.returnedQty), 0) || 1;
  const payloads: SheetSalePayload[] = [];
  let idx = 0;

  for (const [bId, bItems] of byBatch.entries()) {
    const batch = state.batches.find((b) => b.id === bId);
    const sizes = SIZES.map((sz) => {
      const matched = bItems.filter((i) => {
        const v = state.variants.find((vr) => vr.id === i.variantId);
        return (v && v.sizeLabel === sz) || i.variantId === `var_vgd_${sz}`;
      });
      return matched.reduce((sum, i) => sum + Math.max(0, i.qty - i.returnedQty), 0);
    });
    const batchQty = sizes.reduce((a, b) => a + b, 0);
    const ratio = byBatch.size === 1 ? 1 : batchQty / totalNetQty;

    payloads.push({
      id: byBatch.size === 1 ? sale.id : `${sale.id}_${bId}`,
      date: sale.saleDate || '',
      invoiceNo: sale.invoiceNo || '',
      batch: batch?.roundLabel || '8th Batch',
      customerName: sale.customerName,
      phone: contact?.phone || '',
      type: typeMap[sale.docType] || 'Sale',
      warehouse: wh?.name || 'Dagon Sait Kan',
      sizes,
      sellRate: sale.unitSellPriceMmk || 0,
      cashback: Math.round((sale.cashbackMmk || 0) * ratio),
      paid: Math.round((sale.paidMmk || 0) * ratio),
      creditDueDate: sale.creditDueDate || '',
      notes: idx === 0 ? baseNote : `Mixed voucher #${sale.invoiceNo}${baseNote ? ' | ' + baseNote : ''}`,
    });
    idx++;
  }

  return payloads;
}

export function buildSheetCashPayload(tx: CashTransaction): SheetCashPayload {
  return {
    id: tx.id,
    date: tx.txDate || '',
    category: appCashCatToSheet(tx.category, tx.direction),
    description: tx.note || '',
    cashIn: tx.direction === 'in' ? tx.amountMmk : 0,
    cashOut: tx.direction === 'out' ? tx.amountMmk : 0,
    ref: tx.extraRef || '',
    notes: '',
  };
}

export function buildSheetCustomerPayload(contact: Contact): SheetCustomerPayload {
  return {
    id: contact.id,
    name: contact.name,
    phone: contact.phone || '',
    channel: appChannelToSheet(contact.channel),
    notes: contact.notes || '',
  };
}

// =========================================================================
// APPLY SNAPSHOT: Google Sheet -> App State (Lossless 2-Way Pull!)
// =========================================================================
export function applySheetSnapshotToState(
  snap: GoogleSheetSnapshot,
  prev: AppStateData
): AppStateData {
  // 1. Settings
  const nextRounding = sheetRoundingToApp(
    snap.settings?.roundingMode,
    prev.settings.costRoundingMode
  );
  const nextSettings = {
    ...prev.settings,
    costRoundingMode: nextRounding,
    lowStockThreshold: snap.settings?.lowStockThreshold || prev.settings.lowStockThreshold,
    isStaging: false,
    googleSheetLastSyncAt: snap.updatedAt || new Date().toISOString(),
  };

  // 2. Batches, BatchItems, BatchCosts
  const nextBatches: Batch[] = [];
  const nextBatchItems: BatchItem[] = [];
  const nextBatchCosts: BatchCost[] = [];
  const batchByRound = new Map<string, Batch>();

  for (const sb of snap.batches || []) {
    const totalOrdered = (sb.sizes || []).reduce((s, n) => s + (Number(n) || 0), 0) || sb.totalPairs || 0;
    const isOrdered = /ordered|transit|planned/i.test(sb.status || '');
    const soldCount = sb.soldPlusLost || 0;
    const status: Batch['status'] = isOrdered
      ? 'ordered'
      : totalOrdered > 0 && soldCount >= totalOrdered
      ? 'sold_out'
      : 'arrived';

    const batch: Batch = {
      id: sb.id,
      batchCode: sb.batchCode || sb.roundLabel,
      roundLabel: sb.roundLabel,
      productId: 'prod_vanguard',
      supplierId: 'sup_vanguard',
      orderDate: sb.orderDate || '',
      arrivalDate: sb.arrivalDate || undefined,
      status,
      splitMethod: 'by_quantity',
      totalOrderedQty: totalOrdered,
      totalReceivedQty: isOrdered ? 0 : totalOrdered,
      periodExpenseMmk: sb.operatingExpense || 0,
      notes: sb.notes || '',
    };
    nextBatches.push(batch);
    batchByRound.set(sb.roundLabel.toLowerCase(), batch);

    SIZES.forEach((sz, idx) => {
      const q = Number(sb.sizes?.[idx] || 0);
      if (q > 0) {
        nextBatchItems.push({
          id: `bi_${sb.id}_${sz}`,
          batchId: sb.id,
          variantId: `var_vgd_${sz}`,
          warehouseId: 'wh_dsk',
          orderedQty: q,
          receivedQty: isOrdered ? 0 : q,
          baseUnitPriceOriginal: 100,
          originalCurrency: 'CNY',
          appliedRate: 625,
        });
      }
    });

    const costDefs: Array<{ key: string; group: BatchCost['costGroup']; label: string; amt: number }> = [
      { key: 'dep30', group: 'deposit_30', label: '30% Deposit', amt: sb.deposit30 || 0 },
      { key: 'bal70', group: 'balance_70', label: '70% Balance', amt: sb.balance70 || 0 },
      { key: 'china', group: 'china_delivery', label: 'China Delivery', amt: sb.chinaDelivery || 0 },
      { key: 'border', group: 'border_to_mdy', label: 'Border -> MDY/MWD', amt: sb.borderToMdy || 0 },
      { key: 'mdyygn', group: 'mdy_to_ygn', label: 'MDY/MWD -> YGN', amt: sb.mdyToYgn || 0 },
      { key: 'wh', group: 'to_warehouse', label: 'To Warehouse & Workers', amt: sb.toWarehouse || 0 },
      { key: 'other', group: 'other_extra', label: 'Other Extra Cost', amt: sb.otherExtra || 0 },
    ];
    for (const cd of costDefs) {
      if (cd.amt > 0) {
        nextBatchCosts.push({
          id: `bc_${sb.id}_${cd.key}`,
          batchId: sb.id,
          costGroup: cd.group,
          label: cd.label,
          paidDate: sb.orderDate || sb.arrivalDate || '',
          originalCurrency: 'MMK',
          originalAmount: cd.amt,
          fxRateUsed: 1,
          amountMmk: cd.amt,
          note: '',
        });
      }
    }
  }

  // 3. Contacts (preserve suppliers from prev + merge all Google Sheet customers)
  const existingSuppliers = prev.contacts.filter((c) => c.contactType === 'supplier');
  const nextContacts: Contact[] = [...existingSuppliers];
  const contactByName = new Map<string, Contact>();
  for (const sc of snap.customers || []) {
    const contact: Contact = {
      id: sc.id,
      name: sc.name,
      phone: sc.phone || '',
      contactType: 'customer',
      channel: sheetChannelToApp(sc.channel),
      address: 'Yangon',
      defaultCreditDays: sc.channel.toLowerCase().includes('wholesale') ? 7 : 0,
      notes: sc.notes || '',
      active: true,
    };
    nextContacts.push(contact);
    contactByName.set(sc.name.toLowerCase(), contact);
  }

  // 4. Sales (preserve local draft quotations + load all non-Lost rows from Google Sheet)
  const localQuotations = prev.sales.filter((s) => s.docType === 'quotation');
  const sheetSales: Sale[] = [];
  const dagonWh =
    prev.warehouses.find((w) => w.id === 'wh_dsk' || /dagon/i.test(w.name))?.id || 'wh_dsk';
  const ahloneWh =
    prev.warehouses.find((w) => w.id === 'wh_ahlone' || /ahlone/i.test(w.name))?.id || 'wh_ahlone';

  for (const ss of snap.sales || []) {
    if ((ss.type || '').toLowerCase() === 'lost') continue;
    const matchedBatch = batchByRound.get((ss.batch || '').toLowerCase());
    const matchedCustomer = contactByName.get((ss.customerName || '').toLowerCase());
    const whId = /ahlone/i.test(ss.warehouse || '') ? ahloneWh : dagonWh;

    const docType: SaleDocType =
      ss.type === 'Sample' ? 'sample' : ss.type === 'Gift' ? 'gift' : 'sale';

    const items: SaleItem[] = [];
    SIZES.forEach((sz, idx) => {
      const q = Number(ss.sizes?.[idx] || 0);
      if (q > 0) {
        const lineTotal = q * (ss.sellRate || 0);
        const lineCost = q * (ss.unitCost || 0);
        items.push({
          id: `si_${ss.id}_${sz}`,
          saleId: ss.id,
          variantId: `var_vgd_${sz}`,
          batchId: matchedBatch?.id || 'bat_8',
          qty: q,
          returnedQty: 0,
          sellPriceMmk: ss.sellRate || 0,
          unitCostMmk: ss.unitCost || 0,
          lineTotalMmk: lineTotal,
          lineProfitMmk: lineTotal - lineCost,
        });
      }
    });

    const totalQty = ss.totalQty ?? items.reduce((sum, i) => sum + i.qty, 0);
    const totalSaleMmk = ss.totalSale ?? totalQty * (ss.sellRate || 0);
    const totalCostMmk = ss.totalCost ?? totalQty * (ss.unitCost || 0);
    const cashbackMmk = ss.cashback || 0;
    const grossProfitMmk = ss.grossProfit ?? (totalSaleMmk - totalCostMmk - cashbackMmk);
    const paidMmk = ss.paid || 0;
    const unpaidMmk = ss.unpaid ?? Math.max(0, totalSaleMmk - paidMmk);

    const saleObj: Sale = {
      id: ss.id,
      invoiceNo: ss.invoiceNo || ss.id,
      docType,
      status: 'completed',
      saleDate: ss.date || '',
      customerId: matchedCustomer?.id,
      customerName: ss.customerName || 'Customer',
      warehouseId: whId,
      batchId: matchedBatch?.id || 'bat_8',
      totalQty,
      unitSellPriceMmk: ss.sellRate || 0,
      totalSaleMmk,
      totalCostMmk,
      cashbackMmk,
      grossProfitMmk,
      paidMmk,
      unpaidMmk,
      creditDueDate: ss.creditDueDate || undefined,
      notes: ss.notes || '',
      createdBy: 'Google Sheet Sync',
      items,
    };

    // Merge mixed-batch rows that share the same numeric Invoice No across different batches
    const mergeTarget =
      ss.invoiceNo && /^\d+$/.test(ss.invoiceNo)
        ? sheetSales.find(
            (ex) =>
              ex.invoiceNo === ss.invoiceNo &&
              ex.batchId !== saleObj.batchId &&
              ex.customerName.toLowerCase() === saleObj.customerName.toLowerCase()
          )
        : undefined;

    if (mergeTarget) {
      mergeTarget.items = [
        ...mergeTarget.items,
        ...saleObj.items.map((it) => ({ ...it, saleId: mergeTarget.id })),
      ];
      mergeTarget.totalQty += saleObj.totalQty;
      mergeTarget.totalSaleMmk += saleObj.totalSaleMmk;
      mergeTarget.totalCostMmk += saleObj.totalCostMmk;
      mergeTarget.cashbackMmk += saleObj.cashbackMmk;
      mergeTarget.grossProfitMmk += saleObj.grossProfitMmk;
      mergeTarget.paidMmk += saleObj.paidMmk;
      mergeTarget.unpaidMmk += saleObj.unpaidMmk;
    } else {
      sheetSales.push(saleObj);
    }
  }
  // Newest sales at top (reverse sheet order which is chronological)
  sheetSales.reverse();
  const nextSales = [...localQuotations, ...sheetSales];

  // 5. Cashbook (reverse chronological so newest transactions show first)
  const nextCash: CashTransaction[] = (snap.cashbook || [])
    .map((sc) => ({
      id: sc.id,
      txDate: sc.date || '',
      direction: (sc.cashIn > 0 ? 'in' : 'out') as 'in' | 'out',
      category: sheetCashCatToApp(sc.category),
      amountMmk: sc.cashIn > 0 ? sc.cashIn : sc.cashOut,
      note: sc.description || sc.category,
      extraRef: [sc.ref, sc.notes].filter(Boolean).join(' | ') || undefined,
      createdBy: 'Google Sheet Sync',
    }))
    .reverse();

  // 6. Stock Balances (sync exact Dagon Sait Kan & Ahlone totals per size 36..45)
  const arrivedBatches = nextBatches.filter((b) => b.status === 'arrived');
  const activeBatchId = arrivedBatches[arrivedBatches.length - 1]?.id || nextBatches[nextBatches.length - 1]?.id || 'bat_8';

  const nextBalances: StockBalance[] = [...prev.stockBalances];
  const syncWhSize = (whId: string, size: string, targetQty: number) => {
    const varId = `var_vgd_${size}`;
    const matching = nextBalances.filter(
      (b) => b.warehouseId === whId && b.variantId === varId
    );
    const currentSum = matching.reduce((sum, b) => sum + b.qtyOnHand, 0);
    if (currentSum === targetQty) return; // Already exact match; preserve batch distribution

    // Replace with clean target qty on active arrived batch
    for (let i = nextBalances.length - 1; i >= 0; i--) {
      if (nextBalances[i].warehouseId === whId && nextBalances[i].variantId === varId) {
        nextBalances.splice(i, 1);
      }
    }
    if (targetQty > 0) {
      nextBalances.push({
        id: `sb_${whId}_${size}_${activeBatchId}`,
        variantId: varId,
        batchId: activeBatchId,
        warehouseId: whId,
        qtyOnHand: targetQty,
      });
    }
  };

  for (const row of snap.stock || []) {
    syncWhSize(dagonWh, String(row.size), Number(row.dagon) || 0);
    syncWhSize(ahloneWh, String(row.size), Number(row.ahlone) || 0);
  }

  // Merge Exchange Log from Google Sheet (original VANGUARD columns stay untouched)
  const pulledExchanges: SizeExchangeRecord[] = (snap.exchanges || []).map((ex) => {
    const matchedSale = nextSales.find(
      (s) => s.invoiceNo.toLowerCase() === String(ex.invoiceNo || '').toLowerCase()
    );
    const fromB =
      batchByRound.get(String(ex.fromBatch || '').toLowerCase()) ||
      nextBatches.find((b) => b.roundLabel.toLowerCase() === String(ex.fromBatch || '').toLowerCase());
    const toB =
      batchByRound.get(String(ex.toBatch || ex.fromBatch || '').toLowerCase()) ||
      nextBatches.find(
        (b) => b.roundLabel.toLowerCase() === String(ex.toBatch || ex.fromBatch || '').toLowerCase()
      );
    const whObj =
      prev.warehouses.find((w) => w.name.toLowerCase() === String(ex.warehouse || '').toLowerCase()) ||
      prev.warehouses[0];
    return {
      id: ex.id,
      saleId: matchedSale?.id || `sale_inv_${ex.invoiceNo}`,
      invoiceNo: ex.invoiceNo,
      customerName: ex.customerName || matchedSale?.customerName || '',
      exchangeDate: ex.date || new Date().toISOString().slice(0, 10),
      fromVariantId: `var_vg_${ex.fromSize}`,
      fromSize: String(ex.fromSize),
      fromBatchId: fromB?.id || 'bat_8',
      fromBatchLabel: fromB?.roundLabel || ex.fromBatch || '7th Batch',
      toVariantId: `var_vg_${ex.toSize}`,
      toSize: String(ex.toSize),
      toBatchId: toB?.id || fromB?.id || 'bat_8',
      toBatchLabel: toB?.roundLabel || ex.toBatch || ex.fromBatch || '7th Batch',
      warehouseId: whObj?.id || dagonWh,
      warehouseName: whObj?.name || ex.warehouse || 'Dagon Sait Kan',
      qty: Math.max(1, Number(ex.qty) || 1),
      condition: ex.condition === 'damaged' ? 'damaged' : 'good',
      handledBy: ex.handledBy || 'Staff',
      note: ex.note || '',
    };
  });

  // Apply net In/Out stock deltas from Exchange Log on top of VANGUARD stock snapshot
  const adjustPullBalance = (whId: string, varId: string, batchId: string, delta: number) => {
    if (delta === 0) return;
    const idx = nextBalances.findIndex(
      (b) => b.warehouseId === whId && b.variantId === varId && b.batchId === batchId
    );
    if (idx >= 0) {
      nextBalances[idx] = { ...nextBalances[idx], qtyOnHand: Math.max(0, nextBalances[idx].qtyOnHand + delta) };
    } else if (delta > 0) {
      nextBalances.push({
        id: `sb_${whId}_${varId}_${batchId}`,
        variantId: varId,
        batchId,
        warehouseId: whId,
        qtyOnHand: delta,
      });
    } else {
      const altIdx = nextBalances.findIndex(
        (b) => b.warehouseId === whId && b.variantId === varId && b.qtyOnHand > 0
      );
      if (altIdx >= 0) {
        nextBalances[altIdx] = {
          ...nextBalances[altIdx],
          qtyOnHand: Math.max(0, nextBalances[altIdx].qtyOnHand + delta),
        };
      }
    }
  };
  for (const ex of pulledExchanges) {
    if (ex.condition === 'good') {
      adjustPullBalance(ex.warehouseId, ex.fromVariantId, ex.fromBatchId, ex.qty);
    }
    adjustPullBalance(ex.warehouseId, ex.toVariantId, ex.toBatchId, -ex.qty);
  }

  return {
    ...prev,
    settings: nextSettings,
    batches: nextBatches.length > 0 ? nextBatches : prev.batches,
    batchItems: nextBatchItems.length > 0 ? nextBatchItems : prev.batchItems,
    batchCosts: nextBatchCosts.length > 0 ? nextBatchCosts : prev.batchCosts,
    contacts: nextContacts.length > 0 ? nextContacts : prev.contacts,
    sales: nextSales,
    sizeExchanges: pulledExchanges.length > 0 ? pulledExchanges : prev.sizeExchanges || [],
    cashTransactions: nextCash.length > 0 ? nextCash : prev.cashTransactions,
    stockBalances: nextBalances,
  };
}

// =========================================================================
// HTTP CLIENT FOR APPS SCRIPT WEB APP BRIDGE (Zero-CORS preflight!)
// =========================================================================
export async function testGoogleSheetConnection(
  url: string,
  key: string,
  lang: AppLanguage = 'my'
): Promise<{ ok: boolean; message: string; title?: string }> {
  if (!isGoogleSheetConfigured(url, key)) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? 'Please enter both Google Sheet Sync URL (https://...) and Secret Sync PIN.'
          : 'Google Sheet Sync URL နဲ့ လျှို့ဝှက် Sync PIN နှစ်ခုလုံး ထည့်ပေးပါ။',
    };
  }
  try {
    const endpoint = `${url.trim()}?action=ping&key=${encodeURIComponent(key.trim())}`;
    const res = await fetch(endpoint, { method: 'GET', redirect: 'follow' });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: ${res.statusText}` };
    }
    const json = await res.json();
    if (!json.ok) {
      return { ok: false, message: json.error || 'Authentication failed' };
    }
    return {
      ok: true,
      title: json.title,
      message:
        lang === 'en'
          ? `Connected to "${json.title}" successfully!`
          : `"${json.title}" Google Sheet နှင့် အောင်မြင်စွာ ချိတ်ဆက်ပြီးပါပြီ!`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? `Connection error: ${err instanceof Error ? err.message : String(err)}`
          : `ချိတ်ဆက်မှုမအောင်မြင်ပါ — URL နဲ့ Apps Script Deploy (Anyone) ကို ပြန်စစ်ပါ (${err instanceof Error ? err.message : String(err)})`,
    };
  }
}

export async function pullFromGoogleSheet(
  url: string,
  key: string,
  prevState: AppStateData,
  lang: AppLanguage = 'my'
): Promise<{ ok: boolean; data?: AppStateData; message: string }> {
  if (!isGoogleSheetConfigured(url, key)) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? 'Google Sheet Sync is not configured yet.'
          : 'Google Sheet Sync မချိတ်ဆက်ရသေးပါ။',
    };
  }
  try {
    const endpoint = `${url.trim()}?action=pull&key=${encodeURIComponent(key.trim())}`;
    const res = await fetch(endpoint, { method: 'GET', redirect: 'follow' });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: ${res.statusText}` };
    }
    const snap = (await res.json()) as GoogleSheetSnapshot;
    if (!snap.ok) {
      return { ok: false, message: snap.error || 'Pull failed' };
    }
    const merged = applySheetSnapshotToState(snap, prevState);
    return {
      ok: true,
      data: merged,
      message:
        lang === 'en'
          ? `Synced from Google Sheet (${snap.sales?.length || 0} sales, ${snap.cashbook?.length || 0} cash rows)`
          : `Google Sheet မှ ဒေတာအသစ်များ ဆွဲယူပြီးပါပြီ (အရောင်း ${snap.sales?.length || 0}၊ ငွေစာရင်း ${snap.cashbook?.length || 0})`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function pushOpsToGoogleSheet(
  url: string,
  key: string,
  ops: GoogleSheetOp[]
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  if (!isGoogleSheetConfigured(url, key) || ops.length === 0) {
    return { ok: false, error: 'Not configured or no ops' };
  }
  try {
    // Use text/plain so browser skips CORS OPTIONS preflight (Apps Script requirement!)
    const res = await fetch(url.trim(), {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        key: key.trim(),
        action: 'apply_ops',
        ops,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const json = await res.json();
    if (!json.ok) {
      return { ok: false, error: json.error || 'Write rejected' };
    }
    return { ok: true, updatedAt: json.updatedAt };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function buildSheetExchangePayload(ex: SizeExchangeRecord): SheetExchangePayload {
  return {
    id: ex.id,
    date: ex.exchangeDate,
    invoiceNo: ex.invoiceNo,
    customerName: ex.customerName,
    fromSize: ex.fromSize,
    fromBatch: ex.fromBatchLabel,
    toSize: ex.toSize,
    toBatch: ex.toBatchLabel,
    warehouse: ex.warehouseName,
    qty: ex.qty,
    condition: ex.condition,
    handledBy: ex.handledBy,
    note: ex.note,
  };
}

export async function pushFullStateToGoogleSheet(
  url: string,
  key: string,
  state: AppStateData,
  lang: AppLanguage = 'my'
): Promise<{ ok: boolean; updatedAt?: string; message: string }> {
  if (!isGoogleSheetConfigured(url, key)) {
    return {
      ok: false,
      message:
        lang === 'en'
          ? 'Google Sheet Sync is not configured yet.'
          : 'Google Sheet Sync မချိတ်ဆက်ရသေးပါ။',
    };
  }
  try {
    const batches = state.batches.map((b) =>
      buildSheetBatchPayload(b, state.batchItems, state.batchCosts)
    );
    const customers = state.contacts
      .filter((c) => c.contactType !== 'supplier')
      .map((c) => buildSheetCustomerPayload(c));
    const sales = state.sales
      .filter((s) => s.docType !== 'quotation')
      .slice()
      .reverse()
      .flatMap((s) => buildSheetSalePayloads(s, state));
    const cashbook = state.cashTransactions
      .slice()
      .reverse()
      .map((tx) => buildSheetCashPayload(tx));

    const res = await fetch(url.trim(), {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        key: key.trim(),
        action: 'full_push',
        settings: {
          roundingMode: appRoundingToSheet(state.settings.costRoundingMode),
          lowStockThreshold: state.settings.lowStockThreshold,
        },
        stock: buildSheetStockRows(state),
        batches,
        customers,
        sales,
        cashbook,
        exchanges: (state.sizeExchanges || []).map(buildSheetExchangePayload),
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `HTTP ${res.status}: ${res.statusText}` };
    }
    const json = await res.json();
    if (!json.ok) {
      return { ok: false, message: json.error || 'Full push failed' };
    }
    return {
      ok: true,
      updatedAt: json.updatedAt,
      message:
        lang === 'en'
          ? 'All app data pushed to Google Sheet successfully!'
          : 'App ဒေတာအားလုံးကို Google Sheet သို့ အောင်မြင်စွာ ပို့ပြီးပါပြီ!',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}
