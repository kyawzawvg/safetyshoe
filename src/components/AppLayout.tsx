import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Boxes,
  Truck,
  ShoppingBag,
  Wallet,
  Users,
  BarChart3,
  Settings,
  Cloud,
  CloudOff,
  Menu,
  X,
  ShieldCheck,
  UserCheck,
  Smartphone,
  Globe,
  RefreshCw,
  FileSpreadsheet,
  LogOut,
  History,
} from 'lucide-react';
import { ScreenId } from '../types';
import { useAppStore } from '../store/AppStore';
import { TranslationKey } from '../i18n/translations';
import { APK_DOWNLOAD_URL, APP_VERSION, checkForApkUpdate } from '../lib/appVersion';

interface NavItem {
  id: ScreenId;
  labelKey: TranslationKey;
  shortKey: TranslationKey;
  icon: React.FC<{ className?: string }>;
  ownerOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'nav_dashboard', shortKey: 'nav_dashboard_short', icon: LayoutDashboard },
  { id: 'stock', labelKey: 'nav_stock', shortKey: 'nav_stock_short', icon: Boxes },
  { id: 'sales', labelKey: 'nav_sales', shortKey: 'nav_sales_short', icon: ShoppingBag },
  { id: 'batches', labelKey: 'nav_batches', shortKey: 'nav_batches_short', icon: Truck },
  { id: 'cashbook', labelKey: 'nav_cashbook', shortKey: 'nav_cashbook_short', icon: Wallet, ownerOnly: true },
  { id: 'contacts', labelKey: 'nav_contacts', shortKey: 'nav_contacts_short', icon: Users },
  { id: 'reports', labelKey: 'nav_reports', shortKey: 'nav_reports_short', icon: BarChart3 },
  { id: 'settings', labelKey: 'nav_settings', shortKey: 'nav_settings_short', icon: Settings },
];

interface Props {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  children: React.ReactNode;
}

export const AppLayout: React.FC<Props> = ({ activeScreen, onNavigate, children }) => {
  const {
    state,
    lang,
    t,
    activeUser,
    canViewCostProfit,
    syncStatus,
    gsheetStatus,
    gsheetPendingCount,
    toastMessage,
    updateSettings,
    syncNowGoogleSheet,
    logout,
  } = useAppStore();
  const [moreOpen, setMoreOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [apkUpdateVersion, setApkUpdateVersion] = useState<string | null>(null);

  const isNativeApp = Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
      .Capacitor?.isNativePlatform?.()
  );

  useEffect(() => {
    if (!isNativeApp) return;
    let cancelled = false;
    void checkForApkUpdate().then((res) => {
      if (!cancelled && res.hasUpdate && res.latestVersion) {
        setApkUpdateVersion(res.latestVersion);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isNativeApp]);

  const visibleNav = NAV_ITEMS.filter((item) => !item.ownerOnly || canViewCostProfit);
  const mobilePrimaryIds: ScreenId[] = ['dashboard', 'stock', 'sales', 'batches'];
  const mobilePrimary = visibleNav.filter((n) => mobilePrimaryIds.includes(n.id));
  const mobileMore = visibleNav.filter((n) => !mobilePrimaryIds.includes(n.id));

  const toggleLanguage = () => {
    updateSettings({ language: lang === 'my' ? 'en' : 'my' });
  };

  const activeNav = NAV_ITEMS.find((i) => i.id === activeScreen);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800 no-print">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-extrabold shadow-sm shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base truncate text-white">Vanguard</div>
            <div className="text-xs text-slate-400 truncate">
              {state.settings.isStaging ? t('staging_badge') : t('cloud_badge')}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-2 rounded-lg">
            <UserCheck className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold truncate">{activeUser.name}</div>
              <div className="text-[11px] text-slate-400">
                {canViewCostProfit ? t('perm_can_view_cost') : t('perm_wh_sales_only')}
              </div>
            </div>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white transition cursor-pointer shrink-0"
              title={t('logout_btn')}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() =>
              gsheetStatus === 'unconfigured'
                ? onNavigate('settings')
                : void syncNowGoogleSheet()
            }
            className="w-full flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
          >
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              {gsheetStatus === 'connected' ? (
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : gsheetStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
              ) : gsheetStatus === 'pending' ? (
                <RefreshCw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : syncStatus === 'connected' ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span className="truncate">
                {gsheetStatus === 'connected'
                  ? t('gsheet_connected_badge')
                  : gsheetStatus === 'syncing'
                  ? t('gsheet_syncing_badge')
                  : gsheetStatus === 'pending'
                  ? `${t('gsheet_pending_badge')} (${gsheetPendingCount})`
                  : gsheetStatus === 'error'
                  ? t('gsheet_error_badge')
                  : syncStatus === 'connected'
                  ? t('supabase_connected')
                  : t('staging_local')}
              </span>
            </span>
            <span className="text-amber-400 font-semibold shrink-0 ml-1">
              {gsheetStatus === 'unconfigured' ? t('edit_btn') : 'Sync'}
            </span>
          </button>

          {!isNativeApp && (
            <a
              href="/download"
              className="w-full flex items-center justify-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition"
            >
              <Smartphone className="w-3.5 h-3.5" />
              {t('download_apk_short')}
            </a>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-slate-900 text-white lg:bg-white lg:text-slate-900 border-b border-slate-800 lg:border-slate-200 px-4 py-3 flex items-center justify-between gap-2.5 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base lg:text-lg truncate">
                {activeNav ? t(activeNav.labelKey) : 'Vanguard'}
              </h1>
              <p className="text-[11px] text-slate-300 lg:text-slate-500 truncate">
                {state.settings.companyName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick 1-Tap Language Switcher (မြန်မာ / EN) */}
            <button
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold bg-slate-800 lg:bg-slate-100 text-amber-300 lg:text-slate-800 border border-slate-700 lg:border-slate-200 hover:border-amber-500 transition cursor-pointer"
              title="Switch Language (Myanmar / English)"
            >
              <Globe className="w-3.5 h-3.5 text-amber-500" />
              <span>{lang === 'my' ? 'EN' : 'မြန်မာ'}</span>
            </button>

            {/* 1-Tap Google Sheet Sync Pill */}
            <button
              onClick={() =>
                gsheetStatus === 'unconfigured'
                  ? onNavigate('settings')
                  : void syncNowGoogleSheet()
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                gsheetStatus === 'connected'
                  ? 'bg-emerald-500/20 text-emerald-300 lg:bg-emerald-100 lg:text-emerald-800 hover:bg-emerald-200/80'
                  : gsheetStatus === 'syncing' || gsheetStatus === 'pending'
                  ? 'bg-amber-500/20 text-amber-300 lg:bg-amber-100 lg:text-amber-800'
                  : gsheetStatus === 'error'
                  ? 'bg-rose-500/20 text-rose-300 lg:bg-rose-100 lg:text-rose-800'
                  : syncStatus === 'connected'
                  ? 'bg-emerald-500/20 text-emerald-300 lg:bg-emerald-100 lg:text-emerald-800'
                  : 'bg-slate-800 text-slate-300 lg:bg-slate-100 lg:text-slate-700 hover:border-amber-500'
              }`}
              title={t('set_gsheet_title')}
            >
              {gsheetStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : gsheetStatus === 'connected' ? (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              ) : gsheetStatus === 'pending' ? (
                <RefreshCw className="w-3.5 h-3.5" />
              ) : syncStatus === 'connected' ? (
                <Cloud className="w-3.5 h-3.5" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {gsheetStatus === 'connected'
                  ? t('gsheet_sync_now')
                  : gsheetStatus === 'syncing'
                  ? t('gsheet_syncing_badge')
                  : gsheetStatus === 'pending'
                  ? `${t('gsheet_pending_badge')} (${gsheetPendingCount})`
                  : gsheetStatus === 'error'
                  ? t('gsheet_error_badge')
                  : syncStatus === 'connected'
                  ? 'Supabase'
                  : t('gsheet_sync_now')}
              </span>
            </button>

            {/* Activity Log Quick Button (Owner Only, right next to Sync) */}
            {activeUser.role === 'owner' && (
              <button
                onClick={() => setActivityOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-200 lg:bg-indigo-50 lg:text-indigo-700 border border-indigo-400/30 lg:border-indigo-200 hover:bg-indigo-100 lg:hover:bg-indigo-100 transition cursor-pointer"
                title={lang === 'en' ? 'Activity Log' : 'လုပ်ဆောင်ချက် မှတ်တမ်း'}
              >
                <History className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {lang === 'en' ? 'Log' : 'မှတ်တမ်း'}
                </span>
                {(state.activityLogs?.length || 0) > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-indigo-600 text-white mm-num">
                    {state.activityLogs?.length}
                  </span>
                )}
              </button>
            )}

            <button
              onClick={() => onNavigate('settings')}
              className="hidden md:inline-flex items-center gap-1.5 text-xs bg-slate-800 lg:bg-slate-100 text-slate-200 lg:text-slate-700 px-3 py-1.5 rounded-full font-medium hover:opacity-90 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-amber-500" />
              <span className="max-w-[130px] truncate">{activeUser.name}</span>
            </button>

            <button
              onClick={logout}
              className="inline-flex items-center gap-1 text-xs bg-rose-500/20 lg:bg-rose-50 text-rose-300 lg:text-rose-700 border border-rose-500/30 lg:border-rose-200 px-2.5 py-1.5 rounded-full font-bold hover:bg-rose-600 hover:text-white transition cursor-pointer"
              title={t('logout_btn')}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('logout_btn')}</span>
            </button>
          </div>
        </header>

        {/* Android APK Update Banner */}
        {apkUpdateVersion && (
          <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-extrabold flex items-center justify-between gap-2 no-print">
            <span>
              {lang === 'en'
                ? `New Safety.apk v${apkUpdateVersion} is available! (Current: v${APP_VERSION})`
                : `Safety.apk Version အသစ် (v${apkUpdateVersion}) ရပါပြီ!`}
            </span>
            <a
              href={APK_DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1 rounded-lg bg-slate-900 text-amber-400 font-bold shrink-0"
            >
              {lang === 'en' ? 'Update' : 'ဒေါင်းလုဒ်'}
            </a>
          </div>
        )}

        {/* Page Container */}
        <main className="flex-1 p-3.5 sm:p-5 lg:p-6 pb-safe lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] no-print">
        <div className="grid grid-cols-5 h-16">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMoreOpen(false);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-amber-600 font-bold' : 'text-slate-500'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[11px] leading-tight">{t(item.shortKey)}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
              moreOpen || mobileMore.some((m) => m.id === activeScreen)
                ? 'text-amber-600 font-bold'
                : 'text-slate-500'
            }`}
          >
            {moreOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            <span className="text-[11px] leading-tight">{t('nav_more')}</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[1px] no-print"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="absolute bottom-16 inset-x-0 bg-white rounded-t-2xl p-4 shadow-2xl border-t border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <div className="text-sm font-bold text-slate-800">{t('more_pages')}</div>
              <div className="text-xs text-slate-500">{activeUser.name}</div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {mobileMore.map((item) => {
                const Icon = item.icon;
                const isActive = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onNavigate(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                      isActive
                        ? 'bg-amber-50 border-amber-400 text-amber-900 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0 text-amber-600" />
                    <span className="text-sm">{t(item.labelKey)}</span>
                  </button>
                );
              })}
            </div>
            {!isNativeApp && (
              <a
                href="/download"
                className="mt-3 w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 text-white font-bold text-sm"
              >
                <Smartphone className="w-4 h-4" />
                {t('download_apk_long')}
              </a>
            )}
          </div>
        </div>
      )}

      {/* Activity Log Modal (Owner Only) */}
      {activityOpen && activeUser.role === 'owner' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 no-print"
          onClick={() => setActivityOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-base text-slate-900">
                <History className="w-5 h-5 text-indigo-600" />
                <span>
                  {lang === 'en'
                    ? `Activity Log (${state.activityLogs?.length || 0})`
                    : `လုပ်ဆောင်ချက် မှတ်တမ်း (${state.activityLogs?.length || 0})`}
                </span>
              </div>
              <button
                onClick={() => setActivityOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[70vh] overflow-y-auto">
              {!state.activityLogs || state.activityLogs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  {lang === 'en'
                    ? 'No activity recorded yet. Edits, voids, and password changes will appear here.'
                    : 'မှတ်တမ်းမရှိသေးပါ — ဘောက်ချာပြင်/ဖျက်ခြင်းနှင့် Password ပြောင်းလဲမှုများ ဤနေရာတွင် ပေါ်ပါမည်။'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {state.activityLogs.slice(0, 80).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900">{log.action}</span>{' '}
                        <span className="text-slate-600">— {log.detail}</span>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {log.actorName} ({log.actorRole})
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0 mm-num">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-amber-500/40 text-sm font-medium flex items-center justify-center sm:justify-start gap-2 no-print">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
