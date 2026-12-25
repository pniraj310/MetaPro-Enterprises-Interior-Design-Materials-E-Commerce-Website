import React, { useEffect, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { useProducts } from '../../context/ProductContext';
import { formatPhoneDisplay, productService } from '../../services/productService';
import { EnquiryRecord, EnquiryStatus } from '../../types/product';
import {
  Search,
  MessageSquareText,
  X,
  Building2,
  Phone,
  Mail,
  AlertCircle,
  Check,
  RefreshCw,
} from 'lucide-react';

const STATUS_OPTIONS: EnquiryStatus[] = ['New', 'Contacted', 'Closed'];

const STATUS_STYLES: Record<EnquiryStatus, string> = {
  New: 'bg-amber-50 text-amber-800 border-amber-200',
  Contacted: 'bg-blue-50 text-blue-800 border-blue-200',
  Closed: 'bg-gray-100 text-gray-700 border-gray-300',
};

export const AdminEnquiries: React.FC = () => {
  const { businesses } = useProducts();

  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [businessFilter, setBusinessFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryRecord | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadEnquiries = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const rows = await productService.fetchEnquiriesFromApi({
        search: searchTerm.trim() || undefined,
        businessId: businessFilter,
        status: statusFilter,
      });
      setEnquiries(rows);
    } catch (err: any) {
      setError(err?.message || 'Could not load enquiries.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEnquiries();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchTerm, businessFilter, statusFilter]);

  const handleStatusChange = async (id: number, status: EnquiryStatus) => {
    setUpdatingId(id);
    setError(null);
    try {
      const updated = await productService.updateEnquiryStatusInApi(id, status);
      setEnquiries((prev) =>
        prev.map((row) => (row.id === id ? { ...row, status: updated.status } : row))
      );
      if (selectedEnquiry?.id === id) {
        setSelectedEnquiry({ ...selectedEnquiry, status: updated.status });
      }
      setNotice(`Enquiry status updated to ${updated.status}.`);
      setTimeout(() => setNotice(null), 3000);
    } catch (err: any) {
      setError(err?.message || 'Failed to update enquiry status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AdminLayout
      title="Enquiries"
      subtitle="View customer enquiries submitted for MetaPro Enterprises and Kumar PVC"
      primaryAction={
        <button
          type="button"
          onClick={loadEnquiries}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-800 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-5">
        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Search & Filters */}
        <div className="bg-white rounded-xl p-4 border border-gray-200 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by reference number, name, phone, or email..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={businessFilter}
              onChange={(e) => setBusinessFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm text-gray-700 focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Businesses</option>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm text-gray-700 focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Enquiries Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Loading enquiries...
            </div>
          ) : enquiries.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                <MessageSquareText className="w-6 h-6" />
              </div>
              <h2 className="text-base font-semibold text-gray-900">
                No enquiries found
              </h2>
              <p className="text-sm text-gray-500">
                Customer enquiries will appear here once submitted.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs font-semibold border-b border-gray-200">
                    <th className="py-3.5 px-5">Reference</th>
                    <th className="py-3.5 px-4">Business</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Items</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                  {enquiries.map((enq) => {
                    const status: EnquiryStatus = STATUS_OPTIONS.includes(
                      enq.status as EnquiryStatus
                    )
                      ? (enq.status as EnquiryStatus)
                      : 'New';
                    const createdLabel = enq.createdAt
                      ? new Date(enq.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '-';

                    return (
                      <tr key={enq.id} className="hover:bg-gray-50">
                        <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#08142C] whitespace-nowrap">
                          {enq.referenceNumber || `#${enq.id}`}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-gray-700 whitespace-nowrap">
                          {enq.businessName || 'MetaPro Enterprises'}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-gray-900">
                            {enq.customerName || 'Visitor'}
                          </div>
                          {enq.customerPhone && (
                            <div className="text-xs text-gray-500 tabular-nums">
                              {formatPhoneDisplay(enq.customerPhone)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-gray-700 tabular-nums">
                          {Array.isArray(enq.items) ? enq.items.length : 0}{' '}
                          {enq.items?.length === 1 ? 'product' : 'products'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-gray-500 whitespace-nowrap">
                          {createdLabel}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label="Update enquiry status"
                            value={status}
                            disabled={updatingId === enq.id}
                            onChange={(e) =>
                              handleStatusChange(enq.id, e.target.value as EnquiryStatus)
                            }
                            className={`px-2.5 py-1 rounded-md border text-xs font-semibold cursor-pointer ${STATUS_STYLES[status]}`}
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedEnquiry(enq)}
                            className="px-3 py-1.5 rounded-lg border border-gray-300 hover:border-[#08142C] text-xs font-semibold text-gray-800 cursor-pointer"
                          >
                            Open Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {selectedEnquiry && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedEnquiry(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Enquiry details"
            className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-4 sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-[#08142C]">
                  Enquiry {selectedEnquiry.referenceNumber || `#${selectedEnquiry.id}`}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#EAB01E]" />
                  <span>{selectedEnquiry.businessName || 'MetaPro Enterprises'}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEnquiry(null)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Status */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                <span className="text-sm font-semibold text-gray-800">Enquiry Status</span>
                <div className="flex items-center gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const active = (selectedEnquiry.status || 'New') === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={updatingId === selectedEnquiry.id}
                        onClick={() => handleStatusChange(selectedEnquiry.id, opt)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-[#08142C] text-white border-[#08142C]'
                            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Customer Details */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Customer Contact
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-white border border-gray-200 rounded-xl p-4">
                  <div>
                    <span className="text-xs text-gray-500 block">Name</span>
                    <span className="font-medium text-gray-900">
                      {selectedEnquiry.customerName || 'Not provided'}
                    </span>
                  </div>
                  {selectedEnquiry.customerPhone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-gray-400 shrink-0" />
                      <a
                        href={`tel:${selectedEnquiry.customerPhone}`}
                        className="font-medium text-[#08142C] hover:underline tabular-nums"
                      >
                        {formatPhoneDisplay(selectedEnquiry.customerPhone)}
                      </a>
                    </div>
                  )}
                  {selectedEnquiry.customerEmail && (
                    <div className="flex items-center gap-2 sm:col-span-2">
                      <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                      <a
                        href={`mailto:${selectedEnquiry.customerEmail}`}
                        className="font-medium text-[#08142C] hover:underline break-all"
                      >
                        {selectedEnquiry.customerEmail}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Message */}
              {selectedEnquiry.notes && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Customer Message
                  </h3>
                  <p className="text-sm text-gray-800 bg-gray-50 border border-gray-200 rounded-xl p-4 whitespace-pre-wrap">
                    {selectedEnquiry.notes}
                  </p>
                </div>
              )}

              {/* Products */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Requested Products ({selectedEnquiry.items?.length || 0})
                </h3>
                <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-200">
                  {(selectedEnquiry.items || []).map((item, idx) => (
                    <div
                      key={`${item.productId || item.name}-${idx}`}
                      className="p-3.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-gray-900">{item.name}</div>
                        <div className="text-xs text-gray-500">
                          {item.businessName || selectedEnquiry.businessName}
                          {item.sku ? ` · ${item.sku}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="font-semibold text-gray-900">
                          Qty: {item.quantity}
                          {item.unit ? ` ${item.unit}` : ''}
                        </div>
                        {typeof item.price === 'number' && item.price > 0 && (
                          <div className="text-xs text-gray-500">
                            ₹{item.price.toLocaleString('en-IN')} / {item.unit || 'Unit'}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
