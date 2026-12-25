import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import type { BusinessId } from '../../types/product';
import type { Customer } from '../../types/business';
import {
  Plus,
  Search,
  Edit3,
  Archive,
  RotateCcw,
  History,
  FolderKanban,
  AlertTriangle,
  Check,
  X,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';

interface CustomerFormState {
  businessId: BusinessId;
  name: string;
  mobile: string;
  email: string;
  billingAddress: string;
  siteAddress: string;
  city: string;
  state: string;
  pinCode: string;
  customerType: string;
  notes: string;
}

const emptyForm = (businessId: BusinessId = 'metapro'): CustomerFormState => ({
  businessId,
  name: '',
  mobile: '',
  email: '',
  billingAddress: '',
  siteAddress: '',
  city: '',
  state: '',
  pinCode: '',
  customerType: 'Individual',
  notes: '',
});

const BUSINESS_LABELS: Record<BusinessId, string> = {
  metapro: 'MetaPro Enterprises',
  'kumar-pvc': 'Kumar PVC',
};

const CUSTOMER_TYPES = [
  'Individual',
  'Homeowner',
  'Contractor',
  'Interior Designer',
  'Builder',
  'Commercial',
  'Dealer',
  'Other',
];

export const AdminCustomers: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessId>('all');
  const [includeArchived, setIncludeArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<CustomerFormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    message: string;
    matches: { id: string; name: string; mobile: string }[];
  } | null>(null);

  const [confirmArchive, setConfirmArchive] = useState<Customer | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await businessApi.getCustomers({
        search: search.trim() || undefined,
        businessId: businessFilter === 'all' ? undefined : businessFilter,
        includeArchived,
      });
      setCustomers(data);
    } catch (err: any) {
      setError(err?.message || 'Could not load customers.');
    } finally {
      setLoading(false);
    }
  }, [search, businessFilter, includeArchived]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadCustomers();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadCustomers]);

  const openCreateModal = () => {
    setEditingCustomer(null);
    setForm(emptyForm(businessFilter === 'all' ? 'metapro' : businessFilter));
    setFormError(null);
    setDuplicateWarning(null);
    setModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setForm({
      businessId: customer.businessId,
      name: customer.name,
      mobile: customer.mobile,
      email: customer.email || '',
      billingAddress: customer.billingAddress || '',
      siteAddress: customer.siteAddress || '',
      city: customer.city || '',
      state: customer.state || '',
      pinCode: customer.pinCode || '',
      customerType: customer.customerType || 'Individual',
      notes: customer.notes || '',
    });
    setFormError(null);
    setDuplicateWarning(null);
    setModalOpen(true);
  };

  const submitCustomer = async (allowDuplicate = false) => {
    if (!form.name.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    if (!form.mobile.trim()) {
      setFormError('Mobile number is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        billingAddress: form.billingAddress.trim(),
        siteAddress: form.siteAddress.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pinCode: form.pinCode.trim(),
        notes: form.notes.trim(),
      };
      if (editingCustomer) {
        await businessApi.updateCustomer(editingCustomer.id, payload);
        setNotice(`Updated customer "${payload.name}".`);
      } else {
        await businessApi.createCustomer({ ...payload, allowDuplicate });
        setNotice(`Added customer "${payload.name}".`);
      }
      setModalOpen(false);
      setDuplicateWarning(null);
      await loadCustomers();
    } catch (err: any) {
      if (err?.status === 409 && !editingCustomer) {
        const matches = Array.isArray(err?.payload?.duplicates)
          ? err.payload.duplicates.map((d: any) => ({
              id: String(d.id || ''),
              name: String(d.name || ''),
              mobile: String(d.mobile || ''),
            }))
          : [];
        setDuplicateWarning({
          message:
            err.message ||
            'A customer with this mobile number or email already exists.',
          matches,
        });
      } else {
        setFormError(err?.message || 'Could not save customer.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (customer: Customer) => {
    setActionBusy(true);
    setError(null);
    try {
      if (customer.archived) {
        await businessApi.restoreCustomer(customer.id);
        setNotice(`Restored "${customer.name}".`);
      } else {
        await businessApi.archiveCustomer(customer.id);
        setNotice(`Archived "${customer.name}". Records are kept safely.`);
      }
      setConfirmArchive(null);
      await loadCustomers();
    } catch (err: any) {
      setError(err?.message || 'Could not update customer status.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <AdminLayout
      title="Customers"
      subtitle="Manage customer records for MetaPro Enterprises and Kumar PVC"
      primaryAction={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#EAB01E]" />
          <span>Add Customer</span>
        </button>
      }
    >
      <div className="space-y-5">
        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, or city..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={businessFilter}
              onChange={(e) => setBusinessFilter(e.target.value as 'all' | BusinessId)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Businesses</option>
              <option value="metapro">MetaPro Enterprises</option>
              <option value="kumar-pvc">Kumar PVC</option>
            </select>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span>Show Archived</span>
            </label>
          </div>
        </div>

        {/* Customer List */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading customers...</div>
          ) : customers.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-gray-800">No customers found</p>
              <p className="text-xs text-gray-500">
                Add your first customer to start tracking site projects, work days, and invoices.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#EAB01E]" />
                <span>Add Customer</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs font-semibold border-b border-gray-200">
                    <th className="py-3 px-5">Customer</th>
                    <th className="py-3 px-4">Business</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Location / Site</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                  {customers.map((customer) => (
                    <tr
                      key={customer.id}
                      className={`hover:bg-gray-50 ${customer.archived ? 'opacity-65 bg-gray-50/50' : ''}`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/admin/customers/${customer.id}`}
                            className="font-semibold text-[#08142C] hover:underline"
                          >
                            {customer.name}
                          </Link>
                          {customer.archived && (
                            <span className="px-2 py-0.5 text-[11px] rounded bg-gray-200 text-gray-700 font-medium">
                              Archived
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-700 whitespace-nowrap">
                        {BUSINESS_LABELS[customer.businessId] || customer.businessName}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-600 space-y-0.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono text-gray-800">
                          <Phone className="w-3.5 h-3.5 text-gray-400" />
                          <span>{customer.mobile}</span>
                        </div>
                        {customer.email && (
                          <div className="flex items-center gap-1.5 text-gray-500">
                            <Mail className="w-3.5 h-3.5 text-gray-400" />
                            <span>{customer.email}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-600 max-w-xs">
                        {customer.siteAddress || customer.city ? (
                          <div className="flex items-start gap-1">
                            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">
                              {[customer.siteAddress || customer.billingAddress, customer.city, customer.state]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-700 whitespace-nowrap">
                        {customer.customerType || 'Individual'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/admin/customers/${customer.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#08142C] hover:bg-gray-100"
                            title="View History"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">History</span>
                          </Link>
                          <Link
                            to={`/admin/projects?create=1&customerId=${encodeURIComponent(customer.id)}&businessId=${customer.businessId}`}
                            className="p-1.5 rounded-lg text-gray-600 hover:text-[#08142C] hover:bg-gray-100"
                            title="Create Project"
                          >
                            <FolderKanban className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(customer)}
                            className="p-1.5 rounded-lg text-gray-600 hover:text-[#08142C] hover:bg-gray-100 cursor-pointer"
                            title="Edit Customer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {customer.archived ? (
                            <button
                              type="button"
                              onClick={() => handleArchiveToggle(customer)}
                              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              title="Restore Customer"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmArchive(customer)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Archive Customer"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="text-base font-bold text-gray-900">
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitCustomer(false);
              }}
              className="p-6 space-y-4"
            >
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {duplicateWarning && (
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">{duplicateWarning.message}</p>
                      {duplicateWarning.matches.length > 0 && (
                        <ul className="mt-1 list-disc list-inside text-amber-800">
                          {duplicateWarning.matches.map((m) => (
                            <li key={m.id}>
                              {m.name} ({m.mobile})
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDuplicateWarning(null)}
                      className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 font-medium cursor-pointer"
                    >
                      Review Details
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submitCustomer(true)}
                      className="px-3 py-1.5 rounded-lg bg-[#08142C] text-white font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Create Anyway
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Business *
                  </label>
                  <select
                    value={form.businessId}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, businessId: e.target.value as BusinessId }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    <option value="metapro">MetaPro Enterprises</option>
                    <option value="kumar-pvc">Kumar PVC</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Customer Type
                  </label>
                  <select
                    value={form.customerType}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, customerType: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    {CUSTOMER_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Customer or company name"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.mobile}
                    onChange={(e) => setForm((prev) => ({ ...prev, mobile: e.target.value }))}
                    placeholder="10-digit mobile number"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="customer@example.com"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Billing Address
                  </label>
                  <textarea
                    rows={2}
                    value={form.billingAddress}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, billingAddress: e.target.value }))
                    }
                    placeholder="Address printed on invoices"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Default Site Address
                  </label>
                  <textarea
                    rows={2}
                    value={form.siteAddress}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, siteAddress: e.target.value }))
                    }
                    placeholder="Work site address (can differ per project)"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">City</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">State</label>
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setForm((prev) => ({ ...prev, state: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      PIN Code
                    </label>
                    <input
                      type="text"
                      value={form.pinCode}
                      onChange={(e) => setForm((prev) => ({ ...prev, pinCode: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono focus:outline-none focus:border-[#08142C]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                    placeholder="Preferences, site instructions, referral notes..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-gray-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal */}
      {confirmArchive && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">Archive Customer?</h3>
            <p className="text-sm text-gray-600">
              <strong>{confirmArchive.name}</strong> will be hidden from the active list. All past
              projects, invoices, and payments remain safely preserved and you can restore this
              customer anytime.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmArchive(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleArchiveToggle(confirmArchive)}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {actionBusy ? 'Archiving...' : 'Archive Customer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
