import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { calculateUniqueWorkingDays, todayIsoDate } from '../../utils/calculations';
import type { BusinessId } from '../../types/product';
import type { Project, WorkLog, WorkLogStatus } from '../../types/business';
import {
  Plus,
  CheckCircle2,
  Edit3,
  Trash2,
  AlertTriangle,
  Check,
  X,
  CalendarDays,
} from 'lucide-react';

const WORK_STATUSES: WorkLogStatus[] = ['Completed', 'Worked', 'Partial', 'Cancelled'];

export const AdminWorkLogs: React.FC = () => {
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessId>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkLog | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<WorkLog | null>(null);

  const [form, setForm] = useState({
    projectId: '',
    workDate: todayIsoDate(),
    description: '',
    status: 'Completed' as WorkLogStatus,
    staffInfo: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [workList, projList] = await Promise.all([
        businessApi.getAllWorkLogs({
          businessId: businessFilter === 'all' ? undefined : businessFilter,
          projectId: projectFilter === 'all' ? undefined : projectFilter,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        businessApi.getProjects({
          businessId: businessFilter === 'all' ? undefined : businessFilter,
        }),
      ]);
      setLogs(workList);
      setProjects(projList);
    } catch (err: any) {
      setError(err?.message || 'Could not load work logs.');
    } finally {
      setLoading(false);
    }
  }, [businessFilter, projectFilter, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      projectId: projectFilter !== 'all' ? projectFilter : projects[0]?.id || '',
      workDate: todayIsoDate(),
      description: 'Site work completed',
      status: 'Completed',
      staffInfo: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (wl: WorkLog) => {
    setEditing(wl);
    setForm({
      projectId: wl.projectId,
      workDate: wl.workDate,
      description: wl.description,
      status: wl.status,
      staffInfo: wl.staffInfo || '',
      notes: wl.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.projectId || !form.description.trim()) return;
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await businessApi.updateWorkLog(editing.projectId, editing.id, {
          workDate: form.workDate,
          description: form.description.trim(),
          status: form.status,
          staffInfo: form.staffInfo.trim(),
          notes: form.notes.trim(),
        });
        setNotice('Work log updated.');
      } else {
        await businessApi.addWorkLog(form.projectId, {
          workDate: form.workDate,
          description: form.description.trim(),
          status: form.status,
          staffInfo: form.staffInfo.trim(),
          notes: form.notes.trim(),
        });
        setNotice(`Recorded work log for ${form.workDate}.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not save work log.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await businessApi.deleteWorkLog(confirmDelete.projectId, confirmDelete.id);
      setConfirmDelete(null);
      setNotice('Work log deleted.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Could not delete work log.');
    }
  };

  const uniqueDatesShown = calculateUniqueWorkingDays(logs);

  return (
    <AdminLayout
      title="Work Logs"
      subtitle="Track actual site working days across all projects"
      primaryAction={
        <button
          type="button"
          onClick={openAdd}
          disabled={projects.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Mark Work Completed</span>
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

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={businessFilter}
              onChange={(e) => {
                setBusinessFilter(e.target.value as 'all' | BusinessId);
                setProjectFilter('all');
              }}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Businesses</option>
              <option value="metapro">MetaPro Enterprises</option>
              <option value="kumar-pvc">Kumar PVC</option>
            </select>

            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.customerName})
                </option>
              ))}
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#08142C]"
            />
            <span className="text-xs text-gray-500">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-gray-300 text-xs focus:outline-none focus:border-[#08142C]"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#08142C] bg-gray-50 border border-gray-200 px-3 py-2 rounded-lg tabular-nums">
            <CalendarDays className="w-4 h-4 text-[#EAB01E]" />
            <span>{uniqueDatesShown} Unique Work Dates Shown</span>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading work logs...</div>
          ) : logs.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-gray-800">No work logs recorded yet</p>
              <p className="text-xs text-gray-500">
                Create a site project first, then record actual days worked.
              </p>
              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={openAdd}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#EAB01E]" />
                  <span>Add Work Log</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-xs font-semibold text-gray-500 border-b border-gray-200">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Work Done</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-xs">
                  {logs.map((wl) => (
                    <tr key={wl.id} className="hover:bg-gray-50">
                      <td className="py-3 px-5 font-mono font-semibold text-gray-900 whitespace-nowrap">
                        {wl.workDate}
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          to={`/admin/projects/${wl.projectId}`}
                          className="font-semibold text-[#08142C] hover:underline"
                        >
                          {wl.projectName || 'Project'}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-gray-700">{wl.customerName || '—'}</td>
                      <td className="py-3 px-4 text-gray-800 max-w-sm">
                        <div>{wl.description}</div>
                        {wl.staffInfo && (
                          <div className="text-[11px] text-gray-500">Team: {wl.staffInfo}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded border font-medium ${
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
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(wl)}
                          className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(wl)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                {editing ? 'Edit Work Log' : 'Record Site Work Day'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              {!editing && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Project *
                  </label>
                  <select
                    required
                    value={form.projectId}
                    onChange={(e) => setForm((p) => ({ ...p, projectId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#08142C]"
                  >
                    <option value="">Select project...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.customerName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={form.workDate}
                    onChange={(e) => setForm((p) => ({ ...p, workDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as WorkLogStatus }))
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
                  Work Completed *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Staff / Team (Optional)
                </label>
                <input
                  type="text"
                  value={form.staffInfo}
                  onChange={(e) => setForm((p) => ({ ...p, staffInfo: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#08142C]"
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
                  {saving ? 'Saving...' : 'Save Work Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">Delete Work Log?</h3>
            <p className="text-sm text-gray-600">
              Delete work entry for <strong>{confirmDelete.workDate}</strong>?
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
