import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { formatINR, todayIsoDate } from '../../utils/calculations';
import type { BusinessId } from '../../types/product';
import type { Customer, Project, ProjectStatus } from '../../types/business';
import {
  Plus,
  Search,
  AlertTriangle,
  Check,
  X,
  ArrowRight,
  CalendarDays,
  MapPin,
} from 'lucide-react';

const PROJECT_STATUSES: ProjectStatus[] = [
  'Not Started',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
];

const STATUS_BADGE: Record<ProjectStatus, string> = {
  'Not Started': 'bg-gray-100 text-gray-700 border-gray-200',
  'In Progress': 'bg-blue-50 text-blue-800 border-blue-200',
  'On Hold': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const BUSINESS_LABELS: Record<BusinessId, string> = {
  metapro: 'MetaPro Enterprises',
  'kumar-pvc': 'Kumar PVC',
};

export const AdminProjects: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [customerFilter, setCustomerFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    businessId: 'metapro' as BusinessId,
    customerId: '',
    name: '',
    siteAddress: '',
    description: '',
    startDate: todayIsoDate(),
    expectedCompletionDate: '',
    status: 'Not Started' as ProjectStatus,
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projList, custList] = await Promise.all([
        businessApi.getProjects({
          businessId: businessFilter === 'all' ? undefined : businessFilter,
          customerId: customerFilter === 'all' ? undefined : customerFilter,
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: search.trim() || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        businessApi.getCustomers({ includeArchived: false }),
      ]);
      setProjects(projList);
      setCustomers(custList);
    } catch (err: any) {
      setError(err?.message || 'Could not load site projects.');
    } finally {
      setLoading(false);
    }
  }, [businessFilter, customerFilter, statusFilter, search, fromDate, toDate]);

  useEffect(() => {
    const t = window.setTimeout(() => loadData(), 180);
    return () => window.clearTimeout(t);
  }, [loadData]);

  // Allow opening create modal from query params (e.g. from Customer row)
  useEffect(() => {
    if (searchParams.get('create') === '1' && customers.length > 0) {
      const qBiz = searchParams.get('businessId');
      const biz: BusinessId = qBiz === 'kumar-pvc' ? 'kumar-pvc' : 'metapro';
      const qCustId = searchParams.get('customerId') || '';
      const matchedCust = customers.find((c) => c.id === qCustId);
      setForm({
        businessId: matchedCust ? matchedCust.businessId : biz,
        customerId: matchedCust ? matchedCust.id : '',
        name: '',
        siteAddress: matchedCust?.siteAddress || matchedCust?.billingAddress || '',
        description: '',
        startDate: todayIsoDate(),
        expectedCompletionDate: '',
        status: 'Not Started',
        notes: '',
      });
      setFormError(null);
      setModalOpen(true);
      searchParams.delete('create');
      searchParams.delete('customerId');
      searchParams.delete('businessId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, customers, setSearchParams]);

  const openCreateModal = () => {
    const defaultBiz: BusinessId = businessFilter === 'all' ? 'metapro' : businessFilter;
    setForm({
      businessId: defaultBiz,
      customerId: '',
      name: '',
      siteAddress: '',
      description: '',
      startDate: todayIsoDate(),
      expectedCompletionDate: '',
      status: 'Not Started',
      notes: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const filteredModalCustomers = customers.filter((c) => c.businessId === form.businessId);

  const handleCustomerChange = (customerId: string) => {
    const c = customers.find((item) => item.id === customerId);
    setForm((prev) => ({
      ...prev,
      customerId,
      siteAddress: prev.siteAddress || c?.siteAddress || c?.billingAddress || '',
    }));
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId) {
      setFormError('Please select a customer.');
      return;
    }
    if (!form.name.trim()) {
      setFormError('Project name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const created = await businessApi.createProject({
        businessId: form.businessId,
        customerId: form.customerId,
        name: form.name.trim(),
        siteAddress: form.siteAddress.trim(),
        description: form.description.trim(),
        startDate: form.startDate,
        expectedCompletionDate: form.expectedCompletionDate,
        status: form.status,
        notes: form.notes.trim(),
      });
      setModalOpen(false);
      navigate(`/admin/projects/${created.id}`);
    } catch (err: any) {
      setFormError(err?.message || 'Could not create project.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (project: Project, status: ProjectStatus) => {
    try {
      await businessApi.updateProjectStatus(
        project.id,
        status,
        status === 'Completed' && !project.actualCompletionDate ? todayIsoDate() : undefined
      );
      setNotice(`Updated "${project.name}" status to ${status}.`);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not update project status.');
    }
  };

  return (
    <AdminLayout
      title="Site Projects"
      subtitle="Track customer sites, work days, materials, costs, and invoices"
      primaryAction={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#EAB01E]" />
          <span>Create Project</span>
        </button>
      }
    >
      <div className="space-y-5">
        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{notice}</span>
            </div>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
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

        {/* Filter Bar */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search project, code, or site..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
              />
            </div>

            <select
              value={businessFilter}
              onChange={(e) => setBusinessFilter(e.target.value as 'all' | BusinessId)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Businesses</option>
              <option value="metapro">MetaPro Enterprises</option>
              <option value="kumar-pvc">Kumar PVC</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Statuses</option>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({BUSINESS_LABELS[c.businessId]})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
            <span className="font-medium">Start Date Range:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#08142C]"
            />
            <span>to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#08142C]"
            />
            {(fromDate || toDate || businessFilter !== 'all' || statusFilter !== 'all' || customerFilter !== 'all' || search) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setBusinessFilter('all');
                  setStatusFilter('all');
                  setCustomerFilter('all');
                  setFromDate('');
                  setToDate('');
                }}
                className="text-[#08142C] font-semibold hover:underline cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {/* Project List */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading projects...</div>
          ) : projects.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-gray-800">No site projects found</p>
              <p className="text-xs text-gray-500">
                Create a site project for a customer to track materials, working days, and billing.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#EAB01E]" />
                <span>Create Project</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs font-semibold border-b border-gray-200">
                    <th className="py-3 px-5">Project / Site</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Business</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Working Days</th>
                    <th className="py-3 px-4 text-right">Project Amount</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="py-3.5 px-5">
                        <Link
                          to={`/admin/projects/${p.id}`}
                          className="font-semibold text-[#08142C] hover:underline block"
                        >
                          {p.name}
                        </Link>
                        <div className="text-xs font-mono text-gray-400">{p.projectCode}</div>
                        {p.siteAddress && (
                          <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5 max-w-xs truncate">
                            <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                            <span className="truncate">{p.siteAddress}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <Link
                          to={`/admin/customers/${p.customerId}`}
                          className="font-medium text-gray-800 hover:underline"
                        >
                          {p.customerName}
                        </Link>
                        {p.startDate && (
                          <div className="text-[11px] text-gray-500 tabular-nums mt-0.5">
                            Start: {p.startDate}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-700 whitespace-nowrap">
                        {BUSINESS_LABELS[p.businessId] || p.businessName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          value={p.status}
                          onChange={(e) => handleQuickStatus(p, e.target.value as ProjectStatus)}
                          className={`text-xs font-medium px-2.5 py-1 rounded-md border cursor-pointer focus:outline-none ${STATUS_BADGE[p.status]}`}
                        >
                          {PROJECT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 tabular-nums">
                          <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
                          <span>{p.workingDaysCount} days</span>
                        </div>
                        <div className="text-[11px] text-gray-400">Logged dates</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                        {formatINR(p.finalProjectAmount)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <Link
                          to={`/admin/projects/${p.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold"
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

      {/* Create Project Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="text-base font-bold text-gray-900">Create New Site Project</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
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
                      setForm((prev) => ({
                        ...prev,
                        businessId: e.target.value as BusinessId,
                        customerId: '',
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    <option value="metapro">MetaPro Enterprises</option>
                    <option value="kumar-pvc">Kumar PVC</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, status: e.target.value as ProjectStatus }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Customer *
                  </label>
                  {filteredModalCustomers.length === 0 ? (
                    <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                      No active customers found under {BUSINESS_LABELS[form.businessId]}.{' '}
                      <Link to="/admin/customers" className="underline font-semibold">
                        Add a customer first
                      </Link>
                      .
                    </div>
                  ) : (
                    <select
                      required
                      value={form.customerId}
                      onChange={(e) => handleCustomerChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                    >
                      <option value="">Select customer...</option>
                      {filteredModalCustomers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} — {c.mobile}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Project Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Living Room PVC Wall Paneling"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Site Address
                  </label>
                  <textarea
                    rows={2}
                    value={form.siteAddress}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, siteAddress: e.target.value }))
                    }
                    placeholder="Work site location"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, startDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Expected Completion
                  </label>
                  <input
                    type="date"
                    value={form.expectedCompletionDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, expectedCompletionDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Work Description
                  </label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                    placeholder="Scope of work, rooms, panel finishes..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Internal Notes
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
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
                  disabled={saving || filteredModalCustomers.length === 0}
                  className="px-5 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
