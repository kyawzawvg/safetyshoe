import { DEFAULT_SUPABASE_KEY, DEFAULT_SUPABASE_URL } from '../lib/supabase';
import {
  AppStateData,
  Batch,
  BatchCost,
  BatchItem,
  CashTransaction,
  Contact,
  Product,
  ProductVariant,
  RfqProject,
  Sale,
  StaffUser,
  StockBalance,
  StockMovement,
  Warehouse,
} from '../types';

const VANGUARD_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'];
const MSTSS01_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43'];

const staffUsers: StaffUser[] = [
  {
    id: 'usr_owner',
    name: 'Ko Kyaw Linn Latt (Owner)',
    phone: '095000001',
    role: 'owner',
    pinCode: '1234',
    canViewCostProfit: true,
    active: true,
  },
  {
    id: 'usr_mgr',
    name: 'Ko Phone Thiha (Manager)',
    phone: '095000002',
    role: 'manager',
    pinCode: '2222',
    canViewCostProfit: true,
    active: true,
  },
  {
    id: 'usr_sales',
    name: 'Ma Su (Sales Staff)',
    phone: '095000003',
    role: 'sales',
    pinCode: '3333',
    canViewCostProfit: false,
    active: true,
  },
  {
    id: 'usr_wh',
    name: 'Ko Kyaw Ko (Warehouse)',
    phone: '095000004',
    role: 'warehouse',
    pinCode: '4444',
    canViewCostProfit: false,
    active: true,
  },
];

const warehouses: Warehouse[] = [
  {
    id: 'wh_dsk',
    name: 'Dagon Sait Kan',
    code: 'DSK',
    address: 'ဒဂုံဆိပ်ကမ်း ဂိုဒေါင်',
    isDefault: true,
    active: true,
  },
  {
    id: 'wh_ahlone',
    name: 'Ahlone',
    code: 'AHL',
    address: 'အလုံ ဂိုဒေါင်',
    isDefault: false,
    active: true,
  },
];

const contacts: Contact[] = [
  {
    id: 'sup_vanguard',
    name: 'Vanguard China Factory (Guangzhou)',
    phone: '+86-13800138000',
    contactType: 'supplier',
    channel: 'supplier',
    address: 'Guangzhou, China (100 RMB/pair)',
    defaultCreditDays: 0,
    notes: '30% Deposit + 70% Balance before dispatch',
    active: true,
  },
  {
    id: 'sup_mst',
    name: 'MST Footwear Supplier (CNY)',
    phone: '+86-13900139000',
    contactType: 'supplier',
    channel: 'supplier',
    address: 'China (53 CNY/pair)',
    defaultCreditDays: 0,
    notes: 'Odoo PO26040001 Supplier',
    active: true,
  },
  {
    id: 'cus_mamoe',
    name: 'MA MOE (Sein Shoe Shops)',
    phone: '095154174',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: 'Regular wholesale buyer',
    active: true,
  },
  {
    id: 'cus_maxenergy',
    name: 'Max Energy',
    phone: '09458882288',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: 'Bulk corporate buyer (Cashback 2,000–3,000 Ks/pc on selected orders)',
    active: true,
  },
  {
    id: 'cus_kozaw',
    name: 'Ko Zaw (Potato Shop)',
    phone: '095081378',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 14,
    notes: 'Wholesale buyer',
    active: true,
  },
  {
    id: 'cus_chitsan',
    name: 'Chit San (KK Fishing Net)',
    phone: '09975735635',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: '',
    active: true,
  },
  {
    id: 'cus_hiinternet',
    name: 'Hi Internet (Bo Bo Min)',
    phone: '09661994541',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: '',
    active: true,
  },
  {
    id: 'cus_pioneer',
    name: 'Pioneer Alliance',
    phone: '09253634441',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: '',
    active: true,
  },
  {
    id: 'cus_develon',
    name: 'DEVELON (Kyaw Myat Thu)',
    phone: '09449537521',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: '',
    active: true,
  },
  {
    id: 'cus_mcm',
    name: 'MCM Power Co., Ltd',
    phone: '09942608985',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: '',
    active: true,
  },
  {
    id: 'cus_maxcon',
    name: 'Max Construction (Ma Tharaphi)',
    phone: '09969927261',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 7,
    notes: 'Cashback 2,000 Ks/pc on selected orders',
    active: true,
  },
  {
    id: 'cus_governors',
    name: 'Governors Residence (Aweimetta Hotel)',
    phone: '0943088529',
    contactType: 'customer',
    channel: 'retail',
    address: 'Yangon',
    defaultCreditDays: 0,
    notes: '',
    active: true,
  },
  {
    id: 'cus_spmm',
    name: 'SPMM',
    phone: '09421016882',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 0,
    notes: '',
    active: true,
  },
  {
    id: 'cus_nisshin',
    name: 'Nisshin Myanmar',
    phone: '',
    contactType: 'customer',
    channel: 'wholesale',
    address: 'Yangon',
    defaultCreditDays: 0,
    notes: '',
    active: true,
  },
  {
    id: 'cus_fb',
    name: 'Facebook / Retail Walk-in',
    phone: '',
    contactType: 'customer',
    channel: 'facebook',
    address: 'Yangon / Royal Express',
    defaultCreditDays: 0,
    notes: 'Retail cash on delivery',
    active: true,
  },
  {
    id: 'cus_undp',
    name: 'UNDP Myanmar (B2B RFQ)',
    phone: '',
    contactType: 'customer',
    channel: 'corporate_rfq',
    address: 'Nay Pyi Taw / Yangon',
    defaultCreditDays: 30,
    notes: 'Tender QO26110100 (NPT) & QO26110101 (YGN)',
    active: true,
  },
];

const products: Product[] = [
  {
    id: 'prod_vanguard',
    skuCode: 'VGD-100',
    name: 'Vanguard Safety Shoe (100 RMB)',
    category: 'Safety Footwear',
    unit: 'Pair',
    hasSizes: true,
    defaultSellPrice: 95000,
    active: true,
  },
  {
    id: 'prod_mstss01',
    skuCode: 'MSTSS01',
    name: 'MSTSS01 Safety Shoe',
    category: 'Safety Footwear',
    unit: 'Pair',
    hasSizes: true,
    defaultSellPrice: 75000,
    active: true,
  },
  {
    id: 'prod_solar',
    skuCode: 'EQ-SOLAR-01',
    name: 'Standalone Solar Lamp + Installation',
    category: 'Safety Equipment',
    unit: 'Set',
    hasSizes: false,
    defaultSellPrice: 1850000,
    active: true,
  },
  {
    id: 'prod_aed',
    skuCode: 'EQ-AED-AUTO',
    name: 'Fully Automatic AED',
    category: 'Medical / Safety',
    unit: 'Unit',
    hasSizes: false,
    defaultSellPrice: 4500000,
    active: true,
  },
  {
    id: 'prod_trolley_ext',
    skuCode: 'EQ-EXT-TRL',
    name: 'Trolley Fire Extinguisher (Mandatory)',
    category: 'Fire Safety',
    unit: 'Unit',
    hasSizes: false,
    defaultSellPrice: 650000,
    active: true,
  },
];

const variants: ProductVariant[] = [
  ...VANGUARD_SIZES.map((sz, idx) => ({
    id: `var_vgd_${sz}`,
    productId: 'prod_vanguard',
    sizeLabel: sz,
    barcode: `VGD100-${sz}`,
    sortOrder: idx + 1,
  })),
  ...MSTSS01_SIZES.map((sz, idx) => ({
    id: `var_mst_${sz}`,
    productId: 'prod_mstss01',
    sizeLabel: sz,
    barcode: `MSTSS01-${sz}`,
    sortOrder: idx + 1,
  })),
  { id: 'var_solar_std', productId: 'prod_solar', sizeLabel: 'Standard', sortOrder: 1 },
  { id: 'var_aed_std', productId: 'prod_aed', sizeLabel: 'Standard', sortOrder: 1 },
  { id: 'var_ext_std', productId: 'prod_trolley_ext', sizeLabel: 'Standard', sortOrder: 1 },
];

// Real Vanguard Batches (1st to 9th) from Excel + Odoo Batch-36 (PO26040001)
const batches: Batch[] = [
  {
    id: 'bat_1',
    batchCode: 'VGD-B01 (Feb.2024)',
    roundLabel: '1st Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2024-01-01',
    arrivalDate: '2024-04-30',
    status: 'sold_out',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1000,
    totalReceivedQty: 1000,
    periodExpenseMmk: 1367871,
    notes: 'Excel 1st Batch — 995 pcs sold + 5 adj',
  },
  {
    id: 'bat_2',
    batchCode: 'VGD-B02 (May.2024)',
    roundLabel: '2nd Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2024-03-25',
    arrivalDate: '2024-06-24',
    status: 'sold_out',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1000,
    totalReceivedQty: 1000,
    periodExpenseMmk: 1486486,
    notes: 'Excel 2nd Batch — 992 pcs sold',
  },
  {
    id: 'bat_3',
    batchCode: 'VGD-B03 (July.2024)',
    roundLabel: '3rd Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2024-05-24',
    arrivalDate: '2024-08-27',
    status: 'sold_out',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1000,
    totalReceivedQty: 1000,
    periodExpenseMmk: 4192884,
    notes: 'Excel 3rd Batch — 1,000 pcs arrived',
  },
  {
    id: 'bat_4',
    batchCode: 'VGD-B04 (Aug.2024)',
    roundLabel: '4th Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2024-05-02',
    arrivalDate: '2024-11-28',
    status: 'sold_out',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1000,
    totalReceivedQty: 1000,
    periodExpenseMmk: 5404395,
    notes: 'Excel 4th Batch — 1,000 pcs arrived',
  },
  {
    id: 'bat_5',
    batchCode: 'VGD-B05 (Jan.2025)',
    roundLabel: '5th Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2024-11-19',
    arrivalDate: '2025-06-17',
    status: 'sold_out',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1500,
    totalReceivedQty: 1500,
    periodExpenseMmk: 5967782,
    notes: 'Excel 5th Batch — 1,500 pcs GZ to YGN',
  },
  {
    id: 'bat_6',
    batchCode: 'VGD-B06 (Aug.2025)',
    roundLabel: '6th Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2025-04-07',
    arrivalDate: '2026-03-08',
    status: 'sold_out',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1000,
    totalReceivedQty: 1000,
    periodExpenseMmk: 3360935,
    notes: 'Excel 6th Batch — 1,000 pcs Muse to MDY to YGN',
  },
  {
    id: 'bat_7',
    batchCode: 'VGD-B07 (Oct.2025)',
    roundLabel: '7th Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2025-06-23',
    arrivalDate: '2026-10-08',
    status: 'arrived',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1500,
    totalReceivedQty: 1500,
    periodExpenseMmk: 0,
    notes: 'Excel 7th Batch — 1,476 pcs sold, 24 pcs remaining',
  },
  {
    id: 'bat_8',
    batchCode: 'VGD-B08 (Aug.2026)',
    roundLabel: '8th Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2026-03-16',
    arrivalDate: '2026-10-11',
    status: 'arrived',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1500,
    totalReceivedQty: 1500,
    periodExpenseMmk: 0,
    notes: 'Excel 8th Batch — GZ > Myawaddy > Yangon (Active Stock)',
  },
  {
    id: 'bat_9',
    batchCode: 'VGD-B09 (Ordered)',
    roundLabel: '9th Batch',
    productId: 'prod_vanguard',
    supplierId: 'sup_vanguard',
    orderDate: '2026-11-15',
    status: 'ordered',
    splitMethod: 'by_quantity',
    totalOrderedQty: 1000,
    totalReceivedQty: 0,
    periodExpenseMmk: 0,
    notes: 'Excel 9th Batch — မှာထားဆဲ (1,000 pairs)',
  },
  {
    id: 'bat_po26040001',
    batchCode: 'PO26040001 / Batch - 36',
    roundLabel: 'Batch-36 (Odoo)',
    productId: 'prod_mstss01',
    supplierId: 'sup_mst',
    orderDate: '2026-04-01',
    arrivalDate: '2026-05-15',
    status: 'sold_out',
    splitMethod: 'by_quantity',
    totalOrderedQty: 3000,
    totalReceivedQty: 3000,
    periodExpenseMmk: 0,
    notes: 'Odoo Blueprint Case: WH/IN/26040002 & LC/2026/0007 (58,527.13 MMK/pair exact)',
  },
];

// Helper to build exact size breakdown rows from Excel Sheet 1
function makeVanguardItems(
  batchId: string,
  sizeQtys: Record<string, number>,
  received = true
): BatchItem[] {
  return VANGUARD_SIZES.filter((sz) => (sizeQtys[sz] || 0) > 0).map((sz) => ({
    id: `bi_${batchId}_${sz}`,
    batchId,
    variantId: `var_vgd_${sz}`,
    warehouseId: 'wh_dsk',
    orderedQty: sizeQtys[sz],
    receivedQty: received ? sizeQtys[sz] : 0,
    baseUnitPriceOriginal: 100,
    originalCurrency: 'CNY',
    appliedRate: 625,
  }));
}

const batchItems: BatchItem[] = [
  ...makeVanguardItems('bat_1', { 38: 50, 39: 50, 40: 100, 41: 150, 42: 300, 43: 200, 44: 100, 45: 50 }),
  ...makeVanguardItems('bat_2', { 39: 100, 40: 101, 41: 200, 42: 296, 43: 203, 44: 100 }),
  ...makeVanguardItems('bat_3', { 36: 20, 37: 20, 38: 30, 39: 90, 40: 120, 41: 150, 42: 350, 43: 150, 44: 50, 45: 20 }),
  ...makeVanguardItems('bat_4', { 38: 10, 39: 40, 40: 180, 41: 200, 42: 300, 43: 150, 44: 100, 45: 20 }),
  ...makeVanguardItems('bat_5', { 36: 100, 37: 100, 38: 120, 39: 100, 40: 250, 41: 250, 42: 250, 43: 250, 44: 50, 45: 30 }),
  ...makeVanguardItems('bat_6', { 36: 100, 37: 100, 38: 100, 39: 120, 40: 200, 41: 200, 42: 70, 43: 50, 44: 40, 45: 20 }),
  ...makeVanguardItems('bat_7', { 36: 100, 37: 120, 38: 150, 39: 160, 40: 230, 41: 230, 42: 300, 43: 120, 44: 60, 45: 30 }),
  ...makeVanguardItems('bat_8', { 36: 80, 37: 80, 38: 100, 39: 120, 40: 250, 41: 280, 42: 400, 43: 120, 44: 50, 45: 20 }),
  ...makeVanguardItems('bat_9', { 36: 30, 37: 30, 38: 30, 39: 70, 40: 220, 41: 200, 42: 250, 43: 100, 44: 50, 45: 20 }, false),
  // MSTSS01 Batch-36 (3,000 pairs across size 36-43)
  ...MSTSS01_SIZES.map((sz, i) => ({
    id: `bi_mst_${sz}`,
    batchId: 'bat_po26040001',
    variantId: `var_mst_${sz}`,
    warehouseId: 'wh_dsk',
    orderedQty: i === 6 ? 500 : i === 5 ? 500 : i === 4 ? 500 : 300,
    receivedQty: i === 6 ? 500 : i === 5 ? 500 : i === 4 ? 500 : 300,
    baseUnitPriceOriginal: 53,
    originalCurrency: 'CNY' as const,
    appliedRate: 573,
  })),
];

// EXACT Sheet 2 Batch Cost Breakdown (NO FX Gain/Loss — direct MMK costs only!)
const batchCosts: BatchCost[] = [
  // 1st Batch = 33,004,257 MMK -> 33,004.26 exact / 33,100 round-up-100
  { id: 'bc_1_1', batchId: 'bat_1', costGroup: 'deposit_30', label: '30% Deposit Shoes', paidDate: '2024-01-12', originalCurrency: 'MMK', originalAmount: 7962450, fxRateUsed: 1, amountMmk: 7962450, note: '1st Batch 30%' },
  { id: 'bc_1_2', batchId: 'bat_1', costGroup: 'balance_70', label: '70% Balance Shoes', paidDate: '2024-03-23', originalCurrency: 'MMK', originalAmount: 19218825, fxRateUsed: 1, amountMmk: 19218825, note: 'Rate 503.77' },
  { id: 'bc_1_3', batchId: 'bat_1', costGroup: 'china_delivery', label: 'China Delivery (2,500 RMB)', paidDate: '2024-03-23', originalCurrency: 'CNY', originalAmount: 2500, fxRateUsed: 503.77, amountMmk: 1259425, note: 'Cargo fee' },
  { id: 'bc_1_4', batchId: 'bat_1', costGroup: 'border_to_mdy', label: 'Muse/Ruili to MDY', paidDate: '2024-03-31', originalCurrency: 'MMK', originalAmount: 4118557, fxRateUsed: 1, amountMmk: 4118557, note: 'Border shipping' },
  { id: 'bc_1_5', batchId: 'bat_1', costGroup: 'mdy_to_ygn', label: 'MDY to YGN Cargo', paidDate: '2024-04-30', originalCurrency: 'MMK', originalAmount: 315000, fxRateUsed: 1, amountMmk: 315000, note: '' },
  { id: 'bc_1_6', batchId: 'bat_1', costGroup: 'to_warehouse', label: 'YGN to Warehouse + Workers', paidDate: '2024-04-30', originalCurrency: 'MMK', originalAmount: 130000, fxRateUsed: 1, amountMmk: 130000, note: '' },

  // 2nd Batch = 37,143,466 MMK -> 37,143.47 exact / 37,200 round-up-100
  { id: 'bc_2_1', batchId: 'bat_2', costGroup: 'deposit_30', label: '30% Deposit Shoes', paidDate: '2024-03-23', originalCurrency: 'MMK', originalAmount: 8236639.5, fxRateUsed: 1, amountMmk: 8236639.5, note: '' },
  { id: 'bc_2_2', batchId: 'bat_2', costGroup: 'balance_70', label: '70% Balance Shoes', paidDate: '2024-05-24', originalCurrency: 'MMK', originalAmount: 21925186.5, fxRateUsed: 1, amountMmk: 21925186.5, note: 'Rate 574.71' },
  { id: 'bc_2_3', batchId: 'bat_2', costGroup: 'china_delivery', label: 'China Delivery', paidDate: '2024-05-27', originalCurrency: 'MMK', originalAmount: 1730875, fxRateUsed: 1, amountMmk: 1730875, note: 'Includes 500 RMB extra' },
  { id: 'bc_2_4', batchId: 'bat_2', costGroup: 'border_to_mdy', label: 'Ruili to MDY (7,905 RMB)', paidDate: '2024-06-05', originalCurrency: 'CNY', originalAmount: 7905, fxRateUsed: 613, amountMmk: 4845765, note: 'Rate 613' },
  { id: 'bc_2_5', batchId: 'bat_2', costGroup: 'mdy_to_ygn', label: 'MDY to YGN Cargo', paidDate: '2024-06-24', originalCurrency: 'MMK', originalAmount: 300000, fxRateUsed: 1, amountMmk: 300000, note: '' },
  { id: 'bc_2_6', batchId: 'bat_2', costGroup: 'to_warehouse', label: 'To Warehouse + Workers', paidDate: '2024-06-24', originalCurrency: 'MMK', originalAmount: 105000, fxRateUsed: 1, amountMmk: 105000, note: '' },

  // 3rd Batch = 40,826,534 MMK -> 40,826.53 exact / 40,900 round-up-100
  { id: 'bc_3_1', batchId: 'bat_3', costGroup: 'deposit_30', label: '30% Deposit', paidDate: '2024-06-05', originalCurrency: 'MMK', originalAmount: 9396508, fxRateUsed: 1, amountMmk: 9396508, note: '' },
  { id: 'bc_3_2', batchId: 'bat_3', costGroup: 'balance_70', label: '70% Balance', paidDate: '2024-07-01', originalCurrency: 'MMK', originalAmount: 23576176, fxRateUsed: 1, amountMmk: 23576176, note: '' },
  { id: 'bc_3_3', batchId: 'bat_3', costGroup: 'china_delivery', label: 'China Delivery (3,000 RMB)', paidDate: '2024-07-01', originalCurrency: 'CNY', originalAmount: 3000, fxRateUsed: 623.04, amountMmk: 1869120, note: '' },
  { id: 'bc_3_4', batchId: 'bat_3', costGroup: 'border_to_mdy', label: 'Muse to MDY', paidDate: '2024-07-18', originalCurrency: 'MMK', originalAmount: 5264730, fxRateUsed: 1, amountMmk: 5264730, note: 'Rate 666' },
  { id: 'bc_3_5', batchId: 'bat_3', costGroup: 'mdy_to_ygn', label: 'MDY to YGN', paidDate: '2024-08-27', originalCurrency: 'MMK', originalAmount: 600000, fxRateUsed: 1, amountMmk: 600000, note: '' },
  { id: 'bc_3_6', batchId: 'bat_3', costGroup: 'to_warehouse', label: 'To Warehouse', paidDate: '2024-08-27', originalCurrency: 'MMK', originalAmount: 120000, fxRateUsed: 1, amountMmk: 120000, note: '' },

  // 4th Batch = 48,090,438 MMK -> 48,090.44 exact / 48,100 round-up-100
  { id: 'bc_4_1', batchId: 'bat_4', costGroup: 'deposit_30', label: '30% Deposit', paidDate: '2024-07-11', originalCurrency: 'MMK', originalAmount: 11856744, fxRateUsed: 1, amountMmk: 11856744, note: '' },
  { id: 'bc_4_2', batchId: 'bat_4', costGroup: 'balance_70', label: '70% Balance', paidDate: '2024-08-03', originalCurrency: 'MMK', originalAmount: 27665736, fxRateUsed: 1, amountMmk: 27665736, note: '' },
  { id: 'bc_4_3', batchId: 'bat_4', costGroup: 'china_delivery', label: 'China Delivery (3,000 RMB)', paidDate: '2024-09-06', originalCurrency: 'CNY', originalAmount: 3000, fxRateUsed: 757.57, amountMmk: 2272710, note: '' },
  { id: 'bc_4_4', batchId: 'bat_4', costGroup: 'border_to_mdy', label: 'Ruili to MDY', paidDate: '2024-09-17', originalCurrency: 'MMK', originalAmount: 5365248, fxRateUsed: 1, amountMmk: 5365248, note: 'Rate 709' },
  { id: 'bc_4_5', batchId: 'bat_4', costGroup: 'mdy_to_ygn', label: 'MDY to YGN', paidDate: '2024-12-05', originalCurrency: 'MMK', originalAmount: 850000, fxRateUsed: 1, amountMmk: 850000, note: '' },
  { id: 'bc_4_6', batchId: 'bat_4', costGroup: 'to_warehouse', label: 'YGN to Warehouse + Workers', paidDate: '2024-11-28', originalCurrency: 'MMK', originalAmount: 80000, fxRateUsed: 1, amountMmk: 80000, note: '' },

  // 5th Batch (1,500 pcs) = 64,352,722 MMK -> 42,901.81 exact / 43,000 round-up-100
  { id: 'bc_5_1', batchId: 'bat_5', costGroup: 'deposit_30', label: '30% Deposit (24,525 RMB)', paidDate: '2024-11-19', originalCurrency: 'CNY', originalAmount: 24525, fxRateUsed: 621.12, amountMmk: 15233000, note: '' },
  { id: 'bc_5_2', batchId: 'bat_5', costGroup: 'balance_70', label: '70% Balance (57,225 RMB)', paidDate: '2025-01-09', originalCurrency: 'MMK', originalAmount: 35186357, fxRateUsed: 1, amountMmk: 35186357, note: 'Dec + Jan payments' },
  { id: 'bc_5_3', batchId: 'bat_5', costGroup: 'china_delivery', label: 'China Delivery to GZ (3,700 RMB)', paidDate: '2025-01-09', originalCurrency: 'CNY', originalAmount: 3700, fxRateUsed: 625, amountMmk: 2312500, note: '' },
  { id: 'bc_5_4', batchId: 'bat_5', costGroup: 'border_to_mdy', label: 'GZ to YGN (18,356 RMB)', paidDate: '2025-02-07', originalCurrency: 'CNY', originalAmount: 18356, fxRateUsed: 617.28, amountMmk: 11330865, note: 'Direct GZ to YGN' },
  { id: 'bc_5_5', batchId: 'bat_5', costGroup: 'to_warehouse', label: 'YGN to Warehouse + Workers', paidDate: '2025-06-17', originalCurrency: 'MMK', originalAmount: 290000, fxRateUsed: 1, amountMmk: 290000, note: '42 + 108 boxes' },

  // 6th Batch (1,000 pcs) = 55,128,209 MMK -> 55,128.21 exact / 55,200 round-up-100
  { id: 'bc_6_1', batchId: 'bat_6', costGroup: 'deposit_30', label: '30% Deposit', paidDate: '2025-04-04', originalCurrency: 'MMK', originalAmount: 9761195, fxRateUsed: 1, amountMmk: 9761195, note: 'Rate 597' },
  { id: 'bc_6_2', batchId: 'bat_6', costGroup: 'balance_70', label: '70% Balance', paidDate: '2025-04-09', originalCurrency: 'MMK', originalAmount: 22828112, fxRateUsed: 1, amountMmk: 22828112, note: 'Rate 600.6' },
  { id: 'bc_6_3', batchId: 'bat_6', costGroup: 'china_delivery', label: 'China Delivery (3,000 RMB)', paidDate: '2025-04-09', originalCurrency: 'CNY', originalAmount: 3000, fxRateUsed: 600.6, amountMmk: 1801802, note: '' },
  { id: 'bc_6_4', batchId: 'bat_6', costGroup: 'border_to_mdy', label: 'Muse to MDY (31,834 RMB)', paidDate: '2026-02-12', originalCurrency: 'CNY', originalAmount: 31834, fxRateUsed: 583.09, amountMmk: 18562100, note: '' },
  { id: 'bc_6_5', batchId: 'bat_6', costGroup: 'mdy_to_ygn', label: 'MDY to YGN (100 boxes)', paidDate: '2026-03-09', originalCurrency: 'MMK', originalAmount: 1550000, fxRateUsed: 1, amountMmk: 1550000, note: 'MDY gate + MDY-YGN' },
  { id: 'bc_6_6', batchId: 'bat_6', costGroup: 'to_warehouse', label: 'Gate to Warehouse + Workers', paidDate: '2026-03-08', originalCurrency: 'MMK', originalAmount: 625000, fxRateUsed: 1, amountMmk: 625000, note: '' },

  // 7th Batch (1,500 pcs) = 87,043,029 MMK -> 58,028.69 exact / 58,100 round-up-100
  { id: 'bc_7_1', batchId: 'bat_7', costGroup: 'deposit_30', label: '30% Deposit (30,000 RMB)', paidDate: '2025-06-23', originalCurrency: 'CNY', originalAmount: 30000, fxRateUsed: 636.94, amountMmk: 19108300, note: '' },
  { id: 'bc_7_2', batchId: 'bat_7', costGroup: 'balance_70', label: '70% Balance Part 1 & 2', paidDate: '2025-08-04', originalCurrency: 'MMK', originalAmount: 32407529, fxRateUsed: 1, amountMmk: 32407529, note: 'June + Aug payments' },
  { id: 'bc_7_3', batchId: 'bat_7', costGroup: 'china_delivery', label: 'China Delivery (4,500 RMB)', paidDate: '2025-08-04', originalCurrency: 'CNY', originalAmount: 4500, fxRateUsed: 614.26, amountMmk: 2764170, note: '' },
  { id: 'bc_7_4', batchId: 'bat_7', costGroup: 'border_to_mdy', label: 'Ruili to MDY (KD Mandalay)', paidDate: '2026-10-03', originalCurrency: 'MMK', originalAmount: 30303030, fxRateUsed: 1, amountMmk: 30303030, note: '' },
  { id: 'bc_7_5', batchId: 'bat_7', costGroup: 'mdy_to_ygn', label: 'MDY to YGN (KD Mandalay)', paidDate: '2026-10-10', originalCurrency: 'MMK', originalAmount: 2460000, fxRateUsed: 1, amountMmk: 2460000, note: '' },

  // 8th Batch (1,500 pcs) = 109,352,304 MMK -> 72,901.54 exact / 73,000 round-up-100
  { id: 'bc_8_1', batchId: 'bat_8', costGroup: 'deposit_30', label: '30% Deposit (25,000 RMB)', paidDate: '2026-03-16', originalCurrency: 'CNY', originalAmount: 25000, fxRateUsed: 607.41, amountMmk: 15185197, note: '' },
  { id: 'bc_8_2', batchId: 'bat_8', costGroup: 'balance_70', label: '70% Balance (56,750 RMB)', paidDate: '2026-06-02', originalCurrency: 'CNY', originalAmount: 56750, fxRateUsed: 624.35, amountMmk: 35432127, note: '' },
  { id: 'bc_8_3', batchId: 'bat_8', costGroup: 'china_delivery', label: 'China Delivery (4,500 RMB)', paidDate: '2026-06-02', originalCurrency: 'CNY', originalAmount: 4500, fxRateUsed: 628.9, amountMmk: 2830050, note: '' },
  { id: 'bc_8_4', batchId: 'bat_8', costGroup: 'border_to_mdy', label: 'GZ to Myawaddy Cargo', paidDate: '2026-08-27', originalCurrency: 'MMK', originalAmount: 13779930, fxRateUsed: 1, amountMmk: 13779930, note: '' },
  { id: 'bc_8_5', batchId: 'bat_8', costGroup: 'mdy_to_ygn', label: 'Myawaddy to Yangon (Part 1+2)', paidDate: '2026-10-11', originalCurrency: 'MMK', originalAmount: 40625000, fxRateUsed: 1, amountMmk: 40625000, note: '20,000,000 + 20,625,000 (Ko Sai/Ko Aung)' },
  { id: 'bc_8_6', batchId: 'bat_8', costGroup: 'to_warehouse', label: 'Ko Aung Agent / Warehouse Fee', paidDate: '2026-10-11', originalCurrency: 'MMK', originalAmount: 1500000, fxRateUsed: 1, amountMmk: 1500000, note: '' },

  // Odoo PO26040001 / Batch - 36 (3,000 pairs) = 175,581,399.40 -> 58,527.13 exact!
  { id: 'bc_mst_1', batchId: 'bat_po26040001', costGroup: 'purchase_full', label: 'PO26040001 Base Purchase (3,000 × 53 CNY)', paidDate: '2026-04-01', originalCurrency: 'CNY', originalAmount: 159000, fxRateUsed: 573, amountMmk: 91107000, note: '30,369 MMK/pair base' },
  { id: 'bc_mst_2', batchId: 'bat_po26040001', costGroup: 'border_to_mdy', label: 'LC/2026/0007 Landed Costs (Freight & Fees)', paidDate: '2026-05-15', originalCurrency: 'MMK', originalAmount: 84474399.4, fxRateUsed: 1, amountMmk: 84474399.4, note: 'Odoo Batch-36 Snapshot' },
];

// EXACT Current Stock Balances matching Excel Top-Left Table (Dagon Sait Kan = 1,190, Ahlone = 334, Total = 1,524)
const dskStock: Record<string, number> = {
  36: 80,
  37: 80,
  38: 70,
  39: 120,
  40: 250,
  41: 220,
  42: 300,
  43: 20,
  44: 50,
  45: 0,
};
const ahloneStock: Record<string, number> = {
  36: 59,
  37: 51,
  38: 10,
  39: 89,
  40: 74,
  41: 12,
  42: 10,
  43: 13,
  44: 15,
  45: 1,
};

const stockBalances: StockBalance[] = [
  ...VANGUARD_SIZES.filter((sz) => dskStock[sz] > 0).map((sz) => ({
    id: `sb_dsk_bat8_${sz}`,
    variantId: `var_vgd_${sz}`,
    batchId: 'bat_8',
    warehouseId: 'wh_dsk',
    qtyOnHand: dskStock[sz],
  })),
  ...VANGUARD_SIZES.filter((sz) => ahloneStock[sz] > 0).map((sz) => ({
    id: `sb_ahl_bat8_${sz}`,
    variantId: `var_vgd_${sz}`,
    batchId: sz === '36' || sz === '37' ? 'bat_7' : 'bat_8',
    warehouseId: 'wh_ahlone',
    qtyOnHand: ahloneStock[sz],
  })),
];

// Representative Real Sales from Excel (7th Batch full actual invoices + 6th & 5th highlights)
function buildSale(
  id: string,
  invoiceNo: string,
  saleDate: string,
  customerId: string | undefined,
  customerName: string,
  batchId: string,
  unitCost: number,
  sellPrice: number,
  sizeQtys: Record<string, number>,
  opts?: {
    docType?: Sale['docType'];
    cashbackMmk?: number;
    paidMmk?: number;
    creditDueDate?: string;
    notes?: string;
    warehouseId?: string;
  }
): Sale {
  const docType = opts?.docType || 'sale';
  const effectivePrice = docType === 'sample' || docType === 'gift' ? 0 : sellPrice;
  const items = Object.entries(sizeQtys)
    .filter(([, q]) => q > 0)
    .map(([sz, qty]) => {
      const lineTotal = qty * effectivePrice;
      const lineCost = qty * unitCost;
      return {
        id: `si_${id}_${sz}`,
        saleId: id,
        variantId: `var_vgd_${sz}`,
        batchId,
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
  const cashbackMmk = opts?.cashbackMmk || 0;
  const grossProfitMmk = totalSaleMmk - totalCostMmk - cashbackMmk;
  const paidMmk = opts?.paidMmk !== undefined ? opts.paidMmk : totalSaleMmk;
  const unpaidMmk = Math.max(0, totalSaleMmk - paidMmk);

  return {
    id,
    invoiceNo,
    docType,
    status: 'completed',
    saleDate,
    customerId,
    customerName,
    warehouseId: opts?.warehouseId || 'wh_dsk',
    batchId,
    totalQty,
    unitSellPriceMmk: effectivePrice,
    totalSaleMmk,
    totalCostMmk,
    cashbackMmk,
    grossProfitMmk,
    paidMmk,
    unpaidMmk,
    creditDueDate: opts?.creditDueDate,
    notes: opts?.notes || '',
    createdBy: 'Owner',
    items,
  };
}

const sales: Sale[] = [
  // 7th Batch — ALL 8 real Excel sales (Oct–Dec 2026) @ 58,100 unit cost!
  buildSale('sal_442008', '442008', '2026-12-02', 'cus_maxenergy', 'Max Energy', 'bat_7', 58100, 105000, { 38: 110, 41: 190, 42: 132, 43: 135, 45: 33 }, { paidMmk: 0, creditDueDate: '2026-12-09', notes: '1 Week Credit (600 pairs)' }),
  buildSale('sal_442010', '442010', '2026-11-28', 'cus_nisshin', 'Nisshin Myanmar', 'bat_7', 58100, 155000, { 41: 2, 42: 3 }, { notes: '7th Batch' }),
  buildSale('sal_442009', '442009', '2026-11-26', 'cus_governors', 'Governors Residence (Aweimetta Hotel)', 'bat_7', 58100, 150000, { 39: 1, 40: 1, 41: 1, 42: 3 }, { notes: '7th Batch' }),
  buildSale('sal_442007', '442007', '2026-11-10', 'cus_spmm', 'SPMM', 'bat_7', 58100, 148000, { 40: 1, 43: 1 }, { notes: '7th Batch' }),
  buildSale('sal_442006', '442006', '2026-10-21', 'cus_fb', 'Facebook / Retail Walk-in', 'bat_7', 58100, 165000, { 36: 1, 37: 1, 43: 1, 45: 1 }, { warehouseId: 'wh_ahlone', notes: 'Retail Facebook orders' }),
  buildSale('sal_442005', '442005', '2026-10-20', 'cus_kozaw', 'Ko Zaw (Potato Shop)', 'bat_7', 58100, 95000, { 42: 30 }, { notes: '7th Batch' }),
  buildSale('sal_442004', '442004', '2026-10-17', 'cus_mamoe', 'MA MOE (Sein Shoe Shops)', 'bat_7', 58100, 96000, { 37: 10, 40: 20, 41: 20, 42: 50 }, { notes: '7th Batch' }),
  buildSale('sal_442003', '442003', '2026-10-14', 'cus_maxenergy', 'Max Energy', 'bat_7', 58100, 86000, { 36: 40, 37: 58, 38: 61, 39: 71, 40: 134, 41: 63, 42: 170, 43: 70, 44: 45, 45: 15 }, { notes: '7th Batch Bulk Sale (727 pairs)' }),

  // 6th Batch real Excel sales highlights @ 55,200 unit cost
  buildSale('sal_442002', '442002', '2026-05-10', 'cus_maxenergy', 'Max Energy', 'bat_6', 55200, 86000, { 36: 60, 37: 49, 38: 40, 39: 39, 40: 58, 41: 57 }, { notes: '6th Batch' }),
  buildSale('sal_441997', '441997', '2026-05-21', 'cus_mamoe', 'MA MOE (Sein Shoe Shops)', 'bat_6', 55200, 83000, { 36: 20, 37: 20, 38: 30, 39: 30, 40: 10, 41: 30 }, { notes: '6th Batch' }),
  buildSale('sal_441996', '441996', '2026-05-21', 'cus_kozaw', 'Ko Zaw (Potato Shop)', 'bat_6', 55200, 85000, { 36: 10, 37: 20, 38: 20, 39: 20, 40: 20, 41: 10 }, { notes: '6th Batch' }),
  buildSale('sal_441895', '441895', '2026-03-14', 'cus_mamoe', 'MA MOE (Sein Shoe Shops)', 'bat_6', 55200, 83000, { 39: 18, 40: 96, 41: 88, 42: 59, 43: 48, 44: 38, 45: 19 }, { notes: '6th Batch' }),

  // 5th Batch real highlight (Max Energy 605 pcs with Cashback 3,000/pc) @ 43,000 unit cost
  buildSale('sal_441858', '441858', '2025-06-19', 'cus_maxenergy', 'Max Energy', 'bat_5', 43000, 76000, { 36: 77, 37: 81, 38: 97, 39: 40, 40: 50, 41: 69, 42: 92, 43: 49, 44: 32, 45: 18 }, { cashbackMmk: 1815000, notes: '5th Batch — Cashback 3,000 Ks/pair' }),
  buildSale('sal_441859', '441859', '2025-06-25', 'cus_mamoe', 'MA MOE (Sein Shoe Shops)', 'bat_5', 43000, 71000, { 40: 80, 41: 50, 45: 10 }, { notes: '5th Batch' }),

  // Sample / Gift example from Excel 3rd Batch
  buildSale('sal_sample_01', 'SAMPLE-01', '2024-11-26', 'cus_maxenergy', 'Max Energy (Sample)', 'bat_3', 40900, 0, { 42: 1 }, { docType: 'sample', notes: 'Sample 1 pair (Free)' }),
];

const stockMovements: StockMovement[] = [
  {
    id: 'mv_1',
    moveDate: '2026-10-11',
    moveType: 'in',
    variantId: 'var_vgd_42',
    batchId: 'bat_8',
    toWarehouseId: 'wh_dsk',
    qty: 400,
    refNo: 'VGD-B08',
    note: '8th Batch Arrived (GZ > Myawaddy > Yangon)',
    createdBy: 'Ko Kyaw Ko (Warehouse)',
  },
  {
    id: 'mv_2',
    moveDate: '2026-10-14',
    moveType: 'sale_out',
    variantId: 'var_vgd_42',
    batchId: 'bat_7',
    fromWarehouseId: 'wh_dsk',
    qty: 170,
    refNo: '442003',
    note: 'Max Energy 727 pcs order (Size 42 portion)',
    createdBy: 'Owner',
  },
  {
    id: 'mv_3',
    moveDate: '2026-11-28',
    moveType: 'transfer',
    variantId: 'var_vgd_39',
    batchId: 'bat_8',
    fromWarehouseId: 'wh_dsk',
    toWarehouseId: 'wh_ahlone',
    qty: 20,
    refNo: 'TRF-2611',
    note: 'Dagon Sait Kan > Ahlone Cargo (80,000 Ks)',
    createdBy: 'Ko Kyaw Ko (Warehouse)',
  },
  {
    id: 'mv_4',
    moveDate: '2026-10-15',
    moveType: 'lost',
    variantId: 'var_vgd_41',
    batchId: 'bat_7',
    fromWarehouseId: 'wh_dsk',
    qty: 1,
    refNo: 'LOST-B07',
    note: 'Excel 7th Batch LOST column (Size 41: 1 pair, Size 42: 1 pair)',
    createdBy: 'Ko Kyaw Ko (Warehouse)',
  },
];

// Odoo W02 B2B RFQ & Site Installation Projects
const rfqProjects: RfqProject[] = [
  {
    id: 'rfq_npt',
    rfqRef: 'UNDP-NPT-2026',
    quoteNo: 'QO26110100',
    customerId: 'cus_undp',
    customerName: 'UNDP Myanmar (Nay Pyi Taw)',
    revisionNo: 2,
    deadline: '2026-12-10',
    deliverySite: 'Nay Pyi Taw (AED -> Yangon)',
    scopeSummary:
      'Standalone Solar Lamps + Site Installation, Boom Gate Replacement, Trolley Extinguisher (Mandatory), Fully Automatic AED (Yangon Delivery)',
    annexReady: true,
    datasheetReady: true,
    warrantyTerms: '1 Year Equipment & Installation Warranty',
    installationStatus: 'submitted',
    estimatedAmountMmk: 28500000,
    notes: 'Trolley extinguisher marked mandatory as final instruction',
  },
  {
    id: 'rfq_ygn',
    rfqRef: 'UNDP-DSS-YGN-2026',
    quoteNo: 'QO26110101',
    customerId: 'cus_undp',
    customerName: 'UNDP Myanmar (Yangon)',
    revisionNo: 1,
    deadline: '2026-12-15',
    deliverySite: 'Yangon Office',
    scopeSummary: 'Safety Equipment Supply Package (Lead time 7–10 days, Annex 4 compliance)',
    annexReady: false,
    datasheetReady: true,
    warrantyTerms: '12 Months Standard Warranty',
    installationStatus: 'quoting',
    estimatedAmountMmk: 14200000,
    notes: 'Annex 4 compliance doc & lead-time confirmation pending',
  },
];

// Authentic Cash Book Transactions from Excel Sheet 2
// Summary historical balance entry + recent Oct–Nov 2026 exact rows so Total Available Balance = 28,644,829.71 MMK!
const recentCashTxs: CashTransaction[] = [
  { id: 'tx_r24', txDate: '2026-11-29', direction: 'out', category: 'shipping_cost', amountMmk: 80000, note: 'Dagon Sait Kan > Ahlone Cargo', createdBy: 'Owner' },
  { id: 'tx_r23', txDate: '2026-11-28', direction: 'in', category: 'sale_payment', amountMmk: 775000, linkedSaleId: 'sal_442010', note: 'Nisshin Myanmar 5 Pcs (442010)', createdBy: 'Owner' },
  { id: 'tx_r22', txDate: '2026-11-26', direction: 'in', category: 'sale_payment', amountMmk: 900000, linkedSaleId: 'sal_442009', note: 'Governors Residence 6 Pcs (442009)', createdBy: 'Owner' },
  { id: 'tx_r21', txDate: '2026-11-24', direction: 'out', category: 'salary_rent', amountMmk: 500000, note: 'Ma Gyi Moe + Pho Friday (Yearly Bonus)', createdBy: 'Owner' },
  { id: 'tx_r20', txDate: '2026-11-15', direction: 'in', category: 'sale_payment', amountMmk: 165000, linkedSaleId: 'sal_442006', note: 'FB Sold (Khant Min Htet) Size 43', createdBy: 'Owner' },
  { id: 'tx_r19', txDate: '2026-11-10', direction: 'out', category: 'packaging_office', amountMmk: 1537500, note: 'Shoes Box', createdBy: 'Owner' },
  { id: 'tx_r18', txDate: '2026-11-10', direction: 'in', category: 'sale_payment', amountMmk: 296000, linkedSaleId: 'sal_442007', note: 'SPMM 2 PCS (442007)', createdBy: 'Owner' },
  { id: 'tx_r17', txDate: '2026-11-10', direction: 'in', category: 'sale_payment', amountMmk: 330000, linkedSaleId: 'sal_442006', note: 'FB Sold (O M Kyaw + Lin Kay Zin) 2 Pcs', createdBy: 'Owner' },
  { id: 'tx_r16', txDate: '2026-10-26', direction: 'out', category: 'marketing_fb', amountMmk: 118400, note: 'Facebook Boost SGD 32 (Rate 3700)', createdBy: 'Owner' },
  { id: 'tx_r15', txDate: '2026-10-24', direction: 'in', category: 'sale_payment', amountMmk: 2850000, linkedSaleId: 'sal_442005', note: 'Ko Zaw 30 Pcs (442005)', createdBy: 'Owner' },
  { id: 'tx_r14', txDate: '2026-10-24', direction: 'in', category: 'sale_payment', amountMmk: 165000, linkedSaleId: 'sal_442006', note: "FB sold (Ko Ye' Yint) Size 45", createdBy: 'Owner' },
  { id: 'tx_r13', txDate: '2026-10-24', direction: 'out', category: 'other', amountMmk: 100000, note: 'Sein (Ma Moe) Grandson Birthday Gift', createdBy: 'Owner' },
  { id: 'tx_r12', txDate: '2026-10-23', direction: 'out', category: 'packaging_office', amountMmk: 500000, note: 'Shoes Box Deposit', createdBy: 'Owner' },
  { id: 'tx_r11', txDate: '2026-10-20', direction: 'in', category: 'capital_transfer', amountMmk: 4900000, note: 'Phone Thiha Return (1,900,000) + For Operation (3,000,000)', createdBy: 'Owner' },
  { id: 'tx_r10', txDate: '2026-10-19', direction: 'in', category: 'sale_payment', amountMmk: 9600000, linkedSaleId: 'sal_442004', note: 'Ma Moe 100 Pcs (442004)', createdBy: 'Owner' },
  { id: 'tx_r09', txDate: '2026-10-17', direction: 'out', category: 'car_gas_worker', amountMmk: 60000, note: 'Ma Moe (Car Rental and Worker)', createdBy: 'Owner' },
  { id: 'tx_r08', txDate: '2026-10-14', direction: 'out', category: 'car_gas_worker', amountMmk: 408500, note: 'Car Rental + Workers + Gas + Meals (Max Energy delivery)', createdBy: 'Owner' },
  { id: 'tx_r07', txDate: '2026-10-14', direction: 'out', category: 'capital_transfer', amountMmk: 50303030, note: 'Vanguard > S4D Transfer Back', createdBy: 'Owner' },
  { id: 'tx_r06', txDate: '2026-10-14', direction: 'in', category: 'sale_payment', amountMmk: 62522000, linkedSaleId: 'sal_442003', note: 'Max Energy 727 PCS (442003)', createdBy: 'Owner' },
  { id: 'tx_r05', txDate: '2026-10-12', direction: 'out', category: 'marketing_fb', amountMmk: 112000, note: 'Facebook Boost SGD 32 (Rate 3500)', createdBy: 'Owner' },
  { id: 'tx_r04', txDate: '2026-10-11', direction: 'out', category: 'shipping_cost', amountMmk: 22125000, linkedBatchId: 'bat_8', note: '8th Batch Myawaddy > YGN Part 2 (20.625M) + Ko Aung Fee (1.5M)', createdBy: 'Owner' },
  { id: 'tx_r03', txDate: '2026-10-11', direction: 'out', category: 'car_gas_worker', amountMmk: 350700, note: 'Car Gas + Workers (Ko Sai, Ko Soe Min Aung) + Refreshments', createdBy: 'Owner' },
  { id: 'tx_r02', txDate: '2026-10-10', direction: 'out', category: 'shipping_cost', amountMmk: 2460000, linkedBatchId: 'bat_7', note: '7th Batch (MDY > YGN) KD Mandalay', createdBy: 'Owner' },
  { id: 'tx_r01', txDate: '2026-10-03', direction: 'out', category: 'shipping_cost', amountMmk: 30303030, linkedBatchId: 'bat_7', note: '7th Batch (Ruili > MDY) KD Mandalay', createdBy: 'Owner' },
  { id: 'tx_r00', txDate: '2026-10-03', direction: 'in', category: 'capital_transfer', amountMmk: 30303030, note: 'S4D > Vanguard Temporary Transfer', createdBy: 'Owner' },
];

// Reconcile historical Excel Totals (Total In: 657,471,959 | Total Out: 628,827,129.29 | Available: 28,644,829.71)
const recentInSum = recentCashTxs
  .filter((t) => t.direction === 'in')
  .reduce((s, t) => s + t.amountMmk, 0);
const recentOutSum = recentCashTxs
  .filter((t) => t.direction === 'out')
  .reduce((s, t) => s + t.amountMmk, 0);

const cashTransactions: CashTransaction[] = [
  ...recentCashTxs,
  {
    id: 'tx_hist_in',
    txDate: '2026-10-02',
    direction: 'in',
    category: 'sale_payment',
    amountMmk: Math.round((657471959 - recentInSum) * 100) / 100,
    note: 'ယခင် ငွေအဝင်စုစုပေါင်း (Jan 2024 – Oct 2, 2026 Excel Carry Forward)',
    extraRef: 'Excel Sheet 2',
    createdBy: 'Owner',
  },
  {
    id: 'tx_hist_out',
    txDate: '2026-10-02',
    direction: 'out',
    category: 'purchase_payment',
    amountMmk: Math.round((628827129.29 - recentOutSum) * 100) / 100,
    note: 'ယခင် ငွေအထွက်စုစုပေါင်း (Jan 2024 – Oct 2, 2026 Excel Carry Forward)',
    extraRef: 'Excel Sheet 2',
    createdBy: 'Owner',
  },
];

export function createExcelStagingState(): AppStateData {
  return {
    settings: {
      id: 'default',
      companyName: 'MYSafety / Vanguard Safety Shoes',
      language: 'my',
      costRoundingMode: 'round_up_100',
      defaultCurrency: 'MMK',
      lowStockThreshold: 15,
      isStaging: true,
      supabaseUrl: DEFAULT_SUPABASE_URL,
      supabaseAnonKey: DEFAULT_SUPABASE_KEY,
    },
    staffUsers,
    warehouses,
    contacts,
    products,
    variants,
    batches,
    batchItems,
    batchCosts,
    stockBalances,
    stockMovements,
    sales,
    rfqProjects,
    cashTransactions,
  };
}
