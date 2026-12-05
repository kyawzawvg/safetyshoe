import React, { useState } from 'react';
import {
  Plus,
  Truck,
  CheckCircle2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Calculator,
  X,
  PackageCheck,
} from 'lucide-react';
import { BatchCost, CostGroup } from '../types';
import { useAppStore } from '../store/AppStore';
import {
  calculateBatchLandedCost,
  formatMmk,
  formatNumber,
  todayIso,
} from '../lib/calculations';
import { COST_GROUP_LABELS_I18N, ROUNDING_LABEL_I18N } from '../i18n/translations';
import { useBackHandler } from '../lib/backNavigation';

interface Props {
  initialAction?: string;
}

export const BatchesScreen: React.FC<Props> = ({ initialAction }) => {
  const {
    state,
    lang,
    t,
    canViewCostProfit,
    createBatch,
    receiveBatchStock,
    addBatchCost,
    deleteBatchCost,
  } = useAppStore();

  const costGroupLabels = COST_GROUP_LABELS_I18N[lang];
  const roundingLabels = ROUNDING_LABEL_I18N[lang];

  const [expandedBatchId, setExpandedBatchId] = useState<string>(
    state.batches.find((b) => b.id === 'bat_8')?.id || state.batches[0]?.id || ''
  );

  // Add Cost Modal
  const [costModalBatchId, setCostModalBatchId] = useState<string | null>(null);
  const [costGroup, setCostGroup] = useState<CostGroup>('border_to_mdy');
  const [costLabel, setCostLabel] = useState('');
  const [costCurrency, setCostCurrency] = useState<BatchCost['originalCurrency']>('MMK');
  const [costOriginalAmt, setCostOriginalAmt] = useState('');
  const [costRate, setCostRate] = useState('625');
  const [costDate, setCostDate] = useState(todayIso());
  const [costNote, setCostNote] = useState('');
  const [alsoCashOut, setAlsoCashOut] = useState(true);

  // Receive Stock Modal
  const [receiveBatchId, setReceiveBatchId] = useState<string | null>(null);
  const [receiveWhId, setReceiveWhId] = useState(state.warehouses[0]?.id || 'wh_dsk');
  const [receiveDate, setReceiveDate] = useState(todayIso());

  // New Batch Modal
  const [newBatchOpen, setNewBatchOpen] = useState(initialAction === 'new-batch');
  const [nbProductId, setNbProductId] = useState(state.products[0]?.id || 'prod_vanguard');
  const [nbRound, setNbRound] = useState(`${state.batches.length + 1}th Batch`);
  const [nbCode, setNbCode] = useState(`VGD-B${String(state.batches.length + 1).padStart(2, '0')}`);
  const [nbStatus, setNbStatus] = useState<'ordered' | 'arrived'>('ordered');
  const [nbWhId, setNbWhId] = useState(state.warehouses[0]?.id || 'wh_dsk');
  const [nbDate, setNbDate] = useState(todayIso());
  const [nbNotes, setNbNotes] = useState('');
  const [nbSizeQtys, setNbSizeQtys] = useState<Record<string, string>>({});

  useBackHandler(Boolean(costModalBatchId), () => setCostModalBatchId(null));
  useBackHandler(Boolean(receiveBatchId), () => setReceiveBatchId(null));
  useBackHandler(newBatchOpen, () => setNewBatchOpen(false));

  const computedCostMmk =
    costCurrency === 'MMK'
      ? Number(costOriginalAmt) || 0
      : Math.round((Number(costOriginalAmt) || 0) * (Number(costRate) || 1) * 100) / 100;

  const handleAddCostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!costModalBatchId || computedCostMmk <= 0) return;
    addBatchCost(
      {
        batchId: costModalBatchId,
        costGroup,
        label: costLabel.trim() || costGroupLabels[costGroup],
        paidDate: costDate,
        originalCurrency: costCurrency,
        originalAmount: Number(costOriginalAmt) || 0,
        fxRateUsed: costCurrency === 'MMK' ? 1 : Number(costRate) || 1,
        amountMmk: computedCostMmk,
        note: costNote.trim(),
      },
      alsoCashOut
    );
    setCostModalBatchId(null);
    setCostLabel('');
    setCostOriginalAmt('');
    setCostNote('');
  };

  const nbVariants = state.variants
    .filter((v) => v.productId === nbProductId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const qtyMap: Record<string, number> = {};
    for (const v of nbVariants) {
      const q = Number(nbSizeQtys[v.id]) || 0;
      if (q > 0) qtyMap[v.id] = q;
    }
    if (Object.keys(qtyMap).length === 0) return;

    const created = createBatch({
      batchCode: nbCode.trim(),
      roundLabel: nbRound.trim(),
      productId: nbProductId,
      supplierId: state.contacts.find((c) => c.contactType === 'supplier')?.id,
      orderDate: nbDate,
      arrivalDate: nbStatus === 'arrived' ? nbDate : undefined,
      status: nbStatus,
      splitMethod: 'by_quantity',
      warehouseId: nbWhId,
      sizeQtys: qtyMap,
      notes: nbNotes,
    });
    setExpandedBatchId(created.id);
    setNewBatchOpen(false);
    setNbSizeQtys({});
    setNbNotes('');
  };

  const statusChip = (status: string) => {
    if (status === 'ordered')
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
          {t('status_ordered')}
        </span>
      );
    if (status === 'arrived')
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
          {t('status_arrived')}
        </span>
      );
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
        {t('status_sold_out')}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Banner — Simple Landed Cost Rule Reminder */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-bold text-amber-400 text-sm">
            <Calculator className="w-4 h-4" />
            {t('lc_banner_title')}
          </div>
          <div className="text-xs text-slate-300 mt-1">
            {t('lc_banner_formula')}{' '}
            <span className="text-white font-bold">
              {roundingLabels[state.settings.costRoundingMode]}
            </span>
          </div>
        </div>
        <button
          onClick={() => setNewBatchOpen(true)}
          className="px-4 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-sm flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" /> {t('btn_new_batch')}
        </button>
      </div>

      {/* Batch Cards List */}
      <div className="space-y-3">
        {state.batches.map((batch) => {
          const prod = state.products.find((p) => p.id === batch.productId);
          const summary = calculateBatchLandedCost(
            batch,
            state.batchCosts,
            state.batchItems,
            state.settings.costRoundingMode
          );
          const isOpen = expandedBatchId === batch.id;
          const items = state.batchItems.filter((i) => i.batchId === batch.id);
          const costs = state.batchCosts.filter((c) => c.batchId === batch.id);

          return (
            <div
              key={batch.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
            >
              {/* Summary Header Row */}
              <div
                onClick={() => setExpandedBatchId(isOpen ? '' : batch.id)}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-base text-slate-900">
                      {batch.roundLabel}
                    </span>
                    <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                      {batch.batchCode}
                    </span>
                    {statusChip(batch.status)}
                  </div>
                  <div className="text-xs text-slate-500">
                    {prod?.name} • {t('order_date_lbl')} {batch.orderDate}
                    {batch.arrivalDate ? ` • ${t('arrival_date_lbl')} ${batch.arrivalDate}` : ''} •{' '}
                    <span className="font-bold text-slate-700 mm-num">
                      {formatNumber(summary.effectiveQty)} {t('pair_unit')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  {canViewCostProfit ? (
                    <div className="text-left sm:text-right">
                      <div className="text-[11px] text-slate-500 font-medium">
                        {t('unit_cost_lbl')}
                      </div>
                      <div className="text-lg font-extrabold text-amber-600 mm-num">
                        {summary.unitLandedCostMmk > 0
                          ? formatMmk(
                              summary.unitLandedCostMmk,
                              state.settings.costRoundingMode === 'exact_2'
                            )
                          : t('cost_not_added')}
                      </div>
                      {summary.totalLandedCostMmk > 0 && (
                        <div className="text-[11px] text-slate-500 mm-num">
                          {t('total')}: {formatMmk(summary.totalLandedCostMmk)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-sm font-bold text-slate-700 mm-num">
                      {formatNumber(summary.effectiveQty)} {t('pair_unit')}
                    </div>
                  )}
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                </div>
              </div>

              {/* Expanded Detail Panel */}
              {isOpen && (
                <div className="border-t border-slate-200 bg-slate-50/70 p-4 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {batch.status === 'ordered' && (
                      <button
                        onClick={() => setReceiveBatchId(batch.id)}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <PackageCheck className="w-4 h-4" /> {t('btn_receive_stock')}
                      </button>
                    )}
                    {canViewCostProfit && (
                      <button
                        onClick={() => {
                          setCostModalBatchId(batch.id);
                          setCostGroup('border_to_mdy');
                          setCostCurrency('MMK');
                        }}
                        className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" /> {t('btn_add_cost')}
                      </button>
                    )}
                  </div>

                  {/* Landed Cost Formula Breakdown Box (Owner/Manager Only) */}
                  {canViewCostProfit && (
                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-slate-50 p-3 rounded-xl">
                          <div className="text-[11px] text-slate-500">
                            {t('purchase_cost_lbl')}
                          </div>
                          <div className="font-extrabold text-slate-900 mt-0.5 mm-num">
                            {formatMmk(summary.totalPurchaseMmk)}
                          </div>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl">
                          <div className="text-[11px] text-slate-500">{t('extra_cost_lbl')}</div>
                          <div className="font-extrabold text-blue-700 mt-0.5 mm-num">
                            + {formatMmk(summary.totalExtraCostMmk)}
                          </div>
                        </div>
                        <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                          <div className="text-[11px] text-amber-800 font-semibold">
                            {t('total_landed_lbl')}
                          </div>
                          <div className="font-extrabold text-amber-950 mt-0.5 mm-num">
                            = {formatMmk(summary.totalLandedCostMmk)}
                          </div>
                        </div>
                        <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                          <div className="text-[11px] text-emerald-800 font-semibold">
                            {t('unit_cost_lbl')} (÷ {formatNumber(summary.effectiveQty)})
                          </div>
                          <div className="font-extrabold text-emerald-900 mt-0.5 mm-num">
                            {formatMmk(
                              summary.unitLandedCostMmk,
                              state.settings.costRoundingMode === 'exact_2'
                            )}
                          </div>
                          {state.settings.costRoundingMode === 'round_up_100' &&
                            summary.rawUnitCostMmk > 0 && (
                              <div className="text-[10px] text-emerald-700 mm-num">
                                {t('exact_lbl')} {formatMmk(summary.rawUnitCostMmk, true)}
                              </div>
                            )}
                        </div>
                      </div>

                      {costs.length > 0 ? (
                        <div className="divide-y divide-slate-100 text-sm">
                          {costs.map((c) => (
                            <div
                              key={c.id}
                              className="py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-800">{c.label}</div>
                                <div className="text-xs text-slate-500 mm-num">
                                  {c.paidDate}
                                  {c.originalCurrency !== 'MMK'
                                    ? ` • ${formatNumber(c.originalAmount)} ${c.originalCurrency} × ${c.fxRateUsed}`
                                    : ''}
                                  {c.note ? ` • ${c.note}` : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold text-slate-900 mm-num">
                                  {formatMmk(c.amountMmk)}
                                </span>
                                <button
                                  onClick={() => deleteBatchCost(c.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title={t('delete_title')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 py-2">{t('no_costs_yet')}</div>
                      )}
                    </div>
                  )}

                  {/* Size Breakdown Grid */}
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                    <div className="text-xs font-bold text-slate-600 mb-2">
                      {t('size_breakdown_title')}
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                      {items.map((it) => {
                        const v = state.variants.find((x) => x.id === it.variantId);
                        return (
                          <div
                            key={it.id}
                            className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-center"
                          >
                            <div className="text-[11px] font-bold text-slate-500">
                              Sz {v?.sizeLabel}
                            </div>
                            <div className="text-sm font-extrabold text-slate-900 mm-num">
                              {it.orderedQty}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Cost Item Modal */}
      {costModalBatchId && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleAddCostSubmit}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">{t('modal_add_cost_title')}</h3>
              <button
                type="button"
                onClick={() => setCostModalBatchId(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('cost_group_lbl')}
              </label>
              <select
                value={costGroup}
                onChange={(e) => setCostGroup(e.target.value as CostGroup)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Object.entries(costGroupLabels).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('desc_optional_lbl')}
              </label>
              <input
                type="text"
                placeholder={t('desc_cost_ph')}
                value={costLabel}
                onChange={(e) => setCostLabel(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('currency_lbl')}
                </label>
                <select
                  value={costCurrency}
                  onChange={(e) =>
                    setCostCurrency(e.target.value as BatchCost['originalCurrency'])
                  }
                  className="w-full h-11 px-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold"
                >
                  <option value="MMK">MMK</option>
                  <option value="CNY">CNY (RMB)</option>
                  <option value="USD">USD</option>
                  <option value="THB">THB</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('amount_lbl')} ({costCurrency})
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={costOriginalAmt}
                  onChange={(e) => setCostOriginalAmt(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-base font-bold mm-num"
                />
              </div>
            </div>

            {costCurrency !== 'MMK' && (
              <div className="grid grid-cols-2 gap-3 bg-amber-50 p-3 rounded-xl border border-amber-200">
                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1">
                    {t('rate_paid_lbl')}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={costRate}
                    onChange={(e) => setCostRate(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg border border-amber-300 bg-white font-bold mm-num"
                  />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-900 mb-1">
                    {t('direct_mmk_lbl')}
                  </div>
                  <div className="h-10 flex items-center font-extrabold text-amber-950 mm-num">
                    {formatMmk(computedCostMmk)}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('date')}</label>
                <input
                  type="date"
                  value={costDate}
                  onChange={(e) => setCostDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('notes')}</label>
                <input
                  type="text"
                  value={costNote}
                  onChange={(e) => setCostNote(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoCashOut}
                onChange={(e) => setAlsoCashOut(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              <span className="text-xs font-semibold text-slate-700">
                {t('auto_cashout_chk')}
              </span>
            </label>

            <button
              type="submit"
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-base cursor-pointer"
            >
              {t('save_recalc_cost')} ({formatMmk(computedCostMmk)})
            </button>
          </form>
        </div>
      )}

      {/* Receive Stock Modal */}
      {receiveBatchId && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                {t('modal_receive_title')}
              </h3>
              <button
                type="button"
                onClick={() => setReceiveBatchId(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('receive_wh_lbl')}
              </label>
              <select
                value={receiveWhId}
                onChange={(e) => setReceiveWhId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white font-medium"
              >
                {state.warehouses
                  .filter((w) => w.active)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('arrival_date_input')}
              </label>
              <input
                type="date"
                value={receiveDate}
                onChange={(e) => setReceiveDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              onClick={() => {
                receiveBatchStock(receiveBatchId, receiveWhId, receiveDate);
                setReceiveBatchId(null);
              }}
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-base cursor-pointer"
            >
              {t('confirm_receive')}
            </button>
          </div>
        </div>
      )}

      {/* New Batch Modal */}
      {newBatchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateBatch}
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-500" /> {t('modal_new_batch_title')}
              </h3>
              <button
                type="button"
                onClick={() => setNewBatchOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('choose_product')}
              </label>
              <select
                value={nbProductId}
                onChange={(e) => {
                  setNbProductId(e.target.value);
                  setNbSizeQtys({});
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
              >
                {state.products
                  .filter((p) => p.active)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('round_name_lbl')}
                </label>
                <input
                  type="text"
                  required
                  value={nbRound}
                  onChange={(e) => setNbRound(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  PO / Batch Code
                </label>
                <input
                  type="text"
                  required
                  value={nbCode}
                  onChange={(e) => setNbCode(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('status')}</label>
                <select
                  value={nbStatus}
                  onChange={(e) => setNbStatus(e.target.value as 'ordered' | 'arrived')}
                  className="w-full h-11 px-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  <option value="ordered">{t('status_ordered')}</option>
                  <option value="arrived">{t('status_arrived')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('warehouse')}
                </label>
                <select
                  value={nbWhId}
                  onChange={(e) => setNbWhId(e.target.value)}
                  className="w-full h-11 px-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {state.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('date')}</label>
                <input
                  type="date"
                  value={nbDate}
                  onChange={(e) => setNbDate(e.target.value)}
                  className="w-full h-11 px-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-600">
                  {t('enter_size_qtys')}
                </label>
                <span className="text-xs font-extrabold text-amber-700 mm-num">
                  {t('total')}:{' '}
                  {formatNumber(
                    Object.values(nbSizeQtys).reduce((s, v) => s + (Number(v) || 0), 0)
                  )}{' '}
                  {t('pair_unit')}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {nbVariants.map((v) => (
                  <div key={v.id} className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                    <div className="text-[11px] font-bold text-slate-500 text-center mb-1">
                      Sz {v.sizeLabel}
                    </div>
                    <input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={nbSizeQtys[v.id] || ''}
                      onChange={(e) =>
                        setNbSizeQtys((prev) => ({ ...prev, [v.id]: e.target.value }))
                      }
                      className="w-full h-9 text-center font-bold text-sm rounded-lg border border-slate-300 bg-white mm-num"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t('notes')}</label>
              <input
                type="text"
                placeholder={t('batch_note_ph')}
                value={nbNotes}
                onChange={(e) => setNbNotes(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-base cursor-pointer"
            >
              {t('save_new_batch')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
