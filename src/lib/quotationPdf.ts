import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { GlobalSettings, Quotation } from '../types/smarthome';

function formatMoney(amount: number, currencySymbol: string): string {
  const prefix = currencySymbol === '₹' ? 'INR ' : `${currencySymbol} `;
  return `${prefix}${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function downloadQuotationPdf(quotation: Quotation, settings: GlobalSettings): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 86, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(settings.companyName || 'SmartHome Desk', 40, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${settings.companyEmail}  |  ${settings.companyPhone}  |  ${settings.companyAddress}`,
    40,
    58
  );

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('QUOTATION', pageWidth - 40, 38, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Ref: ${quotation.quotationNumber}`, pageWidth - 40, 56, { align: 'right' });
  doc.text(`Status: ${quotation.status}`, pageWidth - 40, 70, { align: 'right' });

  // Customer & Meta info
  let cursorY = 114;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Prepared For', 40, cursorY);
  doc.text('Quotation Details', pageWidth / 2 + 20, cursorY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(quotation.customerName, 40, cursorY + 16);
  doc.text(quotation.customerEmail, 40, cursorY + 30);
  if (quotation.customerPhone) {
    doc.text(quotation.customerPhone, 40, cursorY + 44);
  }

  const issueDate = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(`Enquiry ID: ${quotation.enquiryId}`, pageWidth / 2 + 20, cursorY + 16);
  doc.text(`Issued: ${issueDate}`, pageWidth / 2 + 20, cursorY + 30);
  doc.text(`Valid Until: ${quotation.validUntil || '14 days'}`, pageWidth / 2 + 20, cursorY + 44);

  cursorY += 72;

  // Recommended Products table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Recommended Automation Hardware', 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 10,
    head: [['Product', 'Brand / Model', 'Match', 'Qty', 'Unit Price', 'Total']],
    body: quotation.items.map((item) => [
      `${item.name}\nSKU: ${item.sku}`,
      `${item.brand} (${item.modelNumber})`,
      `${item.compatibilityScore}%`,
      String(item.quantity),
      formatMoney(item.unitPrice, settings.currencySymbol),
      formatMoney(item.lineTotal, settings.currencySymbol),
    ]),
    styles: { fontSize: 8.5, cellPadding: 6, textColor: [30, 41, 59] },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
    margin: { left: 40, right: 40 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  cursorY = ((doc as any).lastAutoTable?.finalY ?? cursorY + 60) + 22;

  // Additional Accessories table
  if (quotation.accessories.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('2. Required Hubs, Controllers & Accessories', 40, cursorY);

    autoTable(doc, {
      startY: cursorY + 10,
      head: [['Accessory', 'Brand / Model', 'Requirement Reason', 'Qty', 'Unit Price', 'Total']],
      body: quotation.accessories.map((acc) => [
        acc.name,
        `${acc.brand} (${acc.modelNumber})`,
        acc.reason,
        String(acc.quantity),
        formatMoney(acc.unitPrice, settings.currencySymbol),
        formatMoney(acc.lineTotal, settings.currencySymbol),
      ]),
      styles: { fontSize: 8.5, cellPadding: 6, textColor: [30, 41, 59] },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
      margin: { left: 40, right: 40 },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    cursorY = ((doc as any).lastAutoTable?.finalY ?? cursorY + 60) + 22;
  }

  // Summary box
  if (cursorY > 640) {
    doc.addPage();
    cursorY = 50;
  }

  const summaryX = pageWidth - 260;
  const valX = pageWidth - 40;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(summaryX - 16, cursorY, 236, 134, 4, 4, 'FD');

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.text('Hardware & Accessories Subtotal', summaryX, cursorY + 22);
  doc.text(formatMoney(quotation.subtotal, settings.currencySymbol), valX, cursorY + 22, {
    align: 'right',
  });

  doc.text('Installation & Commissioning', summaryX, cursorY + 42);
  doc.text(
    formatMoney(quotation.installationCharge, settings.currencySymbol),
    valX,
    cursorY + 42,
    { align: 'right' }
  );

  doc.text('Discount', summaryX, cursorY + 62);
  doc.text(
    `- ${formatMoney(quotation.discountAmount, settings.currencySymbol)}`,
    valX,
    cursorY + 62,
    { align: 'right' }
  );

  doc.text(`Tax (${quotation.taxRate}%)`, summaryX, cursorY + 82);
  doc.text(formatMoney(quotation.taxAmount, settings.currencySymbol), valX, cursorY + 82, {
    align: 'right',
  });

  doc.setDrawColor(203, 213, 225);
  doc.line(summaryX, cursorY + 94, valX, cursorY + 94);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Final Estimated Total', summaryX, cursorY + 114);
  doc.text(formatMoney(quotation.finalTotal, settings.currencySymbol), valX, cursorY + 114, {
    align: 'right',
  });

  // Notes & Terms
  let textY = cursorY + 16;
  if (quotation.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Engineer Notes', 40, textY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(quotation.notes, 250);
    doc.text(noteLines, 40, textY + 14);
  }

  const termsY = Math.max(cursorY + 154, textY + 80);
  if (settings.quotationTerms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Terms & Conditions', 40, termsY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const termsLines = doc.splitTextToSize(settings.quotationTerms, pageWidth - 80);
    doc.text(termsLines, 40, termsY + 14);
  }

  doc.save(`${quotation.quotationNumber}.pdf`);
}
