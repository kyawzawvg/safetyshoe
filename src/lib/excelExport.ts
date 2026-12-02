import * as XLSX from 'xlsx';
import { AppStateData } from '../types';
import { calculateBatchLandedCost } from './calculations';

/**
 * Export all core business tables to a familiar multi-sheet Excel (.xlsx) workbook
 */
export function exportBusinessWorkbook(state: AppStateData, canViewCostProfit: boolean) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Stock by Size & Warehouse (matches familiar Excel layout!)
  const stockRows: Record<string, string | number>[] = [];
  for (const prod of state.products.filter((p) => p.active)) {
    const prodVariants = state.variants
      .filter((v) => v.productId === prod.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    for (const v of prodVariants) {
      const row: Record<string, string | number> = {
        Product: prod.name,
        SKU: prod.skuCode,
        Size: v.sizeLabel,
      };
      let total = 0;
      for (const wh of state.warehouses.filter((w) => w.active)) {
        const qty = state.stockBalances
          .filter((b) => b.variantId === v.id && b.warehouseId === wh.id)
          .reduce((s, b) => s + b.qtyOnHand, 0);
        row[wh.name] = qty;
        total += qty;
      }
      row['Total On Hand'] = total;
      stockRows.push(row);
    }
  }
  const wsStock = XLSX.utils.json_to_sheet(stockRows);
  XLSX.utils.book_append_sheet(wb, wsStock, 'Stock_By_Size');

  // Sheet 2: Batch Landed Cost Summary (NO Gain/Loss — Purchase + Extra Costs = Total)
  if (canViewCostProfit) {
    const batchRows = state.batches.map((b) => {
      const prod = state.products.find((p) => p.id === b.productId);
      const summary = calculateBatchLandedCost(
        b,
        state.batchCosts,
        state.batchItems,
        state.settings.costRoundingMode
      );
      return {
        Round: b.roundLabel,
        'Batch Code': b.batchCode,
        Product: prod?.name || '',
        'Order Date': b.orderDate,
        'Arrival Date': b.arrivalDate || '',
        Status: b.status,
        'Qty (Pcs)': summary.effectiveQty,
        '30% Deposit (MMK)': summary.deposit30Mmk,
        '70% Balance (MMK)': summary.balance70Mmk,
        'Total Purchase (MMK)': summary.totalPurchaseMmk,
        'China Delivery (MMK)': summary.chinaDeliveryMmk,
        'Border to MDY (MMK)': summary.borderToMdyMmk,
        'MDY to YGN (MMK)': summary.mdyToYgnMmk,
        'To Warehouse (MMK)': summary.toWarehouseMmk,
        'Other Extra (MMK)': summary.otherExtraMmk,
        'Total Landed Cost (MMK)': summary.totalLandedCostMmk,
        'Exact Unit Cost (MMK)': Math.round(summary.rawUnitCostMmk * 100) / 100,
        'Applied Unit Cost (MMK)': summary.unitLandedCostMmk,
      };
    });
    const wsBatch = XLSX.utils.json_to_sheet(batchRows);
    XLSX.utils.book_append_sheet(wb, wsBatch, 'Batch_Landed_Cost');
  }

  // Sheet 3: Sales & Profit
  const salesRows = state.sales.map((s) => {
    const row: Record<string, string | number> = {
      'Invoice No': s.invoiceNo,
      Date: s.saleDate,
      Type: s.docType,
      Status: s.status,
      Customer: s.customerName,
      'Total Qty': s.totalQty,
      'Unit Price (MMK)': s.unitSellPriceMmk,
      'Total Sale (MMK)': s.totalSaleMmk,
      'Paid (MMK)': s.paidMmk,
      'Unpaid (MMK)': s.unpaidMmk,
    };
    if (canViewCostProfit) {
      row['Total Cost (MMK)'] = s.totalCostMmk;
      row['Cashback (MMK)'] = s.cashbackMmk;
      row['Gross Profit (MMK)'] = s.grossProfitMmk;
    }
    row['Notes'] = s.notes;
    return row;
  });
  const wsSales = XLSX.utils.json_to_sheet(salesRows);
  XLSX.utils.book_append_sheet(wb, wsSales, 'Sales');

  // Sheet 4: Cash Book
  if (canViewCostProfit) {
    const cashRows = state.cashTransactions.map((t) => ({
      Date: t.txDate,
      'Cash In (MMK)': t.direction === 'in' ? t.amountMmk : 0,
      'Cash Out (MMK)': t.direction === 'out' ? t.amountMmk : 0,
      Category: t.category,
      Note: t.note,
      Reference: t.extraRef || '',
    }));
    const wsCash = XLSX.utils.json_to_sheet(cashRows);
    XLSX.utils.book_append_sheet(wb, wsCash, 'Cash_Book');
  }

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Vanguard_Report_${stamp}.xlsx`);
}
