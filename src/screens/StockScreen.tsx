import React, { useState } from 'react';
import {
  ArrowLeftRight,
  ClipboardCheck,
  History,
  Boxes,
  AlertCircle,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/AppStore';
import { formatNumber } from '../lib/calculations';
import { useBackHandler } from '../lib/backNavigation';

interface Props {
  initialAction?: string;
}

export const StockScreen: React.FC<Props> = ({ initialAction }) => {
  const { state, t, transferStock, adjustStockCount, showToast } = useAppStore();

  const [selectedProductId, setSelectedProductId] = useState<string>(
    state.products[0]?.id || 'prod_vanguard'
  );
  const [activeTab, setActiveTab] = useState<'matrix' | 'history'>('matrix');

  // Transfer Modal state
  const [transferOpen, setTransferOpen] = useState(initialAction === 'transfer');
  const [trVariantId, setTrVariantId] = useState('var_vgd_42');
  const [trBatchId, setTrBatchId] = useState('bat_8');
  const [trFromWh, setTrFromWh] = useState('wh_dsk');
  const [trToWh, setTrToWh] = useState('wh_ahlone');
  const [trQty, setTrQty] = useState('10');
  const [trNote, setTrNote] = useState('');

  // Stock Count / Lost Modal state
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjVariantId, setAdjVariantId] = useState('var_vgd_42');
  const [adjBatchId, setAdjBatchId] = useState('bat_8');
  const [adjWhId, setAdjWhId] = useState('wh_dsk');
  const [adjType, setAdjType] = useState<'count_adjust' | 'lost'>('count_adjust');
  const [adjActualQty, setAdjActualQty] = useState('0');
  const [adjNote, setAdjNote] = useState('');

  useBackHandler(transferOpen, () => setTransferOpen(false));
  useBackHandler(adjustOpen, () => setAdjustOpen(false));

  const activeWarehouses = state.warehouses.filter((w) => w.active);
  const prodVariants = state.variants
    .filter((v) => v.productId === selectedProductId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const arrivedBatches = state.batches.filter(
    (b) => b.productId === selectedProductId && b.status !== 'ordered'
  );

  const warehouseSums: Record<string, number> = {};
  for (const w of activeWarehouses) {
    warehouseSums[w.id] = 0;
  }

  const matrixRows = prodVariants.map((v) => {
    const byWh: Record<string, number> = {};
    let rowTotal = 0;
    for (const w of activeWarehouses) {
      const q = state.stockBalances
        .filter((b) => b.variantId === v.id && b.warehouseId === w.id)
        .reduce((s, b) => s + b.qtyOnHand, 0);
      byWh[w.id] = q;
      warehouseSums[w.id] += q;
      rowTotal += q;
    }

    const orderedTotal = state.batchItems
      .filter((i) => i.variantId === v.id)
      .reduce((s, i) => s + i.orderedQty, 0);

    return { variant: v, byWh, rowTotal, orderedTotal };
  });

  const grandTotal = matrixRows.reduce((s, r) => s + r.rowTotal, 0);

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = transferStock({
      variantId: trVariantId,
      batchId: trBatchId,
      fromWarehouseId: trFromWh,
      toWarehouseId: trToWh,
      qty: Number(trQty) || 0,
      note: trNote,
    });
    if (!res.ok) {
      showToast(res.message);
      return;
    }
    setTransferOpen(false);
    setTrNote('');
  };

  const openAdjustForVariant = (variantId: string, whId: string) => {
    const firstBalance = state.stockBalances.find(
      (b) => b.variantId === variantId && b.warehouseId === whId && b.qtyOnHand > 0
    );
    const chosenBatch = firstBalance?.batchId || arrivedBatches[0]?.id || 'bat_8';
    const current = state.stockBalances.find(
      (b) => b.variantId === variantId && b.warehouseId === whId && b.batchId === chosenBatch
    );
    setAdjVariantId(variantId);
    setAdjWhId(whId);
    setAdjBatchId(chosenBatch);
    setAdjActualQty(String(current?.qtyOnHand || 0));
    setAdjType('count_adjust');
    setAdjNote('');
    setAdjustOpen(true);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const current =
      state.stockBalances.find(
        (b) =>
          b.variantId === adjVariantId &&
          b.batchId === adjBatchId &&
          b.warehouseId === adjWhId
      )?.qtyOnHand || 0;

    const finalQty =
      adjType === 'lost'
        ? Math.max(0, current - (Number(adjActualQty) || 0))
        : Math.max(0, Number(adjActualQty) || 0);

    adjustStockCount({
      variantId: adjVariantId,
      batchId: adjBatchId,
      warehouseId: adjWhId,
      actualQty: finalQty,
      reasonType: adjType,
      note: adjNote,
    });
    setAdjustOpen(false);
  };

  const moveTypeLabel: Record<string, { label: string; color: string }> = {
    in: { label: t('move_in'), color: 'bg-emerald-100 text-emerald-800' },
    sale_out: { label: t('move_sale_out'), color: 'bg-blue-100 text-blue-800' },
    transfer: { label: t('move_transfer'), color: 'bg-amber-100 text-amber-800' },
    return_in: { label: t('move_return_in'), color: 'bg-purple-100 text-purple-800' },
    lost: { label: t('move_lost'), color: 'bg-rose-100 text-rose-800' },
    count_adjust: { label: t('move_count_adjust'), color: 'bg-slate-200 text-slate-800' },
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-white p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'matrix'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Boxes className="w-4 h-4" /> {t('tab_size_matrix')}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'history'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" /> {t('tab_move_history')}
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTransferOpen(true)}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" /> {t('btn_transfer')}
          </button>
          <button
            onClick={() => {
              const firstVar = prodVariants[0]?.id || 'var_vgd_42';
              openAdjustForVariant(firstVar, activeWarehouses[0]?.id || 'wh_dsk');
            }}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" /> {t('btn_count_lost')}
          </button>
        </div>
      </div>

      {activeTab === 'matrix' ? (
        <>
          {/* Product Selector Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {state.products
              .filter((p) => p.active)
              .map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedProductId(p.id)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap border transition cursor-pointer ${
                    selectedProductId === p.id
                      ? 'bg-amber-50 border-amber-500 text-amber-950 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {p.name}
                </button>
              ))}
          </div>

          {/* Familiar Excel-style Stock Size Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-base">
                  {state.products.find((p) => p.id === selectedProductId)?.name}
                </div>
                <div className="text-xs text-slate-300">{t('stock_table_hint')}</div>
              </div>
              <div className="bg-amber-500 text-slate-950 font-extrabold px-3.5 py-1.5 rounded-xl text-sm mm-num">
                {t('total')}: {formatNumber(grandTotal)} {t('pair_unit')}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="py-3 px-4 text-left font-bold">{t('size')}</th>
                    {activeWarehouses.map((w) => (
                      <th key={w.id} className="py-3 px-4 text-right font-bold">
                        {w.name}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right font-bold bg-amber-50 text-amber-950">
                      {t('col_total_stock')}
                    </th>
                    <th className="py-3 px-4 text-right font-bold hidden sm:table-cell text-slate-500">
                      {t('col_ever_ordered')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matrixRows.map(({ variant, byWh, rowTotal, orderedTotal }) => {
                    const isLow = rowTotal <= state.settings.lowStockThreshold;
                    return (
                      <tr key={variant.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-extrabold text-slate-900 mm-num">
                          <span className="inline-flex items-center gap-1.5">
                            Size {variant.sizeLabel}
                            {isLow && <AlertCircle className="w-4 h-4 text-rose-500" />}
                          </span>
                        </td>
                        {activeWarehouses.map((w) => (
                          <td
                            key={w.id}
                            onClick={() => openAdjustForVariant(variant.id, w.id)}
                            className="py-3 px-4 text-right font-semibold text-slate-700 mm-num cursor-pointer hover:bg-amber-50/70"
                            title={t('click_to_adjust')}
                          >
                            {formatNumber(byWh[w.id])}
                          </td>
                        ))}
                        <td
                          className={`py-3 px-4 text-right font-extrabold mm-num ${
                            rowTotal === 0
                              ? 'bg-rose-50 text-rose-700'
                              : isLow
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-emerald-50/60 text-emerald-800'
                          }`}
                        >
                          {formatNumber(rowTotal)}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500 mm-num hidden sm:table-cell">
                          {formatNumber(orderedTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white font-extrabold">
                    <td className="py-3.5 px-4">TOTAL</td>
                    {activeWarehouses.map((w) => (
                      <td key={w.id} className="py-3.5 px-4 text-right mm-num">
                        {formatNumber(warehouseSums[w.id])}
                      </td>
                    ))}
                    <td className="py-3.5 px-4 text-right text-amber-400 mm-num">
                      {formatNumber(grandTotal)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-300 mm-num hidden sm:table-cell">
                      {formatNumber(matrixRows.reduce((s, r) => s + r.orderedTotal, 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Movement History List */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 font-bold text-slate-900">
            {t('move_history_title')} ({state.stockMovements.length})
          </div>
          <div className="divide-y divide-slate-100">
            {state.stockMovements.map((m) => {
              const v = state.variants.find((x) => x.id === m.variantId);
              const prod = state.products.find((p) => p.id === v?.productId);
              const fromWh = state.warehouses.find((w) => w.id === m.fromWarehouseId);
              const toWh = state.warehouses.find((w) => w.id === m.toWarehouseId);
              const badge = moveTypeLabel[m.moveType] || {
                label: m.moveType,
                color: 'bg-slate-100 text-slate-700',
              };
              return (
                <div key={m.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-bold text-sm text-slate-900">
                        {prod?.skuCode} • Size {v?.sizeLabel}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {m.moveDate}
                      {fromWh ? ` • ${t('from_label')} ${fromWh.name}` : ''}
                      {toWh ? ` → ${t('to_label')} ${toWh.name}` : ''}
                      {m.note ? ` • ${m.note}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-base text-slate-900 mm-num">
                      {m.moveType === 'in' || m.moveType === 'return_in'
                        ? '+'
                        : m.moveType === 'transfer'
                        ? '⇄ '
                        : '-'}
                      {formatNumber(m.qty)} {t('pair_unit')}
                    </div>
                    <div className="text-[11px] text-slate-400">{m.refNo}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {transferOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleTransferSubmit}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">{t('modal_transfer_title')}</h3>
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('from_wh')}
                </label>
                <select
                  value={trFromWh}
                  onChange={(e) => setTrFromWh(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                >
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('to_wh')}
                </label>
                <select
                  value={trToWh}
                  onChange={(e) => setTrToWh(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                >
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('choose_size')}
                </label>
                <select
                  value={trVariantId}
                  onChange={(e) => setTrVariantId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                >
                  {prodVariants.map((v) => (
                    <option key={v.id} value={v.id}>
                      Size {v.sizeLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('choose_batch')}
                </label>
                <select
                  value={trBatchId}
                  onChange={(e) => setTrBatchId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                >
                  {state.batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.roundLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('transfer_qty')}
              </label>
              <input
                type="number"
                min={1}
                required
                value={trQty}
                onChange={(e) => setTrQty(e.target.value)}
                className="w-full h-12 px-3 rounded-xl border border-slate-300 text-lg font-bold mm-num"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t('notes')}</label>
              <input
                type="text"
                placeholder={t('transfer_note_ph')}
                value={trNote}
                onChange={(e) => setTrNote(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-base cursor-pointer"
            >
              {t('confirm_transfer')}
            </button>
          </form>
        </div>
      )}

      {/* Stock Count / Lost Modal */}
      {adjustOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleAdjustSubmit}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">{t('modal_adjust_title')}</h3>
              <button
                type="button"
                onClick={() => setAdjustOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjType('count_adjust')}
                className={`py-2.5 px-3 rounded-xl text-sm font-bold border cursor-pointer ${
                  adjType === 'count_adjust'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('btn_count_mode')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdjType('lost');
                  setAdjActualQty('1');
                }}
                className={`py-2.5 px-3 rounded-xl text-sm font-bold border cursor-pointer ${
                  adjType === 'lost'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('btn_lost_mode')}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('warehouse')}
                </label>
                <select
                  value={adjWhId}
                  onChange={(e) => setAdjWhId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('size')}</label>
                <select
                  value={adjVariantId}
                  onChange={(e) => setAdjVariantId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {prodVariants.map((v) => (
                    <option key={v.id} value={v.id}>
                      Size {v.sizeLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {adjType === 'lost' ? t('lost_qty_label') : t('actual_qty_label')}
              </label>
              <input
                type="number"
                min={0}
                required
                value={adjActualQty}
                onChange={(e) => setAdjActualQty(e.target.value)}
                className="w-full h-12 px-3 rounded-xl border border-slate-300 text-lg font-bold mm-num"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('reason_label')}
              </label>
              <input
                type="text"
                placeholder={t('reason_ph')}
                value={adjNote}
                onChange={(e) => setAdjNote(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-base cursor-pointer"
            >
              {t('save')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
