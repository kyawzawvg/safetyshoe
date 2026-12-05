import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  X,
  Wallet,
  Search,
} from 'lucide-react';
import { CashCategory, CashDirection } from '../types';
import { useAppStore } from '../store/AppStore';
import { calculateCashSummary, formatMmk, todayIso } from '../lib/calculations';
import { CASH_CATEGORY_LABELS_I18N } from '../i18n/translations';
import { useBackHandler } from '../lib/backNavigation';

interface Props {
  initialAction?: string;
}

export const CashBookScreen: React.FC<Props> = ({ initialAction }) => {
  const { state, lang, t, addCashTransaction, deleteCashTransaction } = useAppStore();
  const categoryLabels = CASH_CATEGORY_LABELS_I18N[lang];

  const [dirFilter, setDirFilter] = useState<'all' | 'in' | 'out'>('all');
  const [search, setSearch] = useState('');
  const [modalDir, setModalDir] = useState<CashDirection | null>(
    initialAction === 'new-cash' ? 'out' : null
  );

  const [txDate, setTxDate] = useState(todayIso());
  const [category, setCategory] = useState<CashCategory>('car_gas_worker');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  useBackHandler(Boolean(modalDir), () => setModalDir(null));

  const summary = calculateCashSummary(state.cashTransactions);

  const openModal = (dir: CashDirection) => {
    setModalDir(dir);
    setCategory(dir === 'in' ? 'sale_payment' : 'car_gas_worker');
    setAmount('');
    setNote('');
    setTxDate(todayIso());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalDir) return;
    const amt = Number(amount) || 0;
    if (amt <= 0) return;

    addCashTransaction({
      txDate,
      direction: modalDir,
      category,
      amountMmk: amt,
      note: note.trim() || categoryLabels[category],
    });
    setModalDir(null);
  };

  const filtered = state.cashTransactions.filter((tx) => {
    if (dirFilter !== 'all' && tx.direction !== dirFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        tx.note.toLowerCase().includes(q) ||
        categoryLabels[tx.category].toLowerCase().includes(q) ||
        tx.txDate.includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Balance Hero Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-amber-400" />
              {t('avail_cash_lbl')}
            </div>
            <div className="text-3xl font-extrabold text-amber-400 mt-1 mm-num">
              {formatMmk(summary.availableBalance, true)}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:text-right">
            <div className="bg-white/10 rounded-xl px-3.5 py-2.5">
              <div className="text-emerald-300">{t('total_cash_in')}</div>
              <div className="font-extrabold text-sm mt-0.5 mm-num">
                {formatMmk(summary.totalIn)}
              </div>
            </div>
            <div className="bg-white/10 rounded-xl px-3.5 py-2.5">
              <div className="text-rose-300">{t('total_cash_out')}</div>
              <div className="font-extrabold text-sm mt-0.5 mm-num">
                {formatMmk(summary.totalOut)}
              </div>
            </div>
          </div>
        </div>

        {/* Big Clear Cash In / Cash Out Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            onClick={() => openModal('in')}
            className="py-3.5 px-4 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold rounded-xl flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
          >
            <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" /> {t('btn_cash_in')}
          </button>
          <button
            onClick={() => openModal('out')}
            className="py-3.5 px-4 bg-rose-500 hover:bg-rose-600 text-white font-extrabold rounded-xl flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
          >
            <ArrowUpRight className="w-5 h-5 stroke-[2.5]" /> {t('btn_cash_out')}
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex gap-1.5">
          {[
            { id: 'all', label: t('all') },
            { id: 'in', label: t('filter_cash_in') },
            { id: 'out', label: t('filter_cash_out') },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setDirFilter(f.id as typeof dirFilter)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${
                dirFilter === f.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={t('search_cash_ph')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-10 pr-4 bg-white rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </div>

      {/* Daily Cash List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-800">
          {t('daily_cash_list')} ({filtered.length} {t('rows_unit')})
        </div>
        <div className="divide-y divide-slate-100">
          {filtered.map((tx) => (
            <div
              key={tx.id}
              className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    tx.direction === 'in'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {tx.direction === 'in' ? (
                    <ArrowDownLeft className="w-5 h-5" />
                  ) : (
                    <ArrowUpRight className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 break-words">
                    {tx.id === 'tx_hist_in' && lang === 'en'
                      ? 'Historical Cash In Carry Forward (Jan 2024 – Oct 2, 2026 Excel)'
                      : tx.id === 'tx_hist_out' && lang === 'en'
                      ? 'Historical Cash Out Carry Forward (Jan 2024 – Oct 2, 2026 Excel)'
                      : tx.note}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="mm-num">{tx.txDate}</span>
                    <span>•</span>
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md text-[11px] font-medium">
                      {categoryLabels[tx.category]}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div
                  className={`font-extrabold text-sm sm:text-base mm-num ${
                    tx.direction === 'in' ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {tx.direction === 'in' ? '+' : '-'}
                  {formatMmk(tx.amountMmk)}
                </div>
                {!tx.id.startsWith('tx_hist_') && (
                  <button
                    onClick={() => deleteCashTransaction(tx.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title={t('delete_title')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Cash Modal */}
      {modalDir && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">
                {modalDir === 'in' ? t('modal_cash_in_title') : t('modal_cash_out_title')}
              </h3>
              <button
                type="button"
                onClick={() => setModalDir(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t('date')}</label>
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('category_lbl')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CashCategory)}
                  className="w-full h-11 px-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {Object.entries(categoryLabels).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('amount_mmk_lbl')}
              </label>
              <input
                type="number"
                min={1}
                step="any"
                required
                placeholder={t('amount_ph')}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-12 px-3 rounded-xl border border-slate-300 text-xl font-extrabold mm-num"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('note_cash_lbl')}
              </label>
              <input
                type="text"
                required
                placeholder={t('note_cash_ph')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              className={`w-full py-3.5 font-extrabold rounded-xl text-base cursor-pointer ${
                modalDir === 'in'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-rose-600 hover:bg-rose-700 text-white'
              }`}
            >
              {t('save')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
