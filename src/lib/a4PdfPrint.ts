import { Capacitor, registerPlugin } from '@capacitor/core';
import { AppLanguage, AppStateData, Sale } from '../types';

interface NativePdfPluginInterface {
  savePdfToDownloads(options: {
    fileName: string;
    base64Data: string;
    openAfterSave?: boolean;
  }): Promise<{ saved: boolean; fileName: string; path: string }>;
  printHtml(options: { jobName: string; html: string }): Promise<void>;
}

const NativePdf = registerPlugin<NativePdfPluginInterface>('NativePdf');

function esc(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n: number): string {
  return Math.round(n || 0).toLocaleString('en-US');
}

const VG_SHIELD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 132" width="54" height="60" fill="none"><path d="M60 4C43 4 25 8 10 14V56C10 92 34 116 60 128C86 116 110 92 110 56V14C95 8 77 4 60 4Z" fill="#55689F"/><path d="M60 10C45 10 29 13.5 16 18.8V56C16 88 37 109.5 60 120.5C83 109.5 104 88 104 56V18.8C91 13.5 75 10 60 10Z" fill="#55689F" stroke="#D6E0F0" stroke-width="3.2"/><text x="60" y="75" text-anchor="middle" fill="#FFFFFF" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="42" letter-spacing="1">VG</text></svg>`;
const VG_SHIELD_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(VG_SHIELD_SVG)}`;

interface FormalA4Document {
  pdfTitleStem: string;
  docTitle: string;
  pageStyles: string;
  pageHtml: string;
  previewHtml: string;
}

function buildFormalA4Document(
  sale: Sale,
  state: AppStateData,
  lang: AppLanguage
): FormalA4Document {
  const { settings, batches, warehouses, variants, contacts } = state;
  const isQuote = sale.docType === 'quotation';
  const isSample = sale.docType === 'sample';
  const isGift = sale.docType === 'gift';

  const docTitle = isQuote
    ? 'QUOTATION'
    : isSample
    ? 'SAMPLE DELIVERY NOTE'
    : isGift
    ? 'GIFT DELIVERY NOTE'
    : 'COMMERCIAL INVOICE';

  const docSubMm = isQuote
    ? 'ဈေးနှုန်းတင်ပြလွှာ'
    : isSample
    ? 'နမူနာပစ္စည်းပေးပို့လွှာ'
    : isGift
    ? 'လက်ဆောင်ပစ္စည်းပေးပို့လွှာ'
    : 'အရောင်းပြေစာ';

  const customer =
    contacts.find((c) => c.id === sale.customerId) ||
    contacts.find((c) => c.name.toLowerCase() === sale.customerName.toLowerCase());
  const wh = warehouses.find((w) => w.id === sale.warehouseId);

  // Batch breakdown summary
  const batchCounts = new Map<string, number>();
  for (const it of sale.items) {
    const bId = it.batchId || sale.batchId || '';
    const net = Math.max(0, it.qty - it.returnedQty);
    if (!bId || net <= 0) continue;
    batchCounts.set(bId, (batchCounts.get(bId) || 0) + net);
  }
  const hasMixed = batchCounts.size > 1;
  const batchLabel =
    batchCounts.size <= 1
      ? (() => {
          const bId = [...batchCounts.keys()][0] || sale.batchId;
          const b = batches.find((x) => x.id === bId);
          return b ? `${b.roundLabel} (${b.batchCode})` : bId || '-';
        })()
      : [...batchCounts.entries()]
          .map(([bId, q]) => {
            const b = batches.find((x) => x.id === bId);
            return `${b?.roundLabel || bId} (${fmtNum(q)})`;
          })
          .join(' + ');

  const defaultLogoHtml = `<div style="display:inline-flex;align-items:center;gap:12px;">
    <img src="${VG_SHIELD_DATA_URI}" width="54" height="60" alt="VG" style="width:54px;height:60px;flex-shrink:0;display:block;" />
    <div style="text-align:center;line-height:1.15;">
      <div style="font-family:Arial,Helvetica,sans-serif;font-size:25px;font-weight:400;letter-spacing:3.5px;color:#474B52;">VANGUARD</div>
      <div style="font-family:Arial,Helvetica,sans-serif;font-size:10.5px;font-weight:700;letter-spacing:2.4px;color:#646A73;margin-top:3px;">SAFETY PRIORITY</div>
    </div>
  </div>`;

  const logoHtml = settings.companyLogoDataUrl
    ? `<img src="${settings.companyLogoDataUrl}" alt="Logo" style="max-height:64px;max-width:190px;object-fit:contain;" />`
    : defaultLogoHtml;

  const companyAddress =
    settings.companyAddress || 'No. 176, Nguwah street, Ahlone township, Yangon.';
  const companyPhone = settings.companyPhone || '+95 941 799 244';
  const companyEmail = settings.companyEmail || 'www.facebook.com/vanguardsafetymm';
  const bankInfo = settings.companyBankInfo || '';
  const terms = isQuote
    ? settings.quotationTerms ||
      '1. Prices are quoted in Myanmar Kyat (MMK) and valid for 7 days from quotation date.\n2. Delivery schedule will be confirmed upon order confirmation.'
    : settings.invoiceTerms ||
      'All shoes are exchangeable within 6 months warranty, require batch no. and invoice number.';

  const rowsHtml = sale.items
    .filter((it) => it.qty - it.returnedQty > 0)
    .map((it, idx) => {
      const v = variants.find((x) => x.id === it.variantId);
      const itBatch = batches.find((b) => b.id === (it.batchId || sale.batchId));
      const netQty = it.qty - it.returnedQty;
      const batchTag =
        hasMixed && itBatch
          ? ` <span style="font-size:10px;background:#FEF3C7;color:#92400E;padding:1px 6px;border-radius:4px;font-weight:700;">${esc(itBatch.roundLabel)}</span>`
          : '';
      return `
        <tr>
          <td style="text-align:center;color:#64748B;">${idx + 1}</td>
          <td style="font-weight:600;color:#0F172A;">
            Vanguard Safety Shoe — Size ${esc(v?.sizeLabel || '')}${batchTag}
          </td>
          <td style="text-align:center;color:#475569;">Pair</td>
          <td style="text-align:right;font-weight:700;">${fmtNum(netQty)}</td>
          <td style="text-align:right;">${fmtNum(it.sellPriceMmk)}</td>
          <td style="text-align:right;font-weight:700;">${fmtNum(it.lineTotalMmk)}</td>
        </tr>
      `;
    })
    .join('');

  const voucherExchanges = (state.sizeExchanges || []).filter(
    (ex) =>
      ex.saleId === sale.id ||
      ex.invoiceNo.toLowerCase() === String(sale.invoiceNo || '').toLowerCase()
  );

  const exchangeRowsHtml = voucherExchanges
    .map(
      (ex) => `
      <tr>
        <td>${esc(ex.exchangeDate)}</td>
        <td>Size ${esc(ex.fromSize)} (${
          ex.condition === 'good' ? '+' + fmtNum(ex.qty) + ' Good' : 'Damaged'
        })</td>
        <td style="font-weight:700;color:#1E3A6D;">Size ${esc(ex.toSize)} (-${fmtNum(ex.qty)} Out)</td>
        <td>${esc(ex.fromBatchLabel)} → ${esc(ex.toBatchLabel)}${
          ex.warehouseName ? ' (' + esc(ex.warehouseName) + ')' : ''
        }</td>
        <td style="font-weight:600;">${esc(ex.handledBy)}</td>
        <td>${esc(ex.note || '-')}</td>
      </tr>
    `
    )
    .join('');

  const exchangeSectionHtml =
    voucherExchanges.length > 0
      ? `<div class="exch-box">
           <div class="exch-hdr">SIZE EXCHANGE RECORD / ဆိုဒ်လဲလှယ်မှတ်တမ်း (${voucherExchanges.length})</div>
           <table class="exch-tbl">
             <thead>
               <tr>
                 <th>Date</th>
                 <th>Returned In</th>
                 <th>Replaced Out</th>
                 <th>Batch / WH</th>
                 <th>Handled By</th>
                 <th>Note</th>
               </tr>
             </thead>
             <tbody>${exchangeRowsHtml}</tbody>
           </table>
         </div>`
      : '';

  const pdfTitleStem = `Vanguard_${docTitle.replace(/\s+/g, '_')}_${sale.invoiceNo}_${sale.customerName
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 28)}`.replace(/_+$/, '');

  const statusText = isQuote
    ? 'QUOTATION'
    : sale.unpaidMmk > 0
    ? sale.paidMmk > 0
      ? 'PARTIALLY PAID'
      : 'UNPAID / CREDIT'
    : 'PAID IN FULL';

  const statusColor = isQuote
    ? '#6D28D9'
    : sale.unpaidMmk > 0
    ? '#B91C1C'
    : '#15803D';

  const statusBg = isQuote
    ? '#F5F3FF'
    : sale.unpaidMmk > 0
    ? '#FEF2F2'
    : '#F0FDF4';

  const pageStyles = `
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Pyidaungsu", "Noto Sans Myanmar", sans-serif;
      color: #0F172A;
      background: #F1F5F9;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      width: 210mm; min-height: 297mm; margin: 16px auto; background: #FFF;
      padding: 16mm 16mm 14mm; box-shadow: 0 8px 30px rgba(30,58,109,0.12);
      display: flex; flex-direction: column;
    }
    .header {
      display: flex; justify-content: space-between; align-items: flex-start;
      border-bottom: 3px solid #1E5AA8; padding-bottom: 14px; margin-bottom: 18px;
    }
    .brand { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; max-width: 60%; }
    .company-name { font-size: 15px; font-weight: 800; color: #1E5AA8; margin: 0; letter-spacing: 0.3px; }
    .company-meta { font-size: 11px; color: #475569; margin-top: 2px; line-height: 1.5; white-space: pre-line; }
    .doc-box { text-align: right; }
    .doc-title { font-size: 22px; font-weight: 900; color: #1E5AA8; letter-spacing: 1px; margin: 0; }
    .doc-sub { font-size: 12px; color: #55689F; font-weight: 700; margin-top: 2px; }
    .doc-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 8px;
      padding: 5px 14px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 800;
      line-height: 1.1;
      letter-spacing: 0.6px;
      border: 1.5px solid ${statusColor};
      color: ${statusColor};
      background: ${statusBg};
    }
    .meta-grid {
      display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; margin-bottom: 18px;
    }
    .box {
      border: 1px solid #8EB6DB; border-radius: 8px; overflow: hidden; background: #FFF;
    }
    .box-title {
      font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.7px;
      color: #1E3A6D; background: #DCE9F5; padding: 6px 12px; border-bottom: 1px solid #8EB6DB;
    }
    .box-body { padding: 10px 12px; }
    .meta-row { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; gap: 8px; }
    .meta-row span:first-child { color: #1E5AA8; font-weight: 600; }
    .meta-row span:last-child { font-weight: 700; color: #0F172A; text-align: right; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12px; border: 1px solid #8EB6DB; }
    thead th {
      background: #DCE9F5; color: #1E3A6D; padding: 9px 10px; font-weight: 800; font-size: 11px;
      text-transform: uppercase; letter-spacing: 0.4px; border: 1px solid #8EB6DB;
    }
    tbody td { padding: 8px 10px; border: 1px solid #B7D1EA; }
    tbody tr:nth-child(even) { background: #F6FAFE; }
    .exch-box {
      border: 1px solid #8EB6DB; border-radius: 8px; overflow: hidden; margin-bottom: 14px;
      page-break-inside: avoid;
    }
    .exch-hdr {
      background: #DCE9F5; color: #1E3A6D; padding: 6px 10px; font-weight: 800; font-size: 10.5px;
      letter-spacing: 0.5px; border-bottom: 1px solid #8EB6DB;
    }
    .exch-tbl { width: 100%; border-collapse: collapse; margin: 0; font-size: 11px; border: none; }
    .exch-tbl thead th {
      background: #F0F6FC; color: #1E3A6D; padding: 6px 8px; font-size: 10px; font-weight: 800;
      text-align: left; border-bottom: 1px solid #B7D1EA; border-left: none; border-right: none; border-top: none;
    }
    .exch-tbl tbody td {
      padding: 6px 8px; border-bottom: 1px solid #E2E8F0; border-left: none; border-right: none;
    }
    .exch-tbl tbody tr:last-child td { border-bottom: none; }
    .totals-wrap { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; margin-top: 4px; }
    .notes-col { flex: 1; font-size: 11px; color: #475569; line-height: 1.6; }
    .totals-box { width: 260px; border: 1px solid #8EB6DB; border-radius: 8px; overflow: hidden; }
    .t-row { display: flex; justify-content: space-between; padding: 8px 12px; font-size: 12px; border-bottom: 1px solid #DCE9F5; }
    .t-row.grand { background: #8EB6DB; color: #0F172A; font-size: 14px; font-weight: 900; border-bottom: none; }
    .t-row.due { background: #FEF2F2; color: #B91C1C; font-weight: 800; border-bottom: none; }
    .bank-box {
      margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: #F0F6FC;
      border: 1px solid #8EB6DB; font-size: 11px; color: #1E3A6D; white-space: pre-line;
    }
    .terms-box {
      margin-top: 10px; font-size: 10.5px; color: #475569; white-space: pre-line; line-height: 1.5; font-style: italic;
    }
    .signatures {
      margin-top: auto; padding-top: 28px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px;
    }
    .sig-line {
      border-top: 1.5px solid #1E5AA8; padding-top: 6px; text-align: center;
      font-size: 11px; color: #1E5AA8; font-weight: 700;
    }
    @media print {
      body { background: #FFF; }
      .toolbar { display: none !important; }
      .page { width: 100%; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
    }
  `;

  const toolbarStyles = `
    .toolbar {
      position: sticky; top: 0; z-index: 10;
      background: #1E3A6D; color: #FFF;
      padding: calc(10px + env(safe-area-inset-top, 0px)) 14px 10px;
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      flex-wrap: wrap;
    }
    .toolbar-left {
      display: flex; align-items: center; gap: 10px; min-width: 0;
    }
    .toolbar-actions {
      display: flex; align-items: center; gap: 8px;
    }
    .toolbar button {
      border: none; padding: 8px 14px; border-radius: 8px;
      font-weight: 800; font-size: 13px; cursor: pointer;
      display: inline-flex; align-items: center; gap: 6px;
    }
    .toolbar button.btn-back {
      background: rgba(255,255,255,0.16); color: #FFFFFF;
      border: 1px solid rgba(255,255,255,0.28);
    }
    .toolbar button.btn-back:hover {
      background: rgba(255,255,255,0.28);
    }
    .toolbar button.btn-print {
      background: #FFFFFF; color: #1E3A6D;
    }
    .toolbar button.btn-print:hover {
      background: #DCE9F5;
    }
    .toolbar button.btn-pdf {
      background: #10B981; color: #FFFFFF;
    }
    .toolbar button.btn-pdf:hover {
      background: #059669;
    }
    .toolbar button:disabled {
      opacity: 0.65; cursor: not-allowed;
    }
  `;

  const pageHtml = `<div class="page">
    <div class="header">
      <div class="brand">
        ${logoHtml}
        <div>
          <h1 class="company-name">${esc(settings.companyName || 'Vanguard Safety Shoes')}</h1>
          <div class="company-meta">${esc(companyAddress)}${companyPhone ? '\nTel: ' + esc(companyPhone) : ''}${companyEmail ? '\nEmail: ' + esc(companyEmail) : ''}</div>
        </div>
      </div>
      <div class="doc-box">
        <div class="doc-title">${esc(docTitle)}</div>
        <div class="doc-sub">${esc(docSubMm)}</div>
        <div class="doc-badge">${esc(statusText)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="box">
        <div class="box-title">${isQuote ? 'Quotation For / ဖောက်သည်' : 'Ship To / Bill To'}</div>
        <div class="box-body">
          <div style="font-size:14px;font-weight:800;color:#0F172A;margin-bottom:4px;">${esc(sale.customerName)}</div>
          ${customer?.phone ? `<div style="font-size:11.5px;color:#475569;">Phone: ${esc(customer.phone)}</div>` : ''}
          ${customer?.address ? `<div style="font-size:11.5px;color:#475569;">Address: ${esc(customer.address)}</div>` : ''}
          ${sale.deliverySite ? `<div style="font-size:11.5px;color:#475569;">Delivery: ${esc(sale.deliverySite)}</div>` : ''}
        </div>
      </div>
      <div class="box">
        <div class="box-title">Document Details</div>
        <div class="box-body">
          <div class="meta-row"><span>${isQuote ? 'Quote No:' : 'Invoice No:'}</span><span>#${esc(sale.invoiceNo)}</span></div>
          <div class="meta-row"><span>Date:</span><span>${esc(sale.saleDate)}</span></div>
          ${sale.creditDueDate && sale.unpaidMmk > 0 ? `<div class="meta-row"><span>Due Date:</span><span style="color:#B91C1C;">${esc(sale.creditDueDate)}</span></div>` : ''}
          <div class="meta-row"><span>Batch:</span><span>${esc(batchLabel)}</span></div>
          <div class="meta-row"><span>Warehouse:</span><span>${esc(wh?.name || 'Dagon Sait Kan')}</span></div>
        </div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:42px;text-align:center;">No.</th>
          <th style="text-align:left;">Description</th>
          <th style="width:65px;text-align:center;">Unit</th>
          <th style="width:75px;text-align:right;">Qty</th>
          <th style="width:115px;text-align:right;">Unit Price (MMK)</th>
          <th style="width:125px;text-align:right;">Amount (MMK)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    ${exchangeSectionHtml}

    <div class="totals-wrap">
      <div class="notes-col">
        ${sale.notes ? `<div><strong>Notes:</strong> ${esc(sale.notes)}</div>` : ''}
        ${bankInfo ? `<div class="bank-box"><strong>Payment / Bank Details:</strong>\n${esc(bankInfo)}</div>` : ''}
        <div class="terms-box"><strong>Terms &amp; Conditions:</strong>\n${esc(terms)}</div>
      </div>

      <div class="totals-box">
        <div class="t-row"><span>Total Quantity</span><strong>${fmtNum(sale.totalQty)} Pairs</strong></div>
        <div class="t-row grand"><span>${isQuote ? 'Total Quote' : 'Grand Total'}</span><span>${fmtNum(sale.totalSaleMmk)} Ks</span></div>
        ${
          !isQuote
            ? `<div class="t-row"><span>Paid Amount</span><strong>${fmtNum(sale.paidMmk)} Ks</strong></div>
               ${
                 sale.unpaidMmk > 0
                   ? `<div class="t-row due"><span>Balance Due</span><span>${fmtNum(sale.unpaidMmk)} Ks</span></div>`
                   : ''
               }`
            : ''
        }
      </div>
    </div>

    <div class="signatures">
      <div>
        <div style="height:46px;"></div>
        <div class="sig-line">Authorized Signature (${esc(settings.companyName || 'Vanguard')})</div>
      </div>
      <div>
        <div style="height:46px;"></div>
        <div class="sig-line">Customer Signature / Received By</div>
      </div>
    </div>
  </div>`;

  const savePdfInlineScript = `<script>
  window.__triggerSavePdf = async function () {
    var btn = document.getElementById('btn-save-pdf');
    var defaultLabel = '⬇ Save PDF';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Saving PDF...';
    }
    try {
      if (typeof window.__saveVanguardPdf === 'function') {
        var savedName = await window.__saveVanguardPdf();
        if (btn) {
          btn.textContent = savedName ? 'Saved ✓' : defaultLabel;
        }
        if (savedName && btn) {
          setTimeout(function () {
            btn.textContent = defaultLabel;
          }, 1500);
        }
        return;
      }
      window.print();
    } catch (e) {
      window.print();
    } finally {
      if (btn) btn.disabled = false;
    }
  };
  window.__closePreview = function () {
    try { window.close(); } catch (e) {}
    setTimeout(function () {
      if (!window.closed) {
        if (window.history.length > 1) {
          window.history.back();
        } else if (window.opener && !window.opener.closed) {
          try { window.opener.focus(); } catch (e) {}
        }
      }
    }, 60);
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && window.__closePreview) {
      window.__closePreview();
    }
  });
</script>`;

  const previewHtml = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${esc(pdfTitleStem)}</title>
  <style>
    ${pageStyles}
    ${toolbarStyles}
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-left">
      <button type="button" class="btn-back" onclick="window.__closePreview && window.__closePreview()">← Back</button>
      <div style="font-weight:700;font-size:13px;">${esc(docTitle)} #${esc(sale.invoiceNo)} (A4 Formal PDF)</div>
    </div>
    <div class="toolbar-actions">
      <button type="button" class="btn-print" onclick="window.print()">🖨️ Print</button>
      <button type="button" id="btn-save-pdf" class="btn-pdf" onclick="window.__triggerSavePdf && window.__triggerSavePdf()">⬇ Save PDF</button>
    </div>
  </div>

  ${pageHtml}
  ${savePdfInlineScript}
</body>
</html>`;

  return { pdfTitleStem, docTitle, pageStyles, pageHtml, previewHtml };
}

export function openFormalA4Pdf(
  sale: Sale,
  state: AppStateData,
  lang: AppLanguage
): boolean {
  const { pdfTitleStem, pageStyles, pageHtml, previewHtml } = buildFormalA4Document(
    sale,
    state,
    lang
  );

  if (Capacitor.isNativePlatform()) {
    const printableHtml = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${esc(pdfTitleStem)}</title>
  <style>
    ${pageStyles}
    body { background: #FFF; margin: 0; padding: 0; }
    .page { width: 100%; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
  </style>
</head>
<body>${pageHtml}</body>
</html>`;
    void NativePdf.printHtml({ jobName: pdfTitleStem, html: printableHtml });
    return true;
  }

  const w = window.open('', '_blank', 'width=940,height=1050');
  if (w && w !== window) {
    w.document.open();
    w.document.write(previewHtml);
    w.document.close();
    (w as Window & { __saveVanguardPdf?: () => Promise<string | null> }).__saveVanguardPdf =
      () => downloadFormalA4Pdf(sale, state, lang);
    try {
      w.focus();
    } catch {
      // Ignore focus error
    }
    return true;
  }

  // Fallback when browser blocks popups: render in hidden iframe and open print dialog
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(previewHtml);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // Ignore print error
    } finally {
      setTimeout(() => iframe.remove(), 2000);
    }
  }, 250);

  return true;
}

async function renderPageViaForeignObject(
  pageEl: HTMLElement,
  captureStyles: string,
  scale: number
): Promise<HTMLCanvasElement | null> {
  try {
    const pageW = Math.max(794, pageEl.scrollWidth);
    const pageH = Math.max(1123, pageEl.scrollHeight);
    const renderW = Math.round(pageW * scale);
    const renderH = Math.round(pageH * scale);
    const serializedPage = new XMLSerializer().serializeToString(pageEl);

    const svgXml = `<svg xmlns="http://www.w3.org/2000/svg" width="${renderW}" height="${renderH}" viewBox="0 0 ${pageW} ${pageH}">
      <foreignObject x="0" y="0" width="${pageW}" height="${pageH}">
        <div xmlns="http://www.w3.org/1999/xhtml" style="width:${pageW}px;height:${pageH}px;margin:0;padding:0;background:#FFFFFF;">
          <style><![CDATA[${captureStyles}]]></style>
          ${serializedPage}
        </div>
      </foreignObject>
    </svg>`;

    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgXml)}`;
    const img = new Image();
    img.decoding = 'sync';

    const loaded = await new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(false), 5000);
      img.onload = () => {
        window.clearTimeout(timer);
        resolve(true);
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        resolve(false);
      };
      img.src = svgUrl;
    });

    if (!loaded) {
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = renderW;
    canvas.height = renderH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, renderW, renderH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, renderW, renderH);

    // Guard against tainted or blank renders
    const checkUrl = canvas.toDataURL('image/png');
    if (!checkUrl || checkUrl.length <= 18000) {
      return null;
    }
    return canvas;
  } catch {
    return null;
  }
}

export async function downloadFormalA4Pdf(
  sale: Sale,
  state: AppStateData,
  lang: AppLanguage
): Promise<string | null> {
  const { pdfTitleStem, pageStyles, pageHtml } = buildFormalA4Document(sale, state, lang);

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '794px'; // 210mm at 96dpi
  iframe.style.height = '1200px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  try {
    const { jsPDF } = await import('jspdf');

    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      return null;
    }

    const captureStyles = `${pageStyles}
    body { margin: 0; padding: 0; background: #FFFFFF; }
    .page { width: 794px; min-height: 1123px; margin: 0; box-shadow: none; }`;

    const standaloneHtml = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <style>
    ${captureStyles}
  </style>
</head>
<body>${pageHtml}</body>
</html>`;

    iframeDoc.open();
    iframeDoc.write(standaloneHtml);
    iframeDoc.close();

    try {
      if (iframeDoc.fonts?.ready) {
        await iframeDoc.fonts.ready;
      }
    } catch {
      // Ignore font readiness errors
    }

    const images = Array.from(iframeDoc.querySelectorAll('img'));
    await Promise.all(
      images.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete) {
              resolve();
              return;
            }
            const timer = window.setTimeout(resolve, 1500);
            img.addEventListener(
              'load',
              () => {
                window.clearTimeout(timer);
                resolve();
              },
              { once: true }
            );
            img.addEventListener(
              'error',
              () => {
                window.clearTimeout(timer);
                resolve();
              },
              { once: true }
            );
          })
      )
    );

    await new Promise((resolve) => setTimeout(resolve, 120));

    const pageEl = iframeDoc.querySelector('.page') as HTMLElement | null;
    if (!pageEl) {
      return null;
    }

    iframe.style.height = `${Math.max(1123, pageEl.scrollHeight + 20)}px`;

    const scale = pageEl.scrollHeight > 1450 ? 3 : 4;
    let canvas = await renderPageViaForeignObject(pageEl, captureStyles, scale);

    if (!canvas) {
      const fixStyle = iframeDoc.createElement('style');
      fixStyle.textContent = '.doc-badge { padding: 2px 14px 8px 14px !important; }';
      iframeDoc.head.appendChild(fixStyle);

      const { default: html2canvas } = await import('html2canvas');
      canvas = await html2canvas(pageEl, {
        scale,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: pageEl.scrollWidth,
        height: pageEl.scrollHeight,
        windowWidth: pageEl.scrollWidth,
        windowHeight: pageEl.scrollHeight,
      });
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    const pageWidthMm = 210;
    const pageHeightMm = 297;
    const imgData = canvas.toDataURL('image/png');
    const imgWidthMm = pageWidthMm;
    const imgHeightMm = (canvas.height * imgWidthMm) / canvas.width;

    if (imgHeightMm <= pageHeightMm + 2) {
      const fitHeight = Math.min(imgHeightMm, pageHeightMm);
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidthMm, fitHeight);
    } else {
      let heightLeft = imgHeightMm;
      let position = 0;
      pdf.addImage(imgData, 'PNG', 0, position, imgWidthMm, imgHeightMm);
      heightLeft -= pageHeightMm;
      while (heightLeft > 1) {
        position = heightLeft - imgHeightMm;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidthMm, imgHeightMm);
        heightLeft -= pageHeightMm;
      }
    }

    const fileName = `${pdfTitleStem}.pdf`;
    if (Capacitor.isNativePlatform()) {
      const dataUri = pdf.output('datauristring');
      const base64Data = dataUri.includes('base64,') ? dataUri.split('base64,')[1] : dataUri;
      const res = await NativePdf.savePdfToDownloads({
        fileName,
        base64Data,
        openAfterSave: true,
      });
      return res?.saved ? res.path || fileName : null;
    }

    pdf.save(fileName);
    return fileName;
  } catch (err) {
    console.error('[A4 PDF]', err);
    return null;
  } finally {
    iframe.remove();
  }
}
