import { AppLanguage, AppStateData, Sale } from '../types';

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

export function openFormalA4Pdf(
  sale: Sale,
  state: AppStateData,
  lang: AppLanguage
): boolean {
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

  const logoHtml = settings.companyLogoDataUrl
    ? `<img src="${settings.companyLogoDataUrl}" alt="Logo" style="max-height:64px;max-width:170px;object-fit:contain;" />`
    : `<div style="width:52px;height:52px;border-radius:12px;background:#0F172A;color:#F59E0B;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22px;letter-spacing:1px;">VG</div>`;

  const companyAddress = settings.companyAddress || 'Yangon, Myanmar';
  const companyPhone = settings.companyPhone || '';
  const companyEmail = settings.companyEmail || '';
  const bankInfo = settings.companyBankInfo || '';
  const terms = isQuote
    ? settings.quotationTerms ||
      '1. Prices are quoted in Myanmar Kyat (MMK) and valid for 7 days from quotation date.\n2. Delivery schedule will be confirmed upon order confirmation.'
    : settings.invoiceTerms ||
      '1. Goods sold are inspected and delivered in good condition.\n2. Please check sizes and quantities upon delivery.';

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

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${esc(docTitle)} #${esc(sale.invoiceNo)} - ${esc(settings.companyName)}</title>
  <style>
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
    .toolbar {
      position: sticky; top: 0; z-index: 10;
      background: #0F172A; color: #FFF; padding: 10px 18px;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .toolbar button {
      background: #F59E0B; color: #0F172A; border: none; padding: 8px 18px;
      border-radius: 8px; font-weight: 800; font-size: 13px; cursor: pointer;
    }
    .page {
      width: 210mm; min-height: 297mm; margin: 16px auto; background: #FFF;
      padding: 16mm 16mm 14mm; box-shadow: 0 8px 30px rgba(15,23,42,0.12);
      display: flex; flex-direction: column;
    }
    .header {
      display: flex; justify-content: space-between; align-items: flex-start;
      border-bottom: 3px solid #0F172A; padding-bottom: 14px; margin-bottom: 18px;
    }
    .brand { display: flex; gap: 14px; align-items: flex-start; max-width: 60%; }
    .company-name { font-size: 20px; font-weight: 900; color: #0F172A; margin: 0; letter-spacing: 0.3px; }
    .company-meta { font-size: 11px; color: #475569; margin-top: 4px; line-height: 1.5; white-space: pre-line; }
    .doc-box { text-align: right; }
    .doc-title { font-size: 22px; font-weight: 900; color: #0F172A; letter-spacing: 1px; margin: 0; }
    .doc-sub { font-size: 12px; color: #D97706; font-weight: 700; margin-top: 2px; }
    .doc-badge {
      display: inline-block; margin-top: 8px; padding: 3px 10px; border-radius: 999px;
      font-size: 10px; font-weight: 800; border: 1.5px solid ${statusColor}; color: ${statusColor};
    }
    .meta-grid {
      display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; margin-bottom: 18px;
    }
    .box {
      border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 14px; background: #F8FAFC;
    }
    .box-title {
      font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px;
      color: #64748B; margin-bottom: 6px;
    }
    .meta-row { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; gap: 8px; }
    .meta-row span:first-child { color: #64748B; }
    .meta-row span:last-child { font-weight: 700; color: #0F172A; text-align: right; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12px; }
    thead th {
      background: #0F172A; color: #FFF; padding: 9px 10px; font-weight: 700; font-size: 11px;
      text-transform: uppercase; letter-spacing: 0.4px;
    }
    tbody td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; }
    tbody tr:nth-child(even) { background: #F8FAFC; }
    .totals-wrap { display: flex; justify-content: space-between; gap: 20px; align-items: flex-start; margin-top: 4px; }
    .notes-col { flex: 1; font-size: 11px; color: #475569; line-height: 1.6; }
    .totals-box { width: 260px; border: 1px solid #CBD5E1; border-radius: 10px; overflow: hidden; }
    .t-row { display: flex; justify-content: space-between; padding: 8px 12px; font-size: 12px; border-bottom: 1px solid #E2E8F0; }
    .t-row.grand { background: #0F172A; color: #FFF; font-size: 14px; font-weight: 900; border-bottom: none; }
    .t-row.due { background: #FEF2F2; color: #B91C1C; font-weight: 800; border-bottom: none; }
    .bank-box {
      margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: #FFFBEB;
      border: 1px solid #FDE68A; font-size: 11px; color: #78350F; white-space: pre-line;
    }
    .terms-box {
      margin-top: 10px; font-size: 10.5px; color: #64748B; white-space: pre-line; line-height: 1.5;
    }
    .signatures {
      margin-top: auto; padding-top: 28px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px;
    }
    .sig-line {
      border-top: 1.5px solid #94A3B8; padding-top: 6px; text-align: center;
      font-size: 11px; color: #475569; font-weight: 600;
    }
    @media print {
      body { background: #FFF; }
      .toolbar { display: none !important; }
      .page { width: 100%; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div style="font-weight:700;font-size:13px;">${esc(docTitle)} #${esc(sale.invoiceNo)} (A4 Formal PDF)</div>
    <button onclick="window.print()">Print / Save as A4 PDF</button>
  </div>

  <div class="page">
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
        <div class="box-title">${isQuote ? 'Quotation For / ဖောက်သည်' : 'Bill To / ဖောက်သည်'}</div>
        <div style="font-size:14px;font-weight:800;color:#0F172A;margin-bottom:4px;">${esc(sale.customerName)}</div>
        ${customer?.phone ? `<div style="font-size:11.5px;color:#475569;">Phone: ${esc(customer.phone)}</div>` : ''}
        ${customer?.address ? `<div style="font-size:11.5px;color:#475569;">Address: ${esc(customer.address)}</div>` : ''}
        ${sale.deliverySite ? `<div style="font-size:11.5px;color:#475569;">Delivery: ${esc(sale.deliverySite)}</div>` : ''}
      </div>
      <div class="box">
        <div class="box-title">Document Details</div>
        <div class="meta-row"><span>${isQuote ? 'Quote No:' : 'Invoice No:'}</span><span>#${esc(sale.invoiceNo)}</span></div>
        <div class="meta-row"><span>Date:</span><span>${esc(sale.saleDate)}</span></div>
        ${sale.creditDueDate && sale.unpaidMmk > 0 ? `<div class="meta-row"><span>Due Date:</span><span style="color:#B91C1C;">${esc(sale.creditDueDate)}</span></div>` : ''}
        <div class="meta-row"><span>Batch:</span><span>${esc(batchLabel)}</span></div>
        <div class="meta-row"><span>Warehouse:</span><span>${esc(wh?.name || 'Dagon Sait Kan')}</span></div>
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

    <div class="totals-wrap">
      <div class="notes-col">
        ${sale.notes ? `<div><strong>Notes:</strong> ${esc(sale.notes)}</div>` : ''}
        ${bankInfo ? `<div class="bank-box"><strong>Payment / Bank Details:</strong>\n${esc(bankInfo)}</div>` : ''}
        <div class="terms-box"><strong>Terms & Conditions:</strong>\n${esc(terms)}</div>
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
  </div>
</body>
</html>`;

  const w = window.open('', '_blank', 'width=920,height=1050');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}
