import React, { useEffect, useRef, useState } from 'react';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { ScreenId } from './types';
import { AppProvider, useAppStore } from './store/AppStore';
import { AppLayout } from './components/AppLayout';
import { DashboardScreen } from './screens/DashboardScreen';
import { StockScreen } from './screens/StockScreen';
import { BatchesScreen } from './screens/BatchesScreen';
import { SalesScreen } from './screens/SalesScreen';
import { CashBookScreen } from './screens/CashBookScreen';
import { ContactsScreen } from './screens/ContactsScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { DownloadScreen } from './screens/DownloadScreen';
import { LoginScreen } from './screens/LoginScreen';
import { handleHardwareBack } from './lib/backNavigation';

function isDownloadPath(): boolean {
  const clean = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return clean === '/download';
}

function AppShell() {
  const { isAuthenticated, canViewCostProfit, lang, showToast } = useAppStore();
  const [showDownloadPage, setShowDownloadPage] = useState<boolean>(isDownloadPath);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [pendingAction, setPendingAction] = useState<string | undefined>(undefined);

  const screenHistoryRef = useRef<ScreenId[]>([]);
  const lastBackPressRef = useRef<number>(0);
  const activeScreenRef = useRef<ScreenId>(activeScreen);
  const isAuthenticatedRef = useRef<boolean>(isAuthenticated);
  const langRef = useRef(lang);
  const showToastRef = useRef(showToast);

  activeScreenRef.current = activeScreen;
  isAuthenticatedRef.current = isAuthenticated;
  langRef.current = lang;
  showToastRef.current = showToast;

  useEffect(() => {
    const onPop = () => setShowDownloadPage(isDownloadPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!canViewCostProfit && activeScreen === 'cashbook') {
      setActiveScreen('dashboard');
    }
  }, [canViewCostProfit, activeScreen]);

  useEffect(() => {
    if (!isAuthenticated) {
      screenHistoryRef.current = [];
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleHardwareBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let backListener: PluginListenerHandle | null = null;
    let cancelled = false;

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('backButton', () => {
        if (handleHardwareBack()) {
          return;
        }

        if (!isAuthenticatedRef.current) {
          const now = Date.now();
          if (now - lastBackPressRef.current < 2000) {
            void CapacitorApp.exitApp();
          } else {
            lastBackPressRef.current = now;
            showToastRef.current(
              langRef.current === 'en'
                ? 'Swipe back again to exit'
                : 'အက်ပ်မှ ထွက်ရန် နောက်တစ်ကြိမ် ထပ်ဆွဲပါ'
            );
          }
          return;
        }

        if (screenHistoryRef.current.length > 0) {
          const prev = screenHistoryRef.current.pop()!;
          setActiveScreen(prev);
          setPendingAction(undefined);
          return;
        }

        if (activeScreenRef.current !== 'dashboard') {
          setActiveScreen('dashboard');
          setPendingAction(undefined);
          return;
        }

        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          void CapacitorApp.exitApp();
        } else {
          lastBackPressRef.current = now;
          showToastRef.current(
            langRef.current === 'en'
              ? 'Swipe back again to exit'
              : 'အက်ပ်မှ ထွက်ရန် နောက်တစ်ကြိမ် ထပ်ဆွဲပါ'
          );
        }
      }).then((handle) => {
        if (cancelled) {
          void handle.remove();
        } else {
          backListener = handle;
        }
      });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
      if (backListener) {
        void backListener.remove();
      }
    };
  }, []);

  if (showDownloadPage) {
    return (
      <DownloadScreen
        onOpenWebApp={() => {
          window.history.pushState({}, '', '/');
          setShowDownloadPage(false);
        }}
      />
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  const handleNavigate = (screen: ScreenId, action?: string) => {
    if (screen !== activeScreen) {
      const stack = screenHistoryRef.current;
      if (stack[stack.length - 1] !== activeScreen) {
        stack.push(activeScreen);
        if (stack.length > 20) {
          stack.shift();
        }
      }
    }
    setActiveScreen(screen);
    setPendingAction(action);
  };

  return (
    <AppLayout activeScreen={activeScreen} onNavigate={(s) => handleNavigate(s)}>
      {activeScreen === 'dashboard' && <DashboardScreen onNavigate={handleNavigate} />}
      {activeScreen === 'stock' && (
        <StockScreen key={pendingAction || 'stock'} initialAction={pendingAction} />
      )}
      {activeScreen === 'batches' && (
        <BatchesScreen key={pendingAction || 'batches'} initialAction={pendingAction} />
      )}
      {activeScreen === 'sales' && (
        <SalesScreen key={pendingAction || 'sales'} initialAction={pendingAction} />
      )}
      {activeScreen === 'cashbook' && (
        <CashBookScreen key={pendingAction || 'cash'} initialAction={pendingAction} />
      )}
      {activeScreen === 'contacts' && <ContactsScreen />}
      {activeScreen === 'reports' && <ReportsScreen />}
      {activeScreen === 'settings' && <SettingsScreen />}
    </AppLayout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
