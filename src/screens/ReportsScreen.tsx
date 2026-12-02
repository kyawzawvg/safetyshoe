import React from 'react';
import {
  FileSpreadsheet,
  TrendingUp,
  Award,
  BarChart3,
  Lock,
} from 'lucide-react';
import { useAppStore } from '../store/AppStore';
import {
  calculateBatchLandedCost,
  formatMmk,
  formatNumber,
} from '../lib/calculations';
import { exportBusinessWorkbook } from '../lib/excelExport';

export const ReportsScreen: React.FC = () => {
  const { state, t, canViewCostProfit, showToast } = useAppStore();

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
    </div>
  );
};
