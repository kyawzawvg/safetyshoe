import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {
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
  getSupabaseClient,
  pullStateFromSupabase,
  pushStateToSupabase,
  testSupabaseConnection,
} from '../lib/supabase';
import { translate, TranslationKey } from '../i18n/translations';

const STORAGE_KEY = 'vanguard_app_state_v2';
const USER_KEY = 'vanguard_active_user_v2';

export interface NewSalePayload {
  docType: SaleDocType;
  saleDate: string;
  customerId?: string;
  customerName: string;
  warehouseId: string;
  batchId: string;
  unitSellPriceMmk: number;
  sizeQtys: Record<string, number>; // variantId -> qty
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
  canViewCostProfit: boolean;
  syncStatus: 'local' | 'connected' | 'syncing' | 'error';
  toastMessage: string | null;
  showToast: (msg: string) => void;
  setActiveUserById: (id: string) => void;

  // Business Actions
  createSale: (payload: NewSalePayload) => Sale;
  collectSalePayment: (saleId: string, amountMmk: number, note?: string) => void;
  returnSaleItem: (saleId: string, saleItemId: string, returnQty: number, note: string) => void;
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
  updateSettings: (patch: Partial<AppSettings>) => void;

  // Staging & Supabase Actions
  resetToExcelStaging: () => void;
  testCloudConnection: (url: string, anonKey: string) => Promise<{ ok: boolean; message: string }>;
  syncPushToSupabase: () => Promise<{ ok: boolean; message: string }>;
  syncPullFromSupabase: () => Promise<{ ok: boolean; message: string }>;
  exportJsonBackup: () => void;
  importJsonBackup: (jsonText: string) => { ok: boolean; message: string };
}

const AppContext = createContext<AppContextValue | null>(null);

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
    return localStorage.getItem(USER_KEY) || 'usr_owner';
  });
  const [syncStatus, setSyncStatus] = useState<'local' | 'connected' | 'syncing' | 'error'>('local');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const cloudReadyRef = useRef(false);
  const skipNextAutoPushRef = useRef(true);
  const stateRef = useRef(state);
  stateRef.current = state;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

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
      const { supabaseUrl, supabaseAnonKey } = stateRef.current.settings;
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
  const canViewCostProfit = Boolean(activeUser?.canViewCostProfit);

  const setActiveUserById = useCallback((id: string) => {
    setActiveUserId(id);
    localStorage.setItem(USER_KEY, id);
  }, []);

  // Helper to adjust stock balance cleanly
  const adjustBalanceInArray = (
    balances: AppStateData['stockBalances'],
    variantId: string,
    batchId: string,
    warehouseId: string,
    delta: number
  ) => {
    const next = [...balances];
    const idx = next.findIndex(
      (b) =>
        b.variantId === variantId &&
        b.batchId === batchId &&
        b.warehouseId === warehouseId
    );
    if (idx >= 0) {
      next[idx] = { ...next[idx], qtyOnHand: Math.max(0, next[idx].qtyOnHand + delta) };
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
  };

  const createSale = useCallback(
    (payload: NewSalePayload): Sale => {
      const batch = state.batches.find((b) => b.id === payload.batchId);
      const batchSummary = batch
        ? calculateBatchLandedCost(
            batch,
            state.batchCosts,
            state.batchItems,
            state.settings.costRoundingMode
          )
        : null;
      const unitCost = batchSummary?.unitLandedCostMmk || 0;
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

      const items = Object.entries(payload.sizeQtys)
        .filter(([, q]) => q > 0)
        .map(([variantId, qty]) => {
          const lineTotal = qty * effectivePrice;
          const lineCost = qty * unitCost;
          return {
            id: generateId('si'),
            saleId,
            variantId,
            batchId: payload.batchId,
            qty,
            returnedQty: 0,
            sellPriceMmk: effectivePrice,
            unitCostMmk: unitCost,
            lineTotalMmk: lineTotal,
            lineProfitMmk: lineTotal - lineCost,
          };
        });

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
        batchId: payload.batchId,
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

      setState((prev) => {
        let nextBalances = prev.stockBalances;
        const newMoves: StockMovement[] = [];

        // Deduct stock immediately for real sales / samples / gifts (NOT draft quotations)
        if (payload.docType !== 'quotation') {
          for (const item of items) {
            nextBalances = adjustBalanceInArray(
              nextBalances,
              item.variantId,
              payload.batchId,
              payload.warehouseId,
              -item.qty
            );
            newMoves.push({
              id: generateId('mv'),
              moveDate: newSale.saleDate,
              moveType: 'sale_out',
              variantId: item.variantId,
              batchId: payload.batchId,
              fromWarehouseId: payload.warehouseId,
              qty: item.qty,
              refNo: invoiceNo,
              note: `${payload.customerName} (${payload.docType})`,
              createdBy: activeUser.name,
            });
          }
        }

        const nextCash = [...prev.cashTransactions];
        if (payload.docType === 'sale' && payload.recordCashIn && paidMmk > 0) {
          nextCash.unshift({
            id: generateId('tx'),
            txDate: newSale.saleDate,
            direction: 'in',
            category: 'sale_payment',
            amountMmk: paidMmk,
            linkedSaleId: saleId,
            linkedBatchId: payload.batchId,
            note: `${payload.customerName} (${totalQty} Pcs) — Inv #${invoiceNo}`,
            createdBy: activeUser.name,
          });
        }
        if (payload.docType === 'sale' && cashbackMmk > 0) {
          nextCash.unshift({
            id: generateId('tx'),
            txDate: newSale.saleDate,
            direction: 'out',
            category: 'cashback',
            amountMmk: cashbackMmk,
            linkedSaleId: saleId,
            linkedBatchId: payload.batchId,
            note: `Cashback — ${payload.customerName} (#${invoiceNo})`,
            createdBy: activeUser.name,
          });
        }

        return {
          ...prev,
          sales: [newSale, ...prev.sales],
          stockBalances: nextBalances,
          stockMovements: [...newMoves, ...prev.stockMovements],
          cashTransactions: nextCash,
        };
      });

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
    [state, activeUser, showToast, lang]
  );

  const collectSalePayment = useCallback(
    (saleId: string, amountMmk: number, note?: string) => {
      if (amountMmk <= 0) return;
      setState((prev) => {
        const target = prev.sales.find((s) => s.id === saleId);
        if (!target) return prev;
        const applied = Math.min(target.unpaidMmk, amountMmk);
        if (applied <= 0) return prev;

        const nextSales = prev.sales.map((s) =>
          s.id === saleId
            ? {
                ...s,
                paidMmk: s.paidMmk + applied,
                unpaidMmk: Math.max(0, s.unpaidMmk - applied),
              }
            : s
        );

        const cashEntry: CashTransaction = {
          id: generateId('tx'),
          txDate: todayIso(),
          direction: 'in',
          category: 'sale_payment',
          amountMmk: applied,
          linkedSaleId: saleId,
          linkedBatchId: target.batchId,
          note: note || `အကြွေးဆပ်ငွေ — ${target.customerName} (#${target.invoiceNo})`,
          createdBy: activeUser.name,
        };

        return {
          ...prev,
          sales: nextSales,
          cashTransactions: [cashEntry, ...prev.cashTransactions],
        };
      });
      showToast(t('toast_pay_recorded'));
    },
    [activeUser, showToast, t]
  );

  const returnSaleItem = useCallback(
    (saleId: string, saleItemId: string, returnQty: number, note: string) => {
      if (returnQty <= 0) return;
      setState((prev) => {
        const sale = prev.sales.find((s) => s.id === saleId);
        if (!sale) return prev;
        const item = sale.items.find((i) => i.id === saleItemId);
        if (!item) return prev;
        const maxReturnable = item.qty - item.returnedQty;
        const actualRet = Math.min(maxReturnable, returnQty);
        if (actualRet <= 0) return prev;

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

        const nextSales = prev.sales.map((s) =>
          s.id === saleId
            ? {
                ...s,
                items: nextItems,
                totalQty,
                totalSaleMmk,
                totalCostMmk,
                grossProfitMmk,
                unpaidMmk,
              }
            : s
        );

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

        return {
          ...prev,
          sales: nextSales,
          stockBalances: nextBalances,
          stockMovements: [retMove, ...prev.stockMovements],
        };
      });
      showToast(t('toast_return_done'));
    },
    [activeUser, showToast, t]
  );

  const convertQuoteToSale = useCallback(
    (saleId: string) => {
      setState((prev) => {
        const quote = prev.sales.find((s) => s.id === saleId);
        if (!quote || quote.docType !== 'quotation') return prev;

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

        const nextSales = prev.sales.map((s) =>
          s.id === saleId
            ? {
                ...s,
                docType: 'sale' as const,
                status: 'completed' as const,
                saleDate: todayIso(),
                unpaidMmk: Math.max(0, s.totalSaleMmk - s.paidMmk),
              }
            : s
        );

        return {
          ...prev,
          sales: nextSales,
          stockBalances: nextBalances,
          stockMovements: [...newMoves, ...prev.stockMovements],
        };
      });
      showToast(t('toast_quote_confirmed'));
    },
    [activeUser, showToast, t]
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

      setState((prev) => {
        let nextBalances = prev.stockBalances;
        const newMoves: StockMovement[] = [];
        if (payload.status === 'arrived') {
          for (const item of items) {
            nextBalances = adjustBalanceInArray(
              nextBalances,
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
        return {
          ...prev,
          batches: [newBatch, ...prev.batches],
          batchItems: [...items, ...prev.batchItems],
          batchCosts: [...costs, ...prev.batchCosts],
          stockBalances: nextBalances,
          stockMovements: [...newMoves, ...prev.stockMovements],
        };
      });

      showToast(
        lang === 'en'
          ? `New batch ${newBatch.batchCode} (${totalQty} prs) saved`
          : `အသုတ်အသစ် ${newBatch.batchCode} (${totalQty} ရံ) သိမ်းပြီးပါပြီ`
      );
      return newBatch;
    },
    [activeUser, showToast, lang]
  );

  const receiveBatchStock = useCallback(
    (batchId: string, warehouseId: string, arrivalDate: string) => {
      setState((prev) => {
        const batch = prev.batches.find((b) => b.id === batchId);
        if (!batch || batch.status === 'arrived') return prev;
        const items = prev.batchItems.filter((i) => i.batchId === batchId);

        let nextBalances = prev.stockBalances;
        const newMoves: StockMovement[] = [];
        let receivedSum = 0;

        const nextBatchItems = prev.batchItems.map((i) => {
          if (i.batchId !== batchId) return i;
          const qtyToAdd = i.orderedQty - i.receivedQty;
          if (qtyToAdd > 0) {
            receivedSum += qtyToAdd;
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

        const nextBatches = prev.batches.map((b) =>
          b.id === batchId
            ? {
                ...b,
                status: 'arrived' as const,
                arrivalDate: arrivalDate || todayIso(),
                totalReceivedQty:
                  items.reduce((s, x) => s + x.orderedQty, 0) || b.totalOrderedQty,
              }
            : b
        );

        return {
          ...prev,
          batches: nextBatches,
          batchItems: nextBatchItems,
          stockBalances: nextBalances,
          stockMovements: [...newMoves, ...prev.stockMovements],
        };
      });
      showToast(t('toast_batch_received'));
    },
    [activeUser, showToast, t]
  );

  const addBatchCost = useCallback(
    (cost: Omit<BatchCost, 'id'>, alsoAddCashOut: boolean) => {
      const newCost: BatchCost = { ...cost, id: generateId('bc') };
      setState((prev) => {
        const nextCash = [...prev.cashTransactions];
        if (alsoAddCashOut && newCost.amountMmk > 0) {
          const isPurchase =
            newCost.costGroup === 'deposit_30' ||
            newCost.costGroup === 'balance_70' ||
            newCost.costGroup === 'purchase_full';
          const b = prev.batches.find((x) => x.id === newCost.batchId);
          nextCash.unshift({
            id: generateId('tx'),
            txDate: newCost.paidDate,
            direction: 'out',
            category: isPurchase ? 'purchase_payment' : 'shipping_cost',
            amountMmk: newCost.amountMmk,
            linkedBatchId: newCost.batchId,
            note: `${b?.roundLabel || ''} — ${newCost.label}${newCost.note ? ` (${newCost.note})` : ''}`,
            createdBy: activeUser.name,
          });
        }
        return {
          ...prev,
          batchCosts: [newCost, ...prev.batchCosts],
          cashTransactions: nextCash,
        };
      });
      showToast(t('toast_cost_added'));
    },
    [activeUser, showToast, t]
  );

  const deleteBatchCost = useCallback(
    (costId: string) => {
      setState((prev) => ({
        ...prev,
        batchCosts: prev.batchCosts.filter((c) => c.id !== costId),
      }));
      if (cloudReadyRef.current) {
        deleteRowFromSupabase(
          'batch_costs',
          costId,
          stateRef.current.settings.supabaseUrl,
          stateRef.current.settings.supabaseAnonKey
        );
      }
      showToast(t('toast_cost_deleted'));
    },
    [showToast, t]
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
      const existing = state.stockBalances.find(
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

      setState((prev) => {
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
        return {
          ...prev,
          stockBalances: nextBalances,
          stockMovements: [move, ...prev.stockMovements],
        };
      });

      showToast(
        lang === 'en'
          ? `Warehouse transfer (${params.qty} prs) completed`
          : `ဂိုဒေါင်ပြောင်းရွှေ့မှု (${params.qty} ရံ) ပြီးဆုံးပါပြီ`
      );
      return { ok: true, message: 'Success' };
    },
    [state.stockBalances, activeUser, showToast, lang, t]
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
      setState((prev) => {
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
        return {
          ...prev,
          stockBalances: nextBalances,
          stockMovements: [move, ...prev.stockMovements],
        };
      });
      showToast(
        params.reasonType === 'lost'
          ? t('toast_lost_recorded')
          : t('toast_count_adjusted')
      );
    },
    [activeUser, showToast, t]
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
      showToast(
        tx.direction === 'in' ? t('toast_cash_in_saved') : t('toast_cash_out_saved')
      );
    },
    [activeUser, showToast, t]
  );

  const deleteCashTransaction = useCallback(
    (id: string) => {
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
      showToast(t('toast_cash_deleted'));
    },
    [showToast, t]
  );

  const addContact = useCallback(
    (contact: Omit<Contact, 'id' | 'active'>): Contact => {
      const created: Contact = { ...contact, id: generateId('cnt'), active: true };
      setState((prev) => ({ ...prev, contacts: [created, ...prev.contacts] }));
      showToast(
        lang === 'en' ? `${created.name} added` : `${created.name} ထည့်သွင်းပြီးပါပြီ`
      );
      return created;
    },
    [showToast, lang]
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
      showToast(
        lang === 'en'
          ? `Product ${created.name} added`
          : `ပစ္စည်းအသစ် ${created.name} ထည့်ပြီးပါပြီ`
      );
      return created;
    },
    [showToast, lang]
  );

  const addWarehouse = useCallback(
    (wh: Omit<Warehouse, 'id' | 'active'>) => {
      const created: Warehouse = { ...wh, id: generateId('wh'), active: true };
      setState((prev) => ({ ...prev, warehouses: [...prev.warehouses, created] }));
      showToast(
        lang === 'en'
          ? `Warehouse ${created.name} added`
          : `ဂိုဒေါင် ${created.name} ထည့်ပြီးပါပြီ`
      );
    },
    [showToast, lang]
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
      setState((prev) => ({
        ...prev,
        staffUsers: prev.staffUsers.map((u) =>
          u.id === userId ? { ...u, canViewCostProfit: canView } : u
        ),
      }));
      showToast(t('toast_perm_updated'));
    },
    [showToast, t]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      const nextLang = patch.language || lang;
      showToast(translate(nextLang, 'toast_settings_saved'));
    },
    [showToast, lang]
  );

  const resetToExcelStaging = useCallback(() => {
    const fresh = createExcelStagingState();
    fresh.settings.language = state.settings.language;
    fresh.settings.supabaseUrl = state.settings.supabaseUrl;
    fresh.settings.supabaseAnonKey = state.settings.supabaseAnonKey;
    setState(fresh);
    showToast(t('toast_staging_reset'));
  }, [state.settings.language, state.settings.supabaseUrl, state.settings.supabaseAnonKey, showToast, t]);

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

  const syncPushToSupabase = useCallback(async () => {
    setSyncStatus('syncing');
    const res = await pushStateToSupabase(stateRef.current, lang);
    if (res.ok) {
      cloudReadyRef.current = true;
      setSyncStatus('connected');
    } else {
      setSyncStatus(res.schemaMissing ? 'local' : 'error');
    }
    showToast(res.message);
    return res;
  }, [showToast, lang]);

  const syncPullFromSupabase = useCallback(async () => {
    setSyncStatus('syncing');
    const res = await pullStateFromSupabase(
      stateRef.current.settings.supabaseUrl,
      stateRef.current.settings.supabaseAnonKey,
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
        canViewCostProfit,
        syncStatus,
        toastMessage,
        showToast,
        setActiveUserById,
        createSale,
        collectSalePayment,
        returnSaleItem,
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
        updateSettings,
        resetToExcelStaging,
        testCloudConnection,
        syncPushToSupabase,
        syncPullFromSupabase,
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
