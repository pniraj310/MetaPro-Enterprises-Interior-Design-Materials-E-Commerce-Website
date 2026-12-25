import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { formatINR, normalizeDigits, todayIsoDate } from '../../utils/calculations';
import type { BusinessPayment, Invoice, PaymentMethod } from '../../types/business';
import {
  ArrowLeft,
  Download,
  Printer,
  Mail,
  MessageCircle,
  Share2,
  CreditCard,
  Ban,
  AlertTriangle,
  Check,
  X,
} from 'lucide-react';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Cheque',
  'Other',
];

export const AdminInvoiceDetail: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [payments, setPayments] = useState<BusinessPayment[]>([]);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [pdfBusy, setPdfBusy] = useState(false);

  // Payment modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [paySaving, setPaySaving] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payDupWarning, setPayDupWarning] = useState<string | null>(null);
  const [payForm, setPayForm] = useState({
    amount: 0,
    paymentDate: todayIsoDate(),
    method: 'UPI' as PaymentMethod,
    transactionReference: '',
    notes: '',
  });

  // Email modal
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailResult, setEmailResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Cancel modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, emailStat] = await Promise.all([
        businessApi.getInvoiceDetail(id),
        businessApi.getEmailStatus().catch(() => ({ smtpConfigured: false })),
      ]);
      setInvoice(detail.invoice);
      setPayments(detail.payments);
      setSmtpConfigured(Boolean(emailStat.smtpConfigured));
      setEmailTo(detail.invoice.customerSnapshot.email || '');
      setPayForm((prev) => ({
        ...prev,
        amount: detail.invoice.outstandingBalance || 0,
      }));
    } catch (err: any) {
      setError(err?.message || 'Could not load invoice.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadPdf = async () => {
    if (!invoice) return;
    setPdfBusy(true);
    setError(null);
    try {
      const blob = await businessApi.fetchInvoicePdfBlob(invoice.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: any) {
      setError(err?.message || 'Could not download PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDeviceSharePdf = async () => {
    if (!invoice) return;
    try {
      const blob = await businessApi.fetchInvoicePdfBlob(invoice.id);
      const file = new File([blob], `${invoice.invoiceNumber}.pdf`, {
        type: 'application/pdf',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber}`,
          text: `${invoice.businessName} — Invoice ${invoice.invoiceNumber} (${formatINR(
            invoice.finalAmount
          )})`,
          files: [file],
        });
      } else {
        setNotice(
          'Your browser does not support direct PDF file sharing. Please download the PDF and attach it manually.'
        );
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setError(err?.message || 'Could not share invoice PDF.');
      }
    }
  };

  const handleWhatsAppShare = () => {
    if (!invoice) return;
    const phone = normalizeDigits(invoice.customerSnapshot.mobile);
    const fullPhone = phone.length === 10 ? `91${phone}` : phone;
    const msg = [
      `Hello ${invoice.customerSnapshot.name},`,
      `Here are your invoice details from ${invoice.businessName}:`,
      `Invoice No: ${invoice.invoiceNumber}`,
      `Date: ${invoice.invoiceDate}`,
      `Project: ${invoice.projectName}`,
      `Total Amount: ${formatINR(invoice.finalAmount)}`,
      `Paid: ${formatINR(invoice.amountPaid)}`,
      `Balance Due: ${formatINR(invoice.outstandingBalance)}`,
      '',
      'Please let us know if you need the PDF bill copy.',
    ].join('\n');
    const url = fullPhone
      ? `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setNotice(
      'WhatsApp opened with invoice summary. Note: WhatsApp links cannot auto-attach PDFs — use "Download PDF" or "Share PDF" to send the file.'
    );
  };

  const submitPayment = async (allowDuplicate = false) => {
    if (!invoice) return;
    if (payForm.amount <= 0) {
      setPayError('Payment amount must be greater than 0.');
      return;
    }
    setPaySaving(true);
    setPayError(null);
    try {
      await businessApi.recordPayment({
        invoiceId: invoice.id,
        amount: Number(payForm.amount),
        paymentDate: payForm.paymentDate,
        method: payForm.method,
        transactionReference: payForm.transactionReference.trim(),
        notes: payForm.notes.trim(),
        allowDuplicate,
      });
      setPayModalOpen(false);
      setPayDupWarning(null);
      setNotice('Payment recorded and invoice balance updated.');
      await loadData();
    } catch (err: any) {
      if (err?.status === 409) {
        setPayDupWarning(
          err?.message || 'A similar payment already exists for this invoice.'
        );
      } else {
        setPayError(err?.message || 'Could not record payment.');
      }
    } finally {
      setPaySaving(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || !emailTo.trim()) return;
    setEmailBusy(true);
    setEmailResult(null);
    try {
      const res = await businessApi.sendInvoiceEmail(
        invoice.id,
        emailTo.trim(),
        emailMessage.trim() || undefined
      );
      if (res.sent) {
        setEmailResult({ ok: true, text: `Email sent successfully to ${emailTo.trim()}.` });
      } else {
        setEmailResult({
          ok: false,
          text: res.error || 'Email could not be sent by the mail server.',
        });
      }
      await loadData();
    } catch (err: any) {
      setEmailResult({
        ok: false,
        text: err?.message || 'Email delivery failed.',
      });
    } finally {
      setEmailBusy(false);
    }
  };

  const handleCancelInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || !cancelReason.trim()) return;
    setCancelBusy(true);
    setError(null);
    try {
      await businessApi.cancelInvoice(invoice.id, cancelReason.trim());
      setCancelModalOpen(false);
      setCancelReason('');
      setNotice('Invoice cancelled with audit trail.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not cancel invoice.');
    } finally {
      setCancelBusy(false);
    }
  };

  if (loading && !invoice) {
    return (
      <AdminLayout title="Invoice Details">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
          Loading invoice...
        </div>
      </AdminLayout>
    );
  }

  if (!invoice) {
    return (
      <AdminLayout title="Invoice Not Found">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center space-y-3">
          <p className="text-sm text-gray-700">{error || 'Invoice not found.'}</p>
          <Link to="/admin/invoices" className="text-sm font-semibold text-[#08142C] hover:underline">
            Back to Invoices
          </Link>
        </div>
      </AdminLayout>
    );
  }

  const biz = invoice.businessSnapshot;
  const cust = invoice.customerSnapshot;
  const hasBankDetails =
    biz.bankName || biz.bankAccountNumber || biz.bankIfsc || biz.upiId;

  return (
    <AdminLayout
      title={invoice.invoiceNumber}
      subtitle={`${biz.name} • ${invoice.projectName}`}
      primaryAction={
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Link
            to="/admin/invoices"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Invoices</span>
          </Link>
          <button
            type="button"
            disabled={pdfBusy}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#EAB01E]" />
            <span>{pdfBusy ? 'Preparing...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-800 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {notice && (
          <div className="print:hidden p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {error && (
          <div className="print:hidden p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Action bar */}
        <div className="print:hidden bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#25D366] hover:bg-[#1fb959] text-white text-xs font-semibold cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Share on WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handleDeviceSharePdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white text-gray-800 text-xs font-semibold cursor-pointer hover:bg-gray-50"
            >
              <Share2 className="w-4 h-4" />
              <span>Share PDF File</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEmailResult(null);
                setEmailModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white text-gray-800 text-xs font-semibold cursor-pointer hover:bg-gray-50"
            >
              <Mail className="w-4 h-4" />
              <span>Send Email</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {invoice.status !== 'Cancelled' && invoice.outstandingBalance > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPayError(null);
                  setPayDupWarning(null);
                  setPayForm((p) => ({ ...p, amount: invoice.outstandingBalance }));
                  setPayModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold cursor-pointer"
              >
                <CreditCard className="w-4 h-4 text-[#EAB01E]" />
                <span>Record Payment</span>
              </button>
            )}
            {invoice.status !== 'Cancelled' && (
              <button
                type="button"
                onClick={() => setCancelModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold cursor-pointer hover:bg-red-100"
              >
                <Ban className="w-4 h-4" />
                <span>Cancel Invoice</span>
              </button>
            )}
          </div>
        </div>

        {/* Printable A4 Invoice Preview */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 sm:p-10 space-y-6 max-w-4xl print:border-0 print:rounded-none print:p-0 print:shadow-none">
          {invoice.status === 'Cancelled' && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
              <strong className="uppercase">Invoice Cancelled</strong>
              {invoice.cancellationReason && ` — Reason: ${invoice.cancellationReason}`}
            </div>
          )}

          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-gray-200 pb-5">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#08142C]">{biz.name}</h2>
              {biz.address && <p className="text-xs text-gray-600 max-w-sm">{biz.address}</p>}
              {biz.phone && <p className="text-xs text-gray-600">Phone: {biz.phone}</p>}
              {biz.email && <p className="text-xs text-gray-600">Email: {biz.email}</p>}
              {biz.gstEnabled && biz.gstin && (
                <p className="text-xs font-mono font-semibold text-gray-800">
                  GSTIN: {biz.gstin}
                </p>
              )}
            </div>

            <div className="sm:text-right space-y-1">
              <div className="text-xs uppercase tracking-wider font-semibold text-gray-500">
                Final Invoice
              </div>
              <div className="text-lg font-mono font-bold text-[#08142C]">
                {invoice.invoiceNumber}
              </div>
              <div className="text-xs text-gray-600 tabular-nums">
                Date: {invoice.invoiceDate}
              </div>
              {invoice.dueDate && (
                <div className="text-xs text-gray-600 tabular-nums">
                  Due Date: {invoice.dueDate}
                </div>
              )}
              <div className="pt-1">
                <span className="inline-block px-2.5 py-0.5 rounded border text-xs font-semibold bg-gray-50 text-gray-800 border-gray-300">
                  {invoice.status === 'Cancelled' ? 'Cancelled' : invoice.paymentStatus}
                </span>
              </div>
            </div>
          </div>

          {/* Bill To / Site */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-gray-500 uppercase tracking-wide text-[11px]">
                Bill To
              </div>
              <div className="text-sm font-bold text-gray-900">{cust.name}</div>
              <div className="font-mono text-gray-700">{cust.mobile}</div>
              {cust.email && <div className="text-gray-600">{cust.email}</div>}
              {cust.billingAddress && <div className="text-gray-600">{cust.billingAddress}</div>}
              {(cust.city || cust.state || cust.pinCode) && (
                <div className="text-gray-600">
                  {[cust.city, cust.state, cust.pinCode].filter(Boolean).join(', ')}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <div className="font-bold text-gray-500 uppercase tracking-wide text-[11px]">
                Project / Work Site
              </div>
              <div className="text-sm font-semibold text-gray-900">{invoice.projectName}</div>
              {invoice.projectSiteAddress && (
                <div className="text-gray-600">{invoice.projectSiteAddress}</div>
              )}
            </div>
          </div>

          {/* Items table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-y border-gray-200 text-gray-600 font-semibold">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Rate</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {invoice.items.map((it, idx) => (
                  <tr key={it.id || idx}>
                    <td className="py-2.5 px-3 tabular-nums text-gray-500">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-gray-900">{it.description}</div>
                      {it.notes && <div className="text-[11px] text-gray-500">{it.notes}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {it.quantity} {it.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatINR(it.unitPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatINR(it.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex flex-col sm:flex-row justify-between gap-6 border-t border-gray-200 pt-4">
            <div className="space-y-3 text-xs max-w-sm">
              {hasBankDetails && (
                <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 space-y-1">
                  <div className="font-bold text-gray-800">Payment Details</div>
                  {biz.bankName && <div>Bank: {biz.bankName}</div>}
                  {biz.bankAccountHolder && <div>A/C Name: {biz.bankAccountHolder}</div>}
                  {biz.bankAccountNumber && (
                    <div className="font-mono">A/C No: {biz.bankAccountNumber}</div>
                  )}
                  {biz.bankIfsc && <div className="font-mono">IFSC: {biz.bankIfsc}</div>}
                  {biz.upiId && <div className="font-mono">UPI ID: {biz.upiId}</div>}
                </div>
              )}
              {invoice.notes && (
                <div>
                  <div className="font-bold text-gray-700">Notes</div>
                  <p className="text-gray-600">{invoice.notes}</p>
                </div>
              )}
              {biz.invoiceTerms && (
                <div>
                  <div className="font-bold text-gray-700">Terms & Conditions</div>
                  <p className="text-gray-600 whitespace-pre-line">{biz.invoiceTerms}</p>
                </div>
              )}
            </div>

            <div className="w-full sm:w-72 space-y-1.5 text-xs">
              {invoice.labourCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Labour Charges</span>
                  <span className="tabular-nums">{formatINR(invoice.labourCharges)}</span>
                </div>
              )}
              {invoice.installationCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Installation Charges</span>
                  <span className="tabular-nums">{formatINR(invoice.installationCharges)}</span>
                </div>
              )}
              {invoice.transportationCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Transportation Charges</span>
                  <span className="tabular-nums">{formatINR(invoice.transportationCharges)}</span>
                </div>
              )}
              {invoice.additionalCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Additional Charges</span>
                  <span className="tabular-nums">{formatINR(invoice.additionalCharges)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-gray-100 pt-1.5">
                <span className="text-gray-700 font-medium">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatINR(invoice.subtotal)}</span>
              </div>
              {invoice.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="tabular-nums">- {formatINR(invoice.discount)}</span>
                </div>
              )}
              {invoice.taxEnabled && (
                <div className="flex justify-between">
                  <span className="text-gray-600">
                    {biz.taxLabel || 'GST'} ({invoice.taxRate}%)
                  </span>
                  <span className="tabular-nums">{formatINR(invoice.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-gray-300 pt-2 text-sm font-bold text-[#08142C]">
                <span>Total Amount</span>
                <span className="tabular-nums">{formatINR(invoice.finalAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Amount Paid</span>
                <span className="tabular-nums">{formatINR(invoice.amountPaid)}</span>
              </div>
              <div className="flex justify-between text-amber-800 font-bold border-t border-gray-200 pt-1.5">
                <span>Balance Due</span>
                <span className="tabular-nums">{formatINR(invoice.outstandingBalance)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Payments & Email Delivery Logs */}
        <div className="print:hidden grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">Payment History</h3>
              <Link
                to="/admin/payments"
                className="text-xs font-semibold text-[#08142C] hover:underline"
              >
                Open Ledger
              </Link>
            </div>
            {payments.length === 0 ? (
              <div className="p-5 text-xs text-gray-500">No payments recorded yet.</div>
            ) : (
              <div className="divide-y divide-gray-200 text-xs">
                {payments.map((p) => (
                  <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-gray-900">
                        {p.method}{' '}
                        {p.reversed && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-[10px] border border-red-200">
                            Reversed
                          </span>
                        )}
                      </div>
                      <div className="text-gray-500 font-mono">{p.paymentDate}</div>
                      {p.transactionReference && (
                        <div className="text-[11px] text-gray-400">Ref: {p.transactionReference}</div>
                      )}
                    </div>
                    <div
                      className={`font-bold tabular-nums ${
                        p.reversed ? 'line-through text-gray-400' : 'text-emerald-700'
                      }`}
                    >
                      {formatINR(p.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Email Delivery History</h3>
            </div>
            {invoice.emailHistory.length === 0 ? (
              <div className="p-5 text-xs text-gray-500">
                No email attempts recorded for this invoice.{' '}
                {!smtpConfigured && (
                  <span className="block mt-1 text-amber-800">
                    SMTP email server is not configured yet.
                  </span>
                )}
              </div>
            ) : (
              <div className="divide-y divide-gray-200 text-xs">
                {invoice.emailHistory.map((h, i) => (
                  <div key={i} className="px-5 py-3 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900">{h.to}</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium ${
                          h.status === 'Sent'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {h.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500">{h.sentAt}</div>
                    {h.error && <div className="text-[11px] text-red-600">{h.error}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">Record Payment</h3>
              <button type="button" onClick={() => setPayModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitPayment(false);
              }}
              className="p-6 space-y-4"
            >
              {payError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                  {payError}
                </div>
              )}
              {payDupWarning && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-2">
                  <p>{payDupWarning}</p>
                  <button
                    type="button"
                    onClick={() => submitPayment(true)}
                    className="px-3 py-1.5 rounded bg-[#08142C] text-white font-semibold cursor-pointer"
                  >
                    Record Anyway
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0.01}
                    step="0.01"
                    value={payForm.amount}
                    onChange={(e) =>
                      setPayForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={payForm.paymentDate}
                    onChange={(e) => setPayForm((p) => ({ ...p, paymentDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={payForm.method}
                  onChange={(e) =>
                    setPayForm((p) => ({ ...p, method: e.target.value as PaymentMethod }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Transaction Reference (Optional)
                </label>
                <input
                  type="text"
                  value={payForm.transactionReference}
                  onChange={(e) =>
                    setPayForm((p) => ({ ...p, transactionReference: e.target.value }))
                  }
                  placeholder="UPI UTR / Cheque No / Bank Ref"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={payForm.notes}
                  onChange={(e) => setPayForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paySaving}
                  className="px-5 py-2 rounded-lg bg-[#08142C] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {paySaving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Modal */}
      {emailModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">Email Invoice PDF</h3>
              <button type="button" onClick={() => setEmailModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSendEmail} className="p-6 space-y-4">
              {!smtpConfigured && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs">
                  SMTP mail server is not configured in environment variables (SMTP_HOST, SMTP_USER,
                  SMTP_PASS). Submitting will report the real server status and will not fake email
                  delivery.
                </div>
              )}
              {emailResult && (
                <div
                  className={`p-3 rounded-lg border text-xs ${
                    emailResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {emailResult.text}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Recipient Email *
                </label>
                <input
                  type="email"
                  required
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Message (Optional)
                </label>
                <textarea
                  rows={3}
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  placeholder="Optional note to include with the invoice PDF"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEmailModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={emailBusy}
                  className="px-5 py-2 rounded-lg bg-[#08142C] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {emailBusy ? 'Sending...' : 'Send Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Invoice Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">Cancel Invoice?</h3>
              <button type="button" onClick={() => setCancelModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleCancelInvoice} className="p-6 space-y-4">
              <p className="text-xs text-gray-600">
                The invoice number <strong>{invoice.invoiceNumber}</strong> remains permanently in
                your records as Cancelled for audit accuracy.
              </p>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Reason for Cancellation *
                </label>
                <textarea
                  rows={2}
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Enter clear reason..."
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
                >
                  Keep Invoice
                </button>
                <button
                  type="submit"
                  disabled={cancelBusy}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {cancelBusy ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
