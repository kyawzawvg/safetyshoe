import React, { useState } from 'react';
import {
  Plus,
  Search,
  Printer,
  RotateCcw,
  Banknote,
  CheckCircle2,
  X,
  FileText,
} from 'lucide-react';
import { Sale, SaleDocType } from '../types';
import { useAppStore } from '../store/AppStore';
import {
  calculateBatchLandedCost,
  formatMmk,
  formatNumber,
  todayIso,
} from '../lib/calculations';

interface Props {
  initialAction?: string;
}

export const SalesScreen: React.FC<Props> = ({ initialAction }) => {
  const {
    state,
    canViewCostProfit,
    createSale,
    collectSalePayment,
    returnSaleItem,
    convertQuoteToSale,
  } = useAppStore();

  const [filterTab, setFilterTab] = useState<'all' | 'unpaid' | 'quotation' | 'sample'>('all');
  const [search, setSearch] = useState('');
  const [newSaleOpen, setNewSaleOpen] = useState(initialAction === 'new-sale');
  const [voucherSale, setVoucherSale] = useState<Sale | null>(null);
  const [paySale, setPaySale] = useState<Sale | null>(null);
  const [payAmount, setPayAmount] = useState('');

  // Return modal
  const [returnTarget, setReturnTarget] = useState<{
    sale: Sale;
    itemId: string;
    sizeLabel: string;
    maxQty: number;
  } | null>(null);
  const [returnQty, setReturnQty] = useState('1');
  const [returnNote, setReturnNote] = useState('');

  // New Sale form state
  const [docType, setDocType] = useState<SaleDocType>('sale');
  const [saleDate, setSaleDate] = useState(todayIso());
  const [customerId, setCustomerId] = useState('cus_maxenergy');
  const [customCustomerName, setCustomCustomerName] = useState('');
  const [warehouseId, setWarehouseId] = useState(state.warehouses[0]?.id || 'wh_dsk');
  const [batchId, setBatchId] = useState('bat_8');
  const [sellPrice, setSellPrice] = useState('105000');
  const [sizeQtys, setSizeQtys] = useState<Record<string, string>>({});
  const [cashbackPerPair, setCashbackPerPair] = useState('0');
  const [payMode, setPayMode] = useState<'full' | 'credit' | 'partial'>('full');
  const [partialPaid, setPartialPaid] = useState('');
  const [creditDays, setCreditDays] = useState('7');
  const [notes, setNotes] = useState('');

  const customers = state.contacts.filter(
    (c) => c.contactType === 'customer' || c.contactType === 'both'
  );
  const selectedBatch = state.batches.find((b) => b.id === batchId);
  const selectedProductId = selectedBatch?.productId || 'prod_vanguard';
  const batchVariants = state.variants
    .filter((v) => v.productId === selectedProductId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const batchCostInfo = selectedBatch
    ? calculateBatchLandedCost(
        selectedBatch,
        state.batchCosts,
        state.batchItems,
        state.settings.costRoundingMode
      )
    : null;
  const unitCost = batchCostInfo?.unitLandedCostMmk || 0;

  const totalFormQty = Object.values(sizeQtys).reduce((s, v) => s + (Number(v) || 0), 0);
  const effectiveUnitPrice =
    docType === 'sample' || docType === 'gift' ? 0 : Number(sellPrice) || 0;
  const formTotalSale = totalFormQty * effectiveUnitPrice;
  const formCashback = totalFormQty * (Number(cashbackPerPair) || 0);
  const formProfit = formTotalSale - totalFormQty * unitCost - formCashback;

  const handleSaveSale = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMap: Record<string, number> = {};
    for (const [vid, val] of Object.entries(sizeQtys)) {
      const n = Number(val) || 0;
      if (n > 0) cleanMap[vid] = n;
    }
    if (Object.keys(cleanMap).length === 0) return;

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
      batchId,
      unitSellPriceMmk: effectiveUnitPrice,
      sizeQtys: cleanMap,
      cashbackMmk: formCashback,
      paidMmk,
      creditDueDate,
      notes,
      recordCashIn: paidMmk > 0 && docType === 'sale',
    });

    setNewSaleOpen(false);
    setSizeQtys({});
    setNotes('');
    setCashbackPerPair('0');
    setVoucherSale(created);
  };

  const filteredSales = state.sales.filter((s) => {
    if (filterTab === 'unpaid' && !(s.docType === 'sale' && s.unpaidMmk > 0)) return false;
    if (filterTab === 'quotation' && s.docType !== 'quotation') return false;
    if (filterTab === 'sample' && s.docType !== 'sample' && s.docType !== 'gift')
      return false;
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

  return (
    <div className="space-y-4">
      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'အားလုံး' },
            { id: 'unpaid', label: 'အကြွေးကျန်' },
            { id: 'quotation', label: 'ဈေးနှုန်းတင်ပြချက်' },
            { id: 'sample', label: 'Sample / Gift' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setFilterTab(t.id as typeof filterTab)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer ${
                filterTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setNewSaleOpen(true)}
          className="px-4 py-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl flex items-center justify-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" /> အရောင်း / ဘောက်ချာ အသစ်ထည့်
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="ဖောက်သည်အမည် သို့မဟုတ် ဘောက်ချာနံပါတ် ရှာရန်..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-11 pl-10 pr-4 bg-white rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-amber-500"
        />
      </div>

      {/* Sales Cards List */}
      <div className="space-y-2.5">
        {filteredSales.map((s) => {
          const batch = state.batches.find((b) => b.id === s.batchId);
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
                        ဈေးနှုန်းတင်ပြချက် (Quote)
                      </span>
                    )}
                    {(s.docType === 'sample' || s.docType === 'gift') && (
                      <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        {s.docType === 'sample' ? 'Sample' : 'Gift'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mm-num">
                    {s.saleDate} • {batch?.roundLabel || 'Batch'} •{' '}
                    <span className="font-bold text-slate-700">
                      {formatNumber(s.totalQty)} ရံ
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
                        အမြတ်: {formatMmk(s.grossProfitMmk)}
                      </div>
                    )}
                    {s.unpaidMmk > 0 && (
                      <div className="text-xs font-bold text-rose-600 mm-num">
                        ရရန်ကျန်: {formatMmk(s.unpaidMmk)}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {s.docType === 'quotation' && (
                      <button
                        onClick={() => convertQuoteToSale(s.id)}
                        className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> အတည်ပြု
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
                        <Banknote className="w-3.5 h-3.5" /> ငွေလက်ခံ
                      </button>
                    )}
                    <button
                      onClick={() => setVoucherSale(s)}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> ဘောက်ချာ
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {filteredSales.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            သက်ဆိုင်ရာ အရောင်းမှတ်တမ်း မရှိသေးပါ။
          </div>
        )}
      </div>

      {/* NEW SALE MODAL — Fast Size 36–45 Tap Grid */}
      {newSaleOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveSale}
            className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl max-h-[94vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">အရောင်း / ဘောက်ချာ အသစ်ထည့်မည်</h3>
              <button
                type="button"
                onClick={() => setNewSaleOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Doc Type Selector */}
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'sale', label: 'အရောင်း' },
                  { id: 'quotation', label: 'ဈေးတင်ပြ (Quote)' },
                  { id: 'sample', label: 'Sample' },
                  { id: 'gift', label: 'Gift' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDocType(t.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    docType === t.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ဖောက်သည်</label>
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
                  <option value="__custom__">+ အခြား ဖောက်သည်အမည် ရိုက်ထည့်မည်</option>
                </select>
                {customerId === '__custom__' && (
                  <input
                    type="text"
                    required
                    placeholder="ဖောက်သည်အမည်နှင့် ဖုန်းနံပါတ်"
                    value={customCustomerName}
                    onChange={(e) => setCustomCustomerName(e.target.value)}
                    className="mt-2 w-full h-10 px-3 rounded-xl border border-amber-400 text-sm"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ရက်စွဲ</label>
                <input
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ထွက်မည့် ဂိုဒေါင်</label>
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
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  အသုတ် (Batch) ရွေးပါ
                </label>
                <select
                  value={batchId}
                  onChange={(e) => {
                    setBatchId(e.target.value);
                    setSizeQtys({});
                  }}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  {state.batches
                    .filter((b) => b.status !== 'ordered')
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.roundLabel} — {b.batchCode}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Size 36–45 Quick Quantity Matrix */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  ဆိုဒ်အလိုက် ရောင်းအရေအတွက် ထည့်ပါ (လက်ကျန်ပါ တစ်ခါတည်းပြထားသည်)
                </label>
                <span className="text-xs font-extrabold text-amber-700 mm-num">
                  စုစုပေါင်း: {formatNumber(totalFormQty)} ရံ
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {batchVariants.map((v) => {
                  const whAvail = state.stockBalances
                    .filter((b) => b.variantId === v.id && b.warehouseId === warehouseId)
                    .reduce((s, b) => s + b.qtyOnHand, 0);
                  return (
                    <div
                      key={v.id}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-2 text-center"
                    >
                      <div className="text-xs font-extrabold text-slate-800">Sz {v.sizeLabel}</div>
                      <div
                        className={`text-[10px] font-semibold mb-1 mm-num ${
                          whAvail === 0 ? 'text-rose-500' : 'text-emerald-700'
                        }`}
                      >
                        ကျန် {whAvail}
                      </div>
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={sizeQtys[v.id] || ''}
                        onChange={(e) =>
                          setSizeQtys((prev) => ({ ...prev, [v.id]: e.target.value }))
                        }
                        className="w-full h-9 text-center font-bold text-sm rounded-lg border border-slate-300 bg-white mm-num"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Price & Cashback */}
            {docType !== 'sample' && docType !== 'gift' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    ၁ ရံ ရောင်းဈေး (MMK)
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
                    Cashback (၁ ရံလျှင် Ks)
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

            {/* Payment Status (Only for real Sales) */}
            {docType === 'sale' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <label className="block text-xs font-bold text-slate-700">
                  ငွေပေးချေမှု အခြေအနေ
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'full', label: 'လက်ငင်း အပြည့်' },
                      { id: 'credit', label: 'အကြွေး (Credit)' },
                      { id: 'partial', label: 'တစ်ဝက်ပေး' },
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
                          ယခုပေးချေငွေ (MMK)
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
                        အကြွေးရက် (Credit Days)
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

            {/* Live Calculation Preview */}
            <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-300">စုစုပေါင်း ကျသင့်ငွေ</div>
                <div className="text-xl font-extrabold text-amber-400 mm-num">
                  {formatMmk(formTotalSale)}
                </div>
              </div>
              {canViewCostProfit && (
                <div className="text-right">
                  <div className="text-xs text-slate-300 mm-num">
                    ၁ ရံ ကျသင့်ဈေး: {formatMmk(unitCost)}
                  </div>
                  <div
                    className={`text-base font-extrabold mm-num ${
                      formProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    ခန့်မှန်းအမြတ်: {formatMmk(formProfit)}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">မှတ်ချက်</label>
              <input
                type="text"
                placeholder="ဥပမာ - 1 Week Credit / Royal Express Delivery"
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
                ? 'ဈေးနှုန်းတင်ပြချက် သိမ်းမည်'
                : `ဘောက်ချာသိမ်းပြီး လက်ကျန်နှုတ်မည် (${totalFormQty} ရံ)`}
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
              <h3 className="font-bold text-lg text-slate-900">အကြွေးငွေ လက်ခံမည်</h3>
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
                ဘောက်ချာ #{paySale.invoiceNo} • ရရန်ကျန်:{' '}
                <span className="font-bold text-rose-600">{formatMmk(paySale.unpaidMmk)}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                လက်ခံရရှိသော ငွေပမာဏ (MMK)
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
              ငွေလက်ခံပြီး Cash Book ထဲ ထည့်မည်
            </button>
          </form>
        </div>
      )}

      {/* Voucher / Receipt View Modal (with Return button per size) */}
      {activeVoucher && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <h3 className="font-bold text-base text-slate-900">
                ဘောက်ချာ #{activeVoucher.invoiceNo}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-slate-900 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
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
                    ? 'ဈေးနှုန်းတင်ပြချက် (Quotation)'
                    : 'အရောင်းဘောက်ချာ (Sales Voucher)'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">ဖောက်သည်:</span>{' '}
                  <span className="font-bold text-slate-900">{activeVoucher.customerName}</span>
                </div>
                <div className="text-right mm-num">
                  <span className="text-slate-500">ရက်စွဲ:</span>{' '}
                  <span className="font-bold">{activeVoucher.saleDate}</span>
                </div>
                <div className="mm-num">
                  <span className="text-slate-500">ဘောက်ချာ:</span>{' '}
                  <span className="font-bold">#{activeVoucher.invoiceNo}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">အခြေအနေ:</span>{' '}
                  <span className="font-bold">
                    {activeVoucher.unpaidMmk > 0 ? 'အကြွေးကျန်' : 'ရှင်းပြီး'}
                  </span>
                </div>
              </div>

              <table className="w-full text-xs border-t border-b border-slate-200">
                <thead>
                  <tr className="bg-slate-50 text-slate-600">
                    <th className="py-2 px-2 text-left">Size</th>
                    <th className="py-2 px-2 text-right">အရေအတွက်</th>
                    <th className="py-2 px-2 text-right">ဈေးနှုန်း</th>
                    <th className="py-2 px-2 text-right">ကျသင့်ငွေ</th>
                    <th className="py-2 px-2 text-right no-print">ပြန်အပ်</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeVoucher.items.map((it) => {
                    const v = state.variants.find((x) => x.id === it.variantId);
                    const netQty = it.qty - it.returnedQty;
                    return (
                      <tr key={it.id}>
                        <td className="py-2 px-2 font-bold">Size {v?.sizeLabel}</td>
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
                                setReturnTarget({
                                  sale: activeVoucher,
                                  itemId: it.id,
                                  sizeLabel: v?.sizeLabel || '',
                                  maxQty: netQty,
                                });
                                setReturnQty('1');
                                setReturnNote('');
                              }}
                              className="text-rose-600 hover:underline font-bold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> ပြန်အပ်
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
                  <span>စုစုပေါင်း ({formatNumber(activeVoucher.totalQty)} ရံ)</span>
                  <span className="mm-num">{formatMmk(activeVoucher.totalSaleMmk)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>ပေးချေပြီးငွေ</span>
                  <span className="mm-num">{formatMmk(activeVoucher.paidMmk)}</span>
                </div>
                {activeVoucher.unpaidMmk > 0 && (
                  <div className="flex justify-between text-xs font-bold text-rose-600">
                    <span>ရရန်ကျန်ငွေ</span>
                    <span className="mm-num">{formatMmk(activeVoucher.unpaidMmk)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Return Item Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              returnSaleItem(
                returnTarget.sale.id,
                returnTarget.itemId,
                Number(returnQty) || 0,
                returnNote
              );
              setReturnTarget(null);
            }}
            className="bg-white w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <h3 className="font-bold text-base text-slate-900">
              ပစ္စည်းပြန်အပ် လက်ခံမည် (Size {returnTarget.sizeLabel})
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                ပြန်အပ်အရေအတွက် (အများဆုံး {returnTarget.maxQty} ရံ)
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
              <label className="block text-xs font-bold text-slate-600 mb-1">အကြောင်းအရာ</label>
              <input
                type="text"
                placeholder="ဥပမာ - ဆိုဒ်ပြန်လဲ"
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="flex-1 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                မလုပ်တော့ပါ
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-rose-600 text-white font-bold rounded-xl cursor-pointer"
              >
                ပြန်အပ်လက်ခံမည်
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
