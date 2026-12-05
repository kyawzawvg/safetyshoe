/**
 * VANGUARD SAFETY SHOES — 2-Way Google Sheets Sync Bridge (Original Layout)
 * -------------------------------------------------------------------------
 * Works directly with your original "Vanguard" Google Sheet layout:
 *   - Tab 1: "VANGUARD"          (Stock by Size, Ordered List, 1st–8th Batch horizontal blocks)
 *   - Tab 2: "Vanguard Cashbook" (Daily Cash in/out rows 3..3000, Row 3001 TOTAL, H2:T21 Batch Cost)
 *   - All other tabs (S4D Cashbook, Sale approx, Investment, etc.) remain 100% untouched!
 *
 * One-Time Setup (2 minutes):
 *   1. Open your "Vanguard" Google Sheet
 *   2. Click Extensions -> Apps Script
 *   3. Replace all code in Code.gs with this file
 *   4. Change DEFAULT_SYNC_KEY below to your own private PIN (6+ characters) and Save (Ctrl+S)
 *   5. Click Deploy -> New deployment -> Web app
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   6. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *      and enter URL + PIN inside Vanguard App -> Settings -> Google Sheets Sync.
 */

var DEFAULT_SYNC_KEY = 'CHANGE_ME_TO_YOUR_SECRET_PIN';
var TIMEZONE = 'Asia/Yangon';

// Exact horizontal batch block rows on "VANGUARD" tab (1-indexed)
var BATCH_BLOCKS = [
  { idx: 1, round: '1st Batch', shortRound: '1st', cbRow: 2, hasLostCol: false, headerRow: 2, sizeStart: 4, totalRow: 14, rateRow: 15, paidRow: 16, profitRow: 17, dateRow: 18, invRow: 19, expRow: 21, ordCol: 3, ordStart: 30, ordHdrRow: 26, ordArrRow: 40 },
  { idx: 2, round: '2nd Batch', shortRound: '2nd', cbRow: 3, hasLostCol: false, headerRow: 25, sizeStart: 27, totalRow: 37, rateRow: 38, paidRow: 39, profitRow: 40, dateRow: 41, invRow: 42, expRow: 44, ordCol: 4, ordStart: 30, ordHdrRow: 26, ordArrRow: 40 },
  { idx: 3, round: '3rd Batch', shortRound: '3rd', cbRow: 4, hasLostCol: true,  headerRow: 47, sizeStart: 49, totalRow: 59, rateRow: 60, paidRow: 61, profitRow: 62, dateRow: 63, invRow: 64, expRow: 66, ordCol: 3, ordStart: 49, ordHdrRow: 47, ordArrRow: 59 },
  { idx: 4, round: '4th Batch', shortRound: '4th', cbRow: 5, hasLostCol: true,  headerRow: 69, sizeStart: 71, totalRow: 81, rateRow: 82, paidRow: 83, profitRow: 84, dateRow: 85, invRow: 86, expRow: 88, ordCol: 4, ordStart: 49, ordHdrRow: 47, ordArrRow: 59 },
  { idx: 5, round: '5th Batch', shortRound: '5th', cbRow: 6, hasLostCol: true,  headerRow: 91, sizeStart: 93, totalRow: 103, rateRow: 104, paidRow: 105, profitRow: 106, dateRow: 107, invRow: 108, expRow: 110, ordCol: 3, ordStart: 71, ordHdrRow: 69, ordArrRow: 81 },
  { idx: 6, round: '6th Batch', shortRound: '6th', cbRow: 7, hasLostCol: true,  headerRow: 113, sizeStart: 115, totalRow: 125, rateRow: 126, paidRow: 127, profitRow: 128, dateRow: 129, invRow: 130, expRow: 132, ordCol: 4, ordStart: 71, ordHdrRow: 69, ordArrRow: 81 },
  { idx: 7, round: '7th Batch', shortRound: '7th', cbRow: 8, hasLostCol: true,  headerRow: 135, sizeStart: 137, totalRow: 147, rateRow: 148, paidRow: 149, profitRow: 150, dateRow: 151, invRow: 152, expRow: 154, ordCol: 3, ordStart: 93, ordHdrRow: 91, ordArrRow: 103 },
  { idx: 8, round: '8th Batch', shortRound: '8th', cbRow: 9, hasLostCol: true,  headerRow: 157, sizeStart: 159, totalRow: 169, rateRow: 170, paidRow: 171, profitRow: 172, dateRow: 173, invRow: 174, expRow: 176, ordCol: 4, ordStart: 93, ordHdrRow: 91, ordArrRow: 103 },
];

var EXTRA_ORDERED_BLOCKS = [
  { idx: 9,  round: '9th Batch',  shortRound: '9th',  cbRow: 10, ordCol: 3, ordStart: 115, ordHdrRow: 113, ordArrRow: 125 },
  { idx: 10, round: '10th Batch', shortRound: '10th', cbRow: 11, ordCol: 4, ordStart: 115, ordHdrRow: 113, ordArrRow: 125 },
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Vanguard Sync')
    .addItem('Set Secret Sync PIN', 'promptSetSyncKey')
    .addItem('Check Sync Status', 'showSyncStatus')
    .addItem('Refresh Paid Header Colors', 'refreshPaidHeaderColors')
    .addToUi();
}

function refreshPaidHeaderColors() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var vSh = ss.getSheetByName('VANGUARD');
  if (!vSh) return 0;
  var updated = 0;
  for (var bi = 0; bi < BATCH_BLOCKS.length; bi++) {
    var blk = BATCH_BLOCKS[bi];
    var startCol = blk.hasLostCol ? 11 : 10;
    var numCols = 50 - startCol + 1;
    var hdrRow = vSh.getRange(blk.headerRow, startCol, 1, numCols).getValues()[0];
    var paidRow = vSh.getRange(blk.paidRow, startCol, 1, numCols).getValues()[0];
    var invRow = vSh.getRange(blk.invRow, startCol, 1, numCols).getValues()[0];
    var noteRow = vSh.getRange(blk.invRow + 1, startCol, 1, numCols).getValues()[0];
    for (var i = 0; i < numCols; i++) {
      var col = startCol + i;
      var hdr = String(hdrRow[i] || '').trim();
      var inv = String(invRow[i] || '').trim();
      if (!hdr && !inv) continue;
      if (/^lost$/i.test(hdr)) continue;
      if (/^EXCH(\s+(IN|OUT))?:/i.test(hdr) || /^EX-(IN-|OUT-)?/i.test(inv)) continue;

      var paidAmt = num_(paidRow[i]);
      var noteBelow = col >= 12 ? String(noteRow[i] || '').trim() : '';
      var hasUnpaidNote = /Unpaid:\s*[1-9][\d,]*/i.test(noteBelow);
      var isSampleGift = /sample|gift/i.test(hdr);
      var isPaid = paidAmt > 0 && !hasUnpaidNote && !isSampleGift;

      vSh.getRange(blk.headerRow, col)
        .setBackground(isPaid ? '#6AA84F' : '#FFFFFF')
        .setFontColor('#000000')
        .setFontWeight('bold');
      updated++;
    }
  }
  return updated;
}

function promptSetSyncKey() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt(
    'Vanguard 2-Way Sync PIN',
    'Enter a secret PIN (6+ characters) to protect sync between your Vanguard App and this Google Sheet:',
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
    'Secret PIN Configured: ' + (ready ? 'YES' : 'NO') + '\n' +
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

function num_(v) {
  if (v === null || v === undefined || v === '' || v === '-') return 0;
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

function colToLetter_(col) {
  var temp = '';
  var c = col;
  while (c > 0) {
    var rem = (c - 1) % 26;
    temp = String.fromCharCode(65 + rem) + temp;
    c = Math.floor((c - 1) / 26);
  }
  return temp;
}

function fmtDate_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, TIMEZONE, 'yyyy-MM-dd');
  }
  var s = String(val).trim().replace(/^\(|\)$/g, '');
  var months = {
    jan:'01', january:'01', feb:'02', february:'02', mar:'03', march:'03',
    apr:'04', april:'04', apirl:'04', may:'05', jun:'06', june:'06',
    jul:'07', july:'07', aug:'08', august:'08', sep:'09', sept:'09', september:'09',
    oct:'10', october:'10', nov:'11', november:'11', dec:'12', december:'12'
  };
  var m = s.match(/^(\d{1,2})[.\-\/\s]+([A-Za-z]+)[.\-\/\s]+(?:2-)?(\d{2,4})$/);
  if (m) {
    var dd = ('0' + m[1]).slice(-2);
    var mm = months[m[2].toLowerCase()];
    var yyyy = m[3].length === 2 ? '20' + m[3] : m[3];
    if (mm) return yyyy + '-' + mm + '-' + dd;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return s;
}

function parseIsoToDate_(isoStr) {
  if (!isoStr) return '';
  var m = String(isoStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoStr;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function extractPhone_(str) {
  var m = String(str || '').match(/09\d{7,9}/);
  return m ? m[0] : '';
}

function cleanCustomerName_(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';
  var noPhone = s.replace(/\(?\s*09\d{7,9}\s*\)?/g, '').trim();
  return noPhone || s;
}

function categorizeCash_(desc, note, cashIn, cashOut) {
  var txt = (String(desc || '') + ' ' + String(note || '')).toLowerCase();
  if (cashIn > 0) {
    if (/injection/.test(txt)) return 'Capital Injection';
    if (/s4d|transfer|trasfter/.test(txt) && !/return/.test(txt)) return 'Internal Transfer (S4D)';
    if (/return|repay|loan|left|for operation/.test(txt)) return 'Loan / Advance Return';
    return 'Sale Payment';
  }
  if (cashOut > 0) {
    if (/profit|share/.test(txt) || (/(nitoot|likko|ko ye|pth)/.test(txt) && /%/.test(txt))) return 'Profit Share';
    if (/s4d|trasfter back|transfer back|to s4d/.test(txt)) return 'Internal Transfer (S4D)';
    if (/plastic.*bag|shoe.*box|shoes box|pallet|tape|stationary|stationery|voucher|print/.test(txt)) return 'Packaging & Office';
    if (/ruili|ruli|muse|myawaddy|mdy to ygn|ygn to warehouse|gz>myawaddy|alone cargo|ahlone cargo|shipping fee|dhl|cargo/.test(txt) && !/70%|30%|57000 rmb/.test(txt)) return 'Shipping & Cargo';
    if (/30%|70%|rmb|factory|batch shoe|57000 rmb/.test(txt)) return 'Purchase (30%/70%)';
    if (/cash\s*back|cb\b|commission/.test(txt)) return 'Cashback / Commission';
    if (/boost|fb|facebook|design|page likes|marketing|business card/.test(txt)) return 'FB Boost & Marketing';
    if (/salary|bonus|staff/.test(txt)) return 'Salary & Bonus';
    if (/gas|fuel|petrol|car rental|taxi|grab|police|car|airport|airpot/.test(txt)) return 'Car Gas & Transport';
    if (/worker|wroker|clean|rent|warehouse/.test(txt) && !/phone thiha|loan/.test(txt)) return 'Worker & Warehouse';
    return 'Other Expense';
  }
  return 'Other Expense';
}

// =====================================================================
// GET: ping or pull complete snapshot from original VANGUARD tabs -> App
// =====================================================================
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var auth = verifyKey_(params.key);
    if (!auth.ok) return jsonOut_(auth);

    var action = String(params.action || 'pull').toLowerCase();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var vSh = ss.getSheetByName('VANGUARD');
    var cSh = ss.getSheetByName('Vanguard Cashbook');

    if (action === 'ping') {
      return jsonOut_({
        ok: true,
        title: ss.getName(),
        spreadsheetId: ss.getId(),
        updatedAt: new Date().toISOString(),
        sheetsReady: Boolean(vSh && cSh),
      });
    }

    if (action === 'pull') {
      if (!vSh || !cSh) {
        return jsonOut_({ ok: false, error: 'Missing VANGUARD or Vanguard Cashbook tab.' });
      }
      return jsonOut_(readOriginalSnapshot_(vSh, cSh));
    }

    return jsonOut_({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// =====================================================================
// POST: write updates from App -> original VANGUARD & Vanguard Cashbook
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
    var vSh = ss.getSheetByName('VANGUARD');
    var cSh = ss.getSheetByName('Vanguard Cashbook');
    if (!vSh || !cSh) {
      return jsonOut_({ ok: false, error: 'Missing VANGUARD or Vanguard Cashbook tab.' });
    }

    var action = String(payload.action || '');
    var applied = 0;

    if (action === 'apply_ops' && Array.isArray(payload.ops)) {
      for (var i = 0; i < payload.ops.length; i++) {
        applyOp_(vSh, cSh, payload.ops[i]);
        applied++;
      }
    } else if (action === 'full_push') {
      if (payload.settings) applySettings_(payload.settings);
      if (payload.stock) applyStock_(vSh, payload.stock);
      if (Array.isArray(payload.batches)) {
        for (var b = 0; b < payload.batches.length; b++) applyBatch_(vSh, cSh, payload.batches[b]);
      }
      if (Array.isArray(payload.sales)) {
        for (var s = 0; s < payload.sales.length; s++) applySale_(vSh, cSh, payload.sales[s]);
      }
      if (Array.isArray(payload.cashbook)) {
        for (var k = 0; k < payload.cashbook.length; k++) applyCash_(cSh, payload.cashbook[k]);
      }
      if (Array.isArray(payload.exchanges)) {
        for (var exi = 0; exi < payload.exchanges.length; exi++) applyExchange_(vSh, payload.exchanges[exi]);
      }
      applied = 1;
    } else {
      applyOp_(vSh, cSh, payload);
      applied = 1;
    }

    SpreadsheetApp.flush();
    return jsonOut_({ ok: true, applied: applied, updatedAt: new Date().toISOString() });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function applyOp_(vSh, cSh, op) {
  if (!op || !op.action) return;
  switch (op.action) {
    case 'update_settings':
      applySettings_(op.data || op);
      break;
    case 'update_stock':
      applyStock_(vSh, op.data || op);
      break;
    case 'upsert_batch':
      applyBatch_(vSh, cSh, op.data || op);
      break;
    case 'upsert_sale':
      applySale_(vSh, cSh, op.data || op);
      break;
    case 'void_sale':
      applyVoidSale_(vSh, op.data || op);
      break;
    case 'upsert_cash':
      applyCash_(cSh, op.data || op);
      break;
    case 'upsert_exchange':
      applyExchange_(vSh, op.data || op);
      break;
    case 'upsert_customer':
      // Original sheet stores customers inside batch sale columns; no-op here
      break;
    default:
      break;
  }
}

// =====================================================================
// READ SNAPSHOT FROM ORIGINAL LAYOUT (VANGUARD + Vanguard Cashbook)
// =====================================================================
function readOriginalSnapshot_(vSh, cSh) {
  var props = PropertiesService.getScriptProperties();
  var roundingMode = props.getProperty('ROUNDING_MODE') || 'Round Up 100';
  var lowStock = num_(props.getProperty('LOW_STOCK_THRESHOLD')) || 15;

  // Bulk read VANGUARD A1:AY180 (51 cols x 180 rows)
  var vGrid = vSh.getRange(1, 1, 180, 51).getValues();
  // Bulk read Cashbook batch cost table H2:T21
  var cbBatches = cSh.getRange(2, 8, 20, 13).getValues();

  // 1. Stock by Size (Rows 4..13 -> indices 3..12; B=1, C=2, D=3)
  var stock = [];
  for (var r = 3; r <= 12; r++) {
    var sz = String(vGrid[r][1] || '').trim();
    if (!sz) continue;
    stock.push({
      size: sz,
      dagon: num_(vGrid[r][2]),
      ahlone: num_(vGrid[r][3]),
    });
  }

  // 2. Batches (1st..10th combining Cashbook H2:T21 + VANGUARD Ordered List)
  var batches = [];
  var allBatchDefs = BATCH_BLOCKS.concat(EXTRA_ORDERED_BLOCKS);
  for (var b = 0; b < allBatchDefs.length; b++) {
    var def = allBatchDefs[b];
    var cb = cbBatches[def.cbRow - 2] || [];
    var sizes = [];
    var sumSizes = 0;
    for (var szI = 0; szI < 10; szI++) {
      var q = num_(vGrid[def.ordStart - 1 + szI][def.ordCol - 1]);
      sizes.push(q);
      sumSizes += q;
    }
    var cbPc = num_(cb[12]); // col T
    var totalPairs = sumSizes || cbPc;
    if (totalPairs === 0 && num_(cb[9]) === 0) continue;

    var hdrStr = String(vGrid[def.ordHdrRow - 1][def.ordCol - 1] || '');
    var ordMatch = hdrStr.match(/\(([^)]+)\)/);
    var orderDate = ordMatch ? fmtDate_(ordMatch[1]) : '';
    var arrFromCb = fmtDate_(cb[1]);
    var arrFromV = fmtDate_(vGrid[def.ordArrRow - 1][def.ordCol - 1]);
    var arrivalDate = arrFromCb || arrFromV || '';
    var isArrived = Boolean(arrivalDate) || def.idx <= 8;
    var soldPlusLost = def.totalRow ? num_(vGrid[def.totalRow - 1][50]) : 0; // col AY
    var opExp = def.expRow ? num_(vGrid[def.expRow - 1][9]) : 0; // col J

    batches.push({
      id: 'bat_' + def.idx,
      roundLabel: def.round,
      batchCode: String(cb[2] || def.round).trim(),
      orderDate: orderDate,
      arrivalDate: arrivalDate,
      status: isArrived ? 'Arrived' : 'Ordered',
      totalPairs: totalPairs,
      deposit30: num_(cb[3]),
      balance70: num_(cb[4]),
      chinaDelivery: num_(cb[5]),
      borderToMdy: num_(cb[6]),
      mdyToYgn: num_(cb[7]),
      toWarehouse: num_(cb[8]),
      otherExtra: 0,
      sizes: sizes,
      soldPlusLost: soldPlusLost,
      operatingExpense: opExp,
      notes: '',
    });
  }

  // 3. Sales across all 8 horizontal blocks (Cols J=10 .. AX=50 -> indices 9..49)
  // Also extract EXCH columns appended at the end of each Batch table (never treated as sales)
  var sales = [];
  var custMap = {};
  var exchangeMap = {};
  var exchanges = [];

  for (var bi = 0; bi < BATCH_BLOCKS.length; bi++) {
    var blk = BATCH_BLOCKS[bi];
    var cbRowData = cbBatches[blk.cbRow - 2] || [];
    var batchUnitCost = num_(cbRowData[10]); // col R Cost Per Shoe

    for (var c = 9; c <= 49; c++) {
      var custRaw = String(vGrid[blk.headerRow - 1][c] || '').trim();
      var sSizes = [];
      var qtySum = 0;
      for (var sIdx = 0; sIdx < 10; sIdx++) {
        var sq = num_(vGrid[blk.sizeStart - 1 + sIdx][c]);
        sSizes.push(sq);
        qtySum += sq;
      }
      var rate = num_(vGrid[blk.rateRow - 1][c]);
      var paid = num_(vGrid[blk.paidRow - 1][c]);
      var profit = num_(vGrid[blk.profitRow - 1][c]);
      var dt = fmtDate_(vGrid[blk.dateRow - 1][c]);
      var inv = String(vGrid[blk.invRow - 1][c] || '').trim();

      if (!custRaw && qtySum === 0 && paid === 0 && !inv) continue;
      if (/^lost$/i.test(custRaw)) continue;

      // Check optional note in row below Invoice No (col >= L / 0-indexed c >= 11 so col K "(xxx Pcs)" summary is untouched)
      var noteBelow = (c >= 11 && blk.invRow < vGrid.length)
        ? String(vGrid[blk.invRow][c] || '').trim()
        : '';

      // Detect Exchange column at the end of Batch table (e.g. "EXCH: ..." / "EX-442010")
      if (/^EXCH(\s+(IN|OUT))?:/i.test(custRaw) || /^EX-(IN-|OUT-)?/i.test(inv)) {
        var idMatch = noteBelow.match(/\[(ex_[^\]]+)\]/i);
        var exKey = idMatch ? idMatch[1] : ('ex_b' + blk.idx + '_' + colToLetter_(c + 1));
        var cleanExInv = inv.replace(/^EX-(IN-|OUT-)?/i, '').trim() || inv;
        var cleanExCust = custRaw.replace(/^EXCH(\s+(IN|OUT))?:\s*/i, '').trim();
        var isDamaged = /damaged/i.test(noteBelow);
        var byMatch = noteBelow.match(/By:\s*([^|\[]+)/i);
        var whMatch = noteBelow.match(/WH:\s*([^|\[]+)/i);
        var pairMatch = noteBelow.match(/(\d{2})\s*\(([^)]*)\)\s*(?:→|->)\s*(\d{2})\s*\(\s*\+?(\d+)\s*\)/i);

        // Extract optional free-form user note segments
        var userNotes = [];
        if (noteBelow) {
          var parts = noteBelow.split('|');
          for (var pi = 0; pi < parts.length; pi++) {
            var seg = String(parts[pi] || '').trim();
            if (!seg) continue;
            if (/^By:/i.test(seg) || /^WH:/i.test(seg) || /^\[ex_/i.test(seg) || /→|->/.test(seg)) continue;
            userNotes.push(seg);
          }
        }

        if (!exchangeMap[exKey]) {
          exchangeMap[exKey] = {
            id: exKey,
            date: dt,
            invoiceNo: cleanExInv,
            customerName: cleanExCust,
            fromSize: pairMatch ? pairMatch[1] : '',
            qty: pairMatch ? Math.max(1, num_(pairMatch[4])) : 1,
            fromBatch: '',
            condition: isDamaged ? 'damaged' : 'good',
            toSize: pairMatch ? pairMatch[3] : '',
            toBatch: '',
            warehouse: whMatch ? String(whMatch[1]).trim() : 'Dagon Sait Kan',
            handledBy: byMatch ? String(byMatch[1]).trim() : '',
            note: userNotes.join(' | '),
          };
          exchanges.push(exchangeMap[exKey]);
        }

        var rec = exchangeMap[exKey];
        for (var ei2 = 0; ei2 < 10; ei2++) {
          var qVal = num_(sSizes[ei2]);
          if (qVal < 0) {
            rec.fromSize = String(36 + ei2);
            rec.fromBatch = blk.round;
            rec.qty = Math.abs(qVal);
          } else if (qVal > 0) {
            rec.toSize = String(36 + ei2);
            rec.toBatch = blk.round;
            rec.qty = qVal;
          }
        }
        if (/^EXCH\s+IN:/i.test(custRaw) && !rec.fromBatch) rec.fromBatch = blk.round;
        if (/^EXCH\s+OUT:/i.test(custRaw) && !rec.toBatch) rec.toBatch = blk.round;
        if (isDamaged && !rec.fromBatch) rec.fromBatch = blk.round;
        if (!rec.date && dt) rec.date = dt;
        if (!rec.handledBy && byMatch) rec.handledBy = String(byMatch[1]).trim();
        if (!rec.note && userNotes.length > 0) rec.note = userNotes.join(' | ');
        continue;
      }

      var phone = extractPhone_(custRaw);
      var cleanName = cleanCustomerName_(custRaw);
      var docType = /sample/i.test(custRaw) ? 'Sample' : (/gift/i.test(custRaw) ? 'Gift' : 'Sale');
      var colLet = colToLetter_(c + 1);
      var saleId = inv ? ('inv_' + inv) : ('vgd_b' + blk.idx + '_' + colLet);

      var unpaidAmt = 0;
      var creditDue = '';
      if (noteBelow) {
        var uMatch = noteBelow.match(/Unpaid:\s*([\d,]+)/i);
        if (uMatch) unpaidAmt = num_(uMatch[1].replace(/,/g, ''));
        var dMatch = noteBelow.match(/Due:\s*(\d{4}-\d{2}-\d{2})/i);
        if (dMatch) creditDue = dMatch[1];
      }
      var actualPaid = Math.max(0, paid - unpaidAmt);

      if (cleanName) {
        var key = cleanName.toLowerCase();
        if (!custMap[key]) {
          custMap[key] = {
            id: 'cus_' + Object.keys(custMap).length + '_' + cleanName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10),
            name: cleanName,
            phone: phone,
            channel: /facebook|fb|retail/i.test(cleanName) ? 'Retail / FB' : 'Corporate',
            notes: '',
          };
        } else if (!custMap[key].phone && phone) {
          custMap[key].phone = phone;
        }
      }

      sales.push({
        id: saleId,
        date: dt,
        invoiceNo: inv || saleId,
        batch: blk.round,
        customerName: cleanName || custRaw,
        phone: phone,
        type: docType,
        warehouse: 'Dagon Sait Kan',
        sizes: sSizes,
        totalQty: qtySum,
        sellRate: rate,
        totalSale: paid,
        unitCost: batchUnitCost,
        totalCost: qtySum * batchUnitCost,
        cashback: 0,
        grossProfit: profit,
        paid: actualPaid,
        unpaid: unpaidAmt,
        creditDueDate: creditDue,
        paymentStatus: paid === 0 ? 'Sample/Gift' : (unpaidAmt > 0 ? (actualPaid > 0 ? 'Partial' : 'Unpaid') : 'Paid'),
        notes: noteBelow,
      });
    }
  }

  for (var exk = 0; exk < exchanges.length; exk++) {
    if (!exchanges[exk].fromBatch) exchanges[exk].fromBatch = exchanges[exk].toBatch || '7th Batch';
    if (!exchanges[exk].toBatch) exchanges[exk].toBatch = exchanges[exk].fromBatch || '7th Batch';
  }

  var customers = [];
  for (var ck in custMap) {
    if (Object.prototype.hasOwnProperty.call(custMap, ck)) customers.push(custMap[ck]);
  }
  customers.sort(function(a, b) { return a.name.localeCompare(b.name); });

  // 4. Cashbook (Rows 3..2999, Cols A..E -> stop scanning empty tail efficiently)
  var cbVals = cSh.getRange(3, 1, 2997, 5).getValues();
  var cashbook = [];
  for (var cr = 0; cr < cbVals.length; cr++) {
    var row = cbVals[cr];
    var cIn = num_(row[1]);
    var cOut = num_(row[2]);
    var desc = String(row[3] || '').trim();
    var ref = String(row[4] || '').trim();
    if (cIn === 0 && cOut === 0 && !desc) continue;
    cashbook.push({
      id: 'cb_r' + (cr + 3),
      date: fmtDate_(row[0]),
      direction: cIn > 0 ? 'in' : 'out',
      category: categorizeCash_(desc, ref, cIn, cOut),
      description: desc,
      cashIn: cIn,
      cashOut: cOut,
      ref: ref,
      notes: '',
    });
  }

  return {
    ok: true,
    updatedAt: new Date().toISOString(),
    settings: {
      roundingMode: roundingMode,
      lowStockThreshold: lowStock,
    },
    stock: stock,
    batches: batches,
    customers: customers,
    sales: sales,
    cashbook: cashbook,
    exchanges: exchanges,
  };
}

// =====================================================================
// WRITE HELPERS (Write directly into original VANGUARD & Cashbook layout)
// =====================================================================
function applySettings_(data) {
  var props = PropertiesService.getScriptProperties();
  if (data.roundingMode) props.setProperty('ROUNDING_MODE', String(data.roundingMode));
  if (data.lowStockThreshold !== undefined) {
    props.setProperty('LOW_STOCK_THRESHOLD', String(num_(data.lowStockThreshold)));
  }
}

function applyStock_(vSh, data) {
  var items = Array.isArray(data) ? data : (data.items || []);
  var map = {};
  for (var i = 0; i < items.length; i++) map[String(items[i].size)] = items[i];

  var szCol = vSh.getRange('B4:B13').getValues();
  var existing = vSh.getRange('C4:D13').getValues();
  var out = [];
  for (var r = 0; r < szCol.length; r++) {
    var sz = String(szCol[r][0]).trim();
    if (map[sz]) {
      out.push([num_(map[sz].dagon), num_(map[sz].ahlone)]);
    } else {
      out.push([num_(existing[r][0]), num_(existing[r][1])]);
    }
  }
  vSh.getRange('C4:D13').setValues(out);
}

function findBatchBlock_(batchNameOrId) {
  var s = String(batchNameOrId || '').toLowerCase();
  for (var i = 0; i < BATCH_BLOCKS.length; i++) {
    if (s === BATCH_BLOCKS[i].round.toLowerCase() || s === ('bat_' + BATCH_BLOCKS[i].idx) || s.indexOf(BATCH_BLOCKS[i].shortRound) === 0) {
      return BATCH_BLOCKS[i];
    }
  }
  return BATCH_BLOCKS[BATCH_BLOCKS.length - 1]; // Default to 8th Batch
}

function applySale_(vSh, cSh, s) {
  var blk = findBatchBlock_(s.batch);
  var sizes = Array.isArray(s.sizes) && s.sizes.length === 10 ? s.sizes : [0,0,0,0,0,0,0,0,0,0];

  // Handle LOST directly into Col J (10) of that batch
  if (String(s.type || '').toLowerCase() === 'lost' && blk.hasLostCol) {
    var lostVals = vSh.getRange(blk.sizeStart, 10, 10, 1).getValues();
    for (var li = 0; li < 10; li++) {
      var nextQ = num_(lostVals[li][0]) + num_(sizes[li]);
      lostVals[li][0] = nextQ > 0 ? nextQ : '';
    }
    vSh.getRange(blk.sizeStart, 10, 10, 1).setValues(lostVals);
    return;
  }

  // Search existing column in J..AX (cols 10..50) by Invoice No, or pick first empty column
  var startCol = blk.hasLostCol ? 11 : 10;
  var numCols = 50 - startCol + 1;
  var hdrRow = vSh.getRange(blk.headerRow, startCol, 1, numCols).getValues()[0];
  var invRow = vSh.getRange(blk.invRow, startCol, 1, numCols).getValues()[0];

  var targetCol = -1;
  var firstEmptyCol = -1;

  for (var i = 0; i < numCols; i++) {
    var existingInv = String(invRow[i] || '').trim();
    var existingHdr = String(hdrRow[i] || '').trim();
    if (s.invoiceNo && existingInv && existingInv === String(s.invoiceNo).trim()) {
      targetCol = startCol + i;
      break;
    }
    if (firstEmptyCol === -1 && !existingHdr && !existingInv) {
      firstEmptyCol = startCol + i;
    }
  }

  if (targetCol === -1) {
    targetCol = firstEmptyCol;
  }
  if (targetCol === -1) {
    throw new Error('No empty columns left in ' + blk.round + ' (cols J..AX full).');
  }

  var colLet = colToLetter_(targetCol);
  var headerLabel = s.customerName || 'Customer';
  if (s.phone && headerLabel.indexOf(s.phone) === -1) {
    headerLabel = headerLabel + ' (' + s.phone + ')';
  }

  var totalExpected = 0;
  for (var qi = 0; qi < 10; qi++) totalExpected += num_(sizes[qi]);
  var totalSaleAmt = totalExpected * num_(s.sellRate);
  var paidAmt = s.paid !== undefined ? num_(s.paid) : totalSaleAmt;
  var unpaidAmt = Math.max(0, totalSaleAmt - paidAmt);
  var isPaidInFull =
    totalSaleAmt > 0 &&
    unpaidAmt <= 0 &&
    String(s.type || 'Sale').toLowerCase() === 'sale';

  // Write Header (Green #6AA84F when Paid in full, plain White #FFFFFF when Unpaid/Partial/Sample/Gift)
  vSh.getRange(blk.headerRow, targetCol)
    .setValue(headerLabel)
    .setBackground(isPaidInFull ? '#6AA84F' : '#FFFFFF')
    .setFontColor('#000000')
    .setFontWeight('bold');

  // Write Sizes 36..45 (leave 0 blank for clean Excel look)
  var sizeColVals = [];
  for (var si = 0; si < 10; si++) {
    var q = num_(sizes[si]);
    sizeColVals.push([q > 0 ? q : '']);
  }
  vSh.getRange(blk.sizeStart, targetCol, 10, 1).setValues(sizeColVals);

  // Write TOTAL, Rate, PAID, Profit, Date, Invoice No
  var dtVal = parseIsoToDate_(s.date);
  var invVal = /^\d+$/.test(String(s.invoiceNo || '')) ? Number(s.invoiceNo) : (s.invoiceNo || '');
  vSh.getRange(blk.totalRow, targetCol, 6, 1).setValues([
    ['=SUM(' + colLet + blk.sizeStart + ':' + colLet + (blk.sizeStart + 9) + ')'],
    [num_(s.sellRate)],
    ['=' + colLet + blk.rateRow + '*' + colLet + blk.totalRow],
    ['=(' + colLet + blk.rateRow + "-'Vanguard Cashbook'!$R$" + blk.cbRow + ')*' + colLet + blk.totalRow],
    [dtVal],
    [invVal]
  ]);
  if (dtVal) {
    vSh.getRange(blk.dateRow, targetCol).setNumberFormat('dd-mmm-yyyy');
  }

  // Store Unpaid/Credit metadata cleanly in row right below Invoice No (col >= L / 12 so col J/K summary stays untouched)
  if (targetCol >= 12) {
    var notePieces = [];
    if (unpaidAmt > 0) notePieces.push('Unpaid: ' + Math.round(unpaidAmt));
    if (s.creditDueDate && unpaidAmt > 0) notePieces.push('Due: ' + s.creditDueDate);
    if (s.notes) {
      var cleanUserNote = String(s.notes)
        .replace(/Unpaid:\s*[\d,]+\s*\|?/gi, '')
        .replace(/Due:\s*\d{4}-\d{2}-\d{2}\s*\|?/gi, '')
        .trim();
      if (cleanUserNote) notePieces.push(cleanUserNote);
    }
    vSh.getRange(blk.invRow + 1, targetCol).setValue(notePieces.join(' | '));
  }
}

function applyVoidSale_(vSh, data) {
  var inv = String(data.invoiceNo || '').trim();
  if (!inv) return;
  for (var bi = 0; bi < BATCH_BLOCKS.length; bi++) {
    var blk = BATCH_BLOCKS[bi];
    var startCol = blk.hasLostCol ? 11 : 10;
    var numCols = 50 - startCol + 1;
    var invRow = vSh.getRange(blk.invRow, startCol, 1, numCols).getValues()[0];
    for (var i = 0; i < numCols; i++) {
      if (String(invRow[i] || '').trim() === inv) {
        var col = startCol + i;
        vSh.getRange(blk.headerRow, col).setValue('').setBackground('#FFFFFF');
        vSh.getRange(blk.sizeStart, col, 10, 1).clearContent();
        vSh.getRange(blk.rateRow, col).setValue('');
        vSh.getRange(blk.dateRow, col).setValue('');
        vSh.getRange(blk.invRow, col).setValue('');
        if (col >= 12) vSh.getRange(blk.invRow + 1, col).setValue('');
      }
    }
  }
}

function applyCash_(cSh, c) {
  var cIn = num_(c.cashIn);
  var cOut = num_(c.cashOut);
  var desc = String(c.description || '').trim();
  var ref = String(c.ref || '').trim();
  var dtVal = parseIsoToDate_(c.date);

  // Find existing matching row (if synced back) or first empty row between 3 and 2999
  var vals = cSh.getRange(3, 1, 2997, 5).getValues();
  var targetRow = -1;
  var firstEmptyRow = -1;

  for (var i = 0; i < vals.length; i++) {
    var rIn = num_(vals[i][1]);
    var rOut = num_(vals[i][2]);
    var rDesc = String(vals[i][3] || '').trim();
    var rDate = fmtDate_(vals[i][0]);
    if (c.id === ('cb_r' + (i + 3))) {
      targetRow = i + 3;
      break;
    }
    if (rDate === String(c.date || '') && rIn === cIn && rOut === cOut && rDesc === desc && desc !== '') {
      targetRow = i + 3;
      break;
    }
    if (firstEmptyRow === -1 && !String(vals[i][0] || '').trim() && rIn === 0 && rOut === 0 && !rDesc) {
      firstEmptyRow = i + 3;
    }
  }

  if (targetRow === -1) targetRow = firstEmptyRow;
  if (targetRow === -1) throw new Error('Vanguard Cashbook rows 3..2999 are full.');

  cSh.getRange(targetRow, 1, 1, 5).setValues([[
    dtVal,
    cIn > 0 ? cIn : '',
    cOut > 0 ? cOut : '',
    desc,
    ref
  ]]);
  if (dtVal) {
    cSh.getRange(targetRow, 1).setNumberFormat('dd-mmm-yyyy');
  }
}

function applyBatch_(vSh, cSh, b) {
  var allDefs = BATCH_BLOCKS.concat(EXTRA_ORDERED_BLOCKS);
  var matched = null;
  var s = String(b.roundLabel || b.id || '').toLowerCase();
  for (var i = 0; i < allDefs.length; i++) {
    if (s === allDefs[i].round.toLowerCase() || s === ('bat_' + allDefs[i].idx) || s.indexOf(allDefs[i].shortRound) === 0) {
      matched = allDefs[i];
      break;
    }
  }
  if (!matched) return;

  var r = matched.cbRow;
  var sizes = Array.isArray(b.sizes) && b.sizes.length === 10 ? b.sizes : [0,0,0,0,0,0,0,0,0,0];
  var totalPairs = 0;
  for (var k = 0; k < 10; k++) totalPairs += num_(sizes[k]);

  // Update Cashbook H2:T21 raw inputs (preserve Q = SUM(K:P) formula!)
  if (b.arrivalDate) cSh.getRange(r, 9).setValue(b.arrivalDate);
  if (b.batchCode) cSh.getRange(r, 10).setValue(b.batchCode);
  cSh.getRange(r, 11, 1, 6).setValues([[
    num_(b.deposit30),
    num_(b.balance70),
    num_(b.chinaDelivery),
    num_(b.borderToMdy),
    num_(b.mdyToYgn),
    num_(b.toWarehouse) + num_(b.otherExtra)
  ]]);
  if (totalPairs > 0) {
    cSh.getRange(r, 20).setValue(totalPairs);
    cSh.getRange(r, 18).setFormula('=ROUNDUP(Q' + r + '/T' + r + ',-2)');
  }

  // Update Ordered List sizes on VANGUARD tab
  var ordVals = [];
  for (var si = 0; si < 10; si++) {
    var q = num_(sizes[si]);
    ordVals.push([q > 0 ? q : '']);
  }
  vSh.getRange(matched.ordStart, matched.ordCol, 10, 1).setValues(ordVals);
}

function writeExchangeCol_(vSh, blk, opts) {
  // Start at col L (12) so col K's invRow+1 "(xxx Pcs)" summary cell stays 100% untouched
  var startCol = 12;
  var numCols = 50 - startCol + 1;
  var hdrRow = vSh.getRange(blk.headerRow, startCol, 1, numCols).getValues()[0];
  var invRow = vSh.getRange(blk.invRow, startCol, 1, numCols).getValues()[0];
  var noteRow = vSh.getRange(blk.invRow + 1, startCol, 1, numCols).getValues()[0];

  var targetCol = -1;
  var firstEmptyCol = -1;
  var tag = '[' + opts.exId + ']';

  for (var i = 0; i < numCols; i++) {
    var existingNote = String(noteRow[i] || '');
    var existingHdr = String(hdrRow[i] || '').trim();
    var existingInv = String(invRow[i] || '').trim();
    if (opts.exId && existingNote.indexOf(tag) >= 0) {
      targetCol = startCol + i;
      break;
    }
    if (firstEmptyCol === -1 && !existingHdr && !existingInv) {
      firstEmptyCol = startCol + i;
    }
  }
  if (targetCol === -1) targetCol = firstEmptyCol;
  if (targetCol === -1) {
    throw new Error('No empty columns left in ' + blk.round + ' (cols J..AX full).');
  }

  var colLet = colToLetter_(targetCol);
  vSh.getRange(blk.headerRow, targetCol)
    .setValue(opts.header)
    .setBackground('#DCE9F5')
    .setFontColor('#1E3A6D')
    .setFontWeight('bold');

  var sizeColVals = [];
  for (var si = 0; si < 10; si++) {
    var q = opts.sizes[si] || 0;
    sizeColVals.push([q !== 0 ? q : '']);
  }
  vSh.getRange(blk.sizeStart, targetCol, 10, 1).setValues(sizeColVals);

  var dtVal = parseIsoToDate_(opts.date);
  vSh.getRange(blk.totalRow, targetCol, 6, 1).setValues([
    ['=SUM(' + colLet + blk.sizeStart + ':' + colLet + (blk.sizeStart + 9) + ')'],
    [''],
    [0],
    [0],
    [dtVal],
    [opts.invLabel]
  ]);
  if (dtVal) {
    vSh.getRange(blk.dateRow, targetCol).setNumberFormat('dd-mmm-yyyy');
  }

  if (targetCol >= 12) {
    vSh.getRange(blk.invRow + 1, targetCol).setValue(opts.noteText);
  }
}

function applyExchange_(vSh, ex) {
  if (!ex) return;
  var exId = String(ex.id || ('ex_' + new Date().getTime())).trim();
  var inv = String(ex.invoiceNo || '').replace(/^EX-(IN-|OUT-)?/i, '').trim();
  var cust = String(ex.customerName || 'Customer').trim();
  var qty = Math.max(1, Math.abs(num_(ex.qty)) || 1);
  var isDamaged = String(ex.condition || 'good').toLowerCase() === 'damaged';
  var fromSize = String(ex.fromSize || '').trim();
  var toSize = String(ex.toSize || '').trim();
  var fromIdx = Number(fromSize) - 36;
  var toIdx = Number(toSize) - 36;

  var fromBlk = findBatchBlock_(ex.fromBatch);
  var toBlk = findBatchBlock_(ex.toBatch || ex.fromBatch);

  var inTag = isDamaged ? 'Damaged' : ('-' + qty);
  var outTag = '+' + qty;
  var cleanNote = String(ex.note || '')
    .replace(/By:\s*[^|\[]+\|?/gi, '')
    .replace(/WH:\s*[^|\[]+\|?/gi, '')
    .replace(/\[ex_[^\]]+\]/gi, '')
    .trim();

  var metaParts = [
    'By: ' + String(ex.handledBy || 'Staff').trim(),
    fromSize + '(' + inTag + ')→' + toSize + '(' + outTag + ')',
    'WH: ' + String(ex.warehouse || 'Dagon Sait Kan').trim(),
  ];
  if (cleanNote) metaParts.push(cleanNote);
  metaParts.push('[' + exId + ']');
  var noteText = metaParts.join(' | ');

  if (fromBlk.idx === toBlk.idx) {
    var sizes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (!isDamaged && fromIdx >= 0 && fromIdx < 10) sizes[fromIdx] -= qty;
    if (toIdx >= 0 && toIdx < 10) sizes[toIdx] += qty;
    writeExchangeCol_(vSh, fromBlk, {
      exId: exId,
      header: 'EXCH: ' + cust,
      sizes: sizes,
      date: ex.date || '',
      invLabel: 'EX-' + inv,
      noteText: noteText,
    });
  } else {
    if (!isDamaged) {
      var inSizes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      if (fromIdx >= 0 && fromIdx < 10) inSizes[fromIdx] = -qty;
      writeExchangeCol_(vSh, fromBlk, {
        exId: exId,
        header: 'EXCH IN: ' + cust,
        sizes: inSizes,
        date: ex.date || '',
        invLabel: 'EX-IN-' + inv,
        noteText: noteText,
      });
    }
    var outSizes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (toIdx >= 0 && toIdx < 10) outSizes[toIdx] = qty;
    writeExchangeCol_(vSh, toBlk, {
      exId: exId,
      header: 'EXCH OUT: ' + cust,
      sizes: outSizes,
      date: ex.date || '',
      invLabel: 'EX-OUT-' + inv,
      noteText: noteText,
    });
  }
}
