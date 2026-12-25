import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { formatINR } from '../../utils/calculations';
import type { CustomerHistory } from '../../types/business';
import {
  ArrowLeft,
  FolderKanban,
  Phone,
  Mail,
  MapPin,
  AlertTriangle,
  Plus,
} from 'lucide-react';

export const AdminCustomerHistory: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const [history, setHistory] = useState<CustomerHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    businessApi
      .getCustomerHistory(id)
      .then((data) => {
        if (active) setHistory(data);
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Could not load customer history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <AdminLayout title="Customer History">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
          Loading customer history...
        </div>
      </AdminLayout>
    );
  }

  if (error || !history) {
    return (
      <AdminLayout title="Customer Not Found">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center space-y-3">
          <AlertTriangle className="w-6 h-6 text-red-500 mx-auto" />
          <p className="text-sm text-gray-700">{error || 'Customer not found.'}</p>
          <Link to="/admin/customers" className="text-sm font-semibold text-[#08142C] hover:underline">
            Back to Customers
          </Link>
        </div>
      </AdminLayout>
    );
  }

  const { customer, projects, invoices, payments, enquiries, totalsByBusiness } = history;
  const mp = totalsByBusiness.metapro;
  const kp = totalsByBusiness['kumar-pvc'];

  return (
    <AdminLayout
      title={customer.name}
      subtitle={`Customer History • ${customer.businessName}`}
      primaryAction={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/customers"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Customers</span>
          </Link>
          <Link
            to={`/admin/projects?create=1&customerId=${encodeURIComponent(customer.id)}&businessId=${customer.businessId}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4 text-[#EAB01E]" />
            <span>Create Project</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Profile Card */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1.5">
            <div className="font-bold text-gray-500 uppercase tracking-wide text-[11px]">
              Contact
            </div>
            <div className="flex items-center gap-1.5 font-mono text-sm text-gray-900">
              <Phone className="w-3.5 h-3.5 text-gray-400" />
              <span>{customer.mobile}</span>
            </div>
            {customer.email && (
              <div className="flex items-center gap-1.5 text-gray-700">
                <Mail className="w-3.5 h-3.5 text-gray-400" />
                <span>{customer.email}</span>
              </div>
            )}
            <div className="text-gray-500">Type: {customer.customerType || 'Individual'}</div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-gray-500 uppercase tracking-wide text-[11px]">
              Billing & Site Address
            </div>
            {customer.billingAddress && (
              <div className="text-gray-700">
                <span className="font-semibold">Billing:</span> {customer.billingAddress}
              </div>
            )}
            {customer.siteAddress && (
              <div className="flex items-start gap-1 text-gray-700">
                <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                <span>{customer.siteAddress}</span>
              </div>
            )}
            {(customer.city || customer.state || customer.pinCode) && (
              <div className="text-gray-500">
                {[customer.city, customer.state, customer.pinCode].filter(Boolean).join(', ')}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-gray-500 uppercase tracking-wide text-[11px]">
              Notes
            </div>
            <p className="text-gray-700">{customer.notes || 'No notes recorded.'}</p>
          </div>
        </div>

        {/* Separate Business Financial Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { label: 'MetaPro Enterprises Summary', stats: mp },
            { label: 'Kumar PVC Summary', stats: kp },
          ].map(({ label, stats }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <h2 className="text-sm font-bold text-[#08142C]">{label}</h2>
                <span className="text-xs text-gray-500 tabular-nums">
                  {stats.projectCount} projects • {stats.invoiceCount} invoices
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-gray-500">Invoiced</div>
                  <div className="text-base font-bold text-gray-900 tabular-nums">
                    {formatINR(stats.invoicedAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500">Collected</div>
                  <div className="text-base font-bold text-emerald-700 tabular-nums">
                    {formatINR(stats.paymentsCollected)}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500">Outstanding</div>
                  <div className="text-base font-bold text-amber-800 tabular-nums">
                    {formatINR(stats.outstandingBalance)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Projects */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-[#EAB01E]" />
            <h3 className="text-sm font-bold text-gray-900">Site Projects ({projects.length})</h3>
          </div>
          {projects.length === 0 ? (
            <div className="p-6 text-xs text-gray-500">No site projects for this customer yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                    <th className="py-2.5 px-5">Project</th>
                    <th className="py-2.5 px-4">Business</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Dates</th>
                    <th className="py-2.5 px-4">Working Days</th>
                    <th className="py-2.5 px-5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="py-3 px-5">
                        <Link
                          to={`/admin/projects/${p.id}`}
                          className="font-semibold text-[#08142C] hover:underline"
                        >
                          {p.name}
                        </Link>
                        <div className="font-mono text-[11px] text-gray-400">{p.projectCode}</div>
                      </td>
                      <td className="py-3 px-4">{p.businessName}</td>
                      <td className="py-3 px-4">{p.status}</td>
                      <td className="py-3 px-4 tabular-nums">
                        {p.startDate || '—'} → {p.actualCompletionDate || p.expectedCompletionDate || '—'}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold">
                        {p.workingDaysCount} days
                      </td>
                      <td className="py-3 px-5 text-right font-semibold tabular-nums">
                        {formatINR(p.finalProjectAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Invoices & Payments */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Invoices ({invoices.length})</h3>
            </div>
            {invoices.length === 0 ? (
              <div className="p-6 text-xs text-gray-500">No invoices issued yet.</div>
            ) : (
              <div className="divide-y divide-gray-200 text-xs">
                {invoices.map((inv) => (
                  <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-2">
                    <div>
                      <Link
                        to={`/admin/invoices/${inv.id}`}
                        className="font-mono font-bold text-[#08142C] hover:underline"
                      >
                        {inv.invoiceNumber}
                      </Link>
                      <div className="text-[11px] text-gray-500">
                        {inv.invoiceDate} • {inv.businessName} •{' '}
                        {inv.status === 'Cancelled' ? 'Cancelled' : inv.paymentStatus}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-bold">{formatINR(inv.finalAmount)}</div>
                      {inv.outstandingBalance > 0 && inv.status !== 'Cancelled' && (
                        <div className="text-[11px] text-amber-800">
                          Due: {formatINR(inv.outstandingBalance)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-200">
              <h3 className="text-sm font-bold text-gray-900">Payments ({payments.length})</h3>
            </div>
            {payments.length === 0 ? (
              <div className="p-6 text-xs text-gray-500">No payments recorded yet.</div>
            ) : (
              <div className="divide-y divide-gray-200 text-xs">
                {payments.map((p) => (
                  <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-gray-900">
                        {p.method} ({p.invoiceNumber})
                        {p.reversed && (
                          <span className="ml-1 text-red-600 font-normal">(Reversed)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500 font-mono">
                        {p.paymentDate} • {p.businessName}
                      </div>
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
        </div>

        {/* Matched Showroom Enquiries */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200">
            <h3 className="text-sm font-bold text-gray-900">
              Matched Showroom Enquiries ({enquiries.length})
            </h3>
            <p className="text-[11px] text-gray-500">
              Automatically matched by phone number or email address.
            </p>
          </div>
          {enquiries.length === 0 ? (
            <div className="p-6 text-xs text-gray-500">
              No public showroom enquiries matched this customer’s phone or email.
            </div>
          ) : (
            <div className="divide-y divide-gray-200 text-xs">
              {enquiries.map((enq) => (
                <div key={enq.id} className="px-5 py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-gray-900">
                      {enq.referenceNumber} —{' '}
                      {enq.items.length > 0
                        ? enq.items.map((it) => `${it.name} (×${it.quantity})`).join(', ')
                        : enq.projectType || 'General Enquiry'}
                    </span>
                    <span className="text-gray-500 shrink-0">{enq.status}</span>
                  </div>
                  <div className="text-[11px] text-gray-500">
                    {enq.businessName} • {new Date(enq.createdAt).toLocaleDateString('en-IN')}
                  </div>
                  {enq.notes && <div className="text-gray-600">{enq.notes}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};
