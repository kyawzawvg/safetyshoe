import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {
  ActivityCategory,
  ActivityLog,
  ActivitySeverity,
  AppLanguage,
  AppSettings,
  AppStateData,
  Batch,
  BatchCost,
  BatchItem,
  CashTransaction,
  Contact,
  CostGroup,
  Product,
  RfqProject,
  Sale,
  SaleDocType,
  SizeExchangeRecord,
  StaffUser,
  StockMovement,
  Warehouse,
} from '../types';
import { createExcelStagingState } from '../data/excelStagingData';
import {
  calculateBatchLandedCost,
  generateId,
  todayIso,
} from '../lib/calculations';
import {
  DEFAULT_SUPABASE_KEY,
  DEFAULT_SUPABASE_URL,
  deleteRowFromSupabase,
  fetchActivityLogsFromSupabase,
  fetchStaffUsersFromSupabase,
  getSupabaseClient,
  pullStateFromSupabase,
  pushStateToSupabase,
  testSupabaseConnection,
  upsertActivityLogsToSupabase,
  upsertSizeExchangesToSupabase,
  upsertStaffUsersToSupabase,
} from '../lib/supabase';
import { hashPassword, MICHAEL_DEFAULT_HASH, verifyPassword } from '../lib/auth';
import {
  buildSheetBatchPayload,
  buildSheetCashPayload,
  buildSheetCustomerPayload,
  buildSheetExchangePayload,
  buildSheetSalePayloads,
  buildSheetSettingsOp,
  buildSheetStockRows,
  DEFAULT_GSHEET_SYNC_KEY,
  DEFAULT_GSHEET_SYNC_URL,
  GoogleSheetOp,
  GSheetSyncStatus,
  isGoogleSheetConfigured,
  loadQueuedOps,
  pullFromGoogleSheet,
  pushFullStateToGoogleSheet,
  pushOpsToGoogleSheet,
  saveQueuedOps,
  testGoogleSheetConnection,
} from '../lib/googleSheetsSync';
import { translate, TranslationKey } from '../i18n/translations';

const STORAGE_KEY = 'vanguard_app_state_v2';
const USER_KEY = 'vanguard_active_user_v2';
const AUTH_SESSION_KEY = 'vanguard_auth_session_v1';

export interface NewSalePayload {
  docType: SaleDocType;
  saleDate: string;
  customerId?: string;
  customerName: string;
  warehouseId: string;
  batchId: string;
  unitSellPriceMmk: number;
  sizeQtys: Record<string, number>; // variantId -> qty
  batchAllocations?: Array<{
    batchId: string;
    sizeQtys: Record<string, number>;
  }>;
  cashbackMmk: number;
  paidMmk: number;
  creditDueDate?: string;
  deliverySite?: string;
  notes: string;
  recordCashIn: boolean;
}

export interface NewBatchPayload {
  batchCode: string;
  roundLabel: string;
  productId: string;
  supplierId?: string;
  orderDate: string;
  arrivalDate?: string;
  status: Batch['status'];
  splitMethod: Batch['splitMethod'];
  warehouseId: string;
  sizeQtys: Record<string, number>; // variantId -> qty
  notes: string;
  initialCosts?: Array<{
    costGroup: CostGroup;
    label: string;
    originalCurrency: BatchCost['originalCurrency'];
    originalAmount: number;
    fxRateUsed: number;
    amountMmk: number;
    note?: string;
  }>;
}

export interface AppContextValue {
  state: AppStateData;
  lang: AppLanguage;
  t: (key: TranslationKey) => string;
  activeUser: StaffUser;
  isAuthenticated: boolean;
  isOwnerAdmin: boolean;
  canViewCostProfit: boolean;
  syncStatus: 'local' | 'connected' | 'syncing' | 'error';
  gsheetStatus: GSheetSyncStatus;
  gsheetPendingCount: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  setActiveUserById: (id: string) => void;
  login: (identifier: string, password: string) => Promise<{ ok: boolean; message: string }>;
  logout: () => void;
  createStaffUser: (payload: {
    name: string;
    phone: string;
    role: StaffUser['role'];
    password: string;
    canViewCostProfit: boolean;
  }) => Promise<{ ok: boolean; message: string }>;
  resetStaffPassword: (
    userId: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
  toggleStaffActive: (
    userId: string,
    active: boolean
  ) => Promise<{ ok: boolean; message: string }>;
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;

  // Business Actions
  createSale: (payload: NewSalePayload) => Sale;
  editSale: (
    saleId: string,
    patch: {
      customerName?: string;
      saleDate?: string;
      unitSellPriceMmk?: number;
      cashbackMmk?: number;
      creditDueDate?: string;
      notes?: string;
    }
  ) => { ok: boolean; message: string };
  voidSale: (saleId: string, reason: string) => { ok: boolean; message: string };
  collectSalePayment: (saleId: string, amountMmk: number, note?: string) => void;
  returnSaleItem: (saleId: string, saleItemId: string, returnQty: number, note: string) => void;
  exchangeSaleItem: (params: {
    saleId: string;
    saleItemId: string;
    qty: number;
    toVariantId: string;
    toBatchId: string;
    warehouseId: string;
    condition: 'good' | 'damaged';
    exchangeDate: string;
    note: string;
  }) => { ok: boolean; message: string };
  convertQuoteToSale: (saleId: string) => void;

  createBatch: (payload: NewBatchPayload) => Batch;
  receiveBatchStock: (batchId: string, warehouseId: string, arrivalDate: string) => void;
  addBatchCost: (cost: Omit<BatchCost, 'id'>, alsoAddCashOut: boolean) => void;
  deleteBatchCost: (costId: string) => void;

  transferStock: (params: {
    variantId: string;
    batchId: string;
    fromWarehouseId: string;
    toWarehouseId: string;
    qty: number;
    note: string;
  }) => { ok: boolean; message: string };

  adjustStockCount: (params: {
    variantId: string;
    batchId: string;
    warehouseId: string;
    actualQty: number;
    reasonType: 'count_adjust' | 'lost';
    note: string;
  }) => void;

  addCashTransaction: (tx: Omit<CashTransaction, 'id' | 'createdBy'>) => void;
  deleteCashTransaction: (id: string) => void;

  addContact: (contact: Omit<Contact, 'id' | 'active'>) => Contact;
  addProduct: (product: Omit<Product, 'id' | 'active'>, sizes: string[]) => Product;
  addWarehouse: (wh: Omit<Warehouse, 'id' | 'active'>) => void;
  addRfqProject: (rfq: Omit<RfqProject, 'id'>) => void;
  updateRfqProject: (id: string, patch: Partial<RfqProject>) => void;
  updateStaffPermission: (userId: string, canViewCostProfit: boolean) => void;
  updateStaffRole: (
    userId: string,
    newRole: StaffUser['role']
  ) => Promise<{ ok: boolean; message: string }>;
  updateSettings: (patch: Partial<AppSettings>) => void;

  // Staging, Supabase & Google Sheets 2-Way Sync Actions
  resetToExcelStaging: () => void;
  testCloudConnection: (url: string, anonKey: string) => Promise<{ ok: boolean; message: string }>;
  syncPushToSupabase: (urlOverride?: string, keyOverride?: string) => Promise<{ ok: boolean; message: string }>;
  syncPullFromSupabase: (urlOverride?: string, keyOverride?: string) => Promise<{ ok: boolean; message: string }>;
  testGoogleSheet: (url: string, key: string) => Promise<{ ok: boolean; message: string }>;
  syncPullFromGoogleSheet: (silent?: boolean) => Promise<{ ok: boolean; message: string }>;
  syncPushToGoogleSheet: () => Promise<{ ok: boolean; message: string }>;
  syncNowGoogleSheet: () => Promise<{ ok: boolean; message: string }>;
  refreshActivityLogsFromCloud: () => Promise<number>;
  exportJsonBackup: () => void;
  importJsonBackup: (jsonText: string) => { ok: boolean; message: string };
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeStaffUsers(users: StaffUser[]): {
  users: StaffUser[];
  changed: StaffUser[];
} {
  const changed: StaffUser[] = [];
  const next = users.map((u) => {
    let updated = u;
    let dirty = false;

    if (u.id === 'usr_owner') {
      const isLegacyName = /kyaw linn latt/i.test(u.name || '');
      const isLegacyPin = u.pinCode === '1234' || !u.pinCode;
      if (isLegacyName || isLegacyPin || u.role !== 'owner' || !u.canViewCostProfit || !u.active) {
        updated = {
          ...updated,
          name: isLegacyName ? 'Michael' : updated.name,
          pinCode: isLegacyPin ? MICHAEL_DEFAULT_HASH : updated.pinCode,
          role: 'owner',
          canViewCostProfit: true,
          active: true,
        };
        dirty = true;
      }
    }

    if (/^fan\s*fan$/i.test((updated.name || '').trim())) {
      if (updated.role !== 'owner' || !updated.canViewCostProfit) {
        updated = {
          ...updated,
          role: 'owner',
          canViewCostProfit: true,
        };
        dirty = true;
      }
    }

    if (updated.role === 'owner' && !updated.canViewCostProfit) {
      updated = {
        ...updated,
        canViewCostProfit: true,
      };
      dirty = true;
    }

    if (dirty) {
      changed.push(updated);
    }
    return updated;
  });

  return { users: next, changed };
}

function loadInitialState(): AppStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppStateData;
      if (parsed && parsed.settings && Array.isArray(parsed.batches)) {
        // Hydrate default Supabase URL/Key if previously empty in localStorage
        if (!parsed.settings.supabaseUrl && DEFAULT_SUPABASE_URL) {
          parsed.settings.supabaseUrl = DEFAULT_SUPABASE_URL;
        }
        if (!parsed.settings.supabaseAnonKey && DEFAULT_SUPABASE_KEY) {
          parsed.settings.supabaseAnonKey = DEFAULT_SUPABASE_KEY;
        }
        if (!parsed.settings.language) {
          parsed.settings.language = 'my';
        }
        if (!parsed.settings.googleSheetSyncUrl && DEFAULT_GSHEET_SYNC_URL) {
          parsed.settings.googleSheetSyncUrl = DEFAULT_GSHEET_SYNC_URL;
        }
        if (!parsed.settings.googleSheetSyncKey && DEFAULT_GSHEET_SYNC_KEY) {
          parsed.settings.googleSheetSyncKey = DEFAULT_GSHEET_SYNC_KEY;
        }
        if (parsed.settings.googleSheetSyncUrl === undefined) {
          parsed.settings.googleSheetSyncUrl = '';
        }
        if (parsed.settings.googleSheetSyncKey === undefined) {
          parsed.settings.googleSheetSyncKey = '';
        }
        if (parsed.settings.googleSheetAutoSync === undefined) {
          parsed.settings.googleSheetAutoSync = true;
        }
        // Normalize legacy owner row & ensure Owner accounts (Michael, fanfan) have full privileges
        if (Array.isArray(parsed.staffUsers)) {
          parsed.staffUsers = normalizeStaffUsers(parsed.staffUsers).users;
        }
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh Excel staging state
  }
  return createExcelStagingState();
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppStateData>(loadInitialState);
  const [activeUserId, setActiveUserId] = useState<string>(() => {
    return localStorage.getItem(AUTH_SESSION_KEY) || localStorage.getItem(USER_KEY) || 'usr_owner';
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return Boolean(localStorage.getItem(AUTH_SESSION_KEY));
  });
  const [syncStatus, setSyncStatus] = useState<'local' | 'connected' | 'syncing' | 'error'>('local');
  const [gsheetStatus, setGsheetStatus] = useState<GSheetSyncStatus>(() => {
    const init = loadInitialState();
    if (!isGoogleSheetConfigured(init.settings.googleSheetSyncUrl, init.settings.googleSheetSyncKey)) {
      return 'unconfigured';
    }
    return loadQueuedOps().length > 0 ? 'pending' : 'connected';
  });
  const [gsheetPendingCount, setGsheetPendingCount] = useState<number>(() => loadQueuedOps().length);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const cloudReadyRef = useRef(false);
  const skipNextAutoPushRef = useRef(true);
  const gsheetBusyRef = useRef(false);
  const gsheetQueueRef = useRef<GoogleSheetOp[]>(loadQueuedOps());
  const stateRef = useRef(state);
  stateRef.current = state;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  // Flush queued App -> Google Sheet operations safely
  const flushGoogleSheetQueue = useCallback(async (): Promise<boolean> => {
    const { googleSheetSyncUrl, googleSheetSyncKey } = stateRef.current.settings;
    if (!isGoogleSheetConfigured(googleSheetSyncUrl, googleSheetSyncKey)) {
      setGsheetStatus('unconfigured');
      return false;
    }
    if (gsheetQueueRef.current.length === 0) {
      return true;
    }
    if (gsheetBusyRef.current) return false;

    gsheetBusyRef.current = true;
    setGsheetStatus('syncing');
    const batchToSend = [...gsheetQueueRef.current];
    try {
      const res = await pushOpsToGoogleSheet(googleSheetSyncUrl, googleSheetSyncKey, batchToSend);
      if (res.ok) {
        gsheetQueueRef.current = gsheetQueueRef.current.slice(batchToSend.length);
        saveQueuedOps(gsheetQueueRef.current);
        setGsheetPendingCount(gsheetQueueRef.current.length);
        setGsheetStatus(gsheetQueueRef.current.length > 0 ? 'pending' : 'connected');
        if (res.updatedAt) {
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, isStaging: false, googleSheetLastSyncAt: res.updatedAt },
          }));
        }
        return true;
      } else {
        setGsheetStatus('pending');
        return false;
      }
    } finally {
      gsheetBusyRef.current = false;
    }
  }, []);

  // Enqueue one or more ops and push immediately when configured
  const enqueueGoogleSheetOps = useCallback(
    (ops: GoogleSheetOp[]) => {
      if (ops.length === 0) return;
      const { googleSheetSyncUrl, googleSheetSyncKey } = stateRef.current.settings;
      if (!isGoogleSheetConfigured(googleSheetSyncUrl, googleSheetSyncKey)) return;

      gsheetQueueRef.current = [...gsheetQueueRef.current, ...ops];
      saveQueuedOps(gsheetQueueRef.current);
      setGsheetPendingCount(gsheetQueueRef.current.length);
      setGsheetStatus('pending');

      // Fire and flush immediately in background
      void flushGoogleSheetQueue();
    },
    [flushGoogleSheetQueue]
  );

  // Pull latest data from Google Sheet -> App (always flushes local queue first!)
  const pullGoogleSheetSilent = useCallback(
    async (showMessage: boolean): Promise<{ ok: boolean; message: string }> => {
      const currentSettings = stateRef.current.settings;
      const currentLang: AppLanguage = currentSettings.language || 'my';
      if (!isGoogleSheetConfigured(currentSettings.googleSheetSyncUrl, currentSettings.googleSheetSyncKey)) {
        setGsheetStatus('unconfigured');
        return {
          ok: false,
          message:
            currentLang === 'en'
              ? 'Google Sheet Sync is not configured yet.'
              : 'Google Sheet Sync မချိတ်ဆက်ရသေးပါ။',
        };
      }
      if (gsheetBusyRef.current) {
        return { ok: true, message: currentLang === 'en' ? 'Sync already running...' : 'Sync လုပ်နေဆဲပါ...' };
      }

      // 1. Flush any pending local edits FIRST so Sheet never overwrites unsent edits
      if (gsheetQueueRef.current.length > 0) {
        const flushed = await flushGoogleSheetQueue();
        if (!flushed) {
          const msg =
            currentLang === 'en'
              ? 'Offline: local changes queued for Google Sheet.'
              : 'အင်တာနက်မမိသေးပါ — ပြင်ထားတာတွေကို စောင့်ပြီးပို့ပေးပါမယ်။';
          if (showMessage) showToast(msg);
          return { ok: false, message: msg };
        }
      }

      gsheetBusyRef.current = true;
      setGsheetStatus('syncing');
      try {
        const res = await pullFromGoogleSheet(
          currentSettings.googleSheetSyncUrl,
          currentSettings.googleSheetSyncKey,
          stateRef.current,
          currentLang
        );
        if (res.ok && res.data) {
          skipNextAutoPushRef.current = true;
          setState(res.data);
          setGsheetStatus('connected');
          // Mirror manual Google Sheet pulls cleanly into Supabase Database
          if (showMessage && cloudReadyRef.current) {
            void pushStateToSupabase(res.data, currentLang);
          }
          if (showMessage) showToast(res.message);
          return { ok: true, message: res.message };
        } else {
          setGsheetStatus('error');
          if (showMessage) showToast(res.message);
          return { ok: false, message: res.message };
        }
      } finally {
        gsheetBusyRef.current = false;
      }
    },
    [flushGoogleSheetQueue, showToast]
  );

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota fallback
    }
  }, [state]);

  // Auto-connect to Supabase on startup:
  // - If cloud already has data -> pull latest cloud state automatically
  // - If cloud tables exist but are empty -> seed Excel Staging data automatically
  // - If tables aren't created yet -> stay gracefully in Local Staging Mode
  useEffect(() => {
    let cancelled = false;
    const initCloud = async () => {
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      if (!getSupabaseClient(supabaseUrl, supabaseAnonKey)) return;

      setSyncStatus('syncing');
      const pulled = await pullStateFromSupabase(
        supabaseUrl,
        supabaseAnonKey,
        stateRef.current
      );
      if (cancelled) return;

      if (pulled.ok && pulled.data) {
        cloudReadyRef.current = true;
        skipNextAutoPushRef.current = true;
        setState(pulled.data);
        setSyncStatus('connected');
      } else if (pulled.empty) {
        // Tables exist and are empty -> auto-seed Excel Staging data!
        const pushed = await pushStateToSupabase(stateRef.current);
        if (cancelled) return;
        if (pushed.ok) {
          cloudReadyRef.current = true;
          setSyncStatus('connected');
          showToast('Excel Staging Data ကို Supabase Cloud သို့ အလိုအလျောက် ထည့်သွင်းပြီးပါပြီ!');
        } else {
          setSyncStatus('local');
        }
      } else if (pulled.schemaMissing) {
        cloudReadyRef.current = false;
        setSyncStatus('local');
      } else {
        setSyncStatus('error');
      }
    };

    initCloud();

    // Auto-pull latest data whenever staff returns to the app tab/window
    const handleVisibility = async () => {
      if (document.visibilityState !== 'visible' || !cloudReadyRef.current) return;
      const { supabaseUrl, supabaseAnonKey, googleSheetSyncUrl, googleSheetSyncKey } = stateRef.current.settings;
      if (isGoogleSheetConfigured(googleSheetSyncUrl, googleSheetSyncKey)) return;
      const res = await pullStateFromSupabase(supabaseUrl, supabaseAnonKey, stateRef.current);
      if (!cancelled && res.ok && res.data) {
        skipNextAutoPushRef.current = true;
        setState(res.data);
        setSyncStatus('connected');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [showToast]);

  // Auto-push any edits to Supabase (debounced 900ms) once connected
  useEffect(() => {
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }
    if (!cloudReadyRef.current) return;

    const timer = setTimeout(async () => {
      setSyncStatus('syncing');
      const res = await pushStateToSupabase(stateRef.current);
      setSyncStatus(res.ok ? 'connected' : 'error');
    }, 900);

    return () => clearTimeout(timer);
  }, [state]);

  // 2-Way Google Sheets Auto-Sync (Startup + Focus/Visibility + Reconnect + 30s Polling)
  useEffect(() => {
    const syncUrl = state.settings.googleSheetSyncUrl;
    const syncKey = state.settings.googleSheetSyncKey;
    const autoSync = state.settings.googleSheetAutoSync !== false;

    if (!isGoogleSheetConfigured(syncUrl, syncKey)) {
      setGsheetStatus('unconfigured');
      return;
    }

    // Immediate startup sync (flush any offline edits first, then pull latest from Sheet)
    void pullGoogleSheetSilent(false);

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible') {
        void pullGoogleSheetSilent(false);
      }
    };
    window.addEventListener('online', handleVisibilityOrOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);

    let intervalId: ReturnType<typeof setInterval> | null = null;
    if (autoSync) {
      intervalId = setInterval(() => {
        if (document.visibilityState === 'visible') {
          void pullGoogleSheetSilent(false);
        }
      }, 30000);
    }

    return () => {
      window.removeEventListener('online', handleVisibilityOrOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
      if (intervalId) clearInterval(intervalId);
    };
  }, [
    state.settings.googleSheetSyncUrl,
    state.settings.googleSheetSyncKey,
    state.settings.googleSheetAutoSync,
    pullGoogleSheetSilent,
  ]);

  const lang: AppLanguage = state.settings.language || 'my';
  const t = useCallback((key: TranslationKey) => translate(lang, key), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'en'
        ? 'Vanguard Safety Shoes — Stock, Sales & Cash Book'
        : 'Vanguard Safety Shoes — ပစ္စည်း၊ အရောင်းနှင့် ငွေစာရင်း';
  }, [lang]);

  const activeUser =
    state.staffUsers.find((u) => u.id === activeUserId) || state.staffUsers[0];
  const isOwnerAdmin = activeUser?.role === 'owner';
  const canViewCostProfit = Boolean(activeUser?.canViewCostProfit || isOwnerAdmin);

  // Sync staff_users with Supabase Database on startup (so users & passwords stay live across devices!)
  useEffect(() => {
    let cancelled = false;
    const syncUsersFromDb = async () => {
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      if (!getSupabaseClient(supabaseUrl, supabaseAnonKey)) return;
      const res = await fetchStaffUsersFromSupabase(supabaseUrl, supabaseAnonKey);
      if (cancelled || !res.ok) return;

      if (res.empty) {
        // First time: seed Michael & default hashed users into Supabase staff_users
        await upsertStaffUsersToSupabase(
          stateRef.current.staffUsers,
          supabaseUrl,
          supabaseAnonKey
        );
      } else if (res.users && res.users.length > 0) {
        const { users: cleaned, changed } = normalizeStaffUsers(res.users);
        if (changed.length > 0) {
          await upsertStaffUsersToSupabase(changed, supabaseUrl, supabaseAnonKey);
        }
        setState((prev) => ({ ...prev, staffUsers: cleaned }));
      }
    };
    void syncUsersFromDb();
    return () => {
      cancelled = true;
    };
  }, []);

  const setActiveUserById = useCallback((id: string) => {
    setActiveUserId(id);
    localStorage.setItem(USER_KEY, id);
  }, []);

  const login = useCallback(
    async (identifier: string, password: string): Promise<{ ok: boolean; message: string }> => {
      const cleanId = identifier.trim().toLowerCase();
      const cleanIdPhone = identifier.replace(/\s+/g, '');
      if (!cleanId || !password) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Please enter both username and password.'
              : 'အသုံးပြုသူအမည်နှင့် Password နှစ်ခုလုံး ထည့်ပေးပါ။',
        };
      }

      // Always pull latest staff_users from Supabase DB before verifying login
      let userList = stateRef.current.staffUsers;
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      if (getSupabaseClient(supabaseUrl, supabaseAnonKey)) {
        const dbRes = await fetchStaffUsersFromSupabase(supabaseUrl, supabaseAnonKey);
        if (dbRes.ok && dbRes.users && dbRes.users.length > 0) {
          const { users: normalized, changed } = normalizeStaffUsers(dbRes.users);
          userList = normalized;
          if (changed.length > 0) {
            await upsertStaffUsersToSupabase(changed, supabaseUrl, supabaseAnonKey);
          }
          setState((prev) => ({ ...prev, staffUsers: userList }));
        } else if (dbRes.ok && dbRes.empty) {
          await upsertStaffUsersToSupabase(userList, supabaseUrl, supabaseAnonKey);
        }
      }

      const matched = userList.find((u) => {
        const n = u.name.trim().toLowerCase();
        const firstWord = n.split('(')[0].trim();
        const ph = (u.phone || '').replace(/\s+/g, '');
        return n === cleanId || firstWord === cleanId || (ph && ph === cleanIdPhone);
      });

      if (!matched) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Account not found. Please check your username.'
              : 'အကောင့်မတွေ့ပါ — အသုံးပြုသူအမည် (သို့) ဖုန်းနံပါတ် ပြန်စစ်ပါ။',
        };
      }
      if (!matched.active) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'This account is disabled. Please contact Michael.'
              : 'ဤအကောင့်ကို ပိတ်ထားပါသည်။ Michael ထံ ဆက်သွယ်ပါ။',
        };
      }

      const valid = await verifyPassword(password, matched.pinCode);
      if (!valid) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Incorrect password. Please try again.'
              : 'Password မှားနေပါသည်။ ပြန်လည်ရိုက်ထည့်ပါ။',
        };
      }

      localStorage.setItem(AUTH_SESSION_KEY, matched.id);
      localStorage.setItem(USER_KEY, matched.id);
      setActiveUserId(matched.id);
      setIsAuthenticated(true);
      showToast(
        lang === 'en'
          ? `Welcome, ${matched.name}`
          : `ကြိုဆိုပါတယ် ${matched.name}`
      );
      return { ok: true, message: 'OK' };
    },
    [lang, showToast]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_SESSION_KEY);
    setIsAuthenticated(false);
    showToast(lang === 'en' ? 'Logged out' : 'အကောင့်မှ ထွက်ပြီးပါပြီ');
  }, [lang, showToast]);

  const appendActivity = useCallback(
    (
      action: string,
      detail: string,
      opts?: { category?: ActivityCategory; refNo?: string; severity?: ActivitySeverity }
    ) => {
      const entry: ActivityLog = {
        id: generateId('act'),
        timestamp: new Date().toISOString(),
        actorName: activeUser?.name || 'System',
        actorRole: activeUser?.role || 'owner',
        action,
        detail,
        category: opts?.category,
        refNo: opts?.refNo,
        severity: opts?.severity || 'normal',
      };
      setState((prev) => ({
        ...prev,
        activityLogs: [entry, ...(prev.activityLogs || [])].slice(0, 500),
      }));
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      void upsertActivityLogsToSupabase([entry], supabaseUrl, supabaseAnonKey);
    },
    [activeUser]
  );

  const refreshActivityLogsFromCloud = useCallback(async (): Promise<number> => {
    const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
    const cloudLogs = await fetchActivityLogsFromSupabase(supabaseUrl, supabaseAnonKey);
    if (!cloudLogs) return 0;
    const mergedMap = new Map<string, ActivityLog>();
    for (const l of cloudLogs) mergedMap.set(l.id, l);
    for (const l of stateRef.current.activityLogs || []) {
      if (!mergedMap.has(l.id)) mergedMap.set(l.id, l);
    }
    const merged = [...mergedMap.values()]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 500);
    setState((prev) => ({ ...prev, activityLogs: merged }));
    return cloudLogs.length;
  }, []);

  useEffect(() => {
    void refreshActivityLogsFromCloud();
  }, [refreshActivityLogsFromCloud]);

  const createStaffUser = useCallback(
    async (payload: {
      name: string;
      phone: string;
      role: StaffUser['role'];
      password: string;
      canViewCostProfit: boolean;
    }): Promise<{ ok: boolean; message: string }> => {
      if (activeUser?.role !== 'owner') {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Only Michael (Owner) can create new users.'
              : 'အသုံးပြုသူအသစ်ထည့်ခြင်းကို Michael (Owner) အကောင့်မှသာ ပြုလုပ်နိုင်ပါသည်။',
        };
      }
      const cleanName = payload.name.trim();
      if (!cleanName) {
        return {
          ok: false,
          message: lang === 'en' ? 'Please enter a username.' : 'အသုံးပြုသူအမည် ထည့်ပေးပါ။',
        };
      }
      if (!payload.password || payload.password.length < 4) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Password must be at least 4 characters.'
              : 'Password သည် အနည်းဆုံး ၄ လုံး ရှိရပါမည်။',
        };
      }
      const exists = stateRef.current.staffUsers.some(
        (u) => u.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (exists) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'A user with this name already exists.'
              : 'ဤအမည်ဖြင့် အကောင့်ရှိပြီးသား ဖြစ်နေပါသည်။',
        };
      }

      const hashed = await hashPassword(payload.password);
      const created: StaffUser = {
        id: generateId('usr'),
        name: cleanName,
        phone: payload.phone.trim(),
        role: payload.role,
        pinCode: hashed,
        canViewCostProfit: payload.role === 'owner' ? true : payload.canViewCostProfit,
        active: true,
      };

      setState((prev) => ({
        ...prev,
        staffUsers: [...prev.staffUsers, created],
      }));

      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      const dbRes = await upsertStaffUsersToSupabase([created], supabaseUrl, supabaseAnonKey);
      appendActivity(
        'User Created',
        `${created.name} (Role: ${created.role}, Cost/Profit View: ${created.canViewCostProfit ? 'Yes' : 'No'})`,
        { category: 'security', refNo: created.name, severity: 'high' }
      );
      const msg = dbRes.ok
        ? lang === 'en'
          ? `User "${created.name}" created & saved to Database!`
          : `"${created.name}" အကောင့်အသစ် ဖန်တီးပြီး Database ထဲ သိမ်းပြီးပါပြီ!`
        : lang === 'en'
        ? `User "${created.name}" created locally (DB offline: ${dbRes.error || ''})`
        : `"${created.name}" အကောင့်အသစ် ဖန်တီးပြီးပါပြီ (Local)`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, appendActivity]
  );

  const resetStaffPassword = useCallback(
    async (userId: string, newPassword: string): Promise<{ ok: boolean; message: string }> => {
      if (activeUser?.role !== 'owner') {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Only Michael (Owner) can reset passwords.'
              : 'Password ပြန်သတ်မှတ်ခြင်းကို Michael (Owner) အကောင့်မှသာ ပြုလုပ်နိုင်ပါသည်။',
        };
      }
      if (!newPassword || newPassword.length < 4) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'New password must be at least 4 characters.'
              : 'Password အသစ်သည် အနည်းဆုံး ၄ လုံး ရှိရပါမည်။',
        };
      }
      const target = stateRef.current.staffUsers.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, message: 'User not found' };
      }

      const hashed = await hashPassword(newPassword);
      const updated: StaffUser = { ...target, pinCode: hashed };
      setState((prev) => ({
        ...prev,
        staffUsers: prev.staffUsers.map((u) => (u.id === userId ? updated : u)),
      }));

      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      const dbRes = await upsertStaffUsersToSupabase([updated], supabaseUrl, supabaseAnonKey);
      appendActivity('Password Reset', `Reset password for ${updated.name} (${updated.role})`, {
        category: 'security',
        refNo: updated.name,
        severity: 'high',
      });
      const msg = dbRes.ok
        ? lang === 'en'
          ? `Password reset for "${updated.name}" & saved to Database!`
          : `"${updated.name}" ၏ Password ကို ပြောင်းလဲပြီး Database ထဲ သိမ်းပြီးပါပြီ!`
        : lang === 'en'
        ? `Password reset locally for "${updated.name}"`
        : `"${updated.name}" ၏ Password ပြောင်းလဲပြီးပါပြီ`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, appendActivity]
  );

  const toggleStaffActive = useCallback(
    async (userId: string, active: boolean): Promise<{ ok: boolean; message: string }> => {
      if (activeUser?.role !== 'owner') {
        return { ok: false, message: 'Owner only' };
      }
      if (userId === 'usr_owner' || userId === activeUser.id) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Cannot disable this Owner account.'
              : 'ဤ Owner အကောင့်ကို ပိတ်၍မရပါ။',
        };
      }
      const target = stateRef.current.staffUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, message: 'User not found' };

      const updated: StaffUser = { ...target, active };
      setState((prev) => ({
        ...prev,
        staffUsers: prev.staffUsers.map((u) => (u.id === userId ? updated : u)),
      }));
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      await upsertStaffUsersToSupabase([updated], supabaseUrl, supabaseAnonKey);
      appendActivity(
        active ? 'User Enabled' : 'User Disabled',
        `${updated.name}: active ${target.active ? 'ON' : 'OFF'} → ${active ? 'ON' : 'OFF'}`,
        { category: 'security', refNo: updated.name, severity: 'high' }
      );
      const msg = active
        ? lang === 'en'
          ? `Enabled "${updated.name}"`
          : `"${updated.name}" အကောင့် ပြန်ဖွင့်ပြီးပါပြီ`
        : lang === 'en'
        ? `Disabled "${updated.name}"`
        : `"${updated.name}" အကောင့် ပိတ်ပြီးပါပြီ`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, appendActivity]
  );

  const changeOwnPassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<{ ok: boolean; message: string }> => {
      if (!activeUser) return { ok: false, message: 'Not logged in' };
      if (!newPassword || newPassword.length < 4) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'New password must be at least 4 characters.'
              : 'Password အသစ်သည် အနည်းဆုံး ၄ လုံး ရှိရပါမည်။',
        };
      }
      const valid = await verifyPassword(currentPassword, activeUser.pinCode);
      if (!valid) {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Current password is incorrect.'
              : 'လက်ရှိ Password မှားနေပါသည်။',
        };
      }
      const hashed = await hashPassword(newPassword);
      const updated: StaffUser = { ...activeUser, pinCode: hashed };
      setState((prev) => ({
        ...prev,
        staffUsers: prev.staffUsers.map((u) => (u.id === updated.id ? updated : u)),
      }));
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      await upsertStaffUsersToSupabase([updated], supabaseUrl, supabaseAnonKey);
      appendActivity('Password Changed', `${updated.name} changed own password`, {
        category: 'security',
        refNo: updated.name,
        severity: 'high',
      });
      const msg =
        lang === 'en'
          ? 'Your password has been updated!'
          : 'သင့် Password ကို ပြောင်းလဲသိမ်းဆည်းပြီးပါပြီ!';
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, appendActivity]
  );

  const editSale = useCallback(
    (
      saleId: string,
      patch: {
        customerName?: string;
        saleDate?: string;
        unitSellPriceMmk?: number;
        cashbackMmk?: number;
        creditDueDate?: string;
        notes?: string;
      }
    ): { ok: boolean; message: string } => {
      if (activeUser?.role !== 'owner') {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Only Michael (Owner) can edit vouchers.'
              : 'ဘောက်ချာပြင်ဆင်ခြင်းကို Michael (Owner) အကောင့်မှသာ ပြုလုပ်နိုင်ပါသည်။',
        };
      }
      const prev = stateRef.current;
      const target = prev.sales.find((s) => s.id === saleId);
      if (!target) return { ok: false, message: 'Sale not found' };

      const nextPrice =
        patch.unitSellPriceMmk !== undefined ? patch.unitSellPriceMmk : target.unitSellPriceMmk;
      const nextCashback =
        patch.cashbackMmk !== undefined ? patch.cashbackMmk : target.cashbackMmk;

      const nextItems = target.items.map((it) => {
        const netQty = Math.max(0, it.qty - it.returnedQty);
        const lineTotal = netQty * nextPrice;
        const lineProfit = lineTotal - netQty * it.unitCostMmk;
        return {
          ...it,
          sellPriceMmk: nextPrice,
          lineTotalMmk: lineTotal,
          lineProfitMmk: lineProfit,
        };
      });

      const totalQty = nextItems.reduce((s, i) => s + Math.max(0, i.qty - i.returnedQty), 0);
      const totalSaleMmk = nextItems.reduce((s, i) => s + i.lineTotalMmk, 0);
      const totalCostMmk = nextItems.reduce(
        (s, i) => s + Math.max(0, i.qty - i.returnedQty) * i.unitCostMmk,
        0
      );
      const grossProfitMmk = totalSaleMmk - totalCostMmk - nextCashback;
      const paidMmk = Math.min(totalSaleMmk, target.paidMmk);
      const unpaidMmk = target.docType === 'quotation' ? 0 : Math.max(0, totalSaleMmk - paidMmk);

      const updated: Sale = {
        ...target,
        customerName: patch.customerName?.trim() || target.customerName,
        saleDate: patch.saleDate || target.saleDate,
        unitSellPriceMmk: nextPrice,
        cashbackMmk: nextCashback,
        creditDueDate: patch.creditDueDate !== undefined ? patch.creditDueDate : target.creditDueDate,
        notes: patch.notes !== undefined ? patch.notes : target.notes,
        items: nextItems,
        totalQty,
        totalSaleMmk,
        totalCostMmk,
        grossProfitMmk,
        paidMmk,
        unpaidMmk,
      };

      setState((curr) => ({
        ...curr,
        sales: curr.sales.map((s) => (s.id === saleId ? updated : s)),
      }));

      if (updated.docType !== 'quotation') {
        enqueueGoogleSheetOps(
          buildSheetSalePayloads(updated, prev).map(
            (data): GoogleSheetOp => ({ action: 'upsert_sale', data })
          )
        );
      }
      const changes: string[] = [];
      if (target.customerName !== updated.customerName) {
        changes.push(`Customer: ${target.customerName} → ${updated.customerName}`);
      }
      if (target.saleDate !== updated.saleDate) {
        changes.push(`Date: ${target.saleDate} → ${updated.saleDate}`);
      }
      if (target.unitSellPriceMmk !== updated.unitSellPriceMmk) {
        changes.push(
          `Rate: ${target.unitSellPriceMmk.toLocaleString()} → ${updated.unitSellPriceMmk.toLocaleString()} Ks`
        );
      }
      if (target.totalSaleMmk !== updated.totalSaleMmk) {
        changes.push(
          `Total: ${target.totalSaleMmk.toLocaleString()} → ${updated.totalSaleMmk.toLocaleString()} Ks`
        );
      }
      if (target.cashbackMmk !== updated.cashbackMmk) {
        changes.push(
          `Cashback: ${target.cashbackMmk.toLocaleString()} → ${updated.cashbackMmk.toLocaleString()} Ks`
        );
      }
      if ((target.creditDueDate || '') !== (updated.creditDueDate || '')) {
        changes.push(`Due: ${target.creditDueDate || '-'} → ${updated.creditDueDate || '-'}`);
      }
      if (target.notes !== updated.notes) {
        changes.push(`Notes updated`);
      }
      appendActivity(
        'Sale Edited',
        changes.length > 0
          ? `${updated.customerName}: ${changes.join(' | ')}`
          : `${updated.customerName} — ${updated.totalSaleMmk.toLocaleString()} Ks`,
        { category: 'sales', refNo: `#${updated.invoiceNo}`, severity: 'high' }
      );
      const msg =
        lang === 'en'
          ? `Voucher #${updated.invoiceNo} updated`
          : `ဘောက်ချာ #${updated.invoiceNo} ပြင်ဆင်ပြီးပါပြီ`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, enqueueGoogleSheetOps, appendActivity]
  );

  const voidSale = useCallback(
    (saleId: string, reason: string): { ok: boolean; message: string } => {
      if (activeUser?.role !== 'owner') {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Only Michael (Owner) can void vouchers.'
              : 'ဘောက်ချာပယ်ဖျက်ခြင်းကို Michael (Owner) အကောင့်မှသာ ပြုလုပ်နိုင်ပါသည်။',
        };
      }
      const prev = stateRef.current;
      const target = prev.sales.find((s) => s.id === saleId);
      if (!target) return { ok: false, message: 'Sale not found' };

      let nextBalances = prev.stockBalances;
      const restoreMoves: StockMovement[] = [];
      const whId = target.warehouseId || prev.warehouses[0]?.id || 'wh_dsk';

      if (target.docType !== 'quotation') {
        for (const it of target.items) {
          const netQty = Math.max(0, it.qty - it.returnedQty);
          if (netQty <= 0) continue;
          const bId = it.batchId || target.batchId || 'bat_8';
          nextBalances = adjustBalanceInArray(nextBalances, it.variantId, bId, whId, netQty);
          restoreMoves.push({
            id: generateId('mv'),
            moveDate: todayIso(),
            moveType: 'return_in',
            variantId: it.variantId,
            batchId: bId,
            toWarehouseId: whId,
            qty: netQty,
            refNo: `VOID-${target.invoiceNo}`,
            note: reason || `Voided #${target.invoiceNo}`,
            createdBy: activeUser.name,
          });
        }
      }

      setState((curr) => ({
        ...curr,
        sales: curr.sales.filter((s) => s.id !== saleId),
        stockBalances: nextBalances,
        stockMovements: [...restoreMoves, ...curr.stockMovements],
        cashTransactions: curr.cashTransactions.filter((tx) => tx.linkedSaleId !== saleId),
      }));

      if (target.docType !== 'quotation') {
        const nextSnap: AppStateData = { ...prev, stockBalances: nextBalances };
        enqueueGoogleSheetOps([
          { action: 'void_sale', data: { invoiceNo: target.invoiceNo } },
          { action: 'update_stock', data: buildSheetStockRows(nextSnap) },
        ]);
      }
      if (cloudReadyRef.current) {
        void deleteRowFromSupabase(
          'sales',
          saleId,
          prev.settings.supabaseUrl,
          prev.settings.supabaseAnonKey
        );
      }
      appendActivity(
        'Sale Voided',
        `${target.customerName} (${target.totalQty} prs, ${target.totalSaleMmk.toLocaleString()} Ks) — ${reason || 'Cancelled'}`,
        { category: 'sales', refNo: `#${target.invoiceNo}`, severity: 'high' }
      );
      const msg =
        lang === 'en'
          ? `Voucher #${target.invoiceNo} voided & stock restored`
          : `ဘောက်ချာ #${target.invoiceNo} ပယ်ဖျက်ပြီး စတော့ပြန်ထည့်ပြီးပါပြီ`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, enqueueGoogleSheetOps, appendActivity]
  );

  // Helper to adjust stock balance cleanly (with same-warehouse fallback on deductions)
  const adjustBalanceInArray = (
    balances: AppStateData['stockBalances'],
    variantId: string,
    batchId: string,
    warehouseId: string,
    delta: number
  ) => {
    const next = balances.map((b) => ({ ...b }));
    const idx = next.findIndex(
      (b) =>
        b.variantId === variantId &&
        b.batchId === batchId &&
        b.warehouseId === warehouseId
    );

    if (delta >= 0) {
      if (idx >= 0) {
        next[idx].qtyOnHand += delta;
      } else if (delta > 0) {
        next.push({
          id: generateId('sb'),
          variantId,
          batchId,
          warehouseId,
          qtyOnHand: delta,
        });
      }
      return next;
    }

    // Deduction (delta < 0): deduct from exact batch first, then fall back to any batch in same warehouse
    let remaining = Math.abs(delta);
    if (idx >= 0 && next[idx].qtyOnHand > 0) {
      const take = Math.min(next[idx].qtyOnHand, remaining);
      next[idx].qtyOnHand -= take;
      remaining -= take;
    }
    if (remaining > 0) {
      for (let i = 0; i < next.length && remaining > 0; i++) {
        if (i === idx) continue;
        if (
          next[i].variantId === variantId &&
          next[i].warehouseId === warehouseId &&
          next[i].qtyOnHand > 0
        ) {
          const take = Math.min(next[i].qtyOnHand, remaining);
          next[i].qtyOnHand -= take;
          remaining -= take;
        }
      }
    }
    // Final fallback: if still remaining and warehouse had 0, deduct from any other warehouse with stock
    if (remaining > 0) {
      for (let i = 0; i < next.length && remaining > 0; i++) {
        if (next[i].variantId === variantId && next[i].qtyOnHand > 0) {
          const take = Math.min(next[i].qtyOnHand, remaining);
          next[i].qtyOnHand -= take;
          remaining -= take;
        }
      }
    }
    return next;
  };

  const createSale = useCallback(
    (payload: NewSalePayload): Sale => {
      const effectivePrice =
        payload.docType === 'sample' || payload.docType === 'gift'
          ? 0
          : payload.unitSellPriceMmk;

      const saleId = generateId('sal');
      const existingNumericInvs = state.sales
        .map((s) => Number(s.invoiceNo))
        .filter((n) => !Number.isNaN(n));
      const nextNum =
        existingNumericInvs.length > 0 ? Math.max(...existingNumericInvs) + 1 : 442011;
      const invoiceNo =
        payload.docType === 'quotation'
          ? `QO-${String(Date.now()).slice(-6)}`
          : payload.docType === 'sample'
          ? `SAMPLE-${String(Date.now()).slice(-4)}`
          : payload.docType === 'gift'
          ? `GIFT-${String(Date.now()).slice(-4)}`
          : String(nextNum);

      const allocations =
        payload.batchAllocations && payload.batchAllocations.length > 0
          ? payload.batchAllocations
          : [{ batchId: payload.batchId, sizeQtys: payload.sizeQtys }];

      const items: Sale['items'] = [];
      for (const alloc of allocations) {
        const batch = state.batches.find((b) => b.id === alloc.batchId);
        const batchSummary = batch
          ? calculateBatchLandedCost(
              batch,
              state.batchCosts,
              state.batchItems,
              state.settings.costRoundingMode
            )
          : null;
        const unitCost = batchSummary?.unitLandedCostMmk || 0;

        for (const [variantId, qty] of Object.entries(alloc.sizeQtys)) {
          if (qty <= 0) continue;
          const lineTotal = qty * effectivePrice;
          const lineCost = qty * unitCost;
          items.push({
            id: generateId('si'),
            saleId,
            variantId,
            batchId: alloc.batchId,
            qty,
            returnedQty: 0,
            sellPriceMmk: effectivePrice,
            unitCostMmk: unitCost,
            lineTotalMmk: lineTotal,
            lineProfitMmk: lineTotal - lineCost,
          });
        }
      }

      const primaryBatchId = items[0]?.batchId || payload.batchId;

      const totalQty = items.reduce((s, i) => s + i.qty, 0);
      const totalSaleMmk = items.reduce((s, i) => s + i.lineTotalMmk, 0);
      const totalCostMmk = items.reduce((s, i) => s + i.qty * i.unitCostMmk, 0);
      const cashbackMmk = payload.cashbackMmk || 0;
      const grossProfitMmk = totalSaleMmk - totalCostMmk - cashbackMmk;
      const paidMmk =
        payload.docType === 'quotation'
          ? 0
          : Math.min(totalSaleMmk, Math.max(0, payload.paidMmk));
      const unpaidMmk =
        payload.docType === 'quotation' ? 0 : Math.max(0, totalSaleMmk - paidMmk);

      const newSale: Sale = {
        id: saleId,
        invoiceNo,
        docType: payload.docType,
        status: payload.docType === 'quotation' ? 'draft' : 'completed',
        saleDate: payload.saleDate || todayIso(),
        customerId: payload.customerId,
        customerName: payload.customerName,
        warehouseId: payload.warehouseId,
        batchId: primaryBatchId,
        totalQty,
        unitSellPriceMmk: effectivePrice,
        totalSaleMmk,
        totalCostMmk,
        cashbackMmk,
        grossProfitMmk,
        paidMmk,
        unpaidMmk,
        creditDueDate: payload.creditDueDate,
        deliverySite: payload.deliverySite,
        notes: payload.notes,
        createdBy: activeUser.name,
        items,
      };

      const cashInEntry: CashTransaction | null =
        payload.docType === 'sale' && payload.recordCashIn && paidMmk > 0
          ? {
              id: generateId('tx'),
              txDate: newSale.saleDate,
              direction: 'in',
              category: 'sale_payment',
              amountMmk: paidMmk,
              linkedSaleId: saleId,
              linkedBatchId: primaryBatchId,
              note: `${payload.customerName} (${totalQty} Pcs) — Inv #${invoiceNo}`,
              extraRef: invoiceNo,
              createdBy: activeUser.name,
            }
          : null;

      const cashbackEntry: CashTransaction | null =
        payload.docType === 'sale' && cashbackMmk > 0
          ? {
              id: generateId('tx'),
              txDate: newSale.saleDate,
              direction: 'out',
              category: 'cashback',
              amountMmk: cashbackMmk,
              linkedSaleId: saleId,
              linkedBatchId: primaryBatchId,
              note: `Cashback — ${payload.customerName} (#${invoiceNo})`,
              extraRef: invoiceNo,
              createdBy: activeUser.name,
            }
          : null;

      let computedBalances = stateRef.current.stockBalances;
      const newMoves: StockMovement[] = [];
      if (payload.docType !== 'quotation') {
        for (const item of items) {
          const itemBatchId = item.batchId || primaryBatchId;
          computedBalances = adjustBalanceInArray(
            computedBalances,
            item.variantId,
            itemBatchId,
            payload.warehouseId,
            -item.qty
          );
          newMoves.push({
            id: generateId('mv'),
            moveDate: newSale.saleDate,
            moveType: 'sale_out',
            variantId: item.variantId,
            batchId: itemBatchId,
            fromWarehouseId: payload.warehouseId,
            qty: item.qty,
            refNo: invoiceNo,
            note: `${payload.customerName} (${payload.docType})`,
            createdBy: activeUser.name,
          });
        }
      }

      setState((prev) => {
        const nextCash = [...prev.cashTransactions];
        if (cashInEntry) nextCash.unshift(cashInEntry);
        if (cashbackEntry) nextCash.unshift(cashbackEntry);

        return {
          ...prev,
          sales: [newSale, ...prev.sales],
          stockBalances: computedBalances,
          stockMovements: [...newMoves, ...prev.stockMovements],
          cashTransactions: nextCash,
        };
      });

      // Push real sales / samples / gifts immediately to Google Sheet (auto-splits mixed batches!)
      if (payload.docType !== 'quotation') {
        const nextStateSnap: AppStateData = {
          ...stateRef.current,
          stockBalances: computedBalances,
        };
        const ops: GoogleSheetOp[] = [
          ...buildSheetSalePayloads(newSale, nextStateSnap).map(
            (data): GoogleSheetOp => ({ action: 'upsert_sale', data })
          ),
          { action: 'update_stock', data: buildSheetStockRows(nextStateSnap) },
        ];
        if (cashInEntry) ops.push({ action: 'upsert_cash', data: buildSheetCashPayload(cashInEntry) });
        if (cashbackEntry) ops.push({ action: 'upsert_cash', data: buildSheetCashPayload(cashbackEntry) });
        enqueueGoogleSheetOps(ops);
      }

      appendActivity(
        payload.docType === 'quotation'
          ? 'Quotation Created'
          : payload.docType === 'sample'
          ? 'Sample Issued'
          : payload.docType === 'gift'
          ? 'Gift Issued'
          : 'New Sale',
        `${payload.customerName} (${totalQty} prs, ${totalSaleMmk.toLocaleString()} Ks, Paid: ${paidMmk.toLocaleString()} Ks${unpaidMmk > 0 ? `, Unpaid: ${unpaidMmk.toLocaleString()} Ks` : ''})`,
        { category: 'sales', refNo: `#${invoiceNo}`, severity: 'normal' }
      );

      showToast(
        payload.docType === 'quotation'
          ? lang === 'en'
            ? `Quotation ${invoiceNo} saved`
            : `ဈေးနှုန်းတင်ပြချက် ${invoiceNo} သိမ်းပြီးပါပြီ`
          : lang === 'en'
          ? `Voucher #${invoiceNo} (${totalQty} prs) saved`
          : `ဘောက်ချာ #${invoiceNo} (${totalQty} ရံ) သိမ်းပြီးပါပြီ`
      );
      return newSale;
    },
    [state, activeUser, showToast, lang, enqueueGoogleSheetOps, appendActivity]
  );

  const collectSalePayment = useCallback(
    (saleId: string, amountMmk: number, note?: string) => {
      if (amountMmk <= 0) return;
      const target = stateRef.current.sales.find((s) => s.id === saleId);
      if (!target) return;
      const applied = Math.min(target.unpaidMmk, amountMmk);
      if (applied <= 0) return;

      const updatedSale: Sale = {
        ...target,
        paidMmk: target.paidMmk + applied,
        unpaidMmk: Math.max(0, target.unpaidMmk - applied),
      };
      const cashEntry: CashTransaction = {
        id: generateId('tx'),
        txDate: todayIso(),
        direction: 'in',
        category: 'sale_payment',
        amountMmk: applied,
        linkedSaleId: saleId,
        linkedBatchId: target.batchId,
        note: note || `အကြွေးဆပ်ငွေ — ${target.customerName} (#${target.invoiceNo})`,
        extraRef: target.invoiceNo,
        createdBy: activeUser.name,
      };

      setState((prev) => ({
        ...prev,
        sales: prev.sales.map((s) => (s.id === saleId ? updatedSale : s)),
        cashTransactions: [cashEntry, ...prev.cashTransactions],
      }));

      enqueueGoogleSheetOps([
        ...buildSheetSalePayloads(updatedSale, stateRef.current).map(
          (data): GoogleSheetOp => ({ action: 'upsert_sale', data })
        ),
        { action: 'upsert_cash', data: buildSheetCashPayload(cashEntry) },
      ]);
      appendActivity(
        'Credit Payment Collected',
        `${target.customerName}: Collected ${applied.toLocaleString()} Ks (Unpaid: ${target.unpaidMmk.toLocaleString()} → ${updatedSale.unpaidMmk.toLocaleString()} Ks)`,
        { category: 'sales', refNo: `#${target.invoiceNo}`, severity: 'normal' }
      );
      showToast(t('toast_pay_recorded'));
    },
    [activeUser, showToast, t, enqueueGoogleSheetOps, appendActivity]
  );

  const returnSaleItem = useCallback(
    (saleId: string, saleItemId: string, returnQty: number, note: string) => {
      if (activeUser?.role !== 'owner') {
        showToast(
          lang === 'en'
            ? 'Only Michael (Owner) can process refund/returns. Staff can use Size Exchange.'
            : 'ငွေပြန်အမ်း/ပြန်အပ်ကို Michael (Owner) တစ်ဦးတည်းသာ ပြုလုပ်နိုင်ပါသည်။ ဝန်ထမ်းများ ဆိုဒ်လဲ (Exchange) သုံးနိုင်ပါသည်။'
        );
        return;
      }
      if (returnQty <= 0) return;
      const prev = stateRef.current;
      const sale = prev.sales.find((s) => s.id === saleId);
      if (!sale) return;
      const item = sale.items.find((i) => i.id === saleItemId);
      if (!item) return;
      const maxReturnable = item.qty - item.returnedQty;
      const actualRet = Math.min(maxReturnable, returnQty);
      if (actualRet <= 0) return;

      const nextItems = sale.items.map((i) => {
        if (i.id !== saleItemId) return i;
        const netQty = i.qty - (i.returnedQty + actualRet);
        const lineTotal = netQty * i.sellPriceMmk;
        const lineProfit = lineTotal - netQty * i.unitCostMmk;
        return {
          ...i,
          returnedQty: i.returnedQty + actualRet,
          lineTotalMmk: lineTotal,
          lineProfitMmk: lineProfit,
        };
      });

      const totalQty = nextItems.reduce((s, i) => s + (i.qty - i.returnedQty), 0);
      const totalSaleMmk = nextItems.reduce((s, i) => s + i.lineTotalMmk, 0);
      const totalCostMmk = nextItems.reduce(
        (s, i) => s + (i.qty - i.returnedQty) * i.unitCostMmk,
        0
      );
      const grossProfitMmk = totalSaleMmk - totalCostMmk - sale.cashbackMmk;
      const unpaidMmk = Math.max(0, totalSaleMmk - sale.paidMmk);

      const updatedSale: Sale = {
        ...sale,
        items: nextItems,
        totalQty,
        totalSaleMmk,
        totalCostMmk,
        grossProfitMmk,
        unpaidMmk,
      };

      const whId = sale.warehouseId || prev.warehouses[0]?.id || 'wh_dsk';
      const bId = item.batchId || sale.batchId || 'bat_8';
      const nextBalances = adjustBalanceInArray(
        prev.stockBalances,
        item.variantId,
        bId,
        whId,
        actualRet
      );

      const retMove: StockMovement = {
        id: generateId('mv'),
        moveDate: todayIso(),
        moveType: 'return_in',
        variantId: item.variantId,
        batchId: bId,
        toWarehouseId: whId,
        qty: actualRet,
        refNo: sale.invoiceNo,
        note: note || `ဖောက်သည်ပြန်အပ် — ${sale.customerName}`,
        createdBy: activeUser.name,
      };

      setState((curr) => ({
        ...curr,
        sales: curr.sales.map((s) => (s.id === saleId ? updatedSale : s)),
        stockBalances: nextBalances,
        stockMovements: [retMove, ...curr.stockMovements],
      }));

      const nextSnap: AppStateData = { ...prev, stockBalances: nextBalances };
      enqueueGoogleSheetOps([
        ...buildSheetSalePayloads(updatedSale, nextSnap).map(
          (data): GoogleSheetOp => ({ action: 'upsert_sale', data })
        ),
        { action: 'update_stock', data: buildSheetStockRows(nextSnap) },
      ]);
      const retVar = prev.variants.find((v) => v.id === item.variantId);
      appendActivity(
        'Sale Return',
        `${sale.customerName}: Returned ${actualRet}x Size ${retVar?.sizeLabel || ''} (Total: ${sale.totalSaleMmk.toLocaleString()} → ${updatedSale.totalSaleMmk.toLocaleString()} Ks)${note ? ` — ${note}` : ''}`,
        { category: 'sales', refNo: `#${sale.invoiceNo}`, severity: 'high' }
      );
      showToast(t('toast_return_done'));
    },
    [activeUser, showToast, t, lang, enqueueGoogleSheetOps, appendActivity]
  );

  const exchangeSaleItem = useCallback(
    (params: {
      saleId: string;
      saleItemId: string;
      qty: number;
      toVariantId: string;
      toBatchId: string;
      warehouseId: string;
      condition: 'good' | 'damaged';
      exchangeDate: string;
      note: string;
    }): { ok: boolean; message: string } => {
      const prev = stateRef.current;
      const sale = prev.sales.find((s) => s.id === params.saleId);
      if (!sale) return { ok: false, message: 'Voucher not found' };
      const item = sale.items.find((i) => i.id === params.saleItemId);
      if (!item) return { ok: false, message: 'Item not found' };

      const maxQty = Math.max(0, item.qty - item.returnedQty);
      const exQty = Math.min(maxQty, Math.max(1, Math.round(params.qty || 1)));
      if (exQty <= 0) return { ok: false, message: 'Invalid quantity' };

      const fromVar = prev.variants.find((v) => v.id === item.variantId);
      const toVar = prev.variants.find((v) => v.id === params.toVariantId);
      if (!toVar) return { ok: false, message: 'Please select replacement size' };

      const fromBatchId = item.batchId || sale.batchId || 'bat_8';
      const toBatchId = params.toBatchId || fromBatchId;
      const fromBatch = prev.batches.find((b) => b.id === fromBatchId);
      const toBatch = prev.batches.find((b) => b.id === toBatchId);
      const whId = params.warehouseId || sale.warehouseId || prev.warehouses[0]?.id || 'wh_dsk';
      const whObj = prev.warehouses.find((w) => w.id === whId);
      const exDate = params.exchangeDate || todayIso();

      // Adjust stock: +exQty for returned size (if good), -exQty for replacement size
      let nextBalances = prev.stockBalances;
      const newMoves: StockMovement[] = [];
      if (params.condition === 'good') {
        nextBalances = adjustBalanceInArray(
          nextBalances,
          item.variantId,
          fromBatchId,
          whId,
          exQty
        );
        newMoves.push({
          id: generateId('mv'),
          moveDate: exDate,
          moveType: 'return_in',
          variantId: item.variantId,
          batchId: fromBatchId,
          toWarehouseId: whId,
          qty: exQty,
          refNo: sale.invoiceNo,
          note: `ဆိုဒ်လဲ ပြန်အဝင် (Size ${fromVar?.sizeLabel || ''} → ${toVar.sizeLabel}) — ${sale.customerName}${params.note ? ` | ${params.note}` : ''}`,
          createdBy: activeUser.name,
        });
      }

      nextBalances = adjustBalanceInArray(
        nextBalances,
        toVar.id,
        toBatchId,
        whId,
        -exQty
      );
      newMoves.push({
        id: generateId('mv'),
        moveDate: exDate,
        moveType: 'sale_out',
        variantId: toVar.id,
        batchId: toBatchId,
        fromWarehouseId: whId,
        qty: exQty,
        refNo: sale.invoiceNo,
        note: `ဆိုဒ်လဲ အထွက် (Size ${fromVar?.sizeLabel || ''} → ${toVar.sizeLabel}${params.condition === 'damaged' ? ', Damaged' : ''}) — ${sale.customerName}${params.note ? ` | ${params.note}` : ''}`,
        createdBy: activeUser.name,
      });

      const record: SizeExchangeRecord = {
        id: generateId('ex'),
        saleId: sale.id,
        invoiceNo: sale.invoiceNo,
        customerName: sale.customerName,
        exchangeDate: exDate,
        fromVariantId: item.variantId,
        fromSize: fromVar?.sizeLabel || '',
        fromBatchId,
        fromBatchLabel: fromBatch?.roundLabel || fromBatchId,
        toVariantId: toVar.id,
        toSize: toVar.sizeLabel,
        toBatchId,
        toBatchLabel: toBatch?.roundLabel || toBatchId,
        warehouseId: whId,
        warehouseName: whObj?.name || 'Dagon Sait Kan',
        qty: exQty,
        condition: params.condition,
        handledBy: activeUser.name,
        note: params.note.trim(),
      };

      setState((curr) => ({
        ...curr,
        stockBalances: nextBalances,
        stockMovements: [...newMoves, ...curr.stockMovements],
        sizeExchanges: [record, ...(curr.sizeExchanges || [])],
      }));

      // Push BOTH Exchange Log row AND updated warehouse stock (VANGUARD!C4:D13)
      // Original VANGUARD invoice columns remain 100% untouched!
      const nextSnap: AppStateData = {
        ...prev,
        stockBalances: nextBalances,
      };
      enqueueGoogleSheetOps([
        { action: 'upsert_exchange', data: buildSheetExchangePayload(record) },
        { action: 'update_stock', data: buildSheetStockRows(nextSnap) },
      ]);
      void upsertSizeExchangesToSupabase(
        [record],
        prev.settings.supabaseUrl,
        prev.settings.supabaseAnonKey
      );

      appendActivity(
        'Size Exchange',
        `${sale.customerName}: ${exQty}x Size ${record.fromSize} (${params.condition === 'good' ? '+In' : 'Damaged'}) → Size ${record.toSize} (-Out, ${record.fromBatchLabel} → ${record.toBatchLabel}, WH: ${record.warehouseName})${record.note ? ` — ${record.note}` : ''}`,
        { category: 'sales', refNo: `#${sale.invoiceNo}`, severity: 'high' }
      );

      const msg =
        lang === 'en'
          ? `Size exchanged: ${exQty}x Size ${record.fromSize} → Size ${record.toSize} (Added to Batch table & Stock updated)`
          : `ဆိုဒ်လဲပြီးပါပြီ — Size ${record.fromSize} → Size ${record.toSize} (${exQty} ရံ) Batch ဇယားနောက်ဆုံးနှင့် Stock တွင် မှတ်တမ်းတင်ပြီးပါပြီ`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, enqueueGoogleSheetOps, appendActivity]
  );

  const convertQuoteToSale = useCallback(
    (saleId: string) => {
      const prev = stateRef.current;
      const quote = prev.sales.find((s) => s.id === saleId);
      if (!quote || quote.docType !== 'quotation') return;

      let nextBalances = prev.stockBalances;
      const newMoves: StockMovement[] = [];
      const whId = quote.warehouseId || prev.warehouses[0]?.id || 'wh_dsk';

      for (const item of quote.items) {
        const bId = item.batchId || quote.batchId || 'bat_8';
        nextBalances = adjustBalanceInArray(
          nextBalances,
          item.variantId,
          bId,
          whId,
          -item.qty
        );
        newMoves.push({
          id: generateId('mv'),
          moveDate: todayIso(),
          moveType: 'sale_out',
          variantId: item.variantId,
          batchId: bId,
          fromWarehouseId: whId,
          qty: item.qty,
          refNo: quote.invoiceNo,
          note: `Quotation မှ အရောင်းအတည်ပြု — ${quote.customerName}`,
          createdBy: activeUser.name,
        });
      }

      const convertedSale: Sale = {
        ...quote,
        docType: 'sale',
        status: 'completed',
        saleDate: todayIso(),
        unpaidMmk: Math.max(0, quote.totalSaleMmk - quote.paidMmk),
      };

      setState((curr) => ({
        ...curr,
        sales: curr.sales.map((s) => (s.id === saleId ? convertedSale : s)),
        stockBalances: nextBalances,
        stockMovements: [...newMoves, ...curr.stockMovements],
      }));

      const nextSnap: AppStateData = { ...prev, stockBalances: nextBalances };
      enqueueGoogleSheetOps([
        ...buildSheetSalePayloads(convertedSale, nextSnap).map(
          (data): GoogleSheetOp => ({ action: 'upsert_sale', data })
        ),
        { action: 'update_stock', data: buildSheetStockRows(nextSnap) },
      ]);
      appendActivity(
        'Quote Converted to Sale',
        `${quote.customerName} (${quote.totalQty} prs, ${quote.totalSaleMmk.toLocaleString()} Ks)`,
        { category: 'sales', refNo: `#${quote.invoiceNo}`, severity: 'normal' }
      );
      showToast(t('toast_quote_confirmed'));
    },
    [activeUser, showToast, t, enqueueGoogleSheetOps, appendActivity]
  );

  const createBatch = useCallback(
    (payload: NewBatchPayload): Batch => {
      const batchId = generateId('bat');
      const items: BatchItem[] = Object.entries(payload.sizeQtys)
        .filter(([, q]) => q > 0)
        .map(([variantId, qty]) => ({
          id: generateId('bi'),
          batchId,
          variantId,
          warehouseId: payload.warehouseId,
          orderedQty: qty,
          receivedQty: payload.status === 'arrived' ? qty : 0,
          baseUnitPriceOriginal: 100,
          originalCurrency: 'CNY',
          appliedRate: 625,
        }));

      const totalQty = items.reduce((s, i) => s + i.orderedQty, 0);
      const newBatch: Batch = {
        id: batchId,
        batchCode: payload.batchCode,
        roundLabel: payload.roundLabel,
        productId: payload.productId,
        supplierId: payload.supplierId,
        orderDate: payload.orderDate || todayIso(),
        arrivalDate: payload.status === 'arrived' ? payload.arrivalDate || todayIso() : undefined,
        status: payload.status,
        splitMethod: payload.splitMethod,
        totalOrderedQty: totalQty,
        totalReceivedQty: payload.status === 'arrived' ? totalQty : 0,
        notes: payload.notes,
      };

      const costs: BatchCost[] = (payload.initialCosts || [])
        .filter((c) => c.amountMmk > 0)
        .map((c) => ({
          id: generateId('bc'),
          batchId,
          costGroup: c.costGroup,
          label: c.label,
          paidDate: payload.orderDate || todayIso(),
          originalCurrency: c.originalCurrency,
          originalAmount: c.originalAmount,
          fxRateUsed: c.fxRateUsed,
          amountMmk: c.amountMmk,
          note: c.note || '',
        }));

      let computedBalances = stateRef.current.stockBalances;
      const newMoves: StockMovement[] = [];
      if (payload.status === 'arrived') {
        for (const item of items) {
          computedBalances = adjustBalanceInArray(
            computedBalances,
            item.variantId,
            batchId,
            payload.warehouseId,
            item.receivedQty
          );
          newMoves.push({
            id: generateId('mv'),
            moveDate: newBatch.arrivalDate || todayIso(),
            moveType: 'in',
            variantId: item.variantId,
            batchId,
            toWarehouseId: payload.warehouseId,
            qty: item.receivedQty,
            refNo: newBatch.batchCode,
            note: `ပစ္စည်းအဝင် — ${newBatch.roundLabel}`,
            createdBy: activeUser.name,
          });
        }
      }

      setState((prev) => ({
        ...prev,
        batches: [newBatch, ...prev.batches],
        batchItems: [...items, ...prev.batchItems],
        batchCosts: [...costs, ...prev.batchCosts],
        stockBalances: computedBalances,
        stockMovements: [...newMoves, ...prev.stockMovements],
      }));

      const ops: GoogleSheetOp[] = [
        { action: 'upsert_batch', data: buildSheetBatchPayload(newBatch, items, costs) },
      ];
      if (payload.status === 'arrived') {
        ops.push({
          action: 'update_stock',
          data: buildSheetStockRows({ ...stateRef.current, stockBalances: computedBalances }),
        });
      }
      enqueueGoogleSheetOps(ops);
      appendActivity(
        'New Batch Created',
        `${newBatch.roundLabel} (${totalQty} prs, Status: ${newBatch.status})`,
        { category: 'batch', refNo: newBatch.batchCode, severity: 'normal' }
      );

      showToast(
        lang === 'en'
          ? `New batch ${newBatch.batchCode} (${totalQty} prs) saved`
          : `အသုတ်အသစ် ${newBatch.batchCode} (${totalQty} ရံ) သိမ်းပြီးပါပြီ`
      );
      return newBatch;
    },
    [activeUser, showToast, lang, enqueueGoogleSheetOps, appendActivity]
  );

  const receiveBatchStock = useCallback(
    (batchId: string, warehouseId: string, arrivalDate: string) => {
      const prev = stateRef.current;
      const batch = prev.batches.find((b) => b.id === batchId);
      if (!batch || batch.status === 'arrived') return;
      const items = prev.batchItems.filter((i) => i.batchId === batchId);

      let nextBalances = prev.stockBalances;
      const newMoves: StockMovement[] = [];

      const nextBatchItems = prev.batchItems.map((i) => {
        if (i.batchId !== batchId) return i;
        const qtyToAdd = i.orderedQty - i.receivedQty;
        if (qtyToAdd > 0) {
          nextBalances = adjustBalanceInArray(
            nextBalances,
            i.variantId,
            batchId,
            warehouseId,
            qtyToAdd
          );
          newMoves.push({
            id: generateId('mv'),
            moveDate: arrivalDate || todayIso(),
            moveType: 'in',
            variantId: i.variantId,
            batchId,
            toWarehouseId: warehouseId,
            qty: qtyToAdd,
            refNo: batch.batchCode,
            note: `ဂိုဒေါင်လက်ခံပြီး — ${batch.roundLabel}`,
            createdBy: activeUser.name,
          });
        }
        return { ...i, warehouseId, receivedQty: i.orderedQty };
      });

      const updatedBatch: Batch = {
        ...batch,
        status: 'arrived',
        arrivalDate: arrivalDate || todayIso(),
        totalReceivedQty:
          items.reduce((s, x) => s + x.orderedQty, 0) || batch.totalOrderedQty,
      };

      setState((curr) => ({
        ...curr,
        batches: curr.batches.map((b) => (b.id === batchId ? updatedBatch : b)),
        batchItems: nextBatchItems,
        stockBalances: nextBalances,
        stockMovements: [...newMoves, ...curr.stockMovements],
      }));

      enqueueGoogleSheetOps([
        {
          action: 'upsert_batch',
          data: buildSheetBatchPayload(updatedBatch, nextBatchItems, prev.batchCosts),
        },
        {
          action: 'update_stock',
          data: buildSheetStockRows({ ...prev, stockBalances: nextBalances }),
        },
      ]);
      const recvWh = prev.warehouses.find((w) => w.id === warehouseId);
      appendActivity(
        'Batch Stock Received',
        `${batch.roundLabel}: Status ordered → arrived (${updatedBatch.totalReceivedQty} prs at ${recvWh?.name || warehouseId})`,
        { category: 'batch', refNo: batch.batchCode, severity: 'normal' }
      );
      showToast(t('toast_batch_received'));
    },
    [activeUser, showToast, t, enqueueGoogleSheetOps, appendActivity]
  );

  const addBatchCost = useCallback(
    (cost: Omit<BatchCost, 'id'>, alsoAddCashOut: boolean) => {
      const prev = stateRef.current;
      const newCost: BatchCost = { ...cost, id: generateId('bc') };
      const targetBatch = prev.batches.find((x) => x.id === newCost.batchId);

      const cashEntry: CashTransaction | null =
        alsoAddCashOut && newCost.amountMmk > 0
          ? {
              id: generateId('tx'),
              txDate: newCost.paidDate,
              direction: 'out',
              category:
                newCost.costGroup === 'deposit_30' ||
                newCost.costGroup === 'balance_70' ||
                newCost.costGroup === 'purchase_full'
                  ? 'purchase_payment'
                  : 'shipping_cost',
              amountMmk: newCost.amountMmk,
              linkedBatchId: newCost.batchId,
              note: `${targetBatch?.roundLabel || ''} — ${newCost.label}${newCost.note ? ` (${newCost.note})` : ''}`,
              createdBy: activeUser.name,
            }
          : null;

      const nextCosts = [newCost, ...prev.batchCosts];
      setState((curr) => ({
        ...curr,
        batchCosts: [newCost, ...curr.batchCosts],
        cashTransactions: cashEntry ? [cashEntry, ...curr.cashTransactions] : curr.cashTransactions,
      }));

      const ops: GoogleSheetOp[] = [];
      if (targetBatch) {
        ops.push({
          action: 'upsert_batch',
          data: buildSheetBatchPayload(targetBatch, prev.batchItems, nextCosts),
        });
      }
      if (cashEntry) {
        ops.push({ action: 'upsert_cash', data: buildSheetCashPayload(cashEntry) });
      }
      enqueueGoogleSheetOps(ops);
      appendActivity(
        'Batch Cost Added',
        `${targetBatch?.roundLabel || newCost.batchId}: ${newCost.label} — ${newCost.amountMmk.toLocaleString()} Ks`,
        { category: 'batch', refNo: targetBatch?.batchCode || newCost.batchId, severity: 'normal' }
      );
      showToast(t('toast_cost_added'));
    },
    [activeUser, showToast, t, enqueueGoogleSheetOps, appendActivity]
  );

  const deleteBatchCost = useCallback(
    (costId: string) => {
      const prev = stateRef.current;
      const removed = prev.batchCosts.find((c) => c.id === costId);
      const nextCosts = prev.batchCosts.filter((c) => c.id !== costId);
      setState((curr) => ({
        ...curr,
        batchCosts: curr.batchCosts.filter((c) => c.id !== costId),
      }));
      if (cloudReadyRef.current) {
        deleteRowFromSupabase(
          'batch_costs',
          costId,
          stateRef.current.settings.supabaseUrl,
          stateRef.current.settings.supabaseAnonKey
        );
      }
      if (removed) {
        const targetBatch = prev.batches.find((b) => b.id === removed.batchId);
        if (targetBatch) {
          enqueueGoogleSheetOps([
            {
              action: 'upsert_batch',
              data: buildSheetBatchPayload(targetBatch, prev.batchItems, nextCosts),
            },
          ]);
        }
        appendActivity(
          'Batch Cost Deleted',
          `${targetBatch?.roundLabel || removed.batchId}: Removed ${removed.label} (${removed.amountMmk.toLocaleString()} Ks)`,
          { category: 'batch', refNo: targetBatch?.batchCode || removed.batchId, severity: 'high' }
        );
      }
      showToast(t('toast_cost_deleted'));
    },
    [showToast, t, enqueueGoogleSheetOps, appendActivity]
  );

  const transferStock = useCallback(
    (params: {
      variantId: string;
      batchId: string;
      fromWarehouseId: string;
      toWarehouseId: string;
      qty: number;
      note: string;
    }) => {
      if (params.fromWarehouseId === params.toWarehouseId) {
        return { ok: false, message: t('err_same_wh') };
      }
      if (params.qty <= 0) {
        return { ok: false, message: t('err_invalid_qty') };
      }
      const prev = stateRef.current;
      const existing = prev.stockBalances.find(
        (b) =>
          b.variantId === params.variantId &&
          b.batchId === params.batchId &&
          b.warehouseId === params.fromWarehouseId
      );
      if (!existing || existing.qtyOnHand < params.qty) {
        return {
          ok: false,
          message: `${t('err_insufficient_stock')} (${existing?.qtyOnHand || 0})`,
        };
      }

      let nextBalances = adjustBalanceInArray(
        prev.stockBalances,
        params.variantId,
        params.batchId,
        params.fromWarehouseId,
        -params.qty
      );
      nextBalances = adjustBalanceInArray(
        nextBalances,
        params.variantId,
        params.batchId,
        params.toWarehouseId,
        params.qty
      );
      const move: StockMovement = {
        id: generateId('mv'),
        moveDate: todayIso(),
        moveType: 'transfer',
        variantId: params.variantId,
        batchId: params.batchId,
        fromWarehouseId: params.fromWarehouseId,
        toWarehouseId: params.toWarehouseId,
        qty: params.qty,
        refNo: `TRF-${String(Date.now()).slice(-4)}`,
        note: params.note || 'ဂိုဒေါင်ပြောင်းရွှေ့',
        createdBy: activeUser.name,
      };

      setState((curr) => ({
        ...curr,
        stockBalances: nextBalances,
        stockMovements: [move, ...curr.stockMovements],
      }));

      enqueueGoogleSheetOps([
        {
          action: 'update_stock',
          data: buildSheetStockRows({ ...prev, stockBalances: nextBalances }),
        },
      ]);

      const trVar = prev.variants.find((v) => v.id === params.variantId);
      const fromWhObj = prev.warehouses.find((w) => w.id === params.fromWarehouseId);
      const toWhObj = prev.warehouses.find((w) => w.id === params.toWarehouseId);
      appendActivity(
        'Stock Transfer',
        `${params.qty}x Size ${trVar?.sizeLabel || ''}: ${fromWhObj?.name || params.fromWarehouseId} → ${toWhObj?.name || params.toWarehouseId}${params.note ? ` (${params.note})` : ''}`,
        { category: 'stock', refNo: move.refNo, severity: 'normal' }
      );

      showToast(
        lang === 'en'
          ? `Warehouse transfer (${params.qty} prs) completed`
          : `ဂိုဒေါင်ပြောင်းရွှေ့မှု (${params.qty} ရံ) ပြီးဆုံးပါပြီ`
      );
      return { ok: true, message: 'Success' };
    },
    [activeUser, showToast, lang, t, enqueueGoogleSheetOps, appendActivity]
  );

  const adjustStockCount = useCallback(
    (params: {
      variantId: string;
      batchId: string;
      warehouseId: string;
      actualQty: number;
      reasonType: 'count_adjust' | 'lost';
      note: string;
    }) => {
      const prev = stateRef.current;
      const existing = prev.stockBalances.find(
        (b) =>
          b.variantId === params.variantId &&
          b.batchId === params.batchId &&
          b.warehouseId === params.warehouseId
      );
      const currentQty = existing?.qtyOnHand || 0;
      const diff = params.actualQty - currentQty;
      const nextBalances = adjustBalanceInArray(
        prev.stockBalances,
        params.variantId,
        params.batchId,
        params.warehouseId,
        diff
      );
      const move: StockMovement = {
        id: generateId('mv'),
        moveDate: todayIso(),
        moveType: params.reasonType,
        variantId: params.variantId,
        batchId: params.batchId,
        fromWarehouseId: diff < 0 ? params.warehouseId : undefined,
        toWarehouseId: diff >= 0 ? params.warehouseId : undefined,
        qty: Math.abs(diff),
        refNo: params.reasonType === 'lost' ? 'LOST' : 'COUNT',
        note:
          params.note ||
          `လက်ကျန်ညှိ (${currentQty} → ${params.actualQty})`,
        createdBy: activeUser.name,
      };

      setState((curr) => ({
        ...curr,
        stockBalances: nextBalances,
        stockMovements: [move, ...curr.stockMovements],
      }));

      const ops: GoogleSheetOp[] = [
        {
          action: 'update_stock',
          data: buildSheetStockRows({ ...prev, stockBalances: nextBalances }),
        },
      ];
      if (params.reasonType === 'lost' && diff < 0) {
        const variant = prev.variants.find((v) => v.id === params.variantId);
        const szIdx = variant ? Number(variant.sizeLabel) - 36 : -1;
        const sizes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        if (szIdx >= 0 && szIdx < 10) sizes[szIdx] = Math.abs(diff);
        const batch = prev.batches.find((b) => b.id === params.batchId);
        const wh = prev.warehouses.find((w) => w.id === params.warehouseId);
        ops.push({
          action: 'upsert_sale',
          data: {
            id: move.id,
            date: move.moveDate,
            invoiceNo: 'LOST',
            batch: batch?.roundLabel || '8th Batch',
            customerName: 'LOST / Damaged',
            phone: '',
            type: 'Lost',
            warehouse: wh?.name || 'Dagon Sait Kan',
            sizes,
            sellRate: 0,
            cashback: 0,
            paid: 0,
            notes: move.note,
          },
        });
      }
      enqueueGoogleSheetOps(ops);
      const adjVar = prev.variants.find((v) => v.id === params.variantId);
      const adjWh = prev.warehouses.find((w) => w.id === params.warehouseId);
      appendActivity(
        params.reasonType === 'lost' ? 'Stock Lost Recorded' : 'Stock Count Adjusted',
        `Size ${adjVar?.sizeLabel || ''} (${adjWh?.name || ''}): ${currentQty} → ${params.actualQty} prs${params.note ? ` — ${params.note}` : ''}`,
        { category: 'stock', refNo: move.refNo, severity: 'high' }
      );

      showToast(
        params.reasonType === 'lost'
          ? t('toast_lost_recorded')
          : t('toast_count_adjusted')
      );
    },
    [activeUser, showToast, t, enqueueGoogleSheetOps, appendActivity]
  );

  const addCashTransaction = useCallback(
    (tx: Omit<CashTransaction, 'id' | 'createdBy'>) => {
      const entry: CashTransaction = {
        ...tx,
        id: generateId('tx'),
        createdBy: activeUser.name,
      };
      setState((prev) => ({
        ...prev,
        cashTransactions: [entry, ...prev.cashTransactions],
      }));
      enqueueGoogleSheetOps([
        { action: 'upsert_cash', data: buildSheetCashPayload(entry) },
      ]);
      appendActivity(
        tx.direction === 'in' ? 'Cash In Added' : 'Cash Out Added',
        `${tx.category}: ${tx.amountMmk.toLocaleString()} Ks — ${tx.note}`,
        { category: 'cash', refNo: tx.extraRef || entry.txDate, severity: 'normal' }
      );
      showToast(
        tx.direction === 'in' ? t('toast_cash_in_saved') : t('toast_cash_out_saved')
      );
    },
    [activeUser, showToast, t, enqueueGoogleSheetOps, appendActivity]
  );

  const deleteCashTransaction = useCallback(
    (id: string) => {
      const removedTx = stateRef.current.cashTransactions.find((tItem) => tItem.id === id);
      setState((prev) => ({
        ...prev,
        cashTransactions: prev.cashTransactions.filter((tItem) => tItem.id !== id),
      }));
      if (cloudReadyRef.current) {
        deleteRowFromSupabase(
          'cash_transactions',
          id,
          stateRef.current.settings.supabaseUrl,
          stateRef.current.settings.supabaseAnonKey
        );
      }
      if (removedTx) {
        appendActivity(
          'Cash Entry Deleted',
          `${removedTx.direction === 'in' ? 'Cash In' : 'Cash Out'}: ${removedTx.amountMmk.toLocaleString()} Ks — ${removedTx.note}`,
          { category: 'cash', refNo: removedTx.extraRef || removedTx.txDate, severity: 'high' }
        );
      }
      showToast(t('toast_cash_deleted'));
    },
    [showToast, t, appendActivity]
  );

  const addContact = useCallback(
    (contact: Omit<Contact, 'id' | 'active'>): Contact => {
      const created: Contact = { ...contact, id: generateId('cnt'), active: true };
      setState((prev) => ({ ...prev, contacts: [created, ...prev.contacts] }));
      if (created.contactType !== 'supplier') {
        enqueueGoogleSheetOps([
          { action: 'upsert_customer', data: buildSheetCustomerPayload(created) },
        ]);
      }
      showToast(
        lang === 'en' ? `${created.name} added` : `${created.name} ထည့်သွင်းပြီးပါပြီ`
      );
      return created;
    },
    [showToast, lang, enqueueGoogleSheetOps]
  );

  const addProduct = useCallback(
    (product: Omit<Product, 'id' | 'active'>, sizes: string[]): Product => {
      const prodId = generateId('prod');
      const created: Product = { ...product, id: prodId, active: true };
      const sizeList = product.hasSizes && sizes.length > 0 ? sizes : ['Standard'];
      const newVariants = sizeList.map((sz, i) => ({
        id: generateId('var'),
        productId: prodId,
        sizeLabel: sz.trim(),
        barcode: `${product.skuCode}-${sz.trim()}`,
        sortOrder: i + 1,
      }));
      setState((prev) => ({
        ...prev,
        products: [...prev.products, created],
        variants: [...prev.variants, ...newVariants],
      }));
      appendActivity(
        'Product Added',
        `${created.name} (${created.skuCode}, ${created.defaultSellPrice.toLocaleString()} Ks)`,
        { category: 'settings', refNo: created.skuCode, severity: 'normal' }
      );
      showToast(
        lang === 'en'
          ? `Product ${created.name} added`
          : `ပစ္စည်းအသစ် ${created.name} ထည့်ပြီးပါပြီ`
      );
      return created;
    },
    [showToast, lang, appendActivity]
  );

  const addWarehouse = useCallback(
    (wh: Omit<Warehouse, 'id' | 'active'>) => {
      const created: Warehouse = { ...wh, id: generateId('wh'), active: true };
      setState((prev) => ({ ...prev, warehouses: [...prev.warehouses, created] }));
      appendActivity('Warehouse Added', `${created.name} (${created.code})`, {
        category: 'settings',
        refNo: created.code,
        severity: 'normal',
      });
      showToast(
        lang === 'en'
          ? `Warehouse ${created.name} added`
          : `ဂိုဒေါင် ${created.name} ထည့်ပြီးပါပြီ`
      );
    },
    [showToast, lang, appendActivity]
  );

  const addRfqProject = useCallback(
    (rfq: Omit<RfqProject, 'id'>) => {
      const created: RfqProject = { ...rfq, id: generateId('rfq') };
      setState((prev) => ({ ...prev, rfqProjects: [created, ...prev.rfqProjects] }));
      showToast(
        lang === 'en'
          ? `RFQ ${created.quoteNo} saved`
          : `RFQ ${created.quoteNo} မှတ်တမ်းတင်ပြီးပါပြီ`
      );
    },
    [showToast, lang]
  );

  const updateRfqProject = useCallback(
    (id: string, patch: Partial<RfqProject>) => {
      setState((prev) => ({
        ...prev,
        rfqProjects: prev.rfqProjects.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
      showToast(t('toast_rfq_updated'));
    },
    [showToast, t]
  );

  const updateStaffPermission = useCallback(
    (userId: string, canView: boolean) => {
      if (activeUser?.role !== 'owner') return;
      const target = stateRef.current.staffUsers.find((u) => u.id === userId);
      if (!target) return;
      const updated: StaffUser = { ...target, canViewCostProfit: canView };
      setState((prev) => ({
        ...prev,
        staffUsers: prev.staffUsers.map((u) => (u.id === userId ? updated : u)),
      }));
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      void upsertStaffUsersToSupabase([updated], supabaseUrl, supabaseAnonKey);
      appendActivity(
        'Permission Updated',
        `${updated.name}: View Cost/Profit ${target.canViewCostProfit ? 'ON' : 'OFF'} → ${canView ? 'ON' : 'OFF'}`,
        { category: 'security', refNo: updated.name, severity: 'high' }
      );
      showToast(t('toast_perm_updated'));
    },
    [activeUser, showToast, t, appendActivity]
  );

  const updateStaffRole = useCallback(
    async (
      userId: string,
      newRole: StaffUser['role']
    ): Promise<{ ok: boolean; message: string }> => {
      if (activeUser?.role !== 'owner') {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Only an Owner account can change user roles.'
              : 'Role ပြောင်းလဲခြင်းကို Owner အကောင့်မှသာ ပြုလုပ်နိုင်ပါသည်။',
        };
      }
      if (userId === 'usr_owner' && newRole !== 'owner') {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Cannot change the primary Owner role.'
              : 'ပင်မ Owner Role ကို ပြောင်း၍မရပါ။',
        };
      }
      if (userId === activeUser.id && newRole !== 'owner') {
        return {
          ok: false,
          message:
            lang === 'en'
              ? 'Cannot demote your own active Owner account.'
              : 'လက်ရှိဝင်ထားသော Owner အကောင့်ကို Role လျှော့ချ၍မရပါ။',
        };
      }
      const target = stateRef.current.staffUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, message: 'User not found' };
      if (target.role === newRole) {
        return { ok: true, message: '' };
      }

      const updated: StaffUser = {
        ...target,
        role: newRole,
        canViewCostProfit: newRole === 'owner' ? true : target.canViewCostProfit,
      };
      setState((prev) => ({
        ...prev,
        staffUsers: prev.staffUsers.map((u) => (u.id === userId ? updated : u)),
      }));

      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
      const dbRes = await upsertStaffUsersToSupabase([updated], supabaseUrl, supabaseAnonKey);
      appendActivity(
        'User Role Changed',
        `${updated.name}: ${target.role.toUpperCase()} → ${newRole.toUpperCase()}`,
        { category: 'security', refNo: updated.name, severity: 'high' }
      );
      const msg = dbRes.ok
        ? lang === 'en'
          ? `Updated "${updated.name}" role to ${newRole.toUpperCase()}!`
          : `"${updated.name}" ၏ Role ကို ${newRole.toUpperCase()} သို့ ပြောင်းလဲပြီးပါပြီ!`
        : lang === 'en'
        ? `Updated "${updated.name}" role locally (${dbRes.error || 'offline'})`
        : `"${updated.name}" ၏ Role ကို ပြောင်းလဲပြီးပါပြီ (Local)`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [activeUser, lang, showToast, appendActivity]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const prevSettings = stateRef.current.settings;
      const nextRounding = patch.costRoundingMode ?? prevSettings.costRoundingMode;
      const nextLowStock = patch.lowStockThreshold ?? prevSettings.lowStockThreshold;
      stateRef.current = {
        ...stateRef.current,
        settings: { ...prevSettings, ...patch },
      };
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      if (
        patch.costRoundingMode !== undefined ||
        patch.lowStockThreshold !== undefined
      ) {
        enqueueGoogleSheetOps([buildSheetSettingsOp(nextRounding, nextLowStock)]);
      }
      const trackedChanges: string[] = [];
      if (patch.costRoundingMode !== undefined && patch.costRoundingMode !== prevSettings.costRoundingMode) {
        trackedChanges.push(`Rounding: ${prevSettings.costRoundingMode} → ${patch.costRoundingMode}`);
      }
      if (patch.lowStockThreshold !== undefined && patch.lowStockThreshold !== prevSettings.lowStockThreshold) {
        trackedChanges.push(`Low Stock: ${prevSettings.lowStockThreshold} → ${patch.lowStockThreshold}`);
      }
      if (patch.companyName !== undefined && patch.companyName !== prevSettings.companyName) {
        trackedChanges.push(`Company: ${prevSettings.companyName} → ${patch.companyName}`);
      }
      if (patch.companyLogoDataUrl !== undefined && patch.companyLogoDataUrl !== prevSettings.companyLogoDataUrl) {
        trackedChanges.push('Company Logo updated');
      }
      if (patch.googleSheetSyncUrl !== undefined && patch.googleSheetSyncUrl !== prevSettings.googleSheetSyncUrl) {
        trackedChanges.push('Google Sheet Sync URL updated');
      }
      if (trackedChanges.length > 0) {
        appendActivity('Settings Updated', trackedChanges.join(' | '), {
          category: 'settings',
          severity: 'normal',
        });
      }
      const nextLang = patch.language || lang;
      showToast(translate(nextLang, 'toast_settings_saved'));
    },
    [showToast, lang, enqueueGoogleSheetOps, appendActivity]
  );

  const resetToExcelStaging = useCallback(() => {
    const fresh = createExcelStagingState();
    fresh.settings.language = state.settings.language;
    fresh.settings.supabaseUrl = state.settings.supabaseUrl;
    fresh.settings.supabaseAnonKey = state.settings.supabaseAnonKey;
    fresh.settings.googleSheetSyncUrl = state.settings.googleSheetSyncUrl;
    fresh.settings.googleSheetSyncKey = state.settings.googleSheetSyncKey;
    fresh.settings.googleSheetAutoSync = state.settings.googleSheetAutoSync;
    setState(fresh);
    showToast(t('toast_staging_reset'));
  }, [
    state.settings.language,
    state.settings.supabaseUrl,
    state.settings.supabaseAnonKey,
    state.settings.googleSheetSyncUrl,
    state.settings.googleSheetSyncKey,
    state.settings.googleSheetAutoSync,
    showToast,
    t,
  ]);

  const testGoogleSheet = useCallback(
    async (url: string, key: string) => {
      setGsheetStatus('syncing');
      const res = await testGoogleSheetConnection(url, key, lang);
      setGsheetStatus(res.ok ? (gsheetQueueRef.current.length > 0 ? 'pending' : 'connected') : 'error');
      return { ok: res.ok, message: res.message };
    },
    [lang]
  );

  const syncPullFromGoogleSheet = useCallback(
    async (silent = false) => {
      return pullGoogleSheetSilent(!silent);
    },
    [pullGoogleSheetSilent]
  );

  const syncPushToGoogleSheet = useCallback(async () => {
    const { googleSheetSyncUrl, googleSheetSyncKey } = stateRef.current.settings;
    setGsheetStatus('syncing');
    const res = await pushFullStateToGoogleSheet(
      googleSheetSyncUrl,
      googleSheetSyncKey,
      stateRef.current,
      lang
    );
    if (res.ok) {
      gsheetQueueRef.current = [];
      saveQueuedOps([]);
      setGsheetPendingCount(0);
      setGsheetStatus('connected');
      if (res.updatedAt) {
        setState((prev) => ({
          ...prev,
          settings: { ...prev.settings, isStaging: false, googleSheetLastSyncAt: res.updatedAt },
        }));
      }
    } else {
      setGsheetStatus('error');
    }
    showToast(res.message);
    return { ok: res.ok, message: res.message };
  }, [lang, showToast]);

  const syncNowGoogleSheet = useCallback(async () => {
    return pullGoogleSheetSilent(true);
  }, [pullGoogleSheetSilent]);

  const testCloudConnection = useCallback(async (url: string, anonKey: string) => {
    setSyncStatus('syncing');
    const res = await testSupabaseConnection(url, anonKey, lang);
    if (res.ok) {
      cloudReadyRef.current = true;
      setSyncStatus('connected');
    } else {
      cloudReadyRef.current = false;
      setSyncStatus(res.schemaMissing ? 'local' : 'error');
    }
    return res;
  }, [lang]);

  const syncPushToSupabase = useCallback(async (urlOverride?: string, keyOverride?: string) => {
    setSyncStatus('syncing');
    const snap: AppStateData = {
      ...stateRef.current,
      settings: {
        ...stateRef.current.settings,
        supabaseUrl: urlOverride !== undefined ? urlOverride : stateRef.current.settings.supabaseUrl,
        supabaseAnonKey: keyOverride !== undefined ? keyOverride : stateRef.current.settings.supabaseAnonKey,
      },
    };
    const res = await pushStateToSupabase(snap, lang);
    if (res.ok) {
      cloudReadyRef.current = true;
      setSyncStatus('connected');
    } else {
      setSyncStatus(res.schemaMissing ? 'local' : 'error');
    }
    showToast(res.message);
    return res;
  }, [showToast, lang]);

  const syncPullFromSupabase = useCallback(async (urlOverride?: string, keyOverride?: string) => {
    setSyncStatus('syncing');
    const res = await pullStateFromSupabase(
      urlOverride !== undefined ? urlOverride : stateRef.current.settings.supabaseUrl,
      keyOverride !== undefined ? keyOverride : stateRef.current.settings.supabaseAnonKey,
      stateRef.current,
      lang
    );
    if (res.ok && res.data) {
      cloudReadyRef.current = true;
      skipNextAutoPushRef.current = true;
      setState(res.data);
      setSyncStatus('connected');
    } else {
      setSyncStatus(res.schemaMissing ? 'local' : 'error');
    }
    showToast(res.message);
    return { ok: res.ok, message: res.message };
  }, [showToast, lang]);

  const exportJsonBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vanguard_Backup_${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('toast_backup_downloaded'));
  }, [state, showToast, t]);

  const importJsonBackup = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as AppStateData;
        if (!parsed.batches || !parsed.products || !parsed.settings) {
          return { ok: false, message: t('err_invalid_backup') };
        }
        setState(parsed);
        showToast(t('toast_backup_restored'));
        return { ok: true, message: 'Success' };
      } catch {
        return { ok: false, message: t('err_read_json') };
      }
    },
    [showToast, t]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        lang,
        t,
        activeUser,
        isAuthenticated,
        isOwnerAdmin,
        canViewCostProfit,
        syncStatus,
        gsheetStatus,
        gsheetPendingCount,
        toastMessage,
        showToast,
        setActiveUserById,
        login,
        logout,
        createStaffUser,
        resetStaffPassword,
        toggleStaffActive,
        changeOwnPassword,
        createSale,
        editSale,
        voidSale,
        collectSalePayment,
        returnSaleItem,
        exchangeSaleItem,
        convertQuoteToSale,
        createBatch,
        receiveBatchStock,
        addBatchCost,
        deleteBatchCost,
        transferStock,
        adjustStockCount,
        addCashTransaction,
        deleteCashTransaction,
        addContact,
        addProduct,
        addWarehouse,
        addRfqProject,
        updateRfqProject,
        updateStaffPermission,
        updateStaffRole,
        updateSettings,
        resetToExcelStaging,
        testCloudConnection,
        syncPushToSupabase,
        syncPullFromSupabase,
        testGoogleSheet,
        syncPullFromGoogleSheet,
        syncPushToGoogleSheet,
        syncNowGoogleSheet,
        refreshActivityLogsFromCloud,
        exportJsonBackup,
        importJsonBackup,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
}
