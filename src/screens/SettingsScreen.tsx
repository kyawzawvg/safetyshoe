import React, { useState } from 'react';
import {
  Calculator,
  Cloud,
  Users,
  Download,
  Upload,
  RotateCcw,
  Plus,
  CheckCircle2,
  Database,
  Shield,
} from 'lucide-react';
import { CostRoundingMode } from '../types';
import { useAppStore } from '../store/AppStore';
import { applyCostRounding, formatMmk } from '../lib/calculations';

export const SettingsScreen: React.FC = () => {
  const {
    state,
    activeUser,
    syncStatus,
    setActiveUserById,
    updateSettings,
    updateStaffPermission,
    addWarehouse,
    addProduct,
    resetToExcelStaging,
    testCloudConnection,
    syncPushToSupabase,
    syncPullFromSupabase,
    exportJsonBackup,
    importJsonBackup,
    showToast,
  } = useAppStore();

  const [sbUrl, setSbUrl] = useState(state.settings.supabaseUrl);
  const [sbKey, setSbKey] = useState(state.settings.supabaseAnonKey);
  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Quick Add Warehouse
  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');

  // Quick Add Product
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPrice, setPPrice] = useState('95000');
  const [pSizes, setPSizes] = useState('36,37,38,39,40,41,42,43,44,45');

  const sampleExcelRaw = 33004.257;
  const sampleOdooRaw = 58527.1331;

  const roundingOptions: Array<{
    mode: CostRoundingMode;
    title: string;
    desc: string;
  }> = [
    {
      mode: 'round_up_100',
      title: 'ရာဂဏန်းတင် (Round Up 100 — Excel ပုံစံ)',
      desc: 'Vanguard Excel Sheet 2 အတိုင်း အစွန်းထွက်ကို ရာဂဏန်းပြည့် တင်တွက်သည်',
    },
    {
      mode: 'exact_2',
      title: 'ဒသမ ၂ လုံး အတိအကျ (Exact .00 — Odoo ပုံစံ)',
      desc: 'Odoo Batch-36 အတိုင်း ဒသမ ၂ နေရာအထိ အတိအကျ တွက်ပြသည်',
    },
    {
      mode: 'exact_int',
      title: 'ကိန်းပြည့် အနီးစပ်ဆုံး (Nearest Whole Ks)',
      desc: 'ဒသမမပါဘဲ အနီးစပ်ဆုံး ကျပ်ဂဏန်းပြည့် တွက်ပြသည်',
    },
  ];

  const handleTestCloud = async () => {
    setBusy(true);
    updateSettings({ supabaseUrl: sbUrl.trim(), supabaseAnonKey: sbKey.trim() });
    const res = await testCloudConnection(sbUrl.trim(), sbKey.trim());
    setCloudMsg({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handlePushCloud = async () => {
    setBusy(true);
    updateSettings({ supabaseUrl: sbUrl.trim(), supabaseAnonKey: sbKey.trim() });
    const res = await syncPushToSupabase();
    setCloudMsg({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handlePullCloud = async () => {
    setBusy(true);
    updateSettings({ supabaseUrl: sbUrl.trim(), supabaseAnonKey: sbKey.trim() });
    const res = await syncPullFromSupabase();
    setCloudMsg({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importJsonBackup(String(reader.result || ''));
      if (!res.ok) showToast(res.message);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* 1. UNIT LANDED COST ROUNDING RULE (User Requested!) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div>
          <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-500" />
            ၁ ရံ ကျသင့်ဈေး (Unit Landed Cost) တွက်ချက်ပုံ ရွေးချယ်ရန်
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Gain / Loss လုံးဝမပါပါ။ ဤနေရာတွင် ပြောင်းလဲသည်နှင့် Batch အားလုံး၏ ၁ ရံကျသင့်ဈေး ချက်ချင်းပြောင်းလဲပါမည်။
          </p>
        </div>

        <div className="space-y-2.5">
          {roundingOptions.map((opt) => {
            const selected = state.settings.costRoundingMode === opt.mode;
            const ex1 = applyCostRounding(sampleExcelRaw, opt.mode);
            const ex2 = applyCostRounding(sampleOdooRaw, opt.mode);
            const dec = opt.mode === 'exact_2';
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => updateSettings({ costRoundingMode: opt.mode })}
                className={`w-full text-left p-4 rounded-xl border-2 transition cursor-pointer ${
                  selected
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-slate-200 bg-slate-50/40 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      {opt.title}
                      {selected && (
                        <span className="inline-flex items-center gap-1 text-[11px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-extrabold">
                          <CheckCircle2 className="w-3 h-3" /> ရွေးထားသည်
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{opt.desc}</div>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs mm-num">
                  <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                    Excel 1st Batch: 33,004.26 →{' '}
                    <strong className="text-amber-700">{formatMmk(ex1, dec)}</strong>
                  </span>
                  <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                    Odoo Batch-36: 58,527.13 →{' '}
                    <strong className="text-emerald-700">{formatMmk(ex2, dec)}</strong>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. SUPABASE CLOUD CONNECTION & STAGING SYNC */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
              <Cloud className="w-5 h-5 text-emerald-600" />
              Supabase Cloud ချိတ်ဆက်မှု & Staging Data
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Supabase SQL Editor တွင် <code className="bg-slate-100 px-1.5 py-0.5 rounded">supabase/schema.sql</code> Run ပြီး URL နှင့် Anon Key ထည့်ကာ ချိတ်ဆက်နိုင်ပါသည်။
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              syncStatus === 'connected'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {syncStatus === 'connected' ? 'Cloud ချိတ်ပြီး' : 'Staging Mode (Local)'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Supabase Project URL
            </label>
            <input
              type="url"
              placeholder="https://xxxxx.supabase.co"
              value={sbUrl}
              onChange={(e) => setSbUrl(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Supabase Publishable / Anon Key
            </label>
            <input
              type="password"
              placeholder="sb_publishable_..."
              value={sbKey}
              onChange={(e) => setSbKey(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>
        </div>

        {cloudMsg && (
          <div
            className={`p-3 rounded-xl text-xs font-bold ${
              cloudMsg.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {cloudMsg.text}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={handleTestCloud}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl cursor-pointer disabled:opacity-50"
          >
            ချိတ်ဆက်မှု စမ်းမည် (Test)
          </button>
          <button
            disabled={busy}
            onClick={handlePushCloud}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Database className="w-4 h-4" /> Staging Data များ Supabase သို့ ပို့မည်
          </button>
          <button
            disabled={busy}
            onClick={handlePullCloud}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm rounded-xl cursor-pointer disabled:opacity-50"
          >
            Supabase မှ ပြန်ဆွဲမည်
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Excel Staging Data အစအတိုင်း ပြန်လည်ထည့်သွင်းမည်လား?'
                )
              ) {
                resetToExcelStaging();
              }
            }}
            className="px-4 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Excel Staging ပြန်စမည်
          </button>
        </div>
      </div>

      {/* 3. STAFF ACCOUNTS & PERMISSIONS (Test Warehouse vs Owner View) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div>
          <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            ဝန်ထမ်းအကောင့်နှင့် လုပ်ပိုင်ခွင့် စမ်းသပ်ရန်
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ဂိုဒေါင်ဝန်ထမ်းအကောင့်သို့ ပြောင်းကြည့်ပါက ဝယ်ဈေး၊ ကုန်ကျစရိတ်၊ အမြတ်နှင့် ငွေစာရင်းများ အလိုအလျောက် ပျောက်သွားသည်ကို စစ်ဆေးနိုင်ပါသည်။
          </p>
        </div>

        <div className="space-y-2">
          {state.staffUsers.map((u) => {
            const isCurrent = u.id === activeUser.id;
            return (
              <div
                key={u.id}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isCurrent ? 'bg-amber-50 border-amber-400' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    {u.name}
                    {isCurrent && (
                      <span className="text-[11px] bg-slate-900 text-amber-400 px-2 py-0.5 rounded-full">
                        လက်ရှိသုံးနေသူ
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Role: {u.role.toUpperCase()} • {u.phone}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={u.canViewCostProfit}
                      disabled={u.role === 'owner'}
                      onChange={(e) => updateStaffPermission(u.id, e.target.checked)}
                      className="accent-amber-500"
                    />
                    <Shield className="w-3.5 h-3.5 text-amber-600" /> ဝယ်ဈေး/အမြတ် မြင်ခွင့်
                  </label>
                  {!isCurrent && (
                    <button
                      onClick={() => setActiveUserById(u.id)}
                      className="px-3 py-1.5 bg-slate-900 text-white text-xs font-bold rounded-lg cursor-pointer"
                    >
                      ဤအကောင့်ဖြင့် ဝင်ကြည့်
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. QUICK MASTER DATA (Add Warehouse & Product) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!whName.trim()) return;
            addWarehouse({
              name: whName.trim(),
              code: (whCode.trim() || whName.slice(0, 3)).toUpperCase(),
              address: whName.trim(),
              isDefault: false,
            });
            setWhName('');
            setWhCode('');
          }}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <h3 className="font-bold text-sm text-slate-900">ဂိုဒေါင်အသစ် ထည့်ရန်</h3>
          <input
            type="text"
            placeholder="ဂိုဒေါင်အမည် (ဥပမာ - Mandalay Store)"
            value={whName}
            onChange={(e) => setWhName(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            placeholder="အတိုကောက် (ဥပမာ - MDY)"
            value={whCode}
            onChange={(e) => setWhCode(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm uppercase"
          />
          <button
            type="submit"
            className="w-full py-2.5 bg-slate-900 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> ဂိုဒေါင်ထည့်မည်
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!pName.trim() || !pSku.trim()) return;
            addProduct(
              {
                name: pName.trim(),
                skuCode: pSku.trim().toUpperCase(),
                category: 'Safety Footwear',
                unit: 'Pair',
                hasSizes: pSizes.trim().length > 0,
                defaultSellPrice: Number(pPrice) || 0,
              },
              pSizes
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean)
            );
            setPName('');
            setPSku('');
          }}
          className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
        >
          <h3 className="font-bold text-sm text-slate-900">ပစ္စည်းအသစ် ထည့်ရန်</h3>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="ပစ္စည်းအမည်"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="SKU Code"
              value={pSku}
              onChange={(e) => setPSku(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 text-sm uppercase"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              placeholder="ပုံမှန်ရောင်းဈေး"
              value={pPrice}
              onChange={(e) => setPPrice(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 text-sm mm-num"
            />
            <input
              type="text"
              placeholder="Sizes (36,37,...)"
              value={pSizes}
              onChange={(e) => setPSizes(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-300 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-amber-500 text-slate-950 text-sm font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> ပစ္စည်းထည့်မည်
          </button>
        </form>
      </div>

      {/* 5. BACKUP & RESTORE */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-bold text-sm text-slate-900">Data Backup / Restore (JSON)</div>
          <div className="text-xs text-slate-500">
            အရေးပေါ်အတွက် စက်ထဲသို့ Backup ဖိုင်သိမ်းထားနိုင်သည်
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportJsonBackup}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Backup သိမ်းမည်
          </button>
          <label className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" /> Restore ပြန်ထည့်မည်
            <input
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
