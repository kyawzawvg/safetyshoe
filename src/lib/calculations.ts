import {
  Batch,
  BatchCost,
  BatchItem,
  CashTransaction,
  CostGroup,
  CostRoundingMode,
  Sale,
} from '../types';

/**
 * STRICT BUSINESS RULE:
 * Landed Cost NEVER includes FX Gain / Loss, exchange variance, or accounting revaluation.
 * Formula: Total Landed Cost = Purchase Cost (actual MMK paid) + All Extra Costs (MMK)
 * Unit Landed Cost = Total Landed Cost / Total Qty
 */

export const PURCHASE_COST_GROUPS: CostGroup[] = [
  'deposit_30',
  'balance_70',
  'purchase_full',
];

export const EXTRA_COST_GROUPS: CostGroup[] = [
  'china_delivery',
  'border_to_mdy',
  'mdy_to_ygn',
  'to_warehouse',
  'tax_license',
  'other_extra',
];

export const COST_GROUP_LABELS: Record<CostGroup, string> = {
  deposit_30: 'ပစ္စည်းဖိုး ၃၀% စရန် (30% Deposit)',
  balance_70: 'ပစ္စည်းဖိုး ၇၀% လက်ကျန် (70% Balance)',
  purchase_full: 'ပစ္စည်းဝယ်ဈေး အပြည့် (Purchase Cost)',
  china_delivery: 'တရုတ်ပြည်တွင်း သယ်ယူခ (China Delivery)',
  border_to_mdy: 'နယ်စပ် → မန္တလေး / မြဝတီခ (Border Cargo)',
  mdy_to_ygn: 'မန္တလေး / မြဝတီ → ရန်ကုန်ခ (Highway Cargo)',
  to_warehouse: 'ဂိုဒေါင်အရောက် + အလုပ်သမားခ (To Warehouse)',
  tax_license: 'အခွန် / လိုင်စင် / အေးဂျင့်ခ (Tax & Agent)',
  other_extra: 'အခြား ကုန်ကျစရိတ် (Other Cost)',
};

export function isPurchaseCostGroup(group: CostGroup): boolean {
  return PURCHASE_COST_GROUPS.includes(group);
}

/**
 * Apply the user-selected rounding rule from Settings:
 * - 'exact_2': Exact 2 decimals (e.g., 58,527.13 MMK — Odoo style)
 * - 'exact_int': Nearest whole MMK (e.g., 58,527 MMK)
 * - 'round_up_100': Round UP to nearest 100 MMK (e.g., 33,004.26 -> 33,100 MMK — Excel style)
 */
export function applyCostRounding(rawUnitCost: number, mode: CostRoundingMode): number {
  if (!Number.isFinite(rawUnitCost) || rawUnitCost <= 0) return 0;
  switch (mode) {
    case 'round_up_100':
      return Math.ceil(rawUnitCost / 100) * 100;
    case 'exact_int':
      return Math.round(rawUnitCost);
    case 'exact_2':
    default:
      return Math.round(rawUnitCost * 100) / 100;
  }
}

export interface BatchLandedSummary {
  totalPurchaseMmk: number;
  totalExtraCostMmk: number;
  totalLandedCostMmk: number;
  effectiveQty: number;
  rawUnitCostMmk: number;
  unitLandedCostMmk: number;
  baseUnitCostMmk: number;
  extraPerUnitMmk: number;
  // Breakdown by Excel columns for easy verification
  deposit30Mmk: number;
  balance70Mmk: number;
  chinaDeliveryMmk: number;
  borderToMdyMmk: number;
  mdyToYgnMmk: number;
  toWarehouseMmk: number;
  otherExtraMmk: number;
}

export function calculateBatchLandedCost(
  batch: Batch,
  allCosts: BatchCost[],
  allBatchItems: BatchItem[],
  roundingMode: CostRoundingMode
): BatchLandedSummary {
  const costs = allCosts.filter((c) => c.batchId === batch.id);
  const items = allBatchItems.filter((i) => i.batchId === batch.id);

  let totalPurchaseMmk = 0;
  let totalExtraCostMmk = 0;
  let deposit30Mmk = 0;
  let balance70Mmk = 0;
  let chinaDeliveryMmk = 0;
  let borderToMdyMmk = 0;
  let mdyToYgnMmk = 0;
  let toWarehouseMmk = 0;
  let otherExtraMmk = 0;

  for (const c of costs) {
    const mmk = Number(c.amountMmk) || 0;
    if (isPurchaseCostGroup(c.costGroup)) {
      totalPurchaseMmk += mmk;
      if (c.costGroup === 'deposit_30') deposit30Mmk += mmk;
      else if (c.costGroup === 'balance_70') balance70Mmk += mmk;
    } else {
      totalExtraCostMmk += mmk;
      if (c.costGroup === 'china_delivery') chinaDeliveryMmk += mmk;
      else if (c.costGroup === 'border_to_mdy') borderToMdyMmk += mmk;
      else if (c.costGroup === 'mdy_to_ygn') mdyToYgnMmk += mmk;
      else if (c.costGroup === 'to_warehouse') toWarehouseMmk += mmk;
      else otherExtraMmk += mmk;
    }
  }

  const receivedFromItems = items.reduce((s, i) => s + (Number(i.receivedQty) || 0), 0);
  const orderedFromItems = items.reduce((s, i) => s + (Number(i.orderedQty) || 0), 0);

  const effectiveQty =
    batch.totalReceivedQty > 0
      ? batch.totalReceivedQty
      : receivedFromItems > 0
      ? receivedFromItems
      : batch.totalOrderedQty > 0
      ? batch.totalOrderedQty
      : orderedFromItems;

  // Simple Landed Cost Formula: Purchase + Extra Costs = Total Landed Cost (ZERO Gain/Loss)
  const totalLandedCostMmk = Math.round((totalPurchaseMmk + totalExtraCostMmk) * 100) / 100;
  const rawUnitCostMmk = effectiveQty > 0 ? totalLandedCostMmk / effectiveQty : 0;
  const unitLandedCostMmk = applyCostRounding(rawUnitCostMmk, roundingMode);
  const baseUnitCostMmk = effectiveQty > 0 ? totalPurchaseMmk / effectiveQty : 0;
  const extraPerUnitMmk = effectiveQty > 0 ? totalExtraCostMmk / effectiveQty : 0;

  return {
    totalPurchaseMmk,
    totalExtraCostMmk,
    totalLandedCostMmk,
    effectiveQty,
    rawUnitCostMmk,
    unitLandedCostMmk,
    baseUnitCostMmk,
    extraPerUnitMmk,
    deposit30Mmk,
    balance70Mmk,
    chinaDeliveryMmk,
    borderToMdyMmk,
    mdyToYgnMmk,
    toWarehouseMmk,
    otherExtraMmk,
  };
}

/**
 * Multi-item cost split helper (for mixed-price batches) — still ZERO Gain/Loss!
 */
export function allocateBatchItemCosts(
  items: BatchItem[],
  totalPurchaseMmk: number,
  totalExtraCostMmk: number,
  splitMethod: 'by_quantity' | 'by_value',
  roundingMode: CostRoundingMode
): Record<string, { baseMmk: number; extraMmk: number; unitCostMmk: number }> {
  const result: Record<string, { baseMmk: number; extraMmk: number; unitCostMmk: number }> = {};
  const totalQty = items.reduce((s, it) => s + (it.receivedQty || it.orderedQty || 0), 0);
  const itemBaseValues = items.map((it) => {
    const qty = it.receivedQty || it.orderedQty || 0;
    const directBase = qty * (it.baseUnitPriceOriginal || 0) * (it.appliedRate || 1);
    return { id: it.id, qty, directBase };
  });
  const totalDirectBase = itemBaseValues.reduce((s, x) => s + x.directBase, 0);

  for (const row of itemBaseValues) {
    const baseMmk =
      totalDirectBase > 0
        ? (row.directBase / totalDirectBase) * totalPurchaseMmk
        : totalQty > 0
        ? (row.qty / totalQty) * totalPurchaseMmk
        : 0;

    let extraShare = 0;
    if (splitMethod === 'by_value' && totalPurchaseMmk > 0) {
      extraShare = (baseMmk / totalPurchaseMmk) * totalExtraCostMmk;
    } else if (totalQty > 0) {
      extraShare = (row.qty / totalQty) * totalExtraCostMmk;
    }

    const rawUnit = row.qty > 0 ? (baseMmk + extraShare) / row.qty : 0;
    result[row.id] = {
      baseMmk: Math.round(baseMmk * 100) / 100,
      extraMmk: Math.round(extraShare * 100) / 100,
      unitCostMmk: applyCostRounding(rawUnit, roundingMode),
    };
  }
  return result;
}

export function calculateCashSummary(transactions: CashTransaction[]) {
  let totalIn = 0;
  let totalOut = 0;
  let operatingExpenseOut = 0;

  const operatingCategories = new Set([
    'cashback',
    'car_gas_worker',
    'marketing_fb',
    'salary_rent',
    'packaging_office',
    'other',
  ]);

  for (const tx of transactions) {
    const amt = Number(tx.amountMmk) || 0;
    if (tx.direction === 'in') {
      totalIn += amt;
    } else {
      totalOut += amt;
      if (operatingCategories.has(tx.category)) {
        operatingExpenseOut += amt;
      }
    }
  }

  return {
    totalIn,
    totalOut,
    availableBalance: Math.round((totalIn - totalOut) * 100) / 100,
    operatingExpenseOut,
  };
}

export function calculateSalesSummary(sales: Sale[]) {
  const activeSales = sales.filter(
    (s) => s.status !== 'cancelled' && s.docType !== 'quotation'
  );
  let totalQty = 0;
  let totalSaleMmk = 0;
  let totalCostMmk = 0;
  let totalCashbackMmk = 0;
  let totalGrossProfitMmk = 0;
  let totalPaidMmk = 0;
  let totalUnpaidMmk = 0;

  for (const s of activeSales) {
    totalQty += s.totalQty;
    totalSaleMmk += s.totalSaleMmk;
    totalCostMmk += s.totalCostMmk;
    totalCashbackMmk += s.cashbackMmk;
    totalGrossProfitMmk += s.grossProfitMmk;
    totalPaidMmk += s.paidMmk;
    totalUnpaidMmk += s.unpaidMmk;
  }

  return {
    count: activeSales.length,
    totalQty,
    totalSaleMmk,
    totalCostMmk,
    totalCashbackMmk,
    totalGrossProfitMmk,
    totalPaidMmk,
    totalUnpaidMmk,
  };
}

export function formatMmk(amount: number, showDecimals = false): string {
  const val = Number(amount) || 0;
  if (showDecimals) {
    return (
      val.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + ' Ks'
    );
  }
  return Math.round(val).toLocaleString('en-US') + ' Ks';
}

export function formatNumber(n: number, decimals = 0): string {
  const val = Number(n) || 0;
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
