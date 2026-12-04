/**
 * VANGUARD SAFETY SHOES — 2-Way Google Sheets Sync Bridge (Apps Script)
 * ---------------------------------------------------------------------
 * Setup (2 minutes, one-time):
 *   1. Open your Google Sheet: "Vanguard Safety Shoes - Master System"
 *   2. Click menu: Extensions -> Apps Script
 *   3. Delete any sample code in Code.gs and paste this entire file.
 *   4. Change DEFAULT_SYNC_KEY below to your own private PIN/passcode
 *      (or set Script Property "SYNC_KEY" from the "Vanguard Sync" menu).
 *   5. Click Deploy -> New deployment -> Select type: Web app
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   6. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *      and paste both URL & PIN into Vanguard App -> Settings -> Google Sheets Sync.
 */

var DEFAULT_SYNC_KEY = 'CHANGE_ME_TO_YOUR_SECRET_PIN';
var TIMEZONE = 'Asia/Yangon';

// Custom menu inside Google Sheet so owner can set PIN easily
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Vanguard Sync')
    .addItem('Set Secret Sync PIN', 'promptSetSyncKey')
    .addItem('Check Sync Status', 'showSyncStatus')
    .addToUi();
}

function promptSetSyncKey() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt(
    'Vanguard 2-Way Sync PIN',
    'Enter a secret PIN / passcode to protect sync between your Vanguard App and this Google Sheet:',
    ui.ButtonSet.OK_CANCEL
  );
  if (res.getSelectedButton() === ui.Button.OK) {
    var val = String(res.getResponseText() || '').trim();
    if (val.length < 4) {
      ui.alert('PIN must be at least 4 characters.');
      return;
    }
    PropertiesService.getScriptProperties().setProperty('SYNC_KEY', val);
    ui.alert('Saved! Now enter the same PIN in Vanguard App -> Settings -> Google Sheets Sync.');
  }
}

function showSyncStatus() {
  var ui = SpreadsheetApp.getUi();
  var key = getConfiguredKey_();
  var ready = key && key !== 'CHANGE_ME_TO_YOUR_SECRET_PIN';
  ui.alert(
    'Vanguard Sync Status\n\n' +
    'Secret PIN Configured: ' + (ready ? 'YES' : 'NO (please set via menu or DEFAULT_SYNC_KEY)') + '\n' +
    'Spreadsheet: ' + SpreadsheetApp.getActiveSpreadsheet().getName()
  );
}

function getConfiguredKey_() {
  var prop = PropertiesService.getScriptProperties().getProperty('SYNC_KEY');
  if (prop && String(prop).trim()) return String(prop).trim();
  return String(DEFAULT_SYNC_KEY || '').trim();
}

function verifyKey_(provided) {
  var expected = getConfiguredKey_();
  if (!expected || expected === 'CHANGE_ME_TO_YOUR_SECRET_PIN') {
    return { ok: false, error: 'SYNC_KEY is not configured yet in Apps Script.' };
  }
  if (!provided || String(provided).trim() !== expected) {
    return { ok: false, error: 'Invalid Sync PIN.' };
  }
  return { ok: true };
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function fmtDate_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, TIMEZONE, 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function num_(val) {
  if (val === null || val === undefined || val === '') return 0;
  var n = Number(val);
  return isNaN(n) ? 0 : n;
}

function textPhone_(phone) {
  var s = String(phone || '').trim();
  if (!s) return '';
  return s.charAt(0) === '0' ? "'" + s : s;
}

function nowIso_() {
  return new Date().toISOString();
}

// =====================================================================
// GET: ping or pull complete snapshot from Google Sheet -> App
// =====================================================================
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var auth = verifyKey_(params.key);
    if (!auth.ok) return jsonOut_(auth);

    var action = String(params.action || 'pull').toLowerCase();
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      var dash = ss.getSheetByName('Dashboard');
      var batchesSh = ss.getSheetByName('Batches_Landed_Cost');
      var salesSh = ss.getSheetByName('Sales_Log');
      var cashSh = ss.getSheetByName('Cash_Book');
      var cusSh = ss.getSheetByName('Customers');
      return jsonOut_({
        ok: true,
        title: ss.getName(),
        spreadsheetId: ss.getId(),
        updatedAt: nowIso_(),
        roundingMode: dash ? String(dash.getRange('B3').getValue() || 'Round Up 100') : 'Round Up 100',
        lowStockThreshold: dash ? num_(dash.getRange('B4').getValue()) : 15,
        sheetsReady: Boolean(dash && batchesSh && salesSh && cashSh && cusSh),
      });
    }

    if (action === 'pull') {
      return jsonOut_(readSnapshot_(ss));
    }

    return jsonOut_({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// =====================================================================
// POST: write updates from App -> Google Sheet (preserving ALL formulas!)
// =====================================================================
function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return jsonOut_({ ok: false, error: 'Sheet is busy syncing another edit. Please retry.' });
  }
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var auth = verifyKey_(payload.key);
    if (!auth.ok) return jsonOut_(auth);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var action = String(payload.action || '');
    var applied = 0;

    if (action === 'apply_ops' && Array.isArray(payload.ops)) {
      for (var i = 0; i < payload.ops.length; i++) {
        applySingleOp_(ss, payload.ops[i]);
        applied++;
      }
    } else if (action === 'full_push') {
      if (payload.settings) applyUpdateSettings_(ss, payload.settings);
      if (payload.stock) applyUpdateStock_(ss, payload.stock);
      if (Array.isArray(payload.batches)) {
        for (var b = 0; b < payload.batches.length; b++) applyUpsertBatch_(ss, payload.batches[b]);
      }
      if (Array.isArray(payload.customers)) {
        for (var c = 0; c < payload.customers.length; c++) applyUpsertCustomer_(ss, payload.customers[c]);
      }
      if (Array.isArray(payload.sales)) {
        for (var s = 0; s < payload.sales.length; s++) applyUpsertSale_(ss, payload.sales[s]);
      }
      if (Array.isArray(payload.cashbook)) {
        for (var k = 0; k < payload.cashbook.length; k++) applyUpsertCash_(ss, payload.cashbook[k]);
      }
      applied = 1;
    } else {
      applySingleOp_(ss, payload);
      applied = 1;
    }

    SpreadsheetApp.flush();
    return jsonOut_({
      ok: true,
      applied: applied,
      updatedAt: nowIso_(),
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function applySingleOp_(ss, op) {
  if (!op || !op.action) return;
  switch (op.action) {
    case 'update_settings':
      applyUpdateSettings_(ss, op.data || op);
      break;
    case 'update_stock':
      applyUpdateStock_(ss, op.data || op);
      break;
    case 'upsert_batch':
      applyUpsertBatch_(ss, op.data || op);
      break;
    case 'upsert_sale':
      applyUpsertSale_(ss, op.data || op);
      break;
    case 'upsert_cash':
      applyUpsertCash_(ss, op.data || op);
      break;
    case 'upsert_customer':
      applyUpsertCustomer_(ss, op.data || op);
      break;
    default:
      throw new Error('Unsupported op action: ' + op.action);
  }
}

// =====================================================================
// READ SNAPSHOT (Google Sheet -> App)
// =====================================================================
function readSnapshot_(ss) {
  var dash = ss.getSheetByName('Dashboard');
  var stockSh = ss.getSheetByName('Stock_By_Size');
  var batchSh = ss.getSheetByName('Batches_Landed_Cost');
  var saleSh = ss.getSheetByName('Sales_Log');
  var cashSh = ss.getSheetByName('Cash_Book');
  var cusSh = ss.getSheetByName('Customers');

  // 1. Settings
  var roundingText = dash ? String(dash.getRange('B3').getValue() || 'Round Up 100').trim() : 'Round Up 100';
  var lowStock = dash ? num_(dash.getRange('B4').getValue()) : 15;

  // 2. Stock by Size (Rows 2..11 = sizes 36..45)
  var stock = [];
  if (stockSh) {
    var stVals = stockSh.getRange('A2:C11').getValues();
    for (var i = 0; i < stVals.length; i++) {
      var sz = String(stVals[i][0] || '').trim();
      if (!sz || sz === 'TOTAL') continue;
      stock.push({
        size: sz,
        dagon: num_(stVals[i][1]),
        ahlone: num_(stVals[i][2]),
      });
    }
  }

  // 3. Batches_Landed_Cost (Rows 2..21, cols A..AI = 35 cols)
  var batches = [];
  if (batchSh) {
    var bVals = batchSh.getRange(2, 1, 20, 35).getValues();
    for (var b = 0; b < bVals.length; b++) {
      var row = bVals[b];
      var statusStr = String(row[4] || '').trim();
      var totalPairs = num_(row[5]);
      var landedCost = num_(row[15]);
      if (statusStr === 'Planned' && totalPairs === 0 && landedCost === 0) continue;

      var syncId = String(row[34] || '').trim();
      if (!syncId) {
        syncId = 'bat_' + (b + 1);
        batchSh.getRange(b + 2, 35).setValue(syncId);
      }

      var sizes = [];
      for (var szIdx = 0; szIdx < 10; szIdx++) {
        sizes.push(num_(row[18 + szIdx]));
      }

      batches.push({
        id: syncId,
        roundLabel: String(row[0] || '').trim(),
        batchCode: String(row[1] || '').trim(),
        orderDate: fmtDate_(row[2]),
        arrivalDate: fmtDate_(row[3]),
        status: statusStr,
        totalPairs: totalPairs,
        deposit30: num_(row[6]),
        balance70: num_(row[7]),
        chinaDelivery: num_(row[9]),
        borderToMdy: num_(row[10]),
        mdyToYgn: num_(row[11]),
        toWarehouse: num_(row[12]),
        otherExtra: num_(row[13]),
        sizes: sizes,
        soldPlusLost: num_(row[28]),
        operatingExpense: num_(row[31]),
        notes: String(row[33] || '').trim(),
      });
    }
  }

  // 4. Customers (Row 2 down to before TOTAL, cols A..K = 11 cols)
  var customers = [];
  if (cusSh) {
    var cusLast = cusSh.getLastRow();
    if (cusLast >= 2) {
      var cVals = cusSh.getRange(2, 1, cusLast - 1, 11).getValues();
      for (var c = 0; c < cVals.length; c++) {
        var crow = cVals[c];
        var cname = String(crow[0] || '').trim();
        if (!cname || /^TOTAL/i.test(cname)) continue;
        var cid = String(crow[10] || '').trim();
        if (!cid) {
          cid = 'cus_sh_' + (c + 2);
          cusSh.getRange(c + 2, 11).setValue(cid);
        }
        customers.push({
          id: cid,
          name: cname,
          phone: String(crow[1] || '').trim(),
          channel: String(crow[2] || 'Corporate').trim(),
          notes: String(crow[9] || '').trim(),
        });
      }
    }
  }

  // 5. Sales_Log (Row 2..lastRow, cols A..AC = 29 cols)
  var sales = [];
  if (saleSh) {
    var sLast = saleSh.getLastRow();
    if (sLast >= 2) {
      var sVals = saleSh.getRange(2, 1, sLast - 1, 29).getValues();
      for (var s = 0; s < sVals.length; s++) {
        var srow = sVals[s];
        var sBatch = String(srow[2] || '').trim();
        var sCust = String(srow[3] || '').trim();
        var sTotalQty = num_(srow[17]);
        var sTotalSale = num_(srow[19]);
        if (!sBatch && !sCust && sTotalQty === 0 && sTotalSale === 0) continue;

        var sid = String(srow[28] || '').trim();
        if (!sid) {
          sid = 'sale_sh_' + (s + 2);
          saleSh.getRange(s + 2, 29).setValue(sid);
        }

        var sSizes = [];
        for (var k = 0; k < 10; k++) sSizes.push(num_(srow[7 + k]));

        sales.push({
          id: sid,
          date: fmtDate_(srow[0]),
          invoiceNo: String(srow[1] || '').trim(),
          batch: sBatch,
          customerName: sCust,
          phone: String(srow[4] || '').trim(),
          type: String(srow[5] || 'Sale').trim(),
          warehouse: String(srow[6] || 'Dagon Sait Kan').trim(),
          sizes: sSizes,
          totalQty: sTotalQty,
          sellRate: num_(srow[18]),
          totalSale: sTotalSale,
          unitCost: num_(srow[20]),
          totalCost: num_(srow[21]),
          cashback: num_(srow[22]),
          grossProfit: num_(srow[23]),
          paid: num_(srow[24]),
          unpaid: num_(srow[25]),
          paymentStatus: String(srow[26] || '').trim(),
          notes: String(srow[27] || '').trim(),
        });
      }
    }
  }

  // 6. Cash_Book (Row 2..lastRow, cols A..J = 10 cols)
  var cashbook = [];
  if (cashSh) {
    var kLast = cashSh.getLastRow();
    if (kLast >= 2) {
      var kVals = cashSh.getRange(2, 1, kLast - 1, 10).getValues();
      for (var m = 0; m < kVals.length; m++) {
        var krow = kVals[m];
        var kIn = num_(krow[4]);
        var kOut = num_(krow[5]);
        var kDesc = String(krow[3] || '').trim();
        if (kIn === 0 && kOut === 0 && !kDesc) continue;

        var kid = String(krow[9] || '').trim();
        if (!kid) {
          kid = 'cash_sh_' + (m + 2);
          cashSh.getRange(m + 2, 10).setValue(kid);
        }

        cashbook.push({
          id: kid,
          date: fmtDate_(krow[0]),
          direction: kIn > 0 ? 'in' : 'out',
          category: String(krow[2] || 'Other Expense').trim(),
          description: kDesc,
          cashIn: kIn,
          cashOut: kOut,
          ref: String(krow[7] || '').trim(),
          notes: String(krow[8] || '').trim(),
        });
      }
    }
  }

  return {
    ok: true,
    updatedAt: nowIso_(),
    settings: {
      roundingMode: roundingText,
      lowStockThreshold: lowStock || 15,
    },
    stock: stock,
    batches: batches,
    customers: customers,
    sales: sales,
    cashbook: cashbook,
  };
}

// =====================================================================
// WRITE HELPERS (Preserve ALL Google Sheet Formulas!)
// =====================================================================
function applyUpdateSettings_(ss, data) {
  var dash = ss.getSheetByName('Dashboard');
  if (!dash) return;
  if (data.roundingMode) {
    dash.getRange('B3').setValue(data.roundingMode === 'Exact' ? 'Exact' : 'Round Up 100');
  }
  if (data.lowStockThreshold !== undefined && data.lowStockThreshold !== null) {
    dash.getRange('B4').setValue(num_(data.lowStockThreshold));
  }
}

function applyUpdateStock_(ss, data) {
  var sh = ss.getSheetByName('Stock_By_Size');
  if (!sh) return;
  var items = Array.isArray(data) ? data : (data.items || []);
  var map = {};
  for (var i = 0; i < items.length; i++) {
    map[String(items[i].size)] = items[i];
  }
  var sizes = sh.getRange('A2:A11').getValues();
  var out = [];
  var existing = sh.getRange('B2:C11').getValues();
  for (var r = 0; r < sizes.length; r++) {
    var sz = String(sizes[r][0]).trim();
    if (map[sz]) {
      out.push([num_(map[sz].dagon), num_(map[sz].ahlone)]);
    } else {
      out.push([num_(existing[r][0]), num_(existing[r][1])]);
    }
  }
  sh.getRange('B2:C11').setValues(out);
}

function applyUpsertBatch_(ss, b) {
  var sh = ss.getSheetByName('Batches_Landed_Cost');
  if (!sh) return;
  var vals = sh.getRange(2, 1, 20, 35).getValues();
  var targetRow = -1;

  // Match by Sync_ID first, then Round label, then first Planned slot
  for (var i = 0; i < vals.length; i++) {
    if (b.id && String(vals[i][34] || '').trim() === String(b.id).trim()) {
      targetRow = i + 2;
      break;
    }
  }
  if (targetRow === -1 && b.roundLabel) {
    for (var j = 0; j < vals.length; j++) {
      if (String(vals[j][0] || '').trim().toLowerCase() === String(b.roundLabel).trim().toLowerCase()) {
        targetRow = j + 2;
        break;
      }
    }
  }
  if (targetRow === -1) {
    for (var k = 0; k < vals.length; k++) {
      if (String(vals[k][4] || '').trim() === 'Planned' && num_(vals[k][5]) === 0) {
        targetRow = k + 2;
        break;
      }
    }
  }
  if (targetRow === -1) {
    throw new Error('All 20 batch slots in Batches_Landed_Cost are full.');
  }

  var sizes = Array.isArray(b.sizes) && b.sizes.length === 10 ? b.sizes : [0,0,0,0,0,0,0,0,0,0];
  // Write ONLY raw input cells (NEVER overwrite formula cols F, I, O, P, Q, R, AC, AD, AE, AG!)
  sh.getRange(targetRow, 1, 1, 5).setValues([[
    b.roundLabel || vals[targetRow - 2][0],
    b.batchCode || '',
    b.orderDate || '',
    b.arrivalDate || '',
    b.status || 'Ordered'
  ]]);
  sh.getRange(targetRow, 7, 1, 2).setValues([[num_(b.deposit30), num_(b.balance70)]]);
  sh.getRange(targetRow, 10, 1, 5).setValues([[
    num_(b.chinaDelivery),
    num_(b.borderToMdy),
    num_(b.mdyToYgn),
    num_(b.toWarehouse),
    num_(b.otherExtra)
  ]]);
  sh.getRange(targetRow, 19, 1, 10).setValues([sizes.map(num_)]);
  sh.getRange(targetRow, 32).setValue(num_(b.operatingExpense));
  sh.getRange(targetRow, 34).setValue(b.notes || '');
  sh.getRange(targetRow, 35).setValue(b.id || ('bat_' + (targetRow - 1)));
}

function applyUpsertSale_(ss, s) {
  var sh = ss.getSheetByName('Sales_Log');
  if (!sh) return;
  var lastRow = Math.max(sh.getLastRow(), 2);
  var checkRows = Math.max(lastRow - 1, 1);
  var meta = sh.getRange(2, 1, checkRows, 29).getValues();
  var targetRow = -1;
  var firstEmptyRow = -1;

  for (var i = 0; i < meta.length; i++) {
    var rowId = String(meta[i][28] || '').trim();
    if (s.id && rowId === String(s.id).trim()) {
      targetRow = i + 2;
      break;
    }
    if (
      firstEmptyRow === -1 &&
      !String(meta[i][0] || '').trim() &&
      !String(meta[i][2] || '').trim() &&
      !String(meta[i][3] || '').trim() &&
      !rowId
    ) {
      firstEmptyRow = i + 2;
    }
  }

  if (targetRow === -1) {
    targetRow = firstEmptyRow !== -1 ? firstEmptyRow : (lastRow + 1);
  }

  var sizes = Array.isArray(s.sizes) && s.sizes.length === 10 ? s.sizes : [0,0,0,0,0,0,0,0,0,0];
  var r = targetRow;

  // Write raw input columns A..Q (1..17)
  sh.getRange(r, 1, 1, 17).setValues([[
    s.date || '',
    s.invoiceNo || '',
    s.batch || '',
    s.customerName || '',
    textPhone_(s.phone),
    s.type || 'Sale',
    s.warehouse || 'Dagon Sait Kan',
    num_(sizes[0]), num_(sizes[1]), num_(sizes[2]), num_(sizes[3]), num_(sizes[4]),
    num_(sizes[5]), num_(sizes[6]), num_(sizes[7]), num_(sizes[8]), num_(sizes[9])
  ]]);

  // Preserve exact formulas in R(18), T(20), U(21), V(22), X(24), Z(26), AA(27)
  // and write raw inputs S(19), W(23), Y(25), AB(28), AC(29)
  sh.getRange(r, 18, 1, 12).setValues([[
    '=SUM(H' + r + ':Q' + r + ')',
    num_(s.sellRate),
    '=IF(F' + r + '="Lost", 0, R' + r + '*S' + r + ')',
    '=IF(C' + r + '="", 0, IFERROR(INDEX(Batches_Landed_Cost!$R$2:$R$21, MATCH(C' + r + ', Batches_Landed_Cost!$A$2:$A$21, 0)), 0))',
    '=R' + r + '*U' + r,
    num_(s.cashback),
    '=T' + r + '-V' + r + '-W' + r,
    num_(s.paid),
    '=T' + r + '-Y' + r,
    '=IF(F' + r + '="Lost","Lost",IF(T' + r + '=0,"Sample/Gift",IF(Z' + r + '<=0,"Paid",IF(Y' + r + '>0,"Partial","Unpaid"))))',
    s.notes || '',
    s.id || ('sale_sh_' + r)
  ]]);
}

function applyUpsertCash_(ss, c) {
  var sh = ss.getSheetByName('Cash_Book');
  if (!sh) return;
  var lastRow = Math.max(sh.getLastRow(), 2);
  var checkRows = Math.max(lastRow - 1, 1);
  var meta = sh.getRange(2, 1, checkRows, 10).getValues();
  var targetRow = -1;
  var firstEmptyRow = -1;

  for (var i = 0; i < meta.length; i++) {
    var rowId = String(meta[i][9] || '').trim();
    if (c.id && rowId === String(c.id).trim()) {
      targetRow = i + 2;
      break;
    }
    if (
      firstEmptyRow === -1 &&
      !String(meta[i][0] || '').trim() &&
      !String(meta[i][3] || '').trim() &&
      num_(meta[i][4]) === 0 &&
      num_(meta[i][5]) === 0 &&
      !rowId
    ) {
      firstEmptyRow = i + 2;
    }
  }

  if (targetRow === -1) {
    targetRow = firstEmptyRow !== -1 ? firstEmptyRow : (lastRow + 1);
  }

  var r = targetRow;
  var runFormula = r === 2 ? '=E2-F2' : ('=G' + (r - 1) + '+E' + r + '-F' + r);

  sh.getRange(r, 1, 1, 10).setValues([[
    c.date || '',
    '=IF(E' + r + '>0,"Cash In",IF(F' + r + '>0,"Cash Out",""))',
    c.category || 'Other Expense',
    c.description || '',
    num_(c.cashIn),
    num_(c.cashOut),
    runFormula,
    c.ref || '',
    c.notes || '',
    c.id || ('cash_sh_' + r)
  ]]);
}

function applyUpsertCustomer_(ss, cu) {
  var sh = ss.getSheetByName('Customers');
  if (!sh) return;
  var lastRow = Math.max(sh.getLastRow(), 2);
  var vals = sh.getRange(2, 1, lastRow - 1, 11).getValues();
  var targetRow = -1;
  var totalRow = -1;

  for (var i = 0; i < vals.length; i++) {
    var name = String(vals[i][0] || '').trim();
    var rowId = String(vals[i][10] || '').trim();
    if (/^TOTAL/i.test(name)) {
      totalRow = i + 2;
      continue;
    }
    if ((cu.id && rowId === String(cu.id).trim()) || (cu.name && name.toLowerCase() === String(cu.name).trim().toLowerCase())) {
      targetRow = i + 2;
      break;
    }
  }

  if (targetRow === -1) {
    if (totalRow !== -1) {
      sh.insertRowBefore(totalRow);
      targetRow = totalRow;
      totalRow = totalRow + 1;
    } else {
      targetRow = lastRow + 1;
    }
  }

  var r = targetRow;
  sh.getRange(r, 1, 1, 11).setValues([[
    cu.name || '',
    textPhone_(cu.phone),
    cu.channel || 'Corporate',
    '=COUNTIF(Sales_Log!$D$2:$D$1000, A' + r + ')',
    '=SUMIF(Sales_Log!$D$2:$D$1000, A' + r + ', Sales_Log!$R$2:$R$1000)',
    '=SUMIF(Sales_Log!$D$2:$D$1000, A' + r + ', Sales_Log!$T$2:$T$1000)',
    '=SUMIF(Sales_Log!$D$2:$D$1000, A' + r + ', Sales_Log!$Y$2:$Y$1000)',
    '=SUMIF(Sales_Log!$D$2:$D$1000, A' + r + ', Sales_Log!$Z$2:$Z$1000)',
    '=IF(E' + r + '>0, F' + r + '/E' + r + ', 0)',
    cu.notes || '',
    cu.id || ('cus_sh_' + r)
  ]]);

  // Keep TOTAL row formulas covering up to totalRow - 1
  if (totalRow !== -1) {
    var prev = totalRow - 1;
    sh.getRange(totalRow, 4, 1, 6).setValues([[
      '=SUM(D2:D' + prev + ')',
      '=SUM(E2:E' + prev + ')',
      '=SUM(F2:F' + prev + ')',
      '=SUM(G2:G' + prev + ')',
      '=SUM(H2:H' + prev + ')',
      '=IF(E' + totalRow + '>0, F' + totalRow + '/E' + totalRow + ', 0)'
    ]]);
  }
}
