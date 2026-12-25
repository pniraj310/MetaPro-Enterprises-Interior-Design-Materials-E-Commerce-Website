import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { calculateInvoiceTotals, formatINR, todayIsoDate } from '../../utils/calculations';
import type { BusinessId } from '../../types/product';
import type {
  BusinessBillingConfig,
  Customer,
  Invoice,
  InvoicePaymentStatus,
  Project,
} from '../../types/business';
import {
  Plus,
  Search,
  AlertTriangle,
  X,
  Trash2,
  ArrowRight,
  Receipt,
} from 'lucide-react';

interface DraftLineItem {
  category: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  notes: string;
}

const PAYMENT_STATUS_BADGE: Record<InvoicePaymentStatus, string> = {
  Unpaid: 'bg-gray-100 text-gray-800 border-gray-200',
  'Partially Paid': 'bg-amber-50 text-amber-800 border-amber-200',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Overdue: 'bg-red-50 text-red-700 border-red-200',
};

export const AdminInvoices: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [businesses, setBusinesses] = useState<BusinessBillingConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessId>('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Create invoice modal
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedBusinessId, setSelectedBusinessId] = useState<BusinessId>('metapro');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(todayIsoDate());
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState<DraftLineItem[]>([]);
  const [labourCharges, setLabourCharges] = useState(0);
  const [installationCharges, setInstallationCharges] = useState(0);
  const [transportationCharges, setTransportationCharges] = useState(0);
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRate, setTaxRate] = useState(0);
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [invList, projList, custList, bizList] = await Promise.all([
        businessApi.getInvoices({
          businessId: businessFilter === 'all' ? undefined : businessFilter,
          paymentStatus: paymentStatusFilter === 'all' ? undefined : paymentStatusFilter,
          status: invoiceStatusFilter === 'all' ? undefined : invoiceStatusFilter,
          search: search.trim() || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        businessApi.getProjects(),
        businessApi.getCustomers({ includeArchived: true }),
        businessApi.getBusinesses(),
      ]);
      setInvoices(invList);
      setProjects(projList);
      setCustomers(custList);
      setBusinesses(bizList);
    } catch (err: any) {
      setError(err?.message || 'Could not load invoices.');
    } finally {
      setLoading(false);
    }
  }, [businessFilter, paymentStatusFilter, invoiceStatusFilter, search, fromDate, toDate]);

  useEffect(() => {
    const t = window.setTimeout(() => loadData(), 180);
    return () => window.clearTimeout(t);
  }, [loadData]);

  const populateFromProject = useCallback(async (projectId: string) => {
    setSelectedProjectId(projectId);
    if (!projectId) return;
    setFormError(null);
    try {
      const detail = await businessApi.getProjectDetail(projectId);
      const p = detail.project;
      const bizCfg = businesses.find((b) => b.id === p.businessId);
      setSelectedBusinessId(p.businessId);
      setSelectedCustomerId(p.customerId);
      setItems(
        detail.items.map((it) => ({
          category: it.itemType,
          description: it.description,
          quantity: it.quantity,
          unit: it.unit || 'pcs',
          unitPrice: it.unitPrice,
          notes: it.notes || '',
        }))
      );
      setLabourCharges(p.labourCost || 0);
      setInstallationCharges(p.installationCost || 0);
      setTransportationCharges(p.transportationCost || 0);
      setAdditionalCharges(
        (p.additionalServicesCost || 0) + (p.miscCost || 0) + (p.otherAdjustment > 0 ? p.otherAdjustment : 0)
      );
      setDiscount((p.discount || 0) + (p.otherAdjustment < 0 ? Math.abs(p.otherAdjustment) : 0));
      setTaxEnabled(p.taxEnabled || Boolean(bizCfg?.gstEnabled));
      setTaxRate(p.taxEnabled ? p.taxRate : bizCfg?.gstEnabled ? bizCfg.defaultTaxRate : 0);
    } catch (err: any) {
      setFormError(err?.message || 'Could not load project items.');
    }
  }, [businesses]);

  useEffect(() => {
    if (searchParams.get('create') === '1' && projects.length > 0) {
      const qProjectId = searchParams.get('projectId') || '';
      setInvoiceDate(todayIsoDate());
      setDueDate('');
      setNotes('');
      setFormError(null);
      setModalOpen(true);
      if (qProjectId) {
        populateFromProject(qProjectId);
      }
      searchParams.delete('create');
      searchParams.delete('projectId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, projects, setSearchParams, populateFromProject]);

  const openCreateModal = () => {
    const biz = businessFilter === 'all' ? 'metapro' : businessFilter;
    const bizCfg = businesses.find((b) => b.id === biz);
    setSelectedBusinessId(biz);
    setSelectedCustomerId('');
    setSelectedProjectId('');
    setInvoiceDate(todayIsoDate());
    setDueDate('');
    setItems([{ category: 'Material', description: '', quantity: 1, unit: 'pcs', unitPrice: 0, notes: '' }]);
    setLabourCharges(0);
    setInstallationCharges(0);
    setTransportationCharges(0);
    setAdditionalCharges(0);
    setDiscount(0);
    setTaxEnabled(Boolean(bizCfg?.gstEnabled));
    setTaxRate(bizCfg?.gstEnabled ? bizCfg.defaultTaxRate || 0 : 0);
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const filteredCustomers = customers.filter((c) => c.businessId === selectedBusinessId);
  const filteredProjects = projects.filter(
    (p) =>
      p.businessId === selectedBusinessId &&
      (!selectedCustomerId || p.customerId === selectedCustomerId)
  );

  const previewTotals = useMemo(
    () =>
      calculateInvoiceTotals({
        items,
        labourCharges,
        installationCharges,
        transportationCharges,
        additionalCharges,
        discount,
        taxEnabled,
        taxRate,
      }),
    [
      items,
      labourCharges,
      installationCharges,
      transportationCharges,
      additionalCharges,
      discount,
      taxEnabled,
      taxRate,
    ]
  );

  const handleFinalizeInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || !selectedProjectId) {
      setFormError('Please select a customer and a project.');
      return;
    }
    const cleanItems = items
      .filter((it) => it.description.trim() !== '')
      .map((it) => ({
        category: it.category,
        description: it.description.trim(),
        quantity: Math.max(0.01, Number(it.quantity) || 1),
        unit: it.unit || 'pcs',
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
        notes: it.notes.trim(),
      }));

    if (
      cleanItems.length === 0 &&
      labourCharges === 0 &&
      installationCharges === 0 &&
      transportationCharges === 0 &&
      additionalCharges === 0
    ) {
      setFormError('Add at least one line item or charge before generating the invoice.');
      return;
    }

    setCreating(true);
    setFormError(null);
    try {
      const created = await businessApi.createInvoice({
        businessId: selectedBusinessId,
        customerId: selectedCustomerId,
        projectId: selectedProjectId,
        invoiceDate,
        dueDate: dueDate || undefined,
        items: cleanItems,
        labourCharges,
        installationCharges,
        transportationCharges,
        additionalCharges,
        discount,
        taxEnabled,
        taxRate,
        notes: notes.trim(),
      });
      setModalOpen(false);
      navigate(`/admin/invoices/${created.id}`);
    } catch (err: any) {
      setFormError(err?.message || 'Could not generate invoice.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <AdminLayout
      title="Invoices & Bills"
      subtitle="Generate final sequential invoices with PDF download, print, and payment tracking"
      primaryAction={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#EAB01E]" />
          <span>Generate Final Invoice</span>
        </button>
      }
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Invoice #, customer, project..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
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
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
            >
              <option value="all">All Payment Statuses</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
            </select>

            <select
              value={invoiceStatusFilter}
              onChange={(e) => setInvoiceStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
            >
              <option value="all">Active & Cancelled</option>
              <option value="Finalized">Finalized Only</option>
              <option value="Cancelled">Cancelled Only</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
            <span>Invoice Date:</span>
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
        </div>

        {/* Invoice List */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading invoices...</div>
          ) : invoices.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Receipt className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-sm font-semibold text-gray-800">No invoices generated yet</p>
              <p className="text-xs text-gray-500">
                Create final invoices directly from any completed or ongoing site project.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#EAB01E]" />
                <span>Generate Final Invoice</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                    <th className="py-3 px-5">Invoice #</th>
                    <th className="py-3 px-4">Business</th>
                    <th className="py-3 px-4">Customer / Project</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-xs">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-gray-50">
                      <td className="py-3 px-5 font-mono font-bold text-[#08142C] whitespace-nowrap">
                        <Link to={`/admin/invoices/${inv.id}`} className="hover:underline">
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-gray-700">
                        {inv.businessName}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-gray-900">{inv.customerSnapshot.name}</div>
                        <div className="text-gray-500">{inv.projectName}</div>
                      </td>
                      <td className="py-3 px-4 font-mono whitespace-nowrap">{inv.invoiceDate}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {inv.status === 'Cancelled' ? (
                          <span className="px-2 py-0.5 rounded border bg-red-50 text-red-700 border-red-200 font-medium">
                            Cancelled
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded border font-medium ${
                              PAYMENT_STATUS_BADGE[inv.paymentStatus]
                            }`}
                          >
                            {inv.paymentStatus}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatINR(inv.finalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatINR(inv.amountPaid)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-amber-800 tabular-nums whitespace-nowrap">
                        {formatINR(inv.outstandingBalance)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <Link
                          to={`/admin/invoices/${inv.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#08142C] text-white font-semibold"
                        >
                          <span>Open</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#EAB01E]" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Generate Invoice Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-base font-bold text-gray-900">Generate Final Invoice</h2>
                <p className="text-xs text-gray-500">
                  Assigns a permanent sequential invoice number for the selected business.
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleFinalizeInvoice} className="p-6 space-y-5">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Business *
                  </label>
                  <select
                    value={selectedBusinessId}
                    onChange={(e) => {
                      const biz = e.target.value as BusinessId;
                      const cfg = businesses.find((b) => b.id === biz);
                      setSelectedBusinessId(biz);
                      setSelectedCustomerId('');
                      setSelectedProjectId('');
                      setTaxEnabled(Boolean(cfg?.gstEnabled));
                      setTaxRate(cfg?.gstEnabled ? cfg.defaultTaxRate || 0 : 0);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                  >
                    <option value="metapro">MetaPro Enterprises</option>
                    <option value="kumar-pvc">Kumar PVC</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Customer *
                  </label>
                  <select
                    required
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      setSelectedProjectId('');
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                  >
                    <option value="">Select customer...</option>
                    {filteredCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.mobile})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Site Project *
                  </label>
                  <select
                    required
                    value={selectedProjectId}
                    onChange={(e) => populateFromProject(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                  >
                    <option value="">Select project...</option>
                    {filteredProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.projectCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Invoice Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                  />
                </div>
              </div>

              {/* Line items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-gray-900">Itemized Materials & Services</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        { category: 'Material', description: '', quantity: 1, unit: 'pcs', unitPrice: 0, notes: '' },
                      ])
                    }
                    className="text-xs font-semibold text-[#08142C] hover:underline cursor-pointer"
                  >
                    + Add Line Item
                  </button>
                </div>
                <div className="space-y-2">
                  {items.map((it, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-gray-50 p-2.5 rounded-lg border border-gray-200"
                    >
                      <input
                        type="text"
                        placeholder="Item or service description"
                        value={it.description}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, description: e.target.value } : row
                            )
                          )
                        }
                        className="col-span-12 sm:col-span-5 px-2.5 py-1.5 rounded border border-gray-300 bg-white text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min={0.01}
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantity: Number(e.target.value) || 0 } : row
                            )
                          )
                        }
                        className="col-span-3 sm:col-span-2 px-2.5 py-1.5 rounded border border-gray-300 bg-white text-xs tabular-nums"
                      />
                      <input
                        type="text"
                        placeholder="Unit"
                        value={it.unit}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, unit: e.target.value } : row))
                          )
                        }
                        className="col-span-3 sm:col-span-1 px-2 py-1.5 rounded border border-gray-300 bg-white text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="Rate"
                        value={it.unitPrice}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, unitPrice: Number(e.target.value) || 0 } : row
                            )
                          )
                        }
                        className="col-span-4 sm:col-span-2 px-2.5 py-1.5 rounded border border-gray-300 bg-white text-xs tabular-nums"
                      />
                      <div className="col-span-2 sm:col-span-2 flex items-center justify-end gap-1.5 text-xs font-semibold tabular-nums">
                        <span>{formatINR((it.quantity || 0) * (it.unitPrice || 0))}</span>
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Extra charges */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Labour (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={labourCharges}
                    onChange={(e) => setLabourCharges(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Installation (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={installationCharges}
                    onChange={(e) => setInstallationCharges(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Transport (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={transportationCharges}
                    onChange={(e) => setTransportationCharges(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Additional (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={additionalCharges}
                    onChange={(e) => setAdditionalCharges(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-700 mb-1">
                    Discount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-gray-200 pt-4">
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taxEnabled}
                      onChange={(e) => setTaxEnabled(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    <span>Apply Tax / GST</span>
                  </label>
                  {taxEnabled && (
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={taxRate}
                      onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                      placeholder="%"
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs tabular-nums"
                    />
                  )}
                </div>

                <div className="text-right space-y-1 text-xs">
                  <div>
                    Subtotal:{' '}
                    <span className="font-semibold tabular-nums">
                      {formatINR(previewTotals.subtotal)}
                    </span>
                  </div>
                  {previewTotals.discount > 0 && (
                    <div className="text-emerald-700">
                      Discount: - {formatINR(previewTotals.discount)}
                    </div>
                  )}
                  {taxEnabled && (
                    <div>
                      Tax ({taxRate}%):{' '}
                      <span className="tabular-nums">{formatINR(previewTotals.taxAmount)}</span>
                    </div>
                  )}
                  <div className="text-base font-bold text-[#08142C] tabular-nums">
                    Final Invoice Amount: {formatINR(previewTotals.finalAmount)}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Invoice Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Generating...' : 'Finalize & Generate Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
