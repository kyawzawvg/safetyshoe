import React, { useState } from 'react';
import {
  Plus,
  Search,
  Printer,
  Download,
  RotateCcw,
  Banknote,
  CheckCircle2,
  X,
  FileText,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Sale, SaleDocType } from '../types';
import { useAppStore } from '../store/AppStore';
import {
  calculateBatchLandedCost,
  formatMmk,
  formatNumber,
  todayIso,
} from '../lib/calculations';
import { downloadFormalA4Pdf, openFormalA4Pdf } from '../lib/a4PdfPrint';
import { useBackHandler } from '../lib/backNavigation';

interface Props {
  initialAction?: string;
}

export const SalesScreen: React.FC<Props> = ({ initialAction }) => {
  const {
    state,
    lang,
    t,
    isOwnerAdmin,
    canViewCostProfit,
    createSale,
    editSale,
    voidSale,
    collectSalePayment,
    returnSaleItem,
    exchangeSaleItem,
    convertQuoteToSale,
    showToast,
  } = useAppStore();

  const [filterTab, setFilterTab] = useState<'all' | 'unpaid' | 'quotation' | 'sample'>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [newSaleOpen, setNewSaleOpen] = useState(initialAction === 'new-sale');
  const [voucherSale, setVoucherSale] = useState<Sale | null>(null);
  const [pdfSaving, setPdfSaving] = useState(false);
  const [paySale, setPaySale] = useState<Sale | null>(null);
  const [payAmount, setPayAmount] = useState('');

  // Michael-only Edit / Void Sale state
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [editCustomer, setEditCustomer] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCashback, setEditCashback] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [voidTarget, setVoidTarget] = useState<Sale | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const [returnTarget, setReturnTarget] = useState<{
    sale: Sale;
    itemId: string;
    variantId: string;
    batchId: string;
    sizeLabel: string;
    maxQty: number;
  } | null>(null);
  const [retMode, setRetMode] = useState<'exchange' | 'return'>('exchange');
  const [returnQty, setReturnQty] = useState('1');
  const [returnNote, setReturnNote] = useState('');
  const [exToVariantId, setExToVariantId] = useState('var_vgd_43');
  const [exToBatchId, setExToBatchId] = useState('bat_8');
  const [exWarehouseId, setExWarehouseId] = useState(state.warehouses[0]?.id || 'wh_dsk');
  const [exCondition, setExCondition] = useState<'good' | 'damaged'>('good');
  const [exDate, setExDate] = useState(todayIso());

  useBackHandler(newSaleOpen, () => setNewSaleOpen(false));
  useBackHandler(Boolean(paySale), () => setPaySale(null));
  useBackHandler(Boolean(voucherSale), () => setVoucherSale(null));
  useBackHandler(Boolean(returnTarget), () => setReturnTarget(null));
  useBackHandler(Boolean(editingSale), () => setEditingSale(null));
  useBackHandler(Boolean(voidTarget), () => setVoidTarget(null));

  const [docType, setDocType] = useState<SaleDocType>('sale');
  const [saleDate, setSaleDate] = useState(todayIso());
  const [customerId, setCustomerId] = useState('cus_maxenergy');
  const [customCustomerName, setCustomCustomerName] = useState('');
  const [warehouseId, setWarehouseId] = useState(state.warehouses[0]?.id || 'wh_dsk');
  const [batchBlocks, setBatchBlocks] = useState<
    Array<{ key: string; batchId: string; sizeQtys: Record<string, string> }>
  >([{ key: 'blk_1', batchId: 'bat_8', sizeQtys: {} }]);
  const [sellPrice, setSellPrice] = useState('105000');
  const [cashbackPerPair, setCashbackPerPair] = useState('0');
  const [payMode, setPayMode] = useState<'full' | 'credit' | 'partial'>('full');
  const [partialPaid, setPartialPaid] = useState('');
  const [creditDays, setCreditDays] = useState('7');
  const [notes, setNotes] = useState('');

  const customers = state.contacts.filter(
    (c) => c.contactType === 'customer' || c.contactType === 'both'
  );
  const arrivedBatches = state.batches.filter((b) => b.status !== 'ordered');
  const vanguardVariants = state.variants
    .filter((v) => v.productId === 'prod_vanguard')
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const getBatchUnitCost = (bId: string) => {
    const b = state.batches.find((x) => x.id === bId);
    if (!b) return 0;
    return (
      calculateBatchLandedCost(
        b,
        state.batchCosts,
        state.batchItems,
        state.settings.costRoundingMode
      )?.unitLandedCostMmk || 0
    );
  };

  const formatSaleBatches = (sale: Sale) => {
    const counts = new Map<string, number>();
    for (const it of sale.items) {
      const bId = it.batchId || sale.batchId || '';
      const net = Math.max(0, it.qty - it.returnedQty);
      if (!bId || net <= 0) continue;
      counts.set(bId, (counts.get(bId) || 0) + net);
    }
    if (counts.size <= 1) {
      const bId = [...counts.keys()][0] || sale.batchId;
      const b = state.batches.find((x) => x.id === bId);
      return b ? `${b.roundLabel} (${b.batchCode})` : bId || 'Batch';
    }
    return [...counts.entries()]
      .map(([bId, qty]) => {
        const b = state.batches.find((x) => x.id === bId);
        return `${b?.roundLabel || bId} (${formatNumber(qty)})`;
      })
      .join(' + ');
  };

  const totalFormQty = batchBlocks.reduce(
    (sum, blk) =>
      sum + Object.values(blk.sizeQtys).reduce((s, v) => s + (Number(v) || 0), 0),
    0
  );
  const effectiveUnitPrice =
    docType === 'sample' || docType === 'gift' ? 0 : Number(sellPrice) || 0;
  const formTotalSale = totalFormQty * effectiveUnitPrice;
  const formCashback = totalFormQty * (Number(cashbackPerPair) || 0);
  const formTotalCost = batchBlocks.reduce((sum, blk) => {
    const blkQty = Object.values(blk.sizeQtys).reduce((s, v) => s + (Number(v) || 0), 0);
    return sum + blkQty * getBatchUnitCost(blk.batchId);
  }, 0);
  const formProfit = formTotalSale - formTotalCost - formCashback;

  const handleSaveSale = (e: React.FormEvent) => {
    e.preventDefault();
    const batchAllocations: Array<{ batchId: string; sizeQtys: Record<string, number> }> = [];
    for (const blk of batchBlocks) {
      const cleanMap: Record<string, number> = {};
      for (const [vid, val] of Object.entries(blk.sizeQtys)) {
        const n = Number(val) || 0;
        if (n > 0) cleanMap[vid] = n;
      }
      if (Object.keys(cleanMap).length > 0) {
        batchAllocations.push({ batchId: blk.batchId, sizeQtys: cleanMap });
      }
    }
    if (batchAllocations.length === 0) return;

    const chosenCustomer = customers.find((c) => c.id === customerId);
    const finalName =
      customerId === '__custom__'
        ? customCustomerName.trim() || 'Walk-in Customer'
        : chosenCustomer?.name || 'Customer';

    let paidMmk = formTotalSale;
    let creditDueDate: string | undefined;
    if (payMode === 'credit') {
      paidMmk = 0;
      const d = new Date(saleDate || todayIso());
      d.setDate(d.getDate() + (Number(creditDays) || 7));
      creditDueDate = d.toISOString().slice(0, 10);
    } else if (payMode === 'partial') {
      paidMmk = Math.min(formTotalSale, Number(partialPaid) || 0);
      const d = new Date(saleDate || todayIso());
      d.setDate(d.getDate() + (Number(creditDays) || 7));
      creditDueDate = d.toISOString().slice(0, 10);
    }

    const created = createSale({
      docType,
      saleDate,
      customerId: customerId === '__custom__' ? undefined : customerId,
      customerName: finalName,
      warehouseId,
      batchId: batchAllocations[0].batchId,
      unitSellPriceMmk: effectiveUnitPrice,
      sizeQtys: batchAllocations[0].sizeQtys,
      batchAllocations,
      cashbackMmk: formCashback,
      paidMmk,
      creditDueDate,
      notes,
      recordCashIn: paidMmk > 0 && docType === 'sale',
    });

    setNewSaleOpen(false);
    setBatchBlocks([{ key: 'blk_1', batchId: batchAllocations[0].batchId, sizeQtys: {} }]);
    setNotes('');
    setCashbackPerPair('0');
    setVoucherSale(created);
  };

  const filteredSales = state.sales.filter((s) => {
    if (filterTab === 'unpaid' && !(s.docType === 'sale' && s.unpaidMmk > 0)) return false;
    if (filterTab === 'quotation' && s.docType !== 'quotation') return false;
    if (filterTab === 'sample' && s.docType !== 'sample' && s.docType !== 'gift')
      return false;
    if (
      batchFilter !== 'all' &&
      s.batchId !== batchFilter &&
      !s.items.some((it) => it.batchId === batchFilter)
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        s.customerName.toLowerCase().includes(q) ||
        s.invoiceNo.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeVoucher = voucherSale
    ? state.sales.find((s) => s.id === voucherSale.id) || voucherSale
    : null;
  const activeVoucherWh = activeVoucher
    ? state.warehouses.find((w) => w.id === activeVoucher.warehouseId)
    : null;
  const activeVoucherHasMixedBatches = activeVoucher
    ? new Set(activeVoucher.items.map((i) => i.batchId || activeVoucher.batchId)).size > 1
    : false;

  return (
    <div className="space-y-4">
      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: t('all') },
            { id: 'unpaid', label: t('tab_unpaid') },
            { id: 'quotation', label: t('tab_quote') },
            { id: 'sample', label: t('tab_sample') },
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              onClick={() => setFilterTab(tabItem.id as typeof filterTab)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer ${
                filterTab === tabItem.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setNewSaleOpen(true)}
          className="px-4 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl flex items-center justify-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" /> {t('btn_new_sale')}
        </button>
      </div>

      {/* Search & Batch Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={t('search_sales_ph')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-11 pl-10 pr-4 bg-white rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-amber-500"
          />
        </div>
        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="h-11 px-3.5 bg-white rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-amber-500 sm:w-56 cursor-pointer"
        >
          <option value="all">{t('all_batches_filter')}</option>
          {state.batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.roundLabel} ({b.batchCode})
            </option>
          ))}
        </select>
      </div>

      {/* Sales Cards List */}
      <div className="space-y-2.5">
        {filteredSales.map((s) => {
          return (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs hover:border-amber-300 transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-slate-900 text-base">
                      {s.customerName}
                    </span>
                    <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                      #{s.invoiceNo}
                    </span>
                    {s.docType === 'quotation' && (
                      <span className="text-[11px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full">
                        {t('quote_badge')}
                      </span>
                    )}
                    {(s.docType === 'sample' || s.docType === 'gift') && (
                      <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        {s.docType === 'sample' ? 'Sample' : 'Gift'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mm-num">
                    {s.saleDate} • {formatSaleBatches(s)} •{' '}
                    <span className="font-bold text-slate-700">
                      {formatNumber(s.totalQty)} {t('pair_unit')}
                    </span>{' '}
                    × {formatMmk(s.unitSellPriceMmk)}
                    {s.cashbackMmk > 0 ? ` • CB: ${formatMmk(s.cashbackMmk)}` : ''}
                  </div>
                  {s.notes && <div className="text-xs text-slate-500">{s.notes}</div>}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="text-left sm:text-right">
                    <div className="font-extrabold text-base text-slate-900 mm-num">
                      {formatMmk(s.totalSaleMmk)}
                    </div>
                    {canViewCostProfit && (
                      <div
                        className={`text-xs font-bold mm-num ${
                          s.grossProfitMmk >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {t('profit_lbl')} {formatMmk(s.grossProfitMmk)}
                      </div>
                    )}
                    {s.unpaidMmk > 0 && (
                      <div className="text-xs font-bold text-rose-600 mm-num">
                        {t('unpaid_lbl')} {formatMmk(s.unpaidMmk)}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {s.docType === 'quotation' && (
                      <button
                        onClick={() => convertQuoteToSale(s.id)}
                        className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t('btn_confirm')}
                      </button>
                    )}
                    {s.unpaidMmk > 0 && s.docType === 'sale' && (
                      <button
                        onClick={() => {
                          setPaySale(s);
                          setPayAmount(String(s.unpaidMmk));
                        }}
                        className="px-3 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                      >
                        <Banknote className="w-3.5 h-3.5" /> {t('btn_collect_pay')}
                      </button>
                    )}
                    <button
                      onClick={() => setVoucherSale(s)}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> {t('btn_voucher')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {filteredSales.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            {t('no_sales_found')}
          </div>
        )}
      </div>

      {/* NEW SALE MODAL */}
      {newSaleOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveSale}
            className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl max-h-[94vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">{t('modal_new_sale_title')}</h3>
              <button
                type="button"
                onClick={() => setNewSaleOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'sale', label: t('doc_sale') },
                  { id: 'quotation', label: t('doc_quote') },
                  { id: 'sample', label: 'Sample' },
                  { id: 'gift', label: 'Gift' },
                ] as const
              ).map((dt) => (
                <button
                  key={dt.id}
                  type="button"
                  onClick={() => setDocType(dt.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    docType === dt.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {dt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('customer_lbl')}
                </label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                  <option value="__custom__">{t('other_customer_opt')}</option>
                </select>
                {customerId === '__custom__' && (
                  <input
                    type="text"
                    required
                    placeholder={t('other_customer_ph')}
                    value={customCustomerName}
                    onChange={(e) => setCustomCustomerName(e.target.value)}
                    className="mt-2 w-full h-10 px-3 rounded-xl border border-amber-400 text-sm"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('date')}</label>
                <input
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('from_wh_lbl')}
              </label>
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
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

            {/* Batch & Size Blocks (supports 1 batch or Mixed Batches in 1 voucher!) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">{t('sale_size_hint')}</label>
                <span className="text-xs font-extrabold text-amber-700 mm-num">
                  {t('total')}: {formatNumber(totalFormQty)} {t('pair_unit')}
                </span>
              </div>

              {batchBlocks.map((blk, blkIdx) => {
                const blkBatch = state.batches.find((b) => b.id === blk.batchId);
                const blkProductId = blkBatch?.productId || 'prod_vanguard';
                const blkVariants = state.variants
                  .filter((v) => v.productId === blkProductId)
                  .sort((a, b) => a.sortOrder - b.sortOrder);
                const blkQty = Object.values(blk.sizeQtys).reduce(
                  (s, v) => s + (Number(v) || 0),
                  0
                );
                const blkCost = getBatchUnitCost(blk.batchId);

                return (
                  <div
                    key={blk.key}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={blk.batchId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setBatchBlocks((prev) =>
                            prev.map((item) =>
                              item.key === blk.key
                                ? { ...item, batchId: nextId, sizeQtys: {} }
                                : item
                            )
                          );
                        }}
                        className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs sm:text-sm bg-white font-bold text-slate-900"
                      >
                        {arrivedBatches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.roundLabel} — {b.batchCode}
                          </option>
                        ))}
                      </select>

                      <span className="text-xs font-bold text-slate-600 mm-num shrink-0">
                        {formatNumber(blkQty)} {t('pair_unit')}
                        {canViewCostProfit && blkCost > 0 ? ` • ${formatNumber(blkCost)}` : ''}
                      </span>

                      {batchBlocks.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBatchBlocks((prev) =>
                              prev.filter((item) => item.key !== blk.key)
                            )
                          }
                          className="px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          {t('remove_batch_btn')}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {blkVariants.map((v) => {
                        const whAvail = state.stockBalances
                          .filter((b) => b.variantId === v.id && b.warehouseId === warehouseId)
                          .reduce((s, b) => s + b.qtyOnHand, 0);
                        return (
                          <div
                            key={`${blk.key}_${v.id}`}
                            className="bg-white border border-slate-200 rounded-xl p-1.5 text-center"
                          >
                            <div className="text-xs font-extrabold text-slate-800">
                              Sz {v.sizeLabel}
                            </div>
                            <div
                              className={`text-[10px] font-semibold mb-1 mm-num ${
                                whAvail === 0 ? 'text-rose-500' : 'text-emerald-700'
                              }`}
                            >
                              {t('remaining_short')} {whAvail}
                            </div>
                            <input
                              type="number"
                              min={0}
                              placeholder="0"
                              value={blk.sizeQtys[v.id] || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBatchBlocks((prev) =>
                                  prev.map((item) =>
                                    item.key === blk.key
                                      ? {
                                          ...item,
                                          sizeQtys: { ...item.sizeQtys, [v.id]: val },
                                        }
                                      : item
                                  )
                                );
                              }}
                              className="w-full h-9 text-center font-bold text-sm rounded-lg border border-slate-300 bg-white mm-num"
                            />
                          </div>
                        );
                      })}
                    </div>
                    {blkIdx === batchBlocks.length - 1 && arrivedBatches.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const used = new Set(batchBlocks.map((b) => b.batchId));
                          const nextUnused =
                            arrivedBatches.find((b) => !used.has(b.id))?.id ||
                            arrivedBatches[0]?.id ||
                            'bat_7';
                          setBatchBlocks((prev) => [
                            ...prev,
                            {
                              key: `blk_${Date.now()}`,
                              batchId: nextUnused,
                              sizeQtys: {},
                            },
                          ]);
                        }}
                        className="w-full py-2 rounded-lg border border-dashed border-amber-400 bg-amber-50/70 hover:bg-amber-100/70 text-amber-900 font-bold text-xs cursor-pointer transition"
                      >
                        {t('btn_add_batch_line')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {docType !== 'sample' && docType !== 'gift' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('sell_price_lbl')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-base font-extrabold mm-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('cashback_per_pair_lbl')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={cashbackPerPair}
                    onChange={(e) => setCashbackPerPair(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-base font-bold mm-num"
                  />
                </div>
              </div>
            )}

            {docType === 'sale' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('pay_status_lbl')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'full', label: t('pay_full') },
                      { id: 'credit', label: t('pay_credit') },
                      { id: 'partial', label: t('pay_partial') },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPayMode(m.id)}
                      className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                        payMode === m.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {payMode !== 'full' && (
                  <div className="grid grid-cols-2 gap-2">
                    {payMode === 'partial' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          {t('paid_now_lbl')}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={partialPaid}
                          onChange={(e) => setPartialPaid(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white font-bold mm-num"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {t('credit_days_lbl')}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={creditDays}
                        onChange={(e) => setCreditDays(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white font-bold mm-num"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-300">{t('total_due_lbl')}</div>
                <div className="text-xl font-extrabold text-amber-400 mm-num">
                  {formatMmk(formTotalSale)}
                </div>
              </div>
              {canViewCostProfit && (
                <div className="text-right">
                  <div className="text-xs text-slate-300 mm-num">
                    {t('unit_cost_lbl')}:{' '}
                    {formatMmk(
                      totalFormQty > 0
                        ? Math.round(formTotalCost / totalFormQty)
                        : getBatchUnitCost(batchBlocks[0]?.batchId || 'bat_8')
                    )}
                  </div>
                  <div
                    className={`text-base font-extrabold mm-num ${
                      formProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {t('est_profit_lbl')} {formatMmk(formProfit)}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t('notes')}</label>
              <input
                type="text"
                placeholder={t('sale_note_ph')}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={totalFormQty <= 0}
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 font-extrabold rounded-xl text-base cursor-pointer"
            >
              {docType === 'quotation'
                ? t('save_quote_btn')
                : `${t('save_sale_btn')} (${totalFormQty} ${t('pair_unit')})`}
            </button>
          </form>
        </div>
      )}

      {/* Collect Payment Modal */}
      {paySale && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              collectSalePayment(paySale.id, Number(payAmount) || 0);
              setPaySale(null);
            }}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">{t('modal_pay_title')}</h3>
              <button
                type="button"
                onClick={() => setPaySale(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 text-sm">
              <div className="font-bold text-slate-900">{paySale.customerName}</div>
              <div className="text-xs text-slate-500 mm-num">
                {t('voucher_title')} #{paySale.invoiceNo} • {t('unpaid_lbl')}{' '}
                <span className="font-bold text-rose-600">{formatMmk(paySale.unpaidMmk)}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('received_amount_lbl')}
              </label>
              <input
                type="number"
                min={1}
                max={paySale.unpaidMmk}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full h-12 px-3 rounded-xl border border-slate-300 text-lg font-extrabold mm-num"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-base cursor-pointer"
            >
              {t('confirm_pay_btn')}
            </button>
          </form>
        </div>
      )}

      {/* Voucher / Receipt View Modal */}
      {activeVoucher && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setVoucherSale(null)}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <h3 className="font-bold text-base text-slate-900">
                {t('voucher_title')} #{activeVoucher.invoiceNo}
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => {
                    const ok = openFormalA4Pdf(activeVoucher, state, lang);
                    if (!ok) {
                      showToast(
                        lang === 'en'
                          ? 'Popup blocked — please allow popups to open Print Preview'
                          : 'Popup ပိတ်ထားပါသည် — Print ဖွင့်ရန် Popup ခွင့်ပြုပေးပါ'
                      );
                    }
                  }}
                  className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> {lang === 'en' ? 'Print' : 'Print'}
                </button>
                <button
                  disabled={pdfSaving}
                  onClick={async () => {
                    if (pdfSaving) return;
                    setPdfSaving(true);
                    try {
                      const fileName = await downloadFormalA4Pdf(activeVoucher, state, lang);
                      if (fileName) {
                        showToast(
                          lang === 'en'
                            ? `Saved PDF: ${fileName}`
                            : `PDF သိမ်းပြီးပါပြီ — ${fileName}`
                        );
                      } else {
                        showToast(
                          lang === 'en'
                            ? 'Could not generate PDF — try Print preview'
                            : 'PDF ထုတ်မရပါ — Print မှတဆင့် စမ်းကြည့်ပါ'
                        );
                      }
                    } finally {
                      setPdfSaving(false);
                    }
                  }}
                  className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />{' '}
                  {pdfSaving
                    ? lang === 'en'
                      ? 'Saving...'
                      : 'သိမ်းနေသည်...'
                    : 'Save PDF'}
                </button>
                {isOwnerAdmin && (
                  <>
                    <button
                      onClick={() => {
                        setEditingSale(activeVoucher);
                        setEditCustomer(activeVoucher.customerName);
                        setEditDate(activeVoucher.saleDate);
                        setEditPrice(String(activeVoucher.unitSellPriceMmk));
                        setEditCashback(String(activeVoucher.cashbackMmk || 0));
                        setEditDueDate(activeVoucher.creditDueDate || '');
                        setEditNotes(activeVoucher.notes || '');
                      }}
                      className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> {lang === 'en' ? 'Edit' : 'ပြင်မည်'}
                    </button>
                    <button
                      onClick={() => {
                        setVoidTarget(activeVoucher);
                        setVoidReason('');
                      }}
                      className="px-2.5 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> {lang === 'en' ? 'Void' : 'ပယ်ဖျက်'}
                    </button>
                  </>
                )}
                <button
                  onClick={() => setVoucherSale(null)}
                  className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <div className="font-extrabold text-lg text-slate-900">
                  {state.settings.companyName}
                </div>
                <div className="text-xs text-slate-500">
                  {activeVoucher.docType === 'quotation'
                    ? t('voucher_quote_sub')
                    : t('voucher_sale_sub')}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">{t('customer_lbl')}:</span>{' '}
                  <span className="font-bold text-slate-900">{activeVoucher.customerName}</span>
                </div>
                <div className="text-right mm-num">
                  <span className="text-slate-500">{t('date')}:</span>{' '}
                  <span className="font-bold">{activeVoucher.saleDate}</span>
                </div>
                <div className="mm-num">
                  <span className="text-slate-500">{t('voucher_title')}:</span>{' '}
                  <span className="font-bold">#{activeVoucher.invoiceNo}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">{t('status')}:</span>{' '}
                  <span className="font-bold">
                    {activeVoucher.unpaidMmk > 0 ? t('tab_unpaid') : t('paid_cleared')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">{t('voucher_batch_lbl')}:</span>{' '}
                  <span className="font-bold text-slate-900">
                    {formatSaleBatches(activeVoucher)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">{t('voucher_wh_lbl')}:</span>{' '}
                  <span className="font-bold text-slate-900">
                    {activeVoucherWh?.name || 'Dagon Sait Kan'}
                  </span>
                </div>
              </div>

              <table className="w-full text-xs border-t border-b border-slate-200">
                <thead>
                  <tr className="bg-slate-50 text-slate-600">
                    <th className="py-2 px-2 text-left">{t('size')}</th>
                    <th className="py-2 px-2 text-right">{t('qty')}</th>
                    <th className="py-2 px-2 text-right">{t('price')}</th>
                    <th className="py-2 px-2 text-right">{t('amount')}</th>
                    <th className="py-2 px-2 text-right no-print">{t('col_return')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeVoucher.items.map((it) => {
                    const v = state.variants.find((x) => x.id === it.variantId);
                    const itBatch = state.batches.find(
                      (b) => b.id === (it.batchId || activeVoucher.batchId)
                    );
                    const netQty = it.qty - it.returnedQty;
                    return (
                      <tr key={it.id}>
                        <td className="py-2 px-2 font-bold">
                          Size {v?.sizeLabel}
                          {activeVoucherHasMixedBatches && itBatch && (
                            <span className="ml-1.5 text-[10px] font-semibold bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                              {itBatch.roundLabel}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right mm-num">
                          {netQty}
                          {it.returnedQty > 0 && (
                            <span className="text-rose-600 ml-1">(-{it.returnedQty})</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right mm-num">
                          {formatNumber(it.sellPriceMmk)}
                        </td>
                        <td className="py-2 px-2 text-right font-bold mm-num">
                          {formatNumber(it.lineTotalMmk)}
                        </td>
                        <td className="py-2 px-2 text-right no-print">
                          {netQty > 0 && activeVoucher.docType !== 'quotation' && (
                            <button
                              onClick={() => {
                                const origBatchId = it.batchId || activeVoucher.batchId || 'bat_8';
                                const otherVar =
                                  vanguardVariants.find((vv) => vv.id !== it.variantId) ||
                                  vanguardVariants[0];
                                setReturnTarget({
                                  sale: activeVoucher,
                                  itemId: it.id,
                                  variantId: it.variantId,
                                  batchId: origBatchId,
                                  sizeLabel: v?.sizeLabel || '',
                                  maxQty: netQty,
                                });
                                setRetMode('exchange');
                                setReturnQty('1');
                                setReturnNote('');
                                setExToVariantId(otherVar?.id || it.variantId);
                                setExToBatchId(origBatchId);
                                setExWarehouseId(
                                  activeVoucher.warehouseId || state.warehouses[0]?.id || 'wh_dsk'
                                );
                                setExCondition('good');
                                setExDate(todayIso());
                              }}
                              className="text-[#1E5AA8] hover:underline font-bold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />{' '}
                              {lang === 'en' ? 'Return / Exch' : 'ပြန်အပ် / လဲ'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="space-y-1 text-sm">
                <div className="flex justify-between font-bold">
                  <span>
                    {t('total')} ({formatNumber(activeVoucher.totalQty)} {t('pair_unit')})
                  </span>
                  <span className="mm-num">{formatMmk(activeVoucher.totalSaleMmk)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>{t('paid_amount_lbl')}</span>
                  <span className="mm-num">{formatMmk(activeVoucher.paidMmk)}</span>
                </div>
                {activeVoucher.unpaidMmk > 0 && (
                  <div className="flex justify-between text-xs font-bold text-rose-600">
                    <span>{t('unpaid_lbl')}</span>
                    <span className="mm-num">{formatMmk(activeVoucher.unpaidMmk)}</span>
                  </div>
                )}
              </div>

              {/* Exchange History for this Voucher */}
              {(() => {
                const voucherExchanges = (state.sizeExchanges || []).filter(
                  (ex) =>
                    ex.saleId === activeVoucher.id ||
                    ex.invoiceNo.toLowerCase() === activeVoucher.invoiceNo.toLowerCase()
                );
                if (voucherExchanges.length === 0) return null;
                return (
                  <div className="mt-4 pt-3 border-t border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-[#1E5AA8]">
                      {lang === 'en'
                        ? `Size Exchange History (${voucherExchanges.length})`
                        : `ဆိုဒ်လဲလှယ်ထားသော မှတ်တမ်း (${voucherExchanges.length})`}
                    </div>
                    <div className="space-y-1.5">
                      {voucherExchanges.map((ex) => (
                        <div
                          key={ex.id}
                          className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-slate-900">
                            <span>
                              Size {ex.fromSize} ({ex.condition === 'good' ? `+${ex.qty} In` : 'Damaged'}) → Size {ex.toSize} (-{ex.qty} Out)
                            </span>
                            <span className="text-[11px] text-slate-500 mm-num">{ex.exchangeDate}</span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Batch: {ex.fromBatchLabel} → {ex.toBatchLabel} • {ex.warehouseName} •{' '}
                            <strong className="text-[#1E5AA8]">
                              {lang === 'en' ? 'By:' : 'လဲပေးသူ:'} {ex.handledBy}
                            </strong>
                          </div>
                          {ex.note && (
                            <div className="text-[11px] text-slate-500">Note: {ex.note}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Return / Size Exchange Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (retMode === 'exchange') {
                exchangeSaleItem({
                  saleId: returnTarget.sale.id,
                  saleItemId: returnTarget.itemId,
                  qty: Number(returnQty) || 1,
                  toVariantId: exToVariantId,
                  toBatchId: exToBatchId,
                  warehouseId: exWarehouseId,
                  condition: exCondition,
                  exchangeDate: exDate,
                  note: returnNote,
                });
              } else if (isOwnerAdmin) {
                returnSaleItem(
                  returnTarget.sale.id,
                  returnTarget.itemId,
                  Number(returnQty) || 0,
                  returnNote
                );
              }
              setReturnTarget(null);
            }}
            className="bg-white w-full max-w-md rounded-2xl p-5 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-bold text-base text-slate-900">
              {lang === 'en'
                ? `Size ${returnTarget.sizeLabel} — Return / Exchange (#${returnTarget.sale.invoiceNo})`
                : `Size ${returnTarget.sizeLabel} — ပြန်အပ် / ဆိုဒ်လဲ (#${returnTarget.sale.invoiceNo})`}
            </h3>

            {/* Mode Switcher: Exchange (All Staff) vs Return/Refund (Michael Only) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRetMode('exchange')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                  retMode === 'exchange'
                    ? 'bg-[#1E5AA8] text-white border-[#1E5AA8]'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {lang === 'en' ? 'Size Exchange' : 'ဆိုဒ်ပြန်လဲမည်'}
              </button>
              <button
                type="button"
                disabled={!isOwnerAdmin}
                onClick={() => isOwnerAdmin && setRetMode('return')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold border-2 transition ${
                  !isOwnerAdmin
                    ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                    : retMode === 'return'
                    ? 'bg-rose-600 text-white border-rose-600 cursor-pointer'
                    : 'bg-slate-50 text-slate-700 border-slate-200 cursor-pointer'
                }`}
                title={!isOwnerAdmin ? 'Michael (Owner) Only' : ''}
              >
                {lang === 'en'
                  ? isOwnerAdmin
                    ? 'Return / Refund'
                    : 'Return (Owner Only)'
                  : isOwnerAdmin
                  ? 'ငွေပြန်အမ်း / ပြန်အပ်'
                  : 'ပြန်အပ် (Michael သာ)'}
              </button>
            </div>

            {retMode === 'exchange' ? (
              <div className="space-y-3">
                <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-[#1E3A6D] leading-relaxed">
                  {lang === 'en'
                    ? 'Original invoice stays untouched. Appends an EXCH column at the end of that Batch table on Google Sheet VANGUARD (-In / +Out, Date, Invoice # & Staff) and updates Stock.'
                    : 'မူလဘောက်ချာငွေပမာဏ မပြောင်းပါ — Google Sheet ရှိ သက်ဆိုင်ရာ Batch ဇယား နောက်ဆုံး Column မှာ (-ပြန်အဝင် / +အထွက်)၊ ရက်စွဲ၊ ဘောက်ချာနံပါတ်နှင့် လဲပေးသူအမည် ထည့်ပြီး Stock ပါ Update လုပ်ပေးပါမည်။'}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      {lang === 'en'
                        ? `Qty (max ${returnTarget.maxQty})`
                        : `အရေအတွက် (အများဆုံး ${returnTarget.maxQty} ရံ)`}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={returnTarget.maxQty}
                      required
                      value={returnQty}
                      onChange={(e) => setReturnQty(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold mm-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      {lang === 'en' ? 'Exchange Date' : 'လဲပေးသည့်နေ့'}
                    </label>
                    <input
                      type="date"
                      required
                      value={exDate}
                      onChange={(e) => setExDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'en'
                      ? `Returned Shoe Condition (Size ${returnTarget.sizeLabel})`
                      : `ပြန်လာအပ်သော ဖိနပ်အခြေအနေ (Size ${returnTarget.sizeLabel})`}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setExCondition('good')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        exCondition === 'good'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {lang === 'en' ? 'Good (+Restock)' : 'အကောင်း (+Stock ပြန်ပေါင်း)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExCondition('damaged')}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        exCondition === 'damaged'
                          ? 'bg-amber-50 border-amber-500 text-amber-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {lang === 'en' ? 'Damaged (No Restock)' : 'ပျက်စီး (Stock ပြန်မပေါင်း)'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      {lang === 'en' ? 'New Size Out (-)' : 'ထုတ်ပေးမည့် ဆိုဒ်အသစ် (-)'}
                    </label>
                    <select
                      value={exToVariantId}
                      onChange={(e) => setExToVariantId(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                    >
                      {vanguardVariants.map((vv) => {
                        const avail = state.stockBalances
                          .filter((b) => b.variantId === vv.id && b.warehouseId === exWarehouseId)
                          .reduce((s, b) => s + b.qtyOnHand, 0);
                        return (
                          <option key={vv.id} value={vv.id}>
                            Size {vv.sizeLabel} ({avail} {lang === 'en' ? 'avail' : 'ရံ'})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      {lang === 'en' ? 'Replacement Batch' : 'ထုတ်ပေးမည့် Batch'}
                    </label>
                    <select
                      value={exToBatchId}
                      onChange={(e) => setExToBatchId(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-300 text-xs font-bold"
                    >
                      {arrivedBatches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.roundLabel} ({b.batchCode})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('warehouse')}
                  </label>
                  <select
                    value={exWarehouseId}
                    onChange={(e) => setExWarehouseId(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 text-sm"
                  >
                    {state.warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('notes')}
                  </label>
                  <input
                    type="text"
                    placeholder={
                      lang === 'en'
                        ? 'e.g. Size too tight, 6-month warranty exchange...'
                        : 'ဥပမာ- ဆိုဒ်ကျပ်လို့ 42 မှ 43 ပြန်လဲပေး...'
                    }
                    value={returnNote}
                    onChange={(e) => setReturnNote(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('return_qty_lbl')} {returnTarget.maxQty} {t('pair_unit')})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={returnTarget.maxQty}
                    required
                    value={returnQty}
                    onChange={(e) => setReturnQty(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 font-bold mm-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('reason_label')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('return_reason_ph')}
                    value={returnNote}
                    onChange={(e) => setReturnNote(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className={`flex-1 py-2.5 text-white font-bold rounded-xl cursor-pointer ${
                  retMode === 'exchange' ? 'bg-[#1E5AA8] hover:bg-[#17488A]' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {retMode === 'exchange'
                  ? lang === 'en'
                    ? 'Confirm Size Exchange'
                    : 'ဆိုဒ်လဲမည်'
                  : t('confirm_return_btn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Michael-Only Edit Sale Modal */}
      {editingSale && isOwnerAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editSale(editingSale.id, {
                customerName: editCustomer,
                saleDate: editDate,
                unitSellPriceMmk: Number(editPrice) || 0,
                cashbackMmk: Number(editCashback) || 0,
                creditDueDate: editDueDate || undefined,
                notes: editNotes,
              });
              setEditingSale(null);
            }}
            className="bg-white w-full max-w-md rounded-2xl p-5 space-y-3.5 shadow-2xl"
          >
            <h3 className="font-bold text-base text-slate-900">
              {lang === 'en' ? 'Edit Voucher' : 'ဘောက်ချာ ပြင်ဆင်မည်'} #{editingSale.invoiceNo}
            </h3>
            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('customer_lbl')}</label>
                <input
                  type="text"
                  required
                  value={editCustomer}
                  onChange={(e) => setEditCustomer(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t('date')}</label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">{t('sell_price_lbl')}</label>
                  <input
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-bold mm-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Cashback (Total MMK)</label>
                  <input
                    type="number"
                    min={0}
                    value={editCashback}
                    onChange={(e) => setEditCashback(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm mm-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {lang === 'en' ? 'Credit Due Date' : 'အကြွေးဆပ်ရက်'}
                  </label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('notes')}</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingSale(null)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-amber-500 text-slate-950 font-extrabold rounded-xl cursor-pointer"
              >
                {t('save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Michael-Only Void Sale Modal */}
      {voidTarget && isOwnerAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              voidSale(voidTarget.id, voidReason);
              setVoidTarget(null);
              setVoucherSale(null);
            }}
            className="bg-white w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <h3 className="font-bold text-base text-rose-700">
              {lang === 'en' ? 'Void / Cancel Voucher' : 'ဘောက်ချာ ပယ်ဖျက်မည်'} #{voidTarget.invoiceNo}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'en'
                ? `This will cancel voucher #${voidTarget.invoiceNo} (${voidTarget.totalQty} pairs), restore stock to warehouse, and clear it from Google Sheet.`
                : `ဘောက်ချာ #${voidTarget.invoiceNo} (${voidTarget.totalQty} ရံ) ကို ပယ်ဖျက်ပြီး စတော့ကို ဂိုဒေါင်ထဲပြန်ထည့်ကာ Google Sheet မှပါ ရှင်းပေးပါမည်။`}
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('reason_label')}
              </label>
              <input
                type="text"
                required
                placeholder={lang === 'en' ? 'e.g. Wrong price / duplicate' : 'ဥပမာ - ဈေးမှားရိုက်မိ / ထပ်နေသည်'}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-rose-600 text-white font-bold rounded-xl cursor-pointer"
              >
                {lang === 'en' ? 'Confirm Void' : 'ပယ်ဖျက်မည်'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
