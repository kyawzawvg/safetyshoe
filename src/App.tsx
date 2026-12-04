import React, { useEffect, useState } from 'react';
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

function isDownloadPath(): boolean {
  const clean = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return clean === '/download';
}

function AppShell() {
  const { isAuthenticated, canViewCostProfit } = useAppStore();
  const [showDownloadPage, setShowDownloadPage] = useState<boolean>(isDownloadPath);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [pendingAction, setPendingAction] = useState<string | undefined>(undefined);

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
