import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { formatINR, roundMoney, todayIsoDate } from '../../utils/calculations';
import type { BusinessId } from '../../types/product';
import type { BusinessPayment, Invoice, PaymentMethod } from '../../types/business';
import {
  Plus,
  Search,
  AlertTriangle,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Cheque',
  'Other',
];

export const AdminPaymentsLedger: React.FC = () => {
  const [payments, setPayments] = useState<BusinessPayment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessId>('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [includeReversed, setIncludeReversed] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Record modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [form, setForm] = useState({
    invoiceId: '',
    amount: 0,
    paymentDate: todayIsoDate(),
    method: 'UPI' as PaymentMethod,
    transactionReference: '',
    notes: '',
  });

  // Reverse modal
  const [reverseTarget, setReverseTarget] = useState<BusinessPayment | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseBusy, setReverseBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [payList, invList] = await Promise.all([
        businessApi.getPayments({
          businessId: businessFilter === 'all' ? undefined : businessFilter,
          method: methodFilter === 'all' ? undefined : methodFilter,
          includeReversed,
          search: search.trim() || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        businessApi.getInvoices({ status: 'Finalized' }),
      ]);
      setPayments(payList);
      setInvoices(invList.filter((i) => i.outstandingBalance > 0));
    } catch (err: any) {
      setError(err?.message || 'Could not load payments.');
    } finally {
      setLoading(false);
    }
  }, [businessFilter, methodFilter, includeReversed, search, fromDate, toDate]);

  useEffect(() => {
    const t = window.setTimeout(() => loadData(), 180);
    return () => window.clearTimeout(t);
  }, [loadData]);

  const totalCollected = useMemo(
    () =>
      roundMoney(
        payments.filter((p) => !p.reversed).reduce((s, p) => s + (p.amount || 0), 0)
      ),
    [payments]
  );

  const openModal = () => {
    setFormError(null);
    setDupWarning(null);
    const firstInv = invoices[0];
    setForm({
      invoiceId: firstInv?.id || '',
      amount: firstInv?.outstandingBalance || 0,
      paymentDate: todayIsoDate(),
      method: 'UPI',
      transactionReference: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const submitPayment = async (allowDuplicate = false) => {
    if (!form.invoiceId || form.amount <= 0) {
      setFormError('Select an invoice and enter an amount greater than 0.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await businessApi.recordPayment({
        invoiceId: form.invoiceId,
        amount: Number(form.amount),
        paymentDate: form.paymentDate,
        method: form.method,
        transactionReference: form.transactionReference.trim(),
        notes: form.notes.trim(),
        allowDuplicate,
      });
      setModalOpen(false);
      setDupWarning(null);
      setNotice('Payment recorded successfully.');
      await loadData();
    } catch (err: any) {
      if (err?.status === 409) {
        setDupWarning(err?.message || 'Possible duplicate payment detected.');
      } else {
        setFormError(err?.message || 'Could not record payment.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget || !reverseReason.trim()) return;
    setReverseBusy(true);
    setError(null);
    try {
      await businessApi.reversePayment(reverseTarget.id, reverseReason.trim());
      setReverseTarget(null);
      setReverseReason('');
      setNotice('Payment reversed and invoice balance recalculated.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not reverse payment.');
    } finally {
      setReverseBusy(false);
    }
  };

  return (
    <AdminLayout
      title="Payments"
      subtitle="Record advance, partial, or full payments against finalized invoices"
      primaryAction={
        <button
          type="button"
          onClick={openModal}
          disabled={invoices.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4 text-[#EAB01E]" />
          <span>Record Payment</span>
        </button>
      }
    >
      <div className="space-y-5">
        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>{notice}</span>
            </div>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="text-xs text-gray-500">Valid Payments Collected (Filtered)</div>
            <div className="text-2xl font-bold text-emerald-700 tabular-nums">
              {formatINR(totalCollected)}
            </div>
          </div>
          <div className="text-xs text-gray-500">
            Reversed entries are excluded from collected totals and kept for audit trail.
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer, invoice #, reference..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>

            <select
              value={businessFilter}
              onChange={(e) => setBusinessFilter(e.target.value as 'all' | BusinessId)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
            >
              <option value="all">All Businesses</option>
              <option value="metapro">MetaPro Enterprises</option>
              <option value="kumar-pvc">Kumar PVC</option>
            </select>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
            >
              <option value="all">All Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
            <div className="flex items-center gap-2">
              <span>Date Range:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs"
              />
              <span>to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs"
              />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeReversed}
                onChange={(e) => setIncludeReversed(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span>Show Reversed Payments</span>
            </label>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading payments...</div>
          ) : payments.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-gray-800">No payments recorded yet</p>
              <p className="text-xs text-gray-500">
                Record payments from this ledger or directly inside any invoice.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Customer / Business</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-xs">
                  {payments.map((p) => (
                    <tr
                      key={p.id}
                      className={`hover:bg-gray-50 ${p.reversed ? 'opacity-60 bg-gray-50/50' : ''}`}
                    >
                      <td className="py-3 px-5 font-mono whitespace-nowrap">{p.paymentDate}</td>
                      <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap">
                        <Link
                          to={`/admin/invoices/${p.invoiceId}`}
                          className="text-[#08142C] hover:underline"
                        >
                          {p.invoiceNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-gray-900">{p.customerName}</div>
                        <div className="text-[11px] text-gray-500">{p.businessName}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{p.method}</td>
                      <td className="py-3 px-4 font-mono text-gray-600">
                        {p.transactionReference || '—'}
                        {p.reversed && (
                          <div className="font-sans text-[11px] text-red-700">
                            Reversed: {p.reversalReason}
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap ${
                          p.reversed ? 'line-through text-gray-400' : 'text-emerald-700'
                        }`}
                      >
                        {formatINR(p.amount)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {!p.reversed && (
                          <button
                            type="button"
                            onClick={() => {
                              setReverseReason('');
                              setReverseTarget(p);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-medium cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reverse</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">Record Payment</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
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
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                  {formError}
                </div>
              )}
              {dupWarning && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-2">
                  <p>{dupWarning}</p>
                  <button
                    type="button"
                    onClick={() => submitPayment(true)}
                    className="px-3 py-1.5 rounded bg-[#08142C] text-white font-semibold cursor-pointer"
                  >
                    Record Anyway
                  </button>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Invoice *</label>
                <select
                  required
                  value={form.invoiceId}
                  onChange={(e) => {
                    const inv = invoices.find((i) => i.id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      invoiceId: e.target.value,
                      amount: inv ? inv.outstandingBalance : 0,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                >
                  <option value="">Select unpaid invoice...</option>
                  {invoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} — {inv.customerSnapshot.name} (Due:{' '}
                      {formatINR(inv.outstandingBalance)})
                    </option>
                  ))}
                </select>
              </div>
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
                    value={form.amount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={form.paymentDate}
                    onChange={(e) => setForm((p) => ({ ...p, paymentDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={form.method}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, method: e.target.value as PaymentMethod }))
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
                  Transaction Reference
                </label>
                <input
                  type="text"
                  value={form.transactionReference}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, transactionReference: e.target.value }))
                  }
                  placeholder="UPI UTR / Cheque No / Bank Ref"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#08142C] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reverse Payment Modal */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">Reverse Payment?</h3>
              <button type="button" onClick={() => setReverseTarget(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleReverse} className="p-6 space-y-4">
              <p className="text-xs text-gray-600">
                Reverse <strong>{formatINR(reverseTarget.amount)}</strong> on invoice{' '}
                <strong>{reverseTarget.invoiceNumber}</strong>? The invoice balance will recalculate
                immediately and the reversal will be kept in the audit trail.
              </p>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Reason for Reversal *
                </label>
                <textarea
                  rows={2}
                  required
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="e.g. Cheque bounced, duplicate entry..."
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reverseBusy}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {reverseBusy ? 'Reversing...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
