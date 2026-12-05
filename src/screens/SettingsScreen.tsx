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
  Globe,
  FileSpreadsheet,
  RefreshCw,
  ExternalLink,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  KeyRound,
  UserPlus,
  Building2,
  History,
  Image as ImageIcon,
} from 'lucide-react';
import { AppLanguage, CostRoundingMode, StaffRole } from '../types';
import { useAppStore } from '../store/AppStore';
import { applyCostRounding, formatMmk } from '../lib/calculations';
import { VANGUARD_MASTER_SHEET_URL } from '../lib/googleSheetsSync';
import { ROUNDING_LABEL_I18N } from '../i18n/translations';
import { ActivityLogPanel } from '../components/ActivityLogPanel';

export const SettingsScreen: React.FC = () => {
  const {
    state,
    lang,
    t,
    activeUser,
    isOwnerAdmin,
    syncStatus,
    gsheetStatus,
    gsheetPendingCount,
    updateSettings,
    updateStaffPermission,
    updateStaffRole,
    createStaffUser,
    resetStaffPassword,
    toggleStaffActive,
    changeOwnPassword,
    addWarehouse,
    addProduct,
    resetToExcelStaging,
    testCloudConnection,
    syncPushToSupabase,
    syncPullFromSupabase,
    testGoogleSheet,
    syncPullFromGoogleSheet,
    syncPushToGoogleSheet,
    exportJsonBackup,
    importJsonBackup,
    showToast,
  } = useAppStore();

  const roundingLabels = ROUNDING_LABEL_I18N[lang];

  const [sbUrl, setSbUrl] = useState(state.settings.supabaseUrl);
  const [sbKey, setSbKey] = useState(state.settings.supabaseAnonKey);
  const [cloudMsg, setCloudMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [gsUrl, setGsUrl] = useState(state.settings.googleSheetSyncUrl || '');
  const [gsKey, setGsKey] = useState(state.settings.googleSheetSyncKey || '');
  const [showGsKey, setShowGsKey] = useState(false);
  const [showGsGuide, setShowGsGuide] = useState(false);
  const [gsMsg, setGsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [gsBusy, setGsBusy] = useState(false);

  // Michael (Owner) User & Password Management state
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<StaffRole>('sales');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserCanCost, setNewUserCanCost] = useState(false);
  const [userMsg, setUserMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [userBusy, setUserBusy] = useState(false);
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPassVal, setResetPassVal] = useState('');

  // Change My Own Password (available to all staff)
  const [curPass, setCurPass] = useState('');
  const [myNewPass, setMyNewPass] = useState('');
  const [myPassMsg, setMyPassMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [myPassBusy, setMyPassBusy] = useState(false);

  // Company Profile & Logo (Michael Only — for Formal A4 Invoice & Quotation PDF)
  const [compName, setCompName] = useState(state.settings.companyName || 'Vanguard Safety Shoes');
  const [compAddress, setCompAddress] = useState(state.settings.companyAddress || '');
  const [compPhone, setCompPhone] = useState(state.settings.companyPhone || '');
  const [compEmail, setCompEmail] = useState(state.settings.companyEmail || '');
  const [compBank, setCompBank] = useState(state.settings.companyBankInfo || '');
  const [invTerms, setInvTerms] = useState(state.settings.invoiceTerms || '');
  const [quoTerms, setQuoTerms] = useState(state.settings.quotationTerms || '');

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxW = 360;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png');
          updateSettings({ companyLogoDataUrl: dataUrl });
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');

  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPrice, setPPrice] = useState('95000');
  const [pSizes, setPSizes] = useState('36,37,38,39,40,41,42,43,44,45');

  const sampleBatch1Raw = 33004.257;
  const sampleBatch7Raw = 58028.686;

  const roundingOptions: Array<{
    mode: CostRoundingMode;
    title: string;
    desc: string;
  }> = [
    {
      mode: 'round_up_100',
      title: roundingLabels.round_up_100,
      desc: t('round_100_desc'),
    },
    {
      mode: 'exact_2',
      title: roundingLabels.exact_2,
      desc: t('round_ex2_desc'),
    },
    {
      mode: 'exact_int',
      title: roundingLabels.exact_int,
      desc: t('round_int_desc'),
    },
  ];

  const langOptions: Array<{ id: AppLanguage; title: string; sub: string }> = [
    { id: 'my', title: 'မြန်မာဘာသာ (Myanmar)', sub: 'နေ့စဉ်သုံး မြန်မာစကားလုံးများဖြင့် ဖော်ပြမည်' },
    { id: 'en', title: 'English', sub: 'Display all menus, buttons, and settings in simple English' },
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
    const res = await syncPushToSupabase(sbUrl.trim(), sbKey.trim());
    setCloudMsg({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handlePullCloud = async () => {
    setBusy(true);
    updateSettings({ supabaseUrl: sbUrl.trim(), supabaseAnonKey: sbKey.trim() });
    const res = await syncPullFromSupabase(sbUrl.trim(), sbKey.trim());
    setCloudMsg({ ok: res.ok, text: res.message });
    setBusy(false);
  };

  const handleTestGoogleSheet = async () => {
    setGsBusy(true);
    updateSettings({
      googleSheetSyncUrl: gsUrl.trim(),
      googleSheetSyncKey: gsKey.trim(),
    });
    const res = await testGoogleSheet(gsUrl.trim(), gsKey.trim());
    setGsMsg({ ok: res.ok, text: res.message });
    setGsBusy(false);
  };

  const handlePullGoogleSheet = async () => {
    setGsBusy(true);
    updateSettings({
      googleSheetSyncUrl: gsUrl.trim(),
      googleSheetSyncKey: gsKey.trim(),
    });
    const res = await syncPullFromGoogleSheet(false);
    setGsMsg({ ok: res.ok, text: res.message });
    setGsBusy(false);
  };

  const handlePushGoogleSheet = async () => {
    setGsBusy(true);
    updateSettings({
      googleSheetSyncUrl: gsUrl.trim(),
      googleSheetSyncKey: gsKey.trim(),
    });
    const res = await syncPushToGoogleSheet();
    setGsMsg({ ok: res.ok, text: res.message });
    setGsBusy(false);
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
      {/* 0. LANGUAGE SELECTOR (Myanmar / English) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div>
          <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Globe className="w-5 h-5 text-amber-500" />
            {t('set_lang_title')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">{t('set_lang_sub')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {langOptions.map((opt) => {
            const selected = lang === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ language: opt.id })}
                className={`text-left p-4 rounded-xl border-2 transition cursor-pointer ${
                  selected
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-slate-200 bg-slate-50/40 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-sm text-slate-900 flex items-center justify-between gap-2">
                  <span>{opt.title}</span>
                  {selected && (
                    <span className="inline-flex items-center gap-1 text-[11px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-extrabold">
                      <CheckCircle2 className="w-3 h-3" /> {t('selected_badge')}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600 mt-1">{opt.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 0B. CHANGE MY OWN PASSWORD (All Logged-In Users) */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setMyPassBusy(true);
          const res = await changeOwnPassword(curPass, myNewPass);
          setMyPassMsg({ ok: res.ok, text: res.message });
          if (res.ok) {
            setCurPass('');
            setMyNewPass('');
          }
          setMyPassBusy(false);
        }}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
      >
        <div>
          <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-slate-700" />
            {lang === 'en' ? 'Change My Password' : 'မိမိ Password ပြောင်းလဲရန်'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'en'
              ? `Signed in as ${activeUser.name} (${activeUser.role.toUpperCase()})`
              : `လက်ရှိဝင်ထားသောအကောင့်: ${activeUser.name} (${activeUser.role.toUpperCase()})`}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            required
            placeholder={lang === 'en' ? 'Current Password' : 'လက်ရှိ Password'}
            value={curPass}
            onChange={(e) => setCurPass(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="password"
            required
            minLength={4}
            placeholder={lang === 'en' ? 'New Password (min 4 chars)' : 'Password အသစ် (အနည်းဆုံး ၄ လုံး)'}
            value={myNewPass}
            onChange={(e) => setMyNewPass(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        {myPassMsg && (
          <div
            className={`p-2.5 rounded-xl text-xs font-bold ${
              myPassMsg.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {myPassMsg.text}
          </div>
        )}
        <button
          type="submit"
          disabled={myPassBusy}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl cursor-pointer disabled:opacity-50"
        >
          {lang === 'en' ? 'Update My Password' : 'Password ပြောင်းမည်'}
        </button>
      </form>

      {!isOwnerAdmin && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs font-semibold text-amber-900">
          {t('owner_only_user_notice')}
        </div>
      )}

      {isOwnerAdmin && (
        <>
          {/* 0C. COMPANY PROFILE & LOGO (FOR FORMAL A4 INVOICE & QUOTATION PDF) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateSettings({
                companyName: compName.trim() || 'Vanguard Safety Shoes',
                companyAddress: compAddress.trim(),
                companyPhone: compPhone.trim(),
                companyEmail: compEmail.trim(),
                companyBankInfo: compBank.trim(),
                invoiceTerms: invTerms.trim(),
                quotationTerms: quoTerms.trim(),
              });
            }}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-amber-600" />
                  {lang === 'en'
                    ? 'Company Profile & Logo (A4 Invoice / Quotation PDF)'
                    : 'ကုမ္ပဏီအချက်အလက်နှင့် Logo (A4 Invoice / Quotation PDF)'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'en'
                    ? 'Upload your Vanguard logo and company details for Formal A4 Invoices & Quotations.'
                    : 'A4 Invoice နှင့် Quotation PDF များတွင် ထည့်သွင်းဖော်ပြမည့် Logo၊ လိပ်စာ၊ ဖုန်းနှင့် ဘဏ်အကောင့်များ'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {state.settings.companyLogoDataUrl ? (
                  <img
                    src={state.settings.companyLogoDataUrl}
                    alt="Company Logo"
                    className="h-12 max-w-[140px] object-contain rounded-lg border border-slate-200 p-1 bg-white"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center font-black text-sm">
                    VG
                  </div>
                )}
                <label className="px-3 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer">
                  <ImageIcon className="w-4 h-4" />
                  {lang === 'en' ? 'Upload Logo' : 'Logo တင်မည်'}
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder={lang === 'en' ? 'Company Name' : 'ကုမ္ပဏီအမည်'}
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-sm font-bold"
              />
              <input
                type="text"
                placeholder={lang === 'en' ? 'Phone Numbers (e.g. 09-...)' : 'ဖုန်းနံပါတ်များ'}
                value={compPhone}
                onChange={(e) => setCompPhone(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="text"
                placeholder={lang === 'en' ? 'Company Address' : 'ကုမ္ပဏီလိပ်စာ'}
                value={compAddress}
                onChange={(e) => setCompAddress(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="email"
                placeholder={lang === 'en' ? 'Email (Optional)' : 'အီးမေးလ် (ရှိလျှင်)'}
                value={compEmail}
                onChange={(e) => setCompEmail(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <textarea
              rows={2}
              placeholder={
                lang === 'en'
                  ? 'Bank / KBZPay / Wave Account Details (shown on A4 Invoice)'
                  : 'ဘဏ်အကောင့် / KBZPay / WavePay အချက်အလက် (A4 Invoice တွင် ဖော်ပြမည်)'
              }
              value={compBank}
              onChange={(e) => setCompBank(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 text-xs"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                placeholder={lang === 'en' ? 'Invoice Terms & Conditions' : 'Invoice စည်းကမ်းချက်များ'}
                value={invTerms}
                onChange={(e) => setInvTerms(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 text-xs"
              />
              <textarea
                rows={2}
                placeholder={lang === 'en' ? 'Quotation Terms & Validity' : 'Quotation စည်းကမ်းချက်များ'}
                value={quoTerms}
                onChange={(e) => setQuoTerms(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs rounded-xl cursor-pointer"
            >
              {lang === 'en' ? 'Save Company Profile' : 'ကုမ္ပဏီအချက်အလက် သိမ်းမည်'}
            </button>
          </form>

      {/* 1. UNIT LANDED COST ROUNDING RULE */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div>
          <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-500" />
            {t('set_round_title')}
          </h2>
          <p className="text-xs text-slate-500 mt-1">{t('set_round_sub')}</p>
        </div>

        <div className="space-y-2.5">
          {roundingOptions.map((opt) => {
            const selected = state.settings.costRoundingMode === opt.mode;
            const ex1 = applyCostRounding(sampleBatch1Raw, opt.mode);
            const ex2 = applyCostRounding(sampleBatch7Raw, opt.mode);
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
                    <div className="font-bold text-sm text-slate-900 flex items-center gap-2 flex-wrap">
                      {opt.title}
                      {selected && (
                        <span className="inline-flex items-center gap-1 text-[11px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-extrabold">
                          <CheckCircle2 className="w-3 h-3" /> {t('selected_badge')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{opt.desc}</div>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2 text-xs mm-num">
                  <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                    1st Batch: 33,004.26 →{' '}
                    <strong className="text-amber-700">{formatMmk(ex1, dec)}</strong>
                  </span>
                  <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                    7th Batch: 58,028.69 →{' '}
                    <strong className="text-emerald-700">{formatMmk(ex2, dec)}</strong>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2A. GOOGLE SHEETS 2-WAY LIVE SYNC + ACTIVITY LOG (SIDE BY SIDE) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
      <div className="xl:col-span-2 bg-white rounded-2xl border-2 border-emerald-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
              {t('set_gsheet_title')}
            </h2>
            <p className="text-xs text-slate-600 mt-1">{t('set_gsheet_sub')}</p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
              gsheetStatus === 'connected'
                ? 'bg-emerald-100 text-emerald-800'
                : gsheetStatus === 'syncing' || gsheetStatus === 'pending'
                ? 'bg-amber-100 text-amber-800'
                : gsheetStatus === 'error'
                ? 'bg-rose-100 text-rose-800'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {gsheetStatus === 'connected'
              ? t('gsheet_connected_badge')
              : gsheetStatus === 'syncing'
              ? t('gsheet_syncing_badge')
              : gsheetStatus === 'pending'
              ? `${t('gsheet_pending_badge')} (${gsheetPendingCount})`
              : gsheetStatus === 'error'
              ? t('gsheet_error_badge')
              : t('gsheet_unconfigured_badge')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              {t('gsheet_url_label')}
            </label>
            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={gsUrl}
              onChange={(e) => setGsUrl(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              {t('gsheet_key_label')}
            </label>
            <div className="relative">
              <input
                type={showGsKey ? 'text' : 'password'}
                placeholder="••••••••"
                value={gsKey}
                onChange={(e) => setGsKey(e.target.value)}
                className="w-full h-11 pl-3 pr-10 rounded-xl border border-slate-300 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowGsKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                aria-label="Toggle PIN visibility"
              >
                {showGsKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={state.settings.googleSheetAutoSync !== false}
            onChange={(e) => updateSettings({ googleSheetAutoSync: e.target.checked })}
            className="w-4 h-4 accent-emerald-600"
          />
          <span>{t('gsheet_autosync_label')}</span>
        </label>

        {state.settings.googleSheetLastSyncAt && (
          <div className="text-[11px] text-slate-500">
            {t('gsheet_last_sync')}:{' '}
            <strong className="text-slate-700">
              {new Date(state.settings.googleSheetLastSyncAt).toLocaleString()}
            </strong>
          </div>
        )}

        {gsMsg && (
          <div
            className={`p-3 rounded-xl text-xs font-bold ${
              gsMsg.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {gsMsg.text}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            disabled={gsBusy}
            onClick={handleTestGoogleSheet}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl cursor-pointer disabled:opacity-50"
          >
            {t('gsheet_btn_test')}
          </button>
          <button
            disabled={gsBusy}
            onClick={handlePullGoogleSheet}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${gsBusy ? 'animate-spin' : ''}`} />
            {t('gsheet_btn_pull')}
          </button>
          <button
            disabled={gsBusy}
            onClick={handlePushGoogleSheet}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm rounded-xl cursor-pointer disabled:opacity-50"
          >
            {t('gsheet_btn_push')}
          </button>
          <a
            href={VANGUARD_MASTER_SHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4" />
            {t('gsheet_btn_open')}
          </a>
        </div>

        {/* Collapsible 2-Minute Setup Guide */}
        <div className="border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setShowGsGuide((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            {showGsGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {t('gsheet_guide_toggle')}
          </button>
          {showGsGuide && (
            <div className="mt-2.5 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-slate-700 space-y-1.5 leading-relaxed">
              <div>{t('gsheet_guide_1')}</div>
              <div>{t('gsheet_guide_2')}</div>
              <div>{t('gsheet_guide_3')}</div>
              <div>{t('gsheet_guide_4')}</div>
              <div>{t('gsheet_guide_5')}</div>
            </div>
          )}
        </div>
      </div>

      {/* ACTIVITY LOG (RIGHT NEXT TO SYNC) */}
      <div className="bg-white rounded-2xl border-2 border-[#8EB6DB] p-5 shadow-xs space-y-3">
        <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
          <History className="w-5 h-5 text-[#1E5AA8] shrink-0" />
          {lang === 'en'
            ? `Audit & Activity Log (${state.activityLogs?.length || 0})`
            : `လုပ်ဆောင်ချက် မှတ်တမ်း (${state.activityLogs?.length || 0})`}
        </h2>
        <ActivityLogPanel compact />
      </div>
      </div>

      {/* 2B. SUPABASE CLOUD CONNECTION & STAGING SYNC */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
              <Cloud className="w-5 h-5 text-emerald-600" />
              {t('set_cloud_title')}
            </h2>
            <p className="text-xs text-slate-500 mt-1">{t('set_cloud_sub')}</p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              syncStatus === 'connected'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {syncStatus === 'connected' ? t('cloud_connected_badge') : t('staging_local_badge')}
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
            {t('btn_test_conn')}
          </button>
          <button
            disabled={busy}
            onClick={handlePushCloud}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Database className="w-4 h-4" /> {t('btn_push_cloud')}
          </button>
          <button
            disabled={busy}
            onClick={handlePullCloud}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm rounded-xl cursor-pointer disabled:opacity-50"
          >
            {t('btn_pull_cloud')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t('confirm_reset_staging'))) {
                resetToExcelStaging();
              }
            }}
            className="px-4 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> {t('btn_reset_staging')}
          </button>
        </div>
      </div>

      {/* 3. USER ACCOUNTS & PASSWORD MANAGEMENT (MICHAEL / OWNER ONLY) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              {t('set_staff_title')}
            </h2>
            <p className="text-xs text-slate-500 mt-1">{t('set_staff_sub')}</p>
          </div>
          {isOwnerAdmin && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
              Owner Admin: {activeUser.name}
            </span>
          )}
        </div>

        {!isOwnerAdmin ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600">
            {t('owner_only_user_notice')}
          </div>
        ) : (
          <>
            {/* Create New User Form (Owner / Michael Only) */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setUserBusy(true);
                const res = await createStaffUser({
                  name: newUserName,
                  phone: newUserPhone,
                  role: newUserRole,
                  password: newUserPass,
                  canViewCostProfit: newUserCanCost,
                });
                setUserMsg({ ok: res.ok, text: res.message });
                if (res.ok) {
                  setNewUserName('');
                  setNewUserPhone('');
                  setNewUserPass('');
                  setNewUserCanCost(false);
                }
                setUserBusy(false);
              }}
              className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3"
            >
              <div className="text-xs font-extrabold text-blue-900 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" /> {t('add_user_title')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder={t('user_name_ph')}
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <input
                  type="text"
                  placeholder={t('user_phone_ph')}
                  value={newUserPhone}
                  onChange={(e) => setNewUserPhone(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <select
                  value={newUserRole}
                  onChange={(e) => {
                    const r = e.target.value as StaffRole;
                    setNewUserRole(r);
                    if (r === 'owner' || r === 'manager') setNewUserCanCost(true);
                    else setNewUserCanCost(false);
                  }}
                  className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                >
                  <option value="owner">Owner (Full Access)</option>
                  <option value="manager">Manager</option>
                  <option value="sales">Sales</option>
                  <option value="warehouse">Warehouse</option>
                </select>
                <input
                  type="password"
                  required
                  minLength={4}
                  placeholder={t('user_pass_ph')}
                  value={newUserPass}
                  onChange={(e) => setNewUserPass(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newUserRole === 'owner' ? true : newUserCanCost}
                    disabled={newUserRole === 'owner'}
                    onChange={(e) => setNewUserCanCost(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>{t('perm_cost_chk')}</span>
                </label>
                <button
                  type="submit"
                  disabled={userBusy}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {t('btn_create_user')}
                </button>
              </div>
            </form>

            {userMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-bold ${
                  userMsg.ok
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {userMsg.text}
              </div>
            )}

            {/* Existing Users List with Reset Password & Enable/Disable */}
            <div className="space-y-2">
              {state.staffUsers.map((u) => {
                const isCurrent = u.id === activeUser.id;
                const isResetting = resetTargetId === u.id;
                return (
                  <div
                    key={u.id}
                    className={`p-3.5 rounded-xl border space-y-2.5 ${
                      !u.active
                        ? 'bg-slate-100/70 border-slate-200 opacity-75'
                        : isCurrent
                        ? 'bg-amber-50 border-amber-400'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm text-slate-900 flex items-center gap-2 flex-wrap">
                          {u.name}
                          {u.role === 'owner' && (
                            <span className="text-[11px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-extrabold">
                              OWNER
                            </span>
                          )}
                          {isCurrent && (
                            <span className="text-[11px] bg-slate-900 text-amber-400 px-2 py-0.5 rounded-full">
                              {t('current_user_badge')}
                            </span>
                          )}
                          {!u.active && (
                            <span className="text-[11px] bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">
                              {t('user_disabled_badge')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Role: {u.role.toUpperCase()} {u.phone ? `• ${u.phone}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          disabled={userBusy || u.id === 'usr_owner' || u.id === activeUser.id}
                          onChange={async (e) => {
                            const nextRole = e.target.value as StaffRole;
                            setUserBusy(true);
                            const res = await updateStaffRole(u.id, nextRole);
                            if (res.message) {
                              setUserMsg({ ok: res.ok, text: res.message });
                            }
                            setUserBusy(false);
                          }}
                          className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 disabled:opacity-60 cursor-pointer"
                        >
                          <option value="owner">Owner</option>
                          <option value="manager">Manager</option>
                          <option value="sales">Sales</option>
                          <option value="warehouse">Warehouse</option>
                        </select>

                        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={u.canViewCostProfit}
                            disabled={u.role === 'owner'}
                            onChange={(e) => updateStaffPermission(u.id, e.target.checked)}
                            className="accent-amber-500"
                          />
                          <Shield className="w-3.5 h-3.5 text-amber-600" /> {t('perm_cost_chk')}
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setResetTargetId(isResetting ? null : u.id);
                            setResetPassVal('');
                          }}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> {t('btn_reset_pass')}
                        </button>

                        {u.id !== 'usr_owner' && u.id !== activeUser.id && (
                          <button
                            type="button"
                            onClick={() => void toggleStaffActive(u.id, !u.active)}
                            className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer ${
                              u.active
                                ? 'bg-rose-100 hover:bg-rose-200 text-rose-800'
                                : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                            }`}
                          >
                            {u.active ? t('btn_disable_user') : t('btn_enable_user')}
                          </button>
                        )}
                      </div>
                    </div>

                    {isResetting && (
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                        <input
                          type="password"
                          minLength={4}
                          placeholder={t('reset_pass_ph')}
                          value={resetPassVal}
                          onChange={(e) => setResetPassVal(e.target.value)}
                          className="flex-1 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                        />
                        <button
                          type="button"
                          disabled={userBusy || resetPassVal.length < 4}
                          onClick={async () => {
                            setUserBusy(true);
                            const res = await resetStaffPassword(u.id, resetPassVal);
                            setUserMsg({ ok: res.ok, text: res.message });
                            if (res.ok) {
                              setResetTargetId(null);
                              setResetPassVal('');
                            }
                            setUserBusy(false);
                          }}
                          className="px-3.5 h-9 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          {t('btn_save_pass')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTargetId(null);
                            setResetPassVal('');
                          }}
                          className="px-3 h-9 bg-slate-200 text-slate-700 text-xs font-bold rounded-lg cursor-pointer"
                        >
                          {t('cancel')}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* 4. QUICK MASTER DATA */}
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
          <h3 className="font-bold text-sm text-slate-900">{t('add_wh_title')}</h3>
          <input
            type="text"
            placeholder={t('wh_name_ph')}
            value={whName}
            onChange={(e) => setWhName(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            placeholder={t('wh_code_ph')}
            value={whCode}
            onChange={(e) => setWhCode(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm uppercase"
          />
          <button
            type="submit"
            className="w-full py-2.5 bg-slate-900 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {t('btn_add_wh')}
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
          <h3 className="font-bold text-sm text-slate-900">{t('add_prod_title')}</h3>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder={t('prod_name_ph')}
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
              placeholder={t('prod_price_ph')}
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
            <Plus className="w-4 h-4" /> {t('btn_add_prod')}
          </button>
        </form>
      </div>

      {/* 5. BACKUP & RESTORE */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-bold text-sm text-slate-900">{t('backup_title')}</div>
          <div className="text-xs text-slate-500">{t('backup_sub')}</div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportJsonBackup}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> {t('btn_backup')}
          </button>
          <label className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" /> {t('btn_restore')}
            <input
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
