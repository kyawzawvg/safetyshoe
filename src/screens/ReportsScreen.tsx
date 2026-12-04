import React, { useState } from 'react';
import {
  FileSpreadsheet,
  TrendingUp,
  Award,
  BarChart3,
  Lock,
  Calculator,
  Calendar,
} from 'lucide-react';
import { useAppStore } from '../store/AppStore';
import {
  calculateBatchLandedCost,
  formatMmk,
  formatNumber,
} from '../lib/calculations';
import { exportBusinessWorkbook } from '../lib/excelExport';

export const ReportsScreen: React.FC = () => {
  const { state, lang, t, canViewCostProfit, showToast } = useAppStore();
  const [reorderTarget, setReorderTarget] = useState<number>(1000);

  const sizeCounts: Record<string, number> = {};
  for (const s of state.sales) {
    if (s.status === 'cancelled' || s.docType === 'quotation') continue;
    for (const it of s.items) {
      const v = state.variants.find((x) => x.id === it.variantId);
      const sz = v?.sizeLabel || 'Other';
      sizeCounts[sz] = (sizeCounts[sz] || 0) + (it.qty - it.returnedQty);
    }
  }
  const sizeRanking = Object.entries(sizeCounts).sort((a, b) => Number(a[0]) - Number(b[0]));
  const maxSizeQty = Math.max(1, ...sizeRanking.map(([, q]) => q));

  const custMap = new Map<string, { name: string; qty: number; totalSale: number }>();
  for (const s of state.sales) {
    if (s.status === 'cancelled' || s.docType !== 'sale') continue;
    const prev = custMap.get(s.customerName) || {
      name: s.customerName,
      qty: 0,
      totalSale: 0,
    };
    prev.qty += s.totalQty;
    prev.totalSale += s.totalSaleMmk;
    custMap.set(s.customerName, prev);
  }
  const topCustomers = Array.from(custMap.values())
    .sort((a, b) => b.totalSale - a.totalSale)
    .slice(0, 8);

  const batchSummaries = state.batches.map((b) => {
    const lc = calculateBatchLandedCost(
      b,
      state.batchCosts,
      state.batchItems,
      state.settings.costRoundingMode
    );
    const batchSales = state.sales.filter(
      (s) => s.batchId === b.id && s.docType !== 'quotation' && s.status !== 'cancelled'
    );
    const soldQty = batchSales.reduce((s, x) => s + x.totalQty, 0);
    const saleTotal = batchSales.reduce((s, x) => s + x.totalSaleMmk, 0);
    const grossProfit = batchSales.reduce((s, x) => s + x.grossProfitMmk, 0);
    return { batch: b, lc, soldQty, saleTotal, grossProfit };
  });

  const handleExportExcel = () => {
    exportBusinessWorkbook(state, canViewCostProfit);
    showToast(t('toast_excel_exported'));
  };

  // Monthly Sales, Gross Profit & Cashbook Operating Expense Summary
  const monthMap = new Map<
    string,
    { month: string; orders: number; pairs: number; sales: number; grossProfit: number; cashOutOp: number }
  >();
  for (const s of state.sales) {
    if (s.status === 'cancelled' || s.docType !== 'sale' || !s.saleDate) continue;
    const m = s.saleDate.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(m)) continue;
    const row = monthMap.get(m) || { month: m, orders: 0, pairs: 0, sales: 0, grossProfit: 0, cashOutOp: 0 };
    row.orders += 1;
    row.pairs += s.totalQty;
    row.sales += s.totalSaleMmk;
    row.grossProfit += s.grossProfitMmk;
    monthMap.set(m, row);
  }
  const opExpCats = new Set([
    'cashback',
    'car_gas_worker',
    'marketing_fb',
    'salary_rent',
    'packaging_office',
    'other',
  ]);
  for (const tx of state.cashTransactions) {
    if (tx.direction !== 'out' || !tx.txDate || !opExpCats.has(tx.category)) continue;
    const m = tx.txDate.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(m)) continue;
    const row = monthMap.get(m) || { month: m, orders: 0, pairs: 0, sales: 0, grossProfit: 0, cashOutOp: 0 };
    row.cashOutOp += tx.amountMmk;
    monthMap.set(m, row);
  }
  const monthlyRows = Array.from(monthMap.values())
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 12);

  // Smart Reorder Calculator (Sizes 36..45 based on historical sales share minus current stock)
  const SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'];
  const totalSoldAllSizes = SIZES.reduce((sum, sz) => sum + (sizeCounts[sz] || 0), 0) || 1;
  const stockBySize: Record<string, number> = {};
  for (const sz of SIZES) {
    stockBySize[sz] = state.stockBalances
      .filter((sb) => {
        const v = state.variants.find((x) => x.id === sb.variantId);
        return v?.sizeLabel === sz || sb.variantId === `var_vgd_${sz}`;
      })
      .reduce((sum, sb) => sum + sb.qtyOnHand, 0);
  }
  const totalCurrentStock = Object.values(stockBySize).reduce((a, b) => a + b, 0);
  const desiredPostStock = totalCurrentStock + Math.max(100, reorderTarget);
  const rawNeeds = SIZES.map((sz) => {
    const share = (sizeCounts[sz] || 0) / totalSoldAllSizes;
    const targetForSize = share * desiredPostStock;
    const deficit = Math.max(0, targetForSize - (stockBySize[sz] || 0));
    return { sz, share, current: stockBySize[sz] || 0, sold: sizeCounts[sz] || 0, deficit };
  });
  const sumDeficit = rawNeeds.reduce((a, b) => a + b.deficit, 0) || 1;
  const reorderPlan = rawNeeds.map((r) => ({
    ...r,
    recommended: Math.round(((r.deficit / sumDeficit) * reorderTarget) / 10) * 10,
  }));
  // Adjust largest demand size so total matches reorderTarget cleanly
  const recSum = reorderPlan.reduce((a, b) => a + b.recommended, 0);
  const recDiff = reorderTarget - recSum;
  if (recDiff !== 0) {
    const topIdx = reorderPlan.reduce(
      (best, cur, idx) => (cur.sold > reorderPlan[best].sold ? idx : best),
      0
    );
    reorderPlan[topIdx].recommended = Math.max(0, reorderPlan[topIdx].recommended + recDiff);
  }

  return (
    <div className="space-y-5">
      {/* Export Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-base sm:text-lg flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-amber-400" />
            {t('reports_banner_title')}
          </h2>
          <p className="text-xs text-slate-300 mt-1">{t('reports_banner_sub')}</p>
        </div>
        <button
          onClick={handleExportExcel}
          className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold rounded-xl text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <FileSpreadsheet className="w-5 h-5" /> {t('btn_export_excel')}
        </button>
      </div>

      {/* Batch-by-Batch Landed Cost & Profit Table (Owner/Manager Only) */}
      {canViewCostProfit ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-500" />
              {t('batch_report_title')}
            </div>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {t('batch_report_formula')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-3 px-3 text-left font-bold">{t('col_round')}</th>
                  <th className="py-3 px-3 text-right font-bold">{t('qty')}</th>
                  <th className="py-3 px-3 text-right font-bold">{t('col_purchase')}</th>
                  <th className="py-3 px-3 text-right font-bold">{t('col_extra')}</th>
                  <th className="py-3 px-3 text-right font-bold">{t('col_total_cost')}</th>
                  <th className="py-3 px-3 text-right font-bold bg-amber-50 text-amber-950">
                    {t('col_unit_cost')}
                  </th>
                  <th className="py-3 px-3 text-right font-bold text-emerald-800">
                    {t('col_profit')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batchSummaries.map(({ batch, lc, saleTotal, grossProfit }) => (
                  <tr key={batch.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{batch.roundLabel}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{batch.batchCode}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold mm-num">
                      {formatNumber(lc.effectiveQty)}
                    </td>
                    <td className="py-3 px-3 text-right mm-num">
                      {formatNumber(lc.totalPurchaseMmk)}
                    </td>
                    <td className="py-3 px-3 text-right text-blue-700 mm-num">
                      {formatNumber(lc.totalExtraCostMmk)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-slate-900 mm-num">
                      {formatNumber(lc.totalLandedCostMmk)}
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold bg-amber-50/70 text-amber-950 mm-num">
                      {lc.unitLandedCostMmk > 0
                        ? formatMmk(
                            lc.unitLandedCostMmk,
                            state.settings.costRoundingMode === 'exact_2'
                          )
                        : '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-emerald-700 mm-num">
                      {saleTotal > 0 ? formatMmk(grossProfit) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-center gap-3 text-amber-900 text-sm">
          <Lock className="w-5 h-5 shrink-0 text-amber-600" />
          <div>{t('wh_locked_notice')}</div>
        </div>
      )}

      {/* Two-Column Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Best-Selling Sizes Visual */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="font-bold text-slate-900">{t('size_demand_title')}</h3>
          <div className="space-y-2.5">
            {sizeRanking.map(([sz, qty]) => {
              const pct = Math.round((qty / maxSizeQty) * 100);
              return (
                <div key={sz} className="flex items-center gap-3">
                  <div className="w-16 text-xs font-extrabold text-slate-700 mm-num">
                    Size {sz}
                  </div>
                  <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <div className="w-16 text-right text-xs font-extrabold text-slate-900 mm-num">
                    {formatNumber(qty)} {t('pair_unit')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Customers Ranking */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            {t('top_customers_title')}
          </h3>
          <div className="divide-y divide-slate-100">
            {topCustomers.map((c, i) => (
              <div key={c.name} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      i === 0
                        ? 'bg-amber-400 text-slate-950'
                        : i === 1
                        ? 'bg-slate-300 text-slate-900'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 truncate">{c.name}</div>
                    <div className="text-xs text-slate-500 mm-num">
                      {t('total')} {formatNumber(c.qty)} {t('pair_unit')}
                    </div>
                  </div>
                </div>
                <div className="font-extrabold text-sm text-slate-900 mm-num shrink-0">
                  {formatMmk(c.totalSale)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Smart Reorder Calculator (Next China Batch Size Planner) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-amber-500" />
              {lang === 'en'
                ? 'Smart Reorder Calculator (Next Batch Size Split)'
                : 'နောက်အသုတ် မှာယူမှု တွက်ချက်စက် (Smart Reorder Calculator)'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'en'
                ? 'Calculates recommended Size 36–45 quantities using your real sales demand minus current warehouse stock.'
                : 'အရင်အရောင်းအချိုးအစားနှင့် လက်ရှိဂိုဒေါင်လက်ကျန်ပေါ်မူတည်ပြီး Size 36–45 ဘယ်နှစ်ရံစီ မှာသင့်လဲ Auto တွက်ပေးပါသည်'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {[1000, 1500, 2000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReorderTarget(preset)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer mm-num ${
                  reorderTarget === preset
                    ? 'bg-slate-900 text-amber-400'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {formatNumber(preset)}
              </button>
            ))}
            <input
              type="number"
              min={100}
              step={50}
              value={reorderTarget}
              onChange={(e) => setReorderTarget(Math.max(100, Number(e.target.value) || 1000))}
              className="w-20 h-8 px-2 rounded-lg border border-slate-300 text-xs font-bold text-center mm-num"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {reorderPlan.map((item) => (
            <div
              key={item.sz}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center space-y-1"
            >
              <div className="text-xs font-extrabold text-slate-800">Size {item.sz}</div>
              <div className="text-lg font-black text-amber-700 mm-num">
                {formatNumber(item.recommended)}
                <span className="text-[11px] font-semibold text-slate-500 ml-0.5">
                  {t('pair_unit')}
                </span>
              </div>
              <div className="text-[10px] text-slate-500 mm-num">
                {lang === 'en' ? 'Stock' : 'လက်ကျန်'}: {formatNumber(item.current)} •{' '}
                {(item.share * 100).toFixed(0)}%
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly Sales, Profit & Operating Expense Summary (Owner/Manager Only) */}
      {canViewCostProfit && monthlyRows.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-emerald-600" />
              {lang === 'en'
                ? 'Monthly Sales, Profit & Expense Summary'
                : 'လအလိုက် အရောင်း၊ အမြတ်နှင့် အသုံးစရိတ် ဇယား'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs">
                <tr>
                  <th className="py-2.5 px-3 text-left">{lang === 'en' ? 'Month' : 'လ'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'en' ? 'Orders' : 'ဘောက်ချာ'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'en' ? 'Pairs' : 'အရေအတွက်'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'en' ? 'Sales' : 'အရောင်း'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'en' ? 'Gross Profit' : 'အကြမ်းအမြတ်'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'en' ? 'Op. Expense' : 'အသုံးစရိတ်'}</th>
                  <th className="py-2.5 px-3 text-right">{lang === 'en' ? 'Est. Net' : 'ခန့်မှန်းအသားတင်'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 mm-num">
                {monthlyRows.map((m) => {
                  const estNet = m.grossProfit - m.cashOutOp;
                  return (
                    <tr key={m.month} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-extrabold text-slate-900">{m.month}</td>
                      <td className="py-2.5 px-3 text-right">{formatNumber(m.orders)}</td>
                      <td className="py-2.5 px-3 text-right font-bold">{formatNumber(m.pairs)}</td>
                      <td className="py-2.5 px-3 text-right font-bold">{formatNumber(m.sales)}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-700 font-bold">
                        {formatNumber(m.grossProfit)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-rose-600">
                        {formatNumber(m.cashOutOp)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-extrabold ${
                          estNet >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatNumber(estNet)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
