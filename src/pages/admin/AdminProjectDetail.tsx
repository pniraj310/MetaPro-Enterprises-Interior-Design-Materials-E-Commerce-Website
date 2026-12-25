import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { useProducts } from '../../context/ProductContext';
import { businessApi } from '../../services/businessApi';
import {
  calculateProjectCosts,
  calculateUniqueWorkingDays,
  formatINR,
  roundMoney,
  todayIsoDate,
} from '../../utils/calculations';
import type {
  Customer,
  Expense,
  Invoice,
  Project,
  ProjectCostFields,
  ProjectItem,
  ProjectItemType,
  ProjectStatus,
  WorkLog,
  WorkLogStatus,
} from '../../types/business';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Edit3,
  FileText,
  Layers,
  MapPin,
  Plus,
  Receipt,
  Trash2,
  AlertTriangle,
  Wallet,
  X,
} from 'lucide-react';

type TabKey = 'work-logs' | 'materials' | 'costs' | 'expenses' | 'invoices';

const ITEM_TYPES: ProjectItemType[] = [
  'Material',
  'Installation',
  'Fitting',
  'Repair',
  'Labour',
  'Transportation',
  'Other',
];

const WORK_STATUSES: WorkLogStatus[] = ['Completed', 'Worked', 'Partial', 'Cancelled'];
const PROJECT_STATUSES: ProjectStatus[] = [
  'Not Started',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
];

export const AdminProjectDetail: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products } = useProducts();

  const [tab, setTab] = useState<TabKey>('work-logs');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [items, setItems] = useState<ProjectItem[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLog[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  // Work Log form
  const [wlModalOpen, setWlModalOpen] = useState(false);
  const [editingWl, setEditingWl] = useState<WorkLog | null>(null);
  const [wlForm, setWlForm] = useState({
    workDate: todayIsoDate(),
    description: '',
    status: 'Worked' as WorkLogStatus,
    staffInfo: '',
    notes: '',
  });
  const [wlSaving, setWlSaving] = useState(false);

  // Material / Service form
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProjectItem | null>(null);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [itemForm, setItemForm] = useState({
    itemType: 'Material' as ProjectItemType,
    description: '',
    quantity: 1,
    unit: 'pcs',
    unitPrice: 0,
    notes: '',
  });
  const [itemSaving, setItemSaving] = useState(false);

  // Cost breakdown draft
  const [costDraft, setCostDraft] = useState<ProjectCostFields>({
    labourCost: 0,
    transportationCost: 0,
    installationCost: 0,
    additionalServicesCost: 0,
    miscCost: 0,
    otherAdjustment: 0,
    discount: 0,
    taxEnabled: false,
    taxRate: 0,
  });
  const [metaDraft, setMetaDraft] = useState({
    startDate: '',
    expectedCompletionDate: '',
    actualCompletionDate: '',
    labourDetails: '',
    additionalWorkDetails: '',
    notes: '',
    status: 'In Progress' as ProjectStatus,
    siteAddress: '',
  });
  const [costSaving, setCostSaving] = useState(false);

  // Delete confirmations
  const [confirmDeleteWl, setConfirmDeleteWl] = useState<WorkLog | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<ProjectItem | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await businessApi.getProjectDetail(id);
      setProject(data.project);
      setCustomer(data.customer);
      setItems(data.items);
      setWorkLogs(data.workLogs);
      setExpenses(data.expenses);
      setInvoices(data.invoices);
      setCostDraft({
        labourCost: data.project.labourCost || 0,
        transportationCost: data.project.transportationCost || 0,
        installationCost: data.project.installationCost || 0,
        additionalServicesCost: data.project.additionalServicesCost || 0,
        miscCost: data.project.miscCost || 0,
        otherAdjustment: data.project.otherAdjustment || 0,
        discount: data.project.discount || 0,
        taxEnabled: Boolean(data.project.taxEnabled),
        taxRate: data.project.taxRate || 0,
      });
      setMetaDraft({
        startDate: data.project.startDate || '',
        expectedCompletionDate: data.project.expectedCompletionDate || '',
        actualCompletionDate: data.project.actualCompletionDate || '',
        labourDetails: data.project.labourDetails || '',
        additionalWorkDetails: data.project.additionalWorkDetails || '',
        notes: data.project.notes || '',
        status: data.project.status,
        siteAddress: data.project.siteAddress || '',
      });
    } catch (err: any) {
      setError(err?.message || 'Could not load project details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const actualWorkingDays = useMemo(() => calculateUniqueWorkingDays(workLogs), [workLogs]);
  const materialsTotal = useMemo(
    () => roundMoney(items.reduce((sum, it) => sum + (it.totalAmount || 0), 0)),
    [items]
  );
  const costPreview = useMemo(
    () => calculateProjectCosts(materialsTotal, costDraft),
    [materialsTotal, costDraft]
  );
  const expensesTotal = useMemo(
    () => roundMoney(expenses.reduce((sum, ex) => sum + (ex.amount || 0), 0)),
    [expenses]
  );

  // Quick button: "Mark Work Completed for Today"
  const handleMarkToday = async () => {
    if (!project) return;
    setWlSaving(true);
    setError(null);
    try {
      const today = todayIsoDate();
      await businessApi.addWorkLog(project.id, {
        workDate: today,
        description: 'Site work completed',
        status: 'Completed',
        staffInfo: '',
        notes: '',
      });
      setNotice(`Work marked completed for ${today}.`);
      await loadDetail();
    } catch (err: any) {
      setError(err?.message || 'Could not record today’s work log.');
    } finally {
      setWlSaving(false);
    }
  };

  const openNewWorkLog = () => {
    setEditingWl(null);
    setWlForm({
      workDate: todayIsoDate(),
      description: '',
      status: 'Worked',
      staffInfo: '',
      notes: '',
    });
    setWlModalOpen(true);
  };

  const openEditWorkLog = (wl: WorkLog) => {
    setEditingWl(wl);
    setWlForm({
      workDate: wl.workDate,
      description: wl.description,
      status: wl.status,
      staffInfo: wl.staffInfo || '',
      notes: wl.notes || '',
    });
    setWlModalOpen(true);
  };

  const handleSaveWorkLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !wlForm.description.trim()) return;
    setWlSaving(true);
    setError(null);
    try {
      if (editingWl) {
        await businessApi.updateWorkLog(project.id, editingWl.id, {
          ...wlForm,
          description: wlForm.description.trim(),
        });
        setNotice('Work log updated.');
      } else {
        await businessApi.addWorkLog(project.id, {
          ...wlForm,
          description: wlForm.description.trim(),
        });
        setNotice('Work log added.');
      }
      setWlModalOpen(false);
      await loadDetail();
    } catch (err: any) {
      setError(err?.message || 'Could not save work log.');
    } finally {
      setWlSaving(false);
    }
  };

  const handleDeleteWorkLog = async () => {
    if (!project || !confirmDeleteWl) return;
    try {
      await businessApi.deleteWorkLog(project.id, confirmDeleteWl.id);
      setConfirmDeleteWl(null);
      setNotice('Work log deleted.');
      await loadDetail();
    } catch (err: any) {
      setError(err?.message || 'Could not delete work log.');
    }
  };

  const openNewItem = () => {
    setEditingItem(null);
    setSelectedProductId('');
    setItemForm({
      itemType: 'Material',
      description: '',
      quantity: 1,
      unit: 'pcs',
      unitPrice: 0,
      notes: '',
    });
    setItemModalOpen(true);
  };

  const openEditItem = (item: ProjectItem) => {
    setEditingItem(item);
    setSelectedProductId(item.productId || '');
    setItemForm({
      itemType: item.itemType,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit || 'pcs',
      unitPrice: item.unitPrice,
      notes: item.notes || '',
    });
    setItemModalOpen(true);
  };

  const handlePickCatalogueProduct = (productId: string) => {
    setSelectedProductId(productId);
    const prod = products.find((p) => p.id === productId);
    if (prod) {
      setItemForm((prev) => ({
        ...prev,
        itemType: 'Material',
        description: prod.name,
        unit: prod.unit || 'pcs',
        unitPrice: prod.price || 0,
      }));
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !itemForm.description.trim()) return;
    setItemSaving(true);
    setError(null);
    try {
      const payload = {
        ...itemForm,
        productId: selectedProductId || undefined,
        description: itemForm.description.trim(),
        quantity: Math.max(0.01, Number(itemForm.quantity) || 1),
        unitPrice: Math.max(0, Number(itemForm.unitPrice) || 0),
      };
      if (editingItem) {
        await businessApi.updateProjectItem(project.id, editingItem.id, payload);
        setNotice('Item updated.');
      } else {
        await businessApi.addProjectItem(project.id, payload);
        setNotice('Item added to project.');
      }
      setItemModalOpen(false);
      await loadDetail();
    } catch (err: any) {
      setError(err?.message || 'Could not save project item.');
    } finally {
      setItemSaving(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!project || !confirmDeleteItem) return;
    try {
      await businessApi.deleteProjectItem(project.id, confirmDeleteItem.id);
      setConfirmDeleteItem(null);
      setNotice('Item removed from project.');
      await loadDetail();
    } catch (err: any) {
      setError(err?.message || 'Could not remove item.');
    }
  };

  const handleSaveCostsAndMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    setCostSaving(true);
    setError(null);
    try {
      await businessApi.updateProject(project.id, {
        ...costDraft,
        ...metaDraft,
      });
      setNotice('Project costs and schedule saved.');
      await loadDetail();
    } catch (err: any) {
      setError(err?.message || 'Could not save project details.');
    } finally {
      setCostSaving(false);
    }
  };

  if (loading && !project) {
    return (
      <AdminLayout title="Project Details">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
          Loading project...
        </div>
      </AdminLayout>
    );
  }

  if (!project) {
    return (
      <AdminLayout title="Project Not Found">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center space-y-3">
          <p className="text-sm text-gray-700">{error || 'Project could not be found.'}</p>
          <Link
            to="/admin/projects"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#08142C] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Site Projects</span>
          </Link>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title={project.name}
      subtitle={`${project.projectCode} • ${project.businessName}`}
      primaryAction={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/projects"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Projects</span>
          </Link>
          <button
            type="button"
            onClick={() => navigate(`/admin/invoices?create=1&projectId=${encodeURIComponent(project.id)}`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer"
          >
            <Receipt className="w-4 h-4 text-[#EAB01E]" />
            <span>Generate Invoice</span>
          </button>
        </div>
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

        {/* Overview Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500">Customer & Site</div>
            <div className="font-bold text-gray-900 mt-1">
              {customer ? (
                <Link to={`/admin/customers/${customer.id}`} className="hover:underline">
                  {customer.name}
                </Link>
              ) : (
                project.customerName
              )}
            </div>
            {project.siteAddress && (
              <div className="text-xs text-gray-500 flex items-start gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-gray-400" />
                <span className="line-clamp-2">{project.siteAddress}</span>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500">Actual Working Days</div>
            <div className="text-2xl font-bold text-[#08142C] tabular-nums mt-1">
              {actualWorkingDays}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Unique logged work dates
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500">Final Project Amount</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {formatINR(costPreview.finalProjectAmount)}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Materials: {formatINR(materialsTotal)}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-xs text-gray-500">Recorded Expenses (Internal)</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {formatINR(expensesTotal)}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              Separate from customer bill
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
          {[
            { key: 'work-logs', label: `Work Logs (${workLogs.length})`, icon: CalendarDays },
            { key: 'materials', label: `Materials & Services (${items.length})`, icon: Layers },
            { key: 'costs', label: 'Cost Breakdown & Dates', icon: FileText },
            { key: 'expenses', label: `Expenses (${expenses.length})`, icon: Wallet },
            { key: 'invoices', label: `Invoices (${invoices.length})`, icon: Receipt },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as TabKey)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === key
                  ? 'bg-[#08142C] text-white'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${tab === key ? 'text-[#EAB01E]' : 'text-gray-400'}`} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Tab 1: Work Logs */}
        {tab === 'work-logs' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Actual Working-Day Logs</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Start: {project.startDate || 'Not set'} • Expected:{' '}
                  {project.expectedCompletionDate || 'Not set'} • Completed:{' '}
                  {project.actualCompletionDate || 'Not yet'}
                </p>
                <p className="text-[11px] text-gray-500 mt-1">
                  Multiple entries on the same date count as 1 working day. Weekends count when work
                  is logged. Cancelled entries are excluded.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={wlSaving}
                  onClick={handleMarkToday}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark Work Completed for Today</span>
                </button>
                <button
                  type="button"
                  onClick={openNewWorkLog}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#EAB01E]" />
                  <span>Add Work Log</span>
                </button>
              </div>
            </div>

            {workLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                No work days logged yet. Click &ldquo;Mark Work Completed for Today&rdquo; or add a
                specific date.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                      <th className="py-3 px-5">Date</th>
                      <th className="py-3 px-4">Work Done</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Staff / Team</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 text-sm">
                    {workLogs.map((wl) => (
                      <tr key={wl.id} className="hover:bg-gray-50">
                        <td className="py-3 px-5 font-mono text-xs font-semibold text-gray-900 whitespace-nowrap">
                          {wl.workDate}
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-800">
                          <div>{wl.description}</div>
                          {wl.notes && <div className="text-gray-500 mt-0.5">{wl.notes}</div>}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded border ${
                              wl.status === 'Cancelled'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : wl.status === 'Completed'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {wl.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-600">{wl.staffInfo || '—'}</td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditWorkLog(wl)}
                            className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteWl(wl)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Delete"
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
        )}

        {/* Tab 2: Materials & Services */}
        {tab === 'materials' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Materials & Services Used</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Pick from your product catalogue or add custom services. Agreed prices are saved
                  as snapshots for this project.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewItem}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 text-[#EAB01E]" />
                <span>Add Item</span>
              </button>
            </div>

            {items.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                No materials or services added yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                      <th className="py-3 px-5">Type</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4 text-right">Qty</th>
                      <th className="py-3 px-4 text-right">Unit Price</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 text-sm">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="py-3 px-5 text-xs font-medium text-gray-700 whitespace-nowrap">
                          {item.itemType}
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-900">
                          <div className="font-medium">{item.description}</div>
                          {item.notes && <div className="text-gray-500 mt-0.5">{item.notes}</div>}
                        </td>
                        <td className="py-3 px-4 text-right text-xs tabular-nums whitespace-nowrap">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right text-xs tabular-nums whitespace-nowrap">
                          {formatINR(item.unitPrice)}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                          {formatINR(item.totalAmount)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditItem(item)}
                            className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItem(item)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-200">
                      <td colSpan={4} className="py-3 px-5 text-right text-xs font-bold text-gray-700">
                        Items Subtotal
                      </td>
                      <td className="py-3 px-4 text-right text-sm font-bold text-gray-900 tabular-nums">
                        {formatINR(materialsTotal)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Cost Breakdown & Dates */}
        {tab === 'costs' && (
          <form onSubmit={handleSaveCostsAndMeta} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Additional Charges & Adjustments</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  All charges combine with your Materials & Services total to calculate the final
                  project amount.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'labourCost', label: 'Labour Cost (₹)' },
                  { key: 'installationCost', label: 'Installation / Fitting Cost (₹)' },
                  { key: 'transportationCost', label: 'Transportation / Delivery (₹)' },
                  { key: 'additionalServicesCost', label: 'Additional Services (₹)' },
                  { key: 'miscCost', label: 'Miscellaneous Charges (₹)' },
                  { key: 'otherAdjustment', label: 'Other Adjustment (+ / - ₹)' },
                  { key: 'discount', label: 'Discount (₹)' },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      {label}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={costDraft[key as keyof ProjectCostFields] as number}
                      onChange={(e) =>
                        setCostDraft((prev) => ({
                          ...prev,
                          [key]: e.target.value === '' ? 0 : Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums focus:outline-none focus:border-[#08142C]"
                    />
                  </div>
                ))}

                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer pt-5">
                    <input
                      type="checkbox"
                      checked={costDraft.taxEnabled}
                      onChange={(e) =>
                        setCostDraft((prev) => ({ ...prev, taxEnabled: e.target.checked }))
                      }
                      className="rounded border-gray-300"
                    />
                    <span>Apply Tax / GST</span>
                  </label>
                  {costDraft.taxEnabled && (
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      value={costDraft.taxRate}
                      onChange={(e) =>
                        setCostDraft((prev) => ({
                          ...prev,
                          taxRate: e.target.value === '' ? 0 : Number(e.target.value),
                        }))
                      }
                      placeholder="Tax rate % (e.g. 18)"
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums focus:outline-none focus:border-[#08142C]"
                    />
                  )}
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4 space-y-4">
                <h3 className="text-sm font-bold text-gray-900">Project Schedule & Notes</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
                    <select
                      value={metaDraft.status}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          status: e.target.value as ProjectStatus,
                        }))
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
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={metaDraft.startDate}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({ ...prev, startDate: e.target.value }))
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
                      value={metaDraft.expectedCompletionDate}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({
                          ...prev,
                          expectedCompletionDate: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Actual Completion
                    </label>
                    <input
                      type="date"
                      value={metaDraft.actualCompletionDate}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({ ...prev, actualCompletionDate: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Site Address
                    </label>
                    <input
                      type="text"
                      value={metaDraft.siteAddress}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({ ...prev, siteAddress: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Labour & Additional Work Details
                    </label>
                    <textarea
                      rows={2}
                      value={metaDraft.labourDetails}
                      onChange={(e) =>
                        setMetaDraft((prev) => ({ ...prev, labourDetails: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={costSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4 text-[#EAB01E]" />
                  <span>{costSaving ? 'Saving...' : 'Save Cost Breakdown'}</span>
                </button>
              </div>
            </div>

            {/* Live Cost Summary */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 h-fit space-y-3">
              <h3 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-2">
                Live Project Cost Summary
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-600">Materials & Services</span>
                  <span className="font-semibold tabular-nums">{formatINR(materialsTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Labour</span>
                  <span className="tabular-nums">{formatINR(costDraft.labourCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Installation</span>
                  <span className="tabular-nums">{formatINR(costDraft.installationCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Transportation</span>
                  <span className="tabular-nums">{formatINR(costDraft.transportationCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Additional / Misc / Adj.</span>
                  <span className="tabular-nums">
                    {formatINR(
                      (costDraft.additionalServicesCost || 0) +
                        (costDraft.miscCost || 0) +
                        (costDraft.otherAdjustment || 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-100 pt-2">
                  <span className="font-medium text-gray-700">Subtotal</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(costPreview.projectSubtotal)}
                  </span>
                </div>
                {costPreview.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="tabular-nums">- {formatINR(costPreview.discount)}</span>
                  </div>
                )}
                {costDraft.taxEnabled && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Tax ({costDraft.taxRate}%)</span>
                    <span className="tabular-nums">{formatINR(costPreview.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-gray-200 pt-3 text-sm font-bold text-[#08142C]">
                  <span>Final Project Amount</span>
                  <span className="tabular-nums">{formatINR(costPreview.finalProjectAmount)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(`/admin/invoices?create=1&projectId=${encodeURIComponent(project.id)}`)
                }
                className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold cursor-pointer"
              >
                <Receipt className="w-4 h-4 text-[#EAB01E]" />
                <span>Generate Final Invoice</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 4: Expenses */}
        {tab === 'expenses' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Internal Project Expenses</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  These are your actual business costs and are kept separate from customer bills.
                </p>
              </div>
              <Link
                to={`/admin/expenses?create=1&projectId=${encodeURIComponent(project.id)}&businessId=${project.businessId}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold shrink-0"
              >
                <Plus className="w-4 h-4 text-[#EAB01E]" />
                <span>Add Expense</span>
              </Link>
            </div>
            {expenses.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                No expenses linked to this project yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                      <th className="py-3 px-5">Date</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 text-xs">
                    {expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td className="py-3 px-5 font-mono">{ex.date}</td>
                        <td className="py-3 px-4 font-medium">{ex.category}</td>
                        <td className="py-3 px-4">{ex.description}</td>
                        <td className="py-3 px-4 text-gray-600">{ex.paymentMethod}</td>
                        <td className="py-3 px-5 text-right font-semibold tabular-nums">
                          {formatINR(ex.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-200 text-xs font-bold">
                      <td colSpan={4} className="py-3 px-5 text-right">
                        Total Project Expenses
                      </td>
                      <td className="py-3 px-5 text-right tabular-nums">
                        {formatINR(expensesTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Invoices */}
        {tab === 'invoices' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Final Invoices for This Project</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Each finalized invoice keeps a permanent snapshot of business, customer, and item
                  details.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(`/admin/invoices?create=1&projectId=${encodeURIComponent(project.id)}`)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 text-[#EAB01E]" />
                <span>Generate Invoice</span>
              </button>
            </div>
            {invoices.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                No final invoices generated for this project yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                      <th className="py-3 px-5">Invoice #</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Paid</th>
                      <th className="py-3 px-4 text-right">Balance</th>
                      <th className="py-3 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 text-xs">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-gray-50">
                        <td className="py-3 px-5 font-mono font-semibold text-[#08142C]">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 tabular-nums">{inv.invoiceDate}</td>
                        <td className="py-3 px-4">
                          {inv.status === 'Cancelled' ? (
                            <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-medium">
                              Cancelled
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-800 border border-gray-200 font-medium">
                              {inv.paymentStatus}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums">
                          {formatINR(inv.finalAmount)}
                        </td>
                        <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                          {formatINR(inv.amountPaid)}
                        </td>
                        <td className="py-3 px-4 text-right text-amber-800 tabular-nums">
                          {formatINR(inv.outstandingBalance)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <Link
                            to={`/admin/invoices/${inv.id}`}
                            className="font-semibold text-[#08142C] hover:underline"
                          >
                            View Invoice
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Work Log Modal */}
      {wlModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                {editingWl ? 'Edit Work Log' : 'Add Work Log'}
              </h3>
              <button type="button" onClick={() => setWlModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSaveWorkLog} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Work Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={wlForm.workDate}
                    onChange={(e) => setWlForm((p) => ({ ...p, workDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
                  <select
                    value={wlForm.status}
                    onChange={(e) =>
                      setWlForm((p) => ({ ...p, status: e.target.value as WorkLogStatus }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    {WORK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Work Completed / Progress *
                </label>
                <textarea
                  rows={2}
                  required
                  value={wlForm.description}
                  onChange={(e) => setWlForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe work done on this date..."
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Staff / Team (Optional)
                </label>
                <input
                  type="text"
                  value={wlForm.staffInfo}
                  onChange={(e) => setWlForm((p) => ({ ...p, staffInfo: e.target.value }))}
                  placeholder="e.g. 2 installers"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={wlForm.notes}
                  onChange={(e) => setWlForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWlModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={wlSaving}
                  className="px-5 py-2 rounded-lg bg-[#08142C] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {wlSaving ? 'Saving...' : 'Save Work Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Material or Service Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-lg shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                {editingItem ? 'Edit Material / Service' : 'Add Material / Service'}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSaveItem} className="p-6 space-y-4">
              {!editingItem && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Quick Pick from Product Catalogue (Optional)
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => handlePickCatalogueProduct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    <option value="">-- Enter manually or select catalogue product --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.price > 0 ? `${formatINR(p.price)} / ${p.unit || 'Unit'}` : 'Price not set'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Type</label>
                  <select
                    value={itemForm.itemType}
                    onChange={(e) =>
                      setItemForm((p) => ({ ...p, itemType: e.target.value as ProjectItemType }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={itemForm.unit}
                    onChange={(e) => setItemForm((p) => ({ ...p, unit: e.target.value }))}
                    placeholder="sq.ft / pcs / box"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={itemForm.description}
                  onChange={(e) => setItemForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Product or service name"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    min={0.01}
                    step="0.01"
                    value={itemForm.quantity}
                    onChange={(e) =>
                      setItemForm((p) => ({ ...p, quantity: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums focus:outline-none focus:border-[#08142C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Agreed Unit Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={itemForm.unitPrice}
                    onChange={(e) =>
                      setItemForm((p) => ({ ...p, unitPrice: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm tabular-nums focus:outline-none focus:border-[#08142C]"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between text-sm">
                <span className="text-gray-600">Line Total</span>
                <span className="font-bold text-gray-900 tabular-nums">
                  {formatINR((itemForm.quantity || 0) * (itemForm.unitPrice || 0))}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={itemForm.notes}
                  onChange={(e) => setItemForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={itemSaving}
                  className="px-5 py-2 rounded-lg bg-[#08142C] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {itemSaving ? 'Saving...' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Work Log Confirm */}
      {confirmDeleteWl && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">Delete Work Log?</h3>
            <p className="text-sm text-gray-600">
              Remove the work log for <strong>{confirmDeleteWl.workDate}</strong>? Total working
              days will update automatically.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteWl(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteWorkLog}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Item Confirm */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">Remove Item?</h3>
            <p className="text-sm text-gray-600">
              Remove <strong>{confirmDeleteItem.description}</strong> from this project?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteItem(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteItem}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
