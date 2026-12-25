import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import type { BusinessPayment, Invoice } from '../types/business.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../../public');

function money(val: number): string {
  const num = Number.isFinite(val) ? val : 0;
  return `INR ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveSafeLocalLogo(logoUrl?: string): string | null {
  if (!logoUrl || !logoUrl.startsWith('/')) return null;
  const candidate = path.resolve(PUBLIC_DIR, `.${logoUrl}`);
  if (!candidate.startsWith(PUBLIC_DIR + path.sep)) return null;
  if (!fs.existsSync(candidate)) return null;
  const ext = path.extname(candidate).toLowerCase();
  if (!['.png', '.jpg', '.jpeg'].includes(ext)) return null;
  return candidate;
}

export function generateInvoicePdfBuffer(
  invoice: Invoice,
  payments: BusinessPayment[]
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const biz = invoice.businessSnapshot;
    const cust = invoice.customerSnapshot;
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const leftX = doc.page.margins.left;

    // Header band
    doc.rect(leftX, 38, pageWidth, 6).fill('#08142C');
    let y = 56;

    // Optional local logo
    const logoPath = resolveSafeLocalLogo(biz.logoUrl);
    let titleX = leftX;
    if (logoPath) {
      try {
        doc.image(logoPath, leftX, y, { fit: [52, 52] });
        titleX = leftX + 62;
      } catch {
        // Skip invalid logo file safely
      }
    }

    doc.fillColor('#08142C').font('Helvetica-Bold').fontSize(17).text(biz.name, titleX, y);
    let bizMetaY = y + 22;
    doc.font('Helvetica').fontSize(8.5).fillColor('#444444');
    if (biz.address) {
      doc.text(biz.address, titleX, bizMetaY, { width: 290 });
      bizMetaY = doc.y + 2;
    }
    const contactParts = [biz.phone ? `Phone: ${biz.phone}` : '', biz.email ? `Email: ${biz.email}` : ''].filter(Boolean);
    if (contactParts.length > 0) {
      doc.text(contactParts.join('  |  '), titleX, bizMetaY, { width: 290 });
      bizMetaY = doc.y + 2;
    }
    if (biz.gstEnabled && biz.gstin) {
      doc.font('Helvetica-Bold').text(`GSTIN: ${biz.gstin}`, titleX, bizMetaY);
      bizMetaY = doc.y + 2;
    }

    // Invoice label block (right)
    const rightColX = leftX + pageWidth - 190;
    doc
      .fillColor('#08142C')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text(biz.gstEnabled && biz.gstin ? 'TAX INVOICE' : 'FINAL INVOICE', rightColX, y, {
        width: 190,
        align: 'right',
      });
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#111111').text(invoice.invoiceNumber, rightColX, y + 22, {
      width: 190,
      align: 'right',
    });
    doc.font('Helvetica').fontSize(8.5).fillColor('#444444');
    doc.text(`Invoice Date: ${invoice.invoiceDate}`, rightColX, y + 38, {
      width: 190,
      align: 'right',
    });
    if (invoice.dueDate) {
      doc.text(`Due Date: ${invoice.dueDate}`, rightColX, y + 50, {
        width: 190,
        align: 'right',
      });
    }
    const statusLabel = invoice.status === 'Cancelled' ? 'CANCELLED' : invoice.paymentStatus.toUpperCase();
    doc
      .font('Helvetica-Bold')
      .fillColor(
        invoice.status === 'Cancelled'
          ? '#B91C1C'
          : invoice.paymentStatus === 'Paid'
          ? '#047857'
          : '#92400E'
      )
      .text(`Status: ${statusLabel}`, rightColX, y + 63, { width: 190, align: 'right' });

    y = Math.max(bizMetaY, y + 84) + 12;
    doc.moveTo(leftX, y).lineTo(leftX + pageWidth, y).strokeColor('#D1D5DB').lineWidth(0.8).stroke();
    y += 12;

    if (invoice.status === 'Cancelled') {
      doc.rect(leftX, y, pageWidth, 26).fill('#FEF2F2');
      doc
        .fillColor('#B91C1C')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(
          `CANCELLED INVOICE${invoice.cancellationReason ? ` — Reason: ${invoice.cancellationReason}` : ''}`,
          leftX + 10,
          y + 8
        );
      y += 38;
    }

    // Customer & Project Details
    const colW = (pageWidth - 20) / 2;
    doc.fillColor('#6B7280').font('Helvetica-Bold').fontSize(8).text('BILL TO', leftX, y);
    doc.fillColor('#6B7280').font('Helvetica-Bold').fontSize(8).text('PROJECT / SITE', leftX + colW + 20, y);
    y += 12;

    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(10).text(cust.name, leftX, y, { width: colW });
    let custY = doc.y + 2;
    doc.font('Helvetica').fontSize(8.5).fillColor('#374151');
    if (cust.billingAddress) {
      doc.text(cust.billingAddress, leftX, custY, { width: colW });
      custY = doc.y + 1;
    }
    const locLine = [cust.city, cust.state, cust.pinCode].filter(Boolean).join(', ');
    if (locLine) {
      doc.text(locLine, leftX, custY, { width: colW });
      custY = doc.y + 1;
    }
    if (cust.mobile) {
      doc.text(`Phone: ${cust.mobile}`, leftX, custY, { width: colW });
      custY = doc.y + 1;
    }
    if (cust.email) {
      doc.text(`Email: ${cust.email}`, leftX, custY, { width: colW });
      custY = doc.y + 1;
    }

    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(10).text(invoice.projectName, leftX + colW + 20, y, {
      width: colW,
    });
    let projY = doc.y + 2;
    doc.font('Helvetica').fontSize(8.5).fillColor('#374151');
    if (invoice.projectSiteAddress) {
      doc.text(invoice.projectSiteAddress, leftX + colW + 20, projY, { width: colW });
      projY = doc.y + 2;
    }

    y = Math.max(custY, projY) + 16;

    // Items Table Header
    const colDesc = leftX;
    const colQty = leftX + 255;
    const colUnit = leftX + 305;
    const colRate = leftX + 365;
    const colTotal = leftX + 435;

    const drawTableHeader = () => {
      doc.rect(leftX, y, pageWidth, 22).fill('#08142C');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
      doc.text('DESCRIPTION', colDesc + 8, y + 7, { width: 240 });
      doc.text('QTY', colQty, y + 7, { width: 45, align: 'right' });
      doc.text('UNIT', colUnit + 4, y + 7, { width: 55 });
      doc.text('RATE', colRate, y + 7, { width: 65, align: 'right' });
      doc.text('AMOUNT', colTotal, y + 7, { width: 70, align: 'right' });
      y += 22;
    };

    const ensureSpace = (needed: number) => {
      if (y + needed > doc.page.height - doc.page.margins.bottom - 30) {
        doc.addPage();
        y = doc.page.margins.top;
        return true;
      }
      return false;
    };

    drawTableHeader();

    const rows = [
      ...invoice.items.map((it) => ({
        description: it.description,
        sub: it.notes || '',
        qty: String(it.quantity),
        unit: it.unit || 'Unit',
        rate: it.unitPrice,
        amount: it.totalAmount,
      })),
      ...(invoice.labourCharges > 0
        ? [{ description: 'Labour Charges', sub: '', qty: '1', unit: 'Lump Sum', rate: invoice.labourCharges, amount: invoice.labourCharges }]
        : []),
      ...(invoice.installationCharges > 0
        ? [{ description: 'Installation Charges', sub: '', qty: '1', unit: 'Lump Sum', rate: invoice.installationCharges, amount: invoice.installationCharges }]
        : []),
      ...(invoice.transportationCharges > 0
        ? [{ description: 'Transportation Charges', sub: '', qty: '1', unit: 'Lump Sum', rate: invoice.transportationCharges, amount: invoice.transportationCharges }]
        : []),
      ...(invoice.additionalCharges > 0
        ? [{ description: 'Additional Charges', sub: '', qty: '1', unit: 'Lump Sum', rate: invoice.additionalCharges, amount: invoice.additionalCharges }]
        : []),
    ];

    rows.forEach((row, idx) => {
      const descHeight = doc.heightOfString(row.description, { width: 240 });
      const rowH = Math.max(22, descHeight + (row.sub ? 12 : 10));
      if (ensureSpace(rowH + 10)) {
        drawTableHeader();
      }
      if (idx % 2 === 1) {
        doc.rect(leftX, y, pageWidth, rowH).fill('#F9FAFB');
      }
      doc.fillColor('#111827').font('Helvetica').fontSize(8.5);
      doc.text(row.description, colDesc + 8, y + 6, { width: 240 });
      if (row.sub) {
        doc.fillColor('#6B7280').fontSize(7.5).text(row.sub, colDesc + 8, y + 6 + descHeight + 1, { width: 240 });
      }
      doc.fillColor('#111827').fontSize(8.5);
      doc.text(row.qty, colQty, y + 6, { width: 45, align: 'right' });
      doc.text(row.unit, colUnit + 4, y + 6, { width: 55 });
      doc.text(row.rate.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), colRate, y + 6, {
        width: 65,
        align: 'right',
      });
      doc.font('Helvetica-Bold').text(
        row.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        colTotal,
        y + 6,
        { width: 70, align: 'right' }
      );
      y += rowH;
      doc.moveTo(leftX, y).lineTo(leftX + pageWidth, y).strokeColor('#E5E7EB').lineWidth(0.5).stroke();
    });

    y += 14;
    ensureSpace(120);

    // Summary Totals Block (right side)
    const sumX = leftX + pageWidth - 230;
    const drawSumRow = (label: string, val: string, bold = false, accentColor = '#111827') => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 8.5).fillColor('#4B5563').text(label, sumX, y, { width: 120 });
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 8.5).fillColor(accentColor).text(val, sumX + 120, y, { width: 110, align: 'right' });
      y += bold ? 18 : 14;
    };

    drawSumRow('Subtotal', money(invoice.subtotal));
    if (invoice.discount > 0) {
      drawSumRow('Discount', `- ${money(invoice.discount)}`);
    }
    if (invoice.taxEnabled && invoice.taxAmount > 0) {
      drawSumRow(`${biz.taxLabel || 'GST'} (${invoice.taxRate}%)`, money(invoice.taxAmount));
    }
    doc.moveTo(sumX, y - 2).lineTo(sumX + 230, y - 2).strokeColor('#9CA3AF').lineWidth(0.7).stroke();
    y += 4;
    drawSumRow('Final Amount', money(invoice.finalAmount), true, '#08142C');
    drawSumRow('Payments Received', money(invoice.amountPaid), false, '#047857');
    drawSumRow(
      'Balance Due',
      money(invoice.status === 'Cancelled' ? 0 : invoice.outstandingBalance),
      true,
      invoice.outstandingBalance > 0 && invoice.status !== 'Cancelled' ? '#B91C1C' : '#047857'
    );

    // Payment History (non-reversed)
    const validPayments = payments.filter((p) => !p.reversed);
    if (validPayments.length > 0) {
      y += 14;
      ensureSpace(60);
      doc.fillColor('#08142C').font('Helvetica-Bold').fontSize(9).text('PAYMENT HISTORY', leftX, y);
      y += 14;
      doc.font('Helvetica').fontSize(8).fillColor('#374151');
      validPayments.forEach((p) => {
        ensureSpace(16);
        const ref = p.transactionReference ? ` (Ref: ${p.transactionReference})` : '';
        doc.text(`${p.paymentDate}  •  ${p.method}${ref}`, leftX, y, { width: 340 });
        doc.font('Helvetica-Bold').text(money(p.amount), leftX + 350, y, { width: pageWidth - 350, align: 'right' });
        doc.font('Helvetica');
        y += 13;
      });
    }

    // Optional Bank Details (only if owner configured them)
    if (biz.bankAccountNumber || biz.upiId) {
      y += 14;
      ensureSpace(65);
      doc.fillColor('#08142C').font('Helvetica-Bold').fontSize(9).text('BANK / PAYMENT DETAILS', leftX, y);
      y += 12;
      doc.font('Helvetica').fontSize(8.2).fillColor('#374151');
      if (biz.bankAccountHolder) doc.text(`Account Name: ${biz.bankAccountHolder}`, leftX, y), (y = doc.y + 1);
      if (biz.bankName) doc.text(`Bank: ${biz.bankName}${biz.bankBranch ? `, ${biz.bankBranch}` : ''}`, leftX, y), (y = doc.y + 1);
      if (biz.bankAccountNumber) doc.text(`Account Number: ${biz.bankAccountNumber}`, leftX, y), (y = doc.y + 1);
      if (biz.bankIfsc) doc.text(`IFSC Code: ${biz.bankIfsc}`, leftX, y), (y = doc.y + 1);
      if (biz.upiId) doc.text(`UPI ID: ${biz.upiId}`, leftX, y), (y = doc.y + 1);
    }

    // Notes & Terms
    if (invoice.notes) {
      y += 12;
      ensureSpace(40);
      doc.fillColor('#08142C').font('Helvetica-Bold').fontSize(8.5).text('NOTES', leftX, y);
      y += 11;
      doc.font('Helvetica').fontSize(8).fillColor('#374151').text(invoice.notes, leftX, y, { width: pageWidth });
      y = doc.y + 2;
    }

    if (biz.invoiceTerms) {
      y += 10;
      ensureSpace(40);
      doc.fillColor('#08142C').font('Helvetica-Bold').fontSize(8.5).text('TERMS', leftX, y);
      y += 11;
      doc.font('Helvetica').fontSize(8).fillColor('#374151').text(biz.invoiceTerms, leftX, y, { width: pageWidth });
    }

    doc.end();
  });
}
