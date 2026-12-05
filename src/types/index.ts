export type CostRoundingMode = 'exact_2' | 'exact_int' | 'round_up_100';

export type AppLanguage = 'my' | 'en';

export type StaffRole = 'owner' | 'manager' | 'sales' | 'warehouse';

export interface AppSettings {
  id: string;
  companyName: string;
  language: AppLanguage;
  costRoundingMode: CostRoundingMode;
  defaultCurrency: 'MMK';
  lowStockThreshold: number;
  isStaging: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  googleSheetSyncUrl: string;
  googleSheetSyncKey: string;
  googleSheetAutoSync: boolean;
  googleSheetLastSyncAt?: string;
  // Formal A4 Invoice & Quotation Company Profile
  companyLogoDataUrl?: string;
  companyAddress?: string;
  companyPhone?: string;
  companyEmail?: string;
  companyBankInfo?: string;
  invoiceTerms?: string;
  quotationTerms?: string;
}

export type ActivityCategory = 'sales' | 'stock' | 'batch' | 'cash' | 'security' | 'settings';
export type ActivitySeverity = 'normal' | 'high';

export interface ActivityLog {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: StaffRole;
  action: string;
  detail: string;
  category?: ActivityCategory;
  refNo?: string;
  severity?: ActivitySeverity;
}

export interface StaffUser {
  id: string;
  name: string;
  phone: string;
  role: StaffRole;
  pinCode: string;
  canViewCostProfit: boolean;
  active: boolean;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  address: string;
  isDefault: boolean;
  active: boolean;
}

export type ContactType = 'customer' | 'supplier' | 'both';
export type ContactChannel = 'wholesale' | 'retail' | 'facebook' | 'corporate_rfq' | 'supplier';

export interface Contact {
  id: string;
  name: string;
  phone: string;
  contactType: ContactType;
  channel: ContactChannel;
  address: string;
  defaultCreditDays: number;
  notes: string;
  active: boolean;
}

export interface Product {
  id: string;
  skuCode: string;
  name: string;
  category: string;
  unit: string;
  hasSizes: boolean;
  defaultSellPrice: number;
  imageUrl?: string;
  active: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sizeLabel: string;
  barcode?: string;
  sortOrder: number;
}

export type BatchStatus = 'ordered' | 'arrived' | 'sold_out';
export type SplitMethod = 'by_quantity' | 'by_value';

export type CostGroup =
  | 'deposit_30'
  | 'balance_70'
  | 'purchase_full'
  | 'china_delivery'
  | 'border_to_mdy'
  | 'mdy_to_ygn'
  | 'to_warehouse'
  | 'tax_license'
  | 'other_extra';

export interface Batch {
  id: string;
  batchCode: string;
  roundLabel: string;
  productId: string;
  supplierId?: string;
  orderDate: string;
  arrivalDate?: string;
  status: BatchStatus;
  splitMethod: SplitMethod;
  totalOrderedQty: number;
  totalReceivedQty: number;
  notes: string;
  // Historical operating expenses linked to this batch period (from Excel)
  periodExpenseMmk?: number;
}

export interface BatchItem {
  id: string;
  batchId: string;
  variantId: string;
  warehouseId?: string;
  orderedQty: number;
  receivedQty: number;
  baseUnitPriceOriginal: number;
  originalCurrency: 'CNY' | 'MMK' | 'USD';
  appliedRate: number;
}

export interface BatchCost {
  id: string;
  batchId: string;
  costGroup: CostGroup;
  label: string;
  paidDate: string;
  originalCurrency: 'MMK' | 'CNY' | 'USD' | 'THB' | 'SGD';
  originalAmount: number;
  fxRateUsed: number;
  amountMmk: number;
  note: string;
}

export interface StockBalance {
  id: string;
  variantId: string;
  batchId: string;
  warehouseId: string;
  qtyOnHand: number;
}

export type StockMoveType =
  | 'in'
  | 'sale_out'
  | 'transfer'
  | 'return_in'
  | 'lost'
  | 'count_adjust';

export interface StockMovement {
  id: string;
  moveDate: string;
  moveType: StockMoveType;
  variantId: string;
  batchId?: string;
  fromWarehouseId?: string;
  toWarehouseId?: string;
  qty: number;
  refNo: string;
  note: string;
  createdBy: string;
}

export type SaleDocType = 'sale' | 'quotation' | 'sample' | 'gift';
export type SaleStatus = 'draft' | 'sent' | 'confirmed' | 'completed' | 'cancelled';

export interface SaleItem {
  id: string;
  saleId: string;
  variantId: string;
  batchId?: string;
  qty: number;
  returnedQty: number;
  sellPriceMmk: number;
  unitCostMmk: number;
  lineTotalMmk: number;
  lineProfitMmk: number;
}

export interface Sale {
  id: string;
  invoiceNo: string;
  docType: SaleDocType;
  status: SaleStatus;
  saleDate: string;
  customerId?: string;
  customerName: string;
  warehouseId?: string;
  batchId?: string;
  totalQty: number;
  unitSellPriceMmk: number;
  totalSaleMmk: number;
  totalCostMmk: number;
  cashbackMmk: number;
  grossProfitMmk: number;
  paidMmk: number;
  unpaidMmk: number;
  creditDueDate?: string;
  deliverySite?: string;
  notes: string;
  createdBy: string;
  items: SaleItem[];
}

export type RfqInstallationStatus =
  | 'quoting'
  | 'submitted'
  | 'awarded'
  | 'site_survey'
  | 'installing'
  | 'handed_over'
  | 'lost';

export interface RfqProject {
  id: string;
  rfqRef: string;
  quoteNo: string;
  customerId?: string;
  customerName: string;
  revisionNo: number;
  deadline: string;
  deliverySite: string;
  scopeSummary: string;
  annexReady: boolean;
  datasheetReady: boolean;
  warrantyTerms: string;
  installationStatus: RfqInstallationStatus;
  estimatedAmountMmk: number;
  notes: string;
}

export type CashDirection = 'in' | 'out';

export type CashCategory =
  | 'sale_payment'
  | 'purchase_payment'
  | 'shipping_cost'
  | 'cashback'
  | 'car_gas_worker'
  | 'marketing_fb'
  | 'salary_rent'
  | 'packaging_office'
  | 'capital_transfer'
  | 'profit_share'
  | 'other';

export interface CashTransaction {
  id: string;
  txDate: string;
  direction: CashDirection;
  category: CashCategory;
  amountMmk: number;
  linkedBatchId?: string;
  linkedSaleId?: string;
  note: string;
  extraRef?: string;
  createdBy: string;
}

export interface SizeExchangeRecord {
  id: string;
  saleId: string;
  invoiceNo: string;
  customerName: string;
  exchangeDate: string;
  fromVariantId: string;
  fromSize: string;
  fromBatchId: string;
  fromBatchLabel: string;
  toVariantId: string;
  toSize: string;
  toBatchId: string;
  toBatchLabel: string;
  warehouseId: string;
  warehouseName: string;
  qty: number;
  condition: 'good' | 'damaged';
  handledBy: string;
  note: string;
}

export interface AppStateData {
  settings: AppSettings;
  staffUsers: StaffUser[];
  warehouses: Warehouse[];
  contacts: Contact[];
  products: Product[];
  variants: ProductVariant[];
  batches: Batch[];
  batchItems: BatchItem[];
  batchCosts: BatchCost[];
  stockBalances: StockBalance[];
  stockMovements: StockMovement[];
  sales: Sale[];
  sizeExchanges?: SizeExchangeRecord[];
  rfqProjects: RfqProject[];
  cashTransactions: CashTransaction[];
  activityLogs?: ActivityLog[];
}

export type ScreenId =
  | 'dashboard'
  | 'stock'
  | 'batches'
  | 'sales'
  | 'cashbook'
  | 'contacts'
  | 'reports'
  | 'settings';
