import React from 'react';
import {
  Boxes,
  ShoppingBag,
  Wallet,
  TrendingUp,
  AlertTriangle,
  Plus,
  Truck,
  ArrowUpRight,
  Clock,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import { ScreenId } from '../types';
import { useAppStore } from '../store/AppStore';
import {
  calculateCashSummary,
  calculateSalesSummary,
  formatMmk,
  formatNumber,
} from '../lib/calculations';

interface Props {
  onNavigate: (screen: ScreenId, action?: string) => void;
}

export const DashboardScreen: React.FC<Props> = ({ onNavigate }) => {
  const { state, t, lang, canViewCostProfit } = useAppStore();

  const totalOnHand = state.stockBalances.reduce((s, b) => s + b.qtyOnHand, 0);
  const warehouseTotals = state.warehouses
    .filter((w) => w.active)
    .map((w) => ({
      ...w,
      qty: state.stockBalances
        .filter((b) => b.warehouseId === w.id)
        .reduce((s, b) => s + b.qtyOnHand, 0),
    }));

  const salesSummary = calculateSalesSummary(state.sales);
  const cashSummary = calculateCashSummary(state.cashTransactions);

  const vanguardVariants = state.variants
    .filter((v) => v.productId === 'prod_vanguard')
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const lowStockSizes = vanguardVariants
    .map((v) => ({
      size: v.sizeLabel,
      qty: state.stockBalances
        .filter((b) => b.variantId === v.id)
        .reduce((s, b) => s + b.qtyOnHand, 0),
    }))
    .filter((x) => x.qty <= state.settings.lowStockThreshold);

  const unpaidSales = state.sales.filter(
    (s) => s.docType === 'sale' && s.status !== 'cancelled' && s.unpaidMmk > 0
  );
  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueSales = unpaidSales.filter(
    (s) => s.creditDueDate && s.creditDueDate < todayStr
  );
  const overdueTotalMmk = overdueSales.reduce((sum, s) => sum + s.unpaidMmk, 0);

  const orderedBatches = state.batches.filter((b) => b.status === 'ordered');

  return (
    <div className="space-y-5">
      {/* 3 Big Quick Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          onClick={() => onNavigate('sales', 'new-sale')}
          className="flex items-center justify-center gap-3 bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-slate-950 font-bold text-base py-4 px-5 rounded-2xl shadow-sm transition cursor-pointer"
        >
          <span className="w-9 h-9 rounded-xl bg-slate-950/15 flex items-center justify-center">
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </span>
          <span>{t('qa_new_sale')}</span>
        </button>

        <button
          onClick={() => onNavigate('batches', 'new-batch')}
          className="flex items-center justify-center gap-3 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-bold text-base py-4 px-5 rounded-2xl shadow-sm transition cursor-pointer"
        >
          <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </span>
          <span>{t('qa_new_batch')}</span>
        </button>

        {canViewCostProfit ? (
          <button
            onClick={() => onNavigate('cashbook', 'new-cash')}
            className="flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-base py-4 px-5 rounded-2xl shadow-sm transition cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </span>
            <span>{t('qa_new_cash')}</span>
          </button>
        ) : (
          <button
            onClick={() => onNavigate('stock', 'transfer')}
            className="flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-base py-4 px-5 rounded-2xl shadow-sm transition cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </span>
            <span>{t('qa_transfer')}</span>
          </button>
        )}
      </div>

      {/* Overdue Credit Alert Banner */}
      {overdueSales.length > 0 && (
        <div
          onClick={() => onNavigate('sales')}
          className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-rose-100/70 transition"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-sm text-rose-800">
                {lang === 'en'
                  ? `Overdue Credit Alert: ${overdueSales.length} Invoice(s) Past Due!`
                  : `အကြွေးရက်ကျော် သတိပေးချက် — ဘောက်ချာ (${overdueSales.length}) စောင် ရက်ကျော်နေပါသည်!`}
              </div>
              <div className="text-xs text-rose-700 mt-0.5">
                {overdueSales
                  .slice(0, 3)
                  .map((s) => `${s.customerName} (#${s.invoiceNo}, Due ${s.creditDueDate})`)
                  .join(' • ')}
              </div>
            </div>
          </div>
          <div className="font-extrabold text-base text-rose-700 mm-num shrink-0">
            {formatMmk(overdueTotalMmk)}
          </div>
        </div>
      )}

      {/* Main KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Stock Balance Card */}
        <div
          onClick={() => onNavigate('stock')}
          className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs hover:border-amber-400 transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">{t('kpi_total_stock')}</span>
            <Boxes className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mm-num">
            {formatNumber(totalOnHand)}
            <span className="text-sm font-semibold text-slate-500 ml-1">{t('pair_unit')}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {warehouseTotals.map((w) => (
              <span
                key={w.id}
                className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium mm-num"
              >
                {w.code}: {formatNumber(w.qty)}
              </span>
            ))}
          </div>
        </div>

        {/* Unpaid from Customers */}
        <div
          onClick={() => onNavigate('sales')}
          className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs hover:border-rose-400 transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">{t('kpi_unpaid')}</span>
            <Clock className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-base sm:text-xl lg:text-2xl font-extrabold text-rose-600 mm-num break-words leading-snug">
            {formatMmk(salesSummary.totalUnpaidMmk)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {t('kpi_unpaid_count')} ({unpaidSales.length})
          </div>
        </div>

        {/* Cash Balance (Owner/Manager Only) */}
        {canViewCostProfit ? (
          <div
            onClick={() => onNavigate('cashbook')}
            className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs hover:border-emerald-400 transition cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">{t('kpi_cash_balance')}</span>
              <Wallet className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="text-base sm:text-xl lg:text-2xl font-extrabold text-emerald-700 mm-num break-words leading-snug">
              {formatMmk(cashSummary.availableBalance)}
            </div>
            <div className="mt-2 text-xs text-slate-500">{t('kpi_cash_sub')}</div>
          </div>
        ) : (
          <div
            onClick={() => onNavigate('sales')}
            className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">{t('kpi_recorded_sales')}</span>
              <ShoppingBag className="w-5 h-5 text-blue-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mm-num">
              {formatNumber(salesSummary.totalQty)}
              <span className="text-sm font-semibold text-slate-500 ml-1">{t('pair_unit')}</span>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {t('total')} {salesSummary.count} {t('voucher_unit')}
            </div>
          </div>
        )}

        {/* Total Sales & Profit (Owner/Manager Only) */}
        {canViewCostProfit ? (
          <div
            onClick={() => onNavigate('reports')}
            className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs hover:border-blue-400 transition cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">{t('kpi_recorded_profit')}</span>
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <div className="text-base sm:text-xl lg:text-2xl font-extrabold text-blue-700 mm-num break-words leading-snug">
              {formatMmk(salesSummary.totalGrossProfitMmk)}
            </div>
            <div className="mt-2 text-xs text-slate-500 mm-num break-words">
              {t('kpi_sales_prefix')} {formatMmk(salesSummary.totalSaleMmk)}
            </div>
          </div>
        ) : (
          <div
            onClick={() => onNavigate('batches')}
            className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">{t('kpi_ordered_batches')}</span>
              <Truck className="w-5 h-5 text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mm-num">
              {orderedBatches.length}
              <span className="text-sm font-semibold text-slate-500 ml-1">{t('batch_unit')}</span>
            </div>
            <div className="mt-2 text-xs text-slate-500">{t('kpi_waiting_arrival')}</div>
          </div>
        )}
      </div>

      {/* Two-Column Actionable Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Warehouse Stock & Low Stock Alerts */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <WarehouseIcon className="w-5 h-5 text-amber-500" />
              {t('wh_summary_title')}
            </h2>
            <button
              onClick={() => onNavigate('stock')}
              className="text-xs font-bold text-amber-600 hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              {t('view_size_table')} <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {warehouseTotals.map((w) => (
              <div
                key={w.id}
                className="bg-slate-50 border border-slate-200 rounded-xl p-3.5"
              >
                <div className="text-xs text-slate-500 font-medium">{w.code}</div>
                <div className="font-bold text-slate-900 mt-0.5">{w.name}</div>
                <div className="text-2xl font-extrabold text-amber-600 mt-1 mm-num">
                  {formatNumber(w.qty)}{' '}
                  <span className="text-xs text-slate-500">{t('pair_unit')}</span>
                </div>
              </div>
            ))}
          </div>

          {lowStockSizes.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm mb-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                {t('low_stock_title')} (≤ {state.settings.lowStockThreshold} {t('pair_unit')})
              </div>
              <div className="flex flex-wrap gap-2">
                {lowStockSizes.map((item) => (
                  <span
                    key={item.size}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold mm-num ${
                      item.qty <= 5
                        ? 'bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}
                  >
                    Size {item.size}: {item.qty} {t('pair_unit')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {orderedBatches.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-blue-900">
                  {t('ordered_batch_alert')} ({orderedBatches[0].roundLabel})
                </div>
                <div className="text-xs text-blue-700 mt-0.5 mm-num">
                  {formatNumber(orderedBatches[0].totalOrderedQty)} {t('pair_unit')} — {t('ordered_batch_desc')}
                </div>
              </div>
              <button
                onClick={() => onNavigate('batches')}
                className="px-3 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl shrink-0 cursor-pointer"
              >
                {t('view_btn')}
              </button>
            </div>
          )}
        </div>

        {/* Recent Sales */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-emerald-600" />
              {t('recent_sales_title')}
            </h2>
            <button
              onClick={() => onNavigate('sales')}
              className="text-xs font-bold text-amber-600 hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              {t('view_all')} <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {state.sales.slice(0, 6).map((s) => (
              <div
                key={s.id}
                onClick={() => onNavigate('sales')}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 rounded-lg px-2 -mx-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 truncate">
                    {s.customerName}
                  </div>
                  <div className="text-xs text-slate-500 mm-num">
                    #{s.invoiceNo} • {s.saleDate} • {formatNumber(s.totalQty)} {t('pair_unit')}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-sm text-slate-900 mm-num">
                    {formatMmk(s.totalSaleMmk)}
                  </div>
                  {s.unpaidMmk > 0 ? (
                    <span className="inline-block text-[11px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full mm-num">
                      {t('remaining_short')} {formatMmk(s.unpaidMmk)}
                    </span>
                  ) : (
                    <span className="inline-block text-[11px] font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                      {s.docType === 'sample' ? 'Sample' : t('paid_cleared')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
