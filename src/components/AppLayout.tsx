import React, { useState } from 'react';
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
} from 'lucide-react';
import { ScreenId } from '../types';
import { useAppStore } from '../store/AppStore';

interface NavItem {
  id: ScreenId;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  ownerOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'ပင်မစာမျက်နှာ', shortLabel: 'ပင်မ', icon: LayoutDashboard },
  { id: 'stock', label: 'ပစ္စည်းလက်ကျန်', shortLabel: 'လက်ကျန်', icon: Boxes },
  { id: 'sales', label: 'အရောင်း / ဘောက်ချာ', shortLabel: 'အရောင်း', icon: ShoppingBag },
  { id: 'batches', label: 'ပစ္စည်းအဝင် / စရိတ်', shortLabel: 'အဝင်', icon: Truck },
  { id: 'cashbook', label: 'ငွေစာရင်း (Cash)', shortLabel: 'ငွေစာရင်း', icon: Wallet, ownerOnly: true },
  { id: 'contacts', label: 'ဖောက်သည် / တင်ဒါ', shortLabel: 'ဖောက်သည်', icon: Users },
  { id: 'reports', label: 'အစီရင်ခံစာ', shortLabel: 'အစီရင်ခံ', icon: BarChart3 },
  { id: 'settings', label: 'ဆက်တင်', shortLabel: 'ဆက်တင်', icon: Settings },
];

interface Props {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  children: React.ReactNode;
}

export const AppLayout: React.FC<Props> = ({ activeScreen, onNavigate, children }) => {
  const { state, activeUser, canViewCostProfit, syncStatus, toastMessage } = useAppStore();
  const [moreOpen, setMoreOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => !item.ownerOnly || canViewCostProfit);
  const mobilePrimaryIds: ScreenId[] = ['dashboard', 'stock', 'sales', 'batches'];
  const mobilePrimary = visibleNav.filter((n) => mobilePrimaryIds.includes(n.id));
  const mobileMore = visibleNav.filter((n) => !mobilePrimaryIds.includes(n.id));
  const isNativeApp = Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
      .Capacitor?.isNativePlatform?.()
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800 no-print">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-extrabold shadow-sm shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base truncate text-white">MYSafety</div>
            <div className="text-xs text-slate-400 truncate">
              {state.settings.isStaging ? 'Staging • Excel Data' : 'Production Cloud'}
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
                <span className="truncate">{item.label}</span>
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
                {canViewCostProfit ? 'ဝယ်ဈေး/အမြတ် မြင်ခွင့်ရှိ' : 'ဂိုဒေါင်/အရောင်းသာ'}
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('settings')}
            className="w-full flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              {syncStatus === 'connected' ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-amber-400" />
              )}
              {syncStatus === 'connected' ? 'Supabase ချိတ်ပြီး' : 'Staging (Local)'}
            </span>
            <span className="text-amber-400 font-semibold">ပြင်ရန်</span>
          </button>

          {!isNativeApp && (
            <a
              href="/download"
              className="w-full flex items-center justify-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Android App (Safety.apk)
            </a>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-slate-900 text-white lg:bg-white lg:text-slate-900 border-b border-slate-800 lg:border-slate-200 px-4 py-3 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base lg:text-lg truncate">
                {NAV_ITEMS.find((i) => i.id === activeScreen)?.label || 'MYSafety'}
              </h1>
              <p className="text-[11px] text-slate-300 lg:text-slate-500 truncate">
                {state.settings.companyName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                syncStatus === 'connected'
                  ? 'bg-emerald-500/20 text-emerald-300 lg:bg-emerald-100 lg:text-emerald-800'
                  : 'bg-amber-500/20 text-amber-300 lg:bg-amber-100 lg:text-amber-800'
              }`}
            >
              {syncStatus === 'connected' ? (
                <>
                  <Cloud className="w-3.5 h-3.5" /> Supabase
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5" /> Staging
                </>
              )}
            </span>

            <button
              onClick={() => onNavigate('settings')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs bg-slate-800 lg:bg-slate-100 text-slate-200 lg:text-slate-700 px-3 py-1.5 rounded-full font-medium hover:opacity-90 cursor-pointer"
              title="ဝန်ထမ်းအကောင့်ပြောင်းရန်"
            >
              <UserCheck className="w-3.5 h-3.5 text-amber-500" />
              <span className="max-w-[130px] truncate">{activeUser.name}</span>
            </button>
          </div>
        </header>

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
                <span className="text-[11px] leading-tight">{item.shortLabel}</span>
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
            <span className="text-[11px] leading-tight">အခြား</span>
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
              <div className="text-sm font-bold text-slate-800">အခြား စာမျက်နှာများ</div>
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
                    <span className="text-sm">{item.label}</span>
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
                Android App (Safety.apk) ဒေါင်းလုဒ်ဆွဲမည်
              </a>
            )}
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
