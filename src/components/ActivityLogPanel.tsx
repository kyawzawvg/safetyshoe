import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Search,
  Download,
  FileSpreadsheet,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
  X,
} from 'lucide-react';
import { ActivityCategory, ActivityLog } from '../types';
import { useAppStore } from '../store/AppStore';

interface Props {
  compact?: boolean;
}

function inferCategory(log: ActivityLog): ActivityCategory {
  if (log.category) return log.category;
  const a = log.action.toLowerCase();
  if (/password|user|permission/.test(a)) return 'security';
  if (/sale|quote|return|exchange|credit|sample|gift/.test(a)) return 'sales';
  if (/stock|transfer|lost|count/.test(a)) return 'stock';
  if (/batch|cost/.test(a)) return 'batch';
  if (/cash/.test(a)) return 'cash';
  return 'settings';
}

function isHighRiskLog(log: ActivityLog): boolean {
  if (log.severity === 'high') return true;
  return /void|delete|edit|return|exchange|lost|adjust|password|reset|disable|permission/i.test(
    log.action
  );
}

const CATEGORY_LABELS: Record<ActivityCategory, { my: string; en: string; cls: string }> = {
  sales: { my: 'အရောင်း', en: 'Sales', cls: 'bg-blue-100 text-[#1E3A6D]' },
  stock: { my: 'လက်ကျန်', en: 'Stock', cls: 'bg-amber-100 text-amber-900' },
  batch: { my: 'အသုတ်', en: 'Batch', cls: 'bg-purple-100 text-purple-800' },
  cash: { my: 'ငွေစာရင်း', en: 'Cash', cls: 'bg-emerald-100 text-emerald-800' },
  security: { my: 'လုံခြုံရေး', en: 'Security', cls: 'bg-rose-100 text-rose-800' },
  settings: { my: 'ဆက်တင်', en: 'Settings', cls: 'bg-slate-200 text-slate-800' },
};

export const ActivityLogPanel: React.FC<Props> = ({ compact = false }) => {
  const { state, lang, refreshActivityLogsFromCloud, showToast } = useAppStore();
  const logs = state.activityLogs || [];

  const [search, setSearch] = useState('');
  const [actorFilter, setActorFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'high_risk' | ActivityCategory>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [syncingCloud, setSyncingCloud] = useState(false);

  const uniqueActors = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.actorName) set.add(l.actorName);
    }
    return [...set].sort();
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (actorFilter !== 'all' && log.actorName !== actorFilter) return false;
      const cat = inferCategory(log);
      if (categoryFilter === 'high_risk' && !isHighRiskLog(log)) return false;
      if (categoryFilter !== 'all' && categoryFilter !== 'high_risk' && cat !== categoryFilter) {
        return false;
      }
      const day = (log.timestamp || '').slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (q) {
        const hay = `${log.actorName} ${log.action} ${log.refNo || ''} ${log.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, actorFilter, categoryFilter, dateFrom, dateTo, search]);

  const hasFilters = Boolean(search || actorFilter !== 'all' || categoryFilter !== 'all' || dateFrom || dateTo);

  const handleRefreshCloud = async () => {
    setSyncingCloud(true);
    const count = await refreshActivityLogsFromCloud();
    setSyncingCloud(false);
    showToast(
      lang === 'en'
        ? `Synced activity logs from Cloud (${count} records)`
        : `Cloud မှ မှတ်တမ်း (${count}) ခု ဆွဲယူစစ်ဆေးပြီးပါပြီ`
    );
  };

  const buildExportRows = () =>
    filtered.map((l) => ({
      DateTime: new Date(l.timestamp).toLocaleString(),
      ISO_Timestamp: l.timestamp,
      Staff: l.actorName,
      Role: l.actorRole,
      Category: inferCategory(l).toUpperCase(),
      Risk: isHighRiskLog(l) ? 'HIGH' : 'NORMAL',
      Action: l.action,
      RefNo: l.refNo || '',
      Details: l.detail,
    }));

  const handleExportExcel = () => {
    const rows = buildExportRows();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 22 },
      { wch: 24 },
      { wch: 16 },
      { wch: 10 },
      { wch: 12 },
      { wch: 10 },
      { wch: 24 },
      { wch: 14 },
      { wch: 58 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Vanguard Audit Log');
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Vanguard_Audit_Log_${stamp}.xlsx`);
    showToast(
      lang === 'en' ? 'Excel log file downloaded!' : 'Excel မှတ်တမ်းဖိုင် (.xlsx) Download ပြီးပါပြီ!'
    );
  };

  const handleExportCsv = () => {
    const rows = buildExportRows();
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]) as Array<keyof (typeof rows)[number]>;
    const csvCell = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvLines = [
      headers.map((h) => csvCell(h)).join(','),
      ...rows.map((r) => headers.map((h) => csvCell(String(r[h] ?? ''))).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vanguard_Audit_Log_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(
      lang === 'en' ? 'CSV log file downloaded!' : 'CSV မှတ်တမ်းဖိုင် Download ပြီးပါပြီ!'
    );
  };

  return (
    <div className="space-y-3">
      {/* Action / Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-600 font-semibold">
          {lang === 'en'
            ? `Showing ${filtered.length} of ${logs.length} entries`
            : `စုစုပေါင်း (${logs.length}) ခုအနက် (${filtered.length}) ခု ပြသနေသည်`}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={syncingCloud}
            onClick={() => void handleRefreshCloud()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DCE9F5] hover:bg-[#c7dcf0] text-[#1E3A6D] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
            {lang === 'en' ? 'Cloud Sync' : 'Cloud ဆွဲယူ'}
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel (.xlsx)
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E5AA8] hover:bg-[#17488A] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Filter Controls */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'}`}>
        <div className={`relative ${compact ? 'sm:col-span-2' : 'lg:col-span-2'}`}>
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Search voucher #, staff, or details...'
                : 'ဘောက်ချာနံပါတ်၊ ဝန်ထမ်း သို့မဟုတ် အသေးစိတ် ရှာရန်...'
            }
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#1E5AA8]"
          />
        </div>

        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className="h-9 px-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white"
        >
          <option value="all">{lang === 'en' ? 'All Staff' : 'ဝန်ထမ်းအားလုံး'}</option>
          {uniqueActors.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as 'all' | 'high_risk' | ActivityCategory)
          }
          className="h-9 px-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white"
        >
          <option value="all">{lang === 'en' ? 'All Categories' : 'အမျိုးအစားအားလုံး'}</option>
          <option value="high_risk">
            {lang === 'en' ? 'High-Risk Only (Edit/Void/Exch)' : 'အရေးကြီးပြင်/ဖျက်/လဲမှုများသာ'}
          </option>
          <option value="sales">{lang === 'en' ? 'Sales & Vouchers' : 'အရောင်း / ဘောက်ချာ'}</option>
          <option value="stock">{lang === 'en' ? 'Stock & Transfer' : 'လက်ကျန် / ပြောင်းရွှေ့'}</option>
          <option value="batch">{lang === 'en' ? 'Batches & Costs' : 'အသုတ် / ကုန်ကျစရိတ်'}</option>
          <option value="cash">{lang === 'en' ? 'Cashbook' : 'ငွေစာရင်း'}</option>
          <option value="security">{lang === 'en' ? 'Users & Passwords' : 'အကောင့် / Password'}</option>
          <option value="settings">{lang === 'en' ? 'Settings' : 'ဆက်တင်'}</option>
        </select>

        {!compact && (
          <div className="flex items-center gap-1">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-9 px-2 rounded-xl border border-slate-300 text-[11px]"
              title={lang === 'en' ? 'From Date' : 'စတင်ရက်'}
            />
            <span className="text-slate-400 text-xs">-</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-9 px-2 rounded-xl border border-slate-300 text-[11px]"
              title={lang === 'en' ? 'To Date' : 'အဆုံးရက်'}
            />
          </div>
        )}
      </div>

      {hasFilters && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setActorFilter('all');
              setCategoryFilter('all');
              setDateFrom('');
              setDateTo('');
            }}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E5AA8] hover:underline cursor-pointer"
          >
            <X className="w-3 h-3" />
            {lang === 'en' ? 'Clear filters' : 'Filter ပြန်ဖြုတ်မည်'}
          </button>
        </div>
      )}

      {/* Structured Vanguard-Blue Table */}
      <div
        className={`border border-[#8EB6DB] rounded-xl overflow-auto bg-white ${
          compact ? 'max-h-72' : 'max-h-[58vh]'
        }`}
      >
        {filtered.length === 0 ? (
          <div className="text-center py-8 px-4 text-xs text-slate-400">
            {lang === 'en'
              ? 'No matching activity records found.'
              : 'ကိုက်ညီသော မှတ်တမ်း မရှိသေးပါ။'}
          </div>
        ) : (
          <table className="w-full text-xs border-collapse min-w-[660px]">
            <thead className="sticky top-0 z-10 bg-[#DCE9F5] text-[#1E3A6D] border-b border-[#8EB6DB]">
              <tr>
                <th className="py-2.5 px-2.5 text-left font-extrabold whitespace-nowrap">
                  {lang === 'en' ? 'Date / Time' : 'နေ့စွဲ / အချိန်'}
                </th>
                <th className="py-2.5 px-2.5 text-left font-extrabold whitespace-nowrap">
                  {lang === 'en' ? 'Staff' : 'လုပ်ဆောင်သူ'}
                </th>
                <th className="py-2.5 px-2.5 text-left font-extrabold whitespace-nowrap">
                  {lang === 'en' ? 'Action' : 'လုပ်ဆောင်ချက်'}
                </th>
                <th className="py-2.5 px-2.5 text-left font-extrabold whitespace-nowrap">
                  {lang === 'en' ? 'Ref #' : 'Ref #'}
                </th>
                <th className="py-2.5 px-2.5 text-left font-extrabold">
                  {lang === 'en' ? 'Details (Before → After)' : 'အသေးစိတ် (Before → After)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.slice(0, 250).map((log, idx) => {
                const highRisk = isHighRiskLog(log);
                const cat = inferCategory(log);
                const catMeta = CATEGORY_LABELS[cat];
                return (
                  <tr
                    key={log.id}
                    className={
                      highRisk
                        ? 'bg-rose-50/75 hover:bg-rose-100/70'
                        : idx % 2 === 1
                        ? 'bg-slate-50/60 hover:bg-blue-50/50'
                        : 'bg-white hover:bg-blue-50/50'
                    }
                  >
                    <td className="py-2 px-2.5 whitespace-nowrap text-[11px] text-slate-600 mm-num align-top">
                      <div>{new Date(log.timestamp).toLocaleDateString()}</div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </div>
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap align-top">
                      <div className="font-bold text-slate-900">{log.actorName}</div>
                      <div className="text-[10px] text-slate-500 uppercase">{log.actorRole}</div>
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap align-top">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${catMeta.cls}`}
                        >
                          {lang === 'en' ? catMeta.en : catMeta.my}
                        </span>
                        {highRisk && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-rose-600 text-white">
                            {cat === 'security' ? (
                              <ShieldAlert className="w-2.5 h-2.5" />
                            ) : (
                              <AlertTriangle className="w-2.5 h-2.5" />
                            )}
                            {lang === 'en' ? 'AUDIT' : 'အရေးကြီး'}
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">{log.action}</div>
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap font-mono text-[11px] font-bold text-[#1E5AA8] align-top">
                      {log.refNo || '-'}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700 leading-relaxed align-top">
                      {log.detail}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
