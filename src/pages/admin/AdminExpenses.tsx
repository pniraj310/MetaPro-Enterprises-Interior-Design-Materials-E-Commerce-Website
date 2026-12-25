import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { formatINR, roundMoney, todayIsoDate } from '../../utils/calculations';
import type { BusinessId } from '../../types/product';
import type { Expense, ExpenseCategory, PaymentMethod, Project } from '../../types/business';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  AlertTriangle,
  Check,
  X,
} from 'lucide-react';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Materials purchased',
  'Labour paid',
  'Transportation',
  'Installation',
  'Equipment',
  'Miscellaneous',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Cheque',
  'Other',
];

export const AdminExpenses: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessId>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Expense | null>(null);

  const [form, setForm] = useState({
    businessId: 'metapro' as BusinessId,
    projectId: '',
    category: 'Materials purchased' as ExpenseCategory,
    description: '',
    amount: 0,
    date: todayIsoDate(),
    paymentMethod: 'Cash' as PaymentMethod,
    receiptReference: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [exList, projList] = await Promise.all([
        businessApi.getExpenses({
          businessId: businessFilter === 'all' ? undefined : businessFilter,
          category: categoryFilter === 'all' ? undefined : categoryFilter,
          projectId: projectFilter === 'all' ? undefined : projectFilter,
          search: search.trim() || undefined,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        businessApi.getProjects(),
      ]);
      setExpenses(exList);
      setProjects(projList);
    } catch (err: any) {
      setError(err?.message || 'Could not load expenses.');
    } finally {
      setLoading(false);
    }
  }, [businessFilter, categoryFilter, projectFilter, search, fromDate, toDate]);

  useEffect(() => {
    const t = window.setTimeout(() => loadData(), 180);
    return () => window.clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      const qBiz = searchParams.get('businessId');
      const biz: BusinessId = qBiz === 'kumar-pvc' ? 'kumar-pvc' : 'metapro';
      setEditing(null);
      setForm({
        businessId: biz,
        projectId: searchParams.get('projectId') || '',
        category: 'Materials purchased',
        description: '',
        amount: 0,
        date: todayIsoDate(),
        paymentMethod: 'Cash',
        receiptReference: '',
        notes: '',
      });
      setModalOpen(true);
      searchParams.delete('create');
      searchParams.delete('projectId');
      searchParams.delete('businessId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      businessId: businessFilter === 'all' ? 'metapro' : businessFilter,
      projectId: '',
      category: 'Materials purchased',
      description: '',
      amount: 0,
      date: todayIsoDate(),
      paymentMethod: 'Cash',
      receiptReference: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (ex: Expense) => {
    setEditing(ex);
    setForm({
      businessId: ex.businessId,
      projectId: ex.projectId || '',
      category: ex.category,
      description: ex.description,
      amount: ex.amount,
      date: ex.date,
      paymentMethod: ex.paymentMethod,
      receiptReference: ex.receiptReference || '',
      notes: ex.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim() || form.amount <= 0) {
      setError('Description and amount greater than 0 are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        projectId: form.projectId || undefined,
        description: form.description.trim(),
        amount: Number(form.amount),
      };
      if (editing) {
        await businessApi.updateExpense(editing.id, payload);
        setNotice('Expense updated.');
      } else {
        await businessApi.createExpense(payload);
        setNotice('Expense recorded.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not save expense.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await businessApi.deleteExpense(confirmDelete.id);
      setConfirmDelete(null);
      setNotice('Expense deleted.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not delete expense.');
    }
  };

  const totalExpenses = useMemo(
    () => roundMoney(expenses.reduce((s, e) => s + (e.amount || 0), 0)),
    [expenses]
  );

  const modalProjects = projects.filter((p) => p.businessId === form.businessId);

  return (
    <AdminLayout
      title="Expenses"
      subtitle="Track business costs separately from customer invoices and bills"
      primaryAction={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#EAB01E]" />
          <span>Add Expense</span>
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

        {/* Total Banner */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="text-xs text-gray-500">Total Business Expenses (Filtered)</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums">
              {formatINR(totalExpenses)}
            </div>
          </div>
          <div className="text-xs text-gray-500 max-w-sm">
            Internal expenses never appear on customer invoices automatically. Keep them here for
            accurate profit & cost tracking.
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description or receipt ref..."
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
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
            className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2 lg:col-span-5 text-xs text-gray-600">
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
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading expenses...</div>
          ) : expenses.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-gray-800">No expenses recorded yet</p>
              <p className="text-xs text-gray-500">
                Add material purchases, labour payouts, transport costs, or shop expenses.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Business</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-xs">
                  {expenses.map((ex) => (
                    <tr key={ex.id} className="hover:bg-gray-50">
                      <td className="py-3 px-5 font-mono whitespace-nowrap">{ex.date}</td>
                      <td className="py-3 px-4 whitespace-nowrap">{ex.businessName}</td>
                      <td className="py-3 px-4 font-medium whitespace-nowrap">{ex.category}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-900">{ex.description}</div>
                        {ex.receiptReference && (
                          <div className="text-[11px] font-mono text-gray-500">
                            Ref: {ex.receiptReference}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {ex.projectId ? (
                          <Link
                            to={`/admin/projects/${ex.projectId}`}
                            className="text-[#08142C] hover:underline"
                          >
                            {ex.projectName || 'View Project'}
                          </Link>
                        ) : (
                          <span className="text-gray-400">General</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                        {ex.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                        {formatINR(ex.amount)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(ex)}
                          className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(ex)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-bold text-gray-900">
                {editing ? 'Edit Expense' : 'Record Business Expense'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Business *
                  </label>
                  <select
                    value={form.businessId}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        businessId: e.target.value as BusinessId,
                        projectId: '',
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                  >
                    <option value="metapro">MetaPro Enterprises</option>
                    <option value="kumar-pvc">Kumar PVC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value as ExpenseCategory }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, paymentMethod: e.target.value as PaymentMethod }))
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
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Link to Site Project (Optional)
                </label>
                <select
                  value={form.projectId}
                  onChange={(e) => setForm((p) => ({ ...p, projectId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
                >
                  <option value="">General business expense</option>
                  {modalProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.customerName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="e.g. PVC adhesive & fasteners from supplier"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
                />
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
                    value={form.amount || ''}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Bill / Receipt Ref
                  </label>
                  <input
                    type="text"
                    value={form.receiptReference}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, receiptReference: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Notes</label>
                <textarea
                  rows={2}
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
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">Delete Expense?</h3>
            <p className="text-sm text-gray-600">
              Delete expense <strong>{confirmDelete.description}</strong> (
              {formatINR(confirmDelete.amount)})?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
