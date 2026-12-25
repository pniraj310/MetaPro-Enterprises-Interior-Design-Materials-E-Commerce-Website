import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout';
import { businessApi } from '../../services/businessApi';
import { productService } from '../../services/productService';
import { useProducts } from '../../context/ProductContext';
import { formatINR } from '../../utils/calculations';
import type { BusinessId } from '../../types/product';
import type { DashboardSummary, ProjectStatus } from '../../types/business';
import {
  Users,
  FolderKanban,
  CalendarDays,
  Receipt,
  CreditCard,
  Plus,
  ArrowRight,
  MessageSquareText,
  AlertTriangle,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { products } = useProducts();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [newEnquiryCount, setNewEnquiryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessId>('all');
  const [projectStatus, setProjectStatus] = useState<'all' | ProjectStatus>('all');
  const [invoiceStatus, setInvoiceStatus] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sum, enqs] = await Promise.all([
        businessApi.getDashboardSummary({
          businessId: businessFilter === 'all' ? undefined : businessFilter,
          projectStatus: projectStatus === 'all' ? undefined : projectStatus,
          invoiceStatus: invoiceStatus === 'all' ? undefined : invoiceStatus,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
        }),
        productService.fetchEnquiriesFromApi({ status: 'New' }).catch(() => []),
      ]);
      setSummary(sum);
      setNewEnquiryCount(enqs.length);
    } catch (err: any) {
      setError(err?.message || 'Could not load dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, [businessFilter, projectStatus, invoiceStatus, fromDate, toDate]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Business overview for MetaPro Enterprises & Kumar PVC"
      primaryAction={
        <Link
          to="/admin/invoices?create=1"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#08142C] hover:bg-[#0f2447] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4 text-[#EAB01E]" />
          <span>Generate Invoice</span>
        </Link>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3 text-xs">
          <select
            value={businessFilter}
            onChange={(e) => setBusinessFilter(e.target.value as 'all' | BusinessId)}
            className="px-3 py-2 rounded-lg border border-gray-300 text-xs bg-white font-medium"
          >
            <option value="all">All Businesses</option>
            <option value="metapro">MetaPro Enterprises</option>
            <option value="kumar-pvc">Kumar PVC</option>
          </select>

          <select
            value={projectStatus}
            onChange={(e) => setProjectStatus(e.target.value as 'all' | ProjectStatus)}
            className="px-3 py-2 rounded-lg border border-gray-300 text-xs bg-white"
          >
            <option value="all">All Project Statuses</option>
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="On Hold">On Hold</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            value={invoiceStatus}
            onChange={(e) => setInvoiceStatus(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 text-xs bg-white"
          >
            <option value="all">All Invoice Statuses</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Paid">Paid</option>
            <option value="Overdue">Overdue</option>
          </select>

          <div className="flex items-center gap-1.5 text-gray-600">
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

        {/* Quick Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: 'Add Customer', to: '/admin/customers', icon: Users },
            { label: 'Create Project', to: '/admin/projects?create=1', icon: FolderKanban },
            { label: 'Record Work', to: '/admin/work-logs', icon: CalendarDays },
            { label: 'Generate Invoice', to: '/admin/invoices?create=1', icon: Receipt },
            { label: 'Record Payment', to: '/admin/payments', icon: CreditCard },
          ].map(({ label, to, icon: Icon }) => (
            <Link
              key={label}
              to={to}
              className="bg-white rounded-xl px-4 py-3 border border-gray-200 hover:border-[#08142C] text-xs font-semibold text-[#08142C] flex items-center justify-between gap-2 transition-colors"
            >
              <span>{label}</span>
              <Icon className="w-4 h-4 text-[#EAB01E] shrink-0" />
            </Link>
          ))}
        </div>

        {/* Financial Totals — Clearly Separated */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="text-xs text-gray-500">Invoiced Amount</div>
            <div className="text-2xl font-bold text-[#08142C] tabular-nums mt-1">
              {loading ? '...' : formatINR(summary?.totalInvoicedAmount)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1">
              {summary?.totalInvoices ?? 0} finalized invoices
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="text-xs text-gray-500">Payments Collected</div>
            <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
              {loading ? '...' : formatINR(summary?.totalPaymentsCollected)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1">
              Valid non-reversed receipts
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="text-xs text-gray-500">Outstanding Balances</div>
            <div className="text-2xl font-bold text-amber-800 tabular-nums mt-1">
              {loading ? '...' : formatINR(summary?.totalOutstandingBalance)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1">
              {summary?.unpaidInvoices ?? 0} unpaid • {summary?.partiallyPaidInvoices ?? 0} partial
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="text-xs text-gray-500">Business Expenses</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {loading ? '...' : formatINR(summary?.totalBusinessExpenses)}
            </div>
            <div className="text-[11px] text-gray-500 mt-1">
              Internal costs (separate from bills)
            </div>
          </div>
        </div>

        {/* Operational KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Link
            to="/admin/customers"
            className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300"
          >
            <div className="text-xs text-gray-500">Customers</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {summary?.totalCustomers ?? 0}
            </div>
          </Link>

          <Link
            to="/admin/projects"
            className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300"
          >
            <div className="text-xs text-gray-500">Active / Ongoing Projects</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {summary?.activeProjects ?? 0}
            </div>
            <div className="text-[11px] text-gray-500">
              {summary?.completedProjects ?? 0} completed
            </div>
          </Link>

          <Link
            to="/admin/work-logs"
            className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300"
          >
            <div className="text-xs text-gray-500">Actual Working Days</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {summary?.totalWorkingDaysAcrossProjects ?? 0}
            </div>
            <div className="text-[11px] text-gray-500">Across projects</div>
          </Link>

          <Link
            to="/admin/enquiries"
            className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300"
          >
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>New Enquiries</span>
              <MessageSquareText className="w-3.5 h-3.5 text-[#EAB01E]" />
            </div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {newEnquiryCount}
            </div>
          </Link>

          <Link
            to="/admin/products"
            className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300 col-span-2 lg:col-span-1"
          >
            <div className="text-xs text-gray-500">Catalogue Products</div>
            <div className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
              {products.length}
            </div>
          </Link>
        </div>

        {/* Per-Business Breakdown */}
        {summary && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { id: 'metapro' as BusinessId, name: 'MetaPro Enterprises' },
              { id: 'kumar-pvc' as BusinessId, name: 'Kumar PVC' },
            ].map(({ id, name }) => {
              const b = summary.byBusiness[id];
              return (
                <div key={id} className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                    <h2 className="text-sm font-bold text-[#08142C]">{name}</h2>
                    <span className="text-xs text-gray-500 tabular-nums">
                      {b.projectCount} projects • {b.invoiceCount} invoices
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <div className="text-gray-500">Invoiced</div>
                      <div className="font-bold text-gray-900 tabular-nums">
                        {formatINR(b.invoicedAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500">Collected</div>
                      <div className="font-bold text-emerald-700 tabular-nums">
                        {formatINR(b.paymentsCollected)}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500">Due</div>
                      <div className="font-bold text-amber-800 tabular-nums">
                        {formatINR(b.outstandingBalance)}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500">Expenses</div>
                      <div className="font-bold text-gray-700 tabular-nums">
                        {formatINR(b.businessExpenses)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recent Activity Grids */}
        {summary && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Recent Projects */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900">Recent Projects</h3>
                <Link
                  to="/admin/projects"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#08142C] hover:underline"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {summary.recentProjects.length === 0 ? (
                <div className="p-6 text-xs text-gray-500">No projects created yet.</div>
              ) : (
                <div className="divide-y divide-gray-200 text-xs">
                  {summary.recentProjects.map((p) => (
                    <Link
                      key={p.id}
                      to={`/admin/projects/${p.id}`}
                      className="px-5 py-3 flex items-center justify-between hover:bg-gray-50"
                    >
                      <div>
                        <div className="font-semibold text-gray-900">{p.name}</div>
                        <div className="text-[11px] text-gray-500">
                          {p.customerName} • {p.businessName} • {p.status}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold">{formatINR(p.finalProjectAmount)}</div>
                        <div className="text-[11px] text-gray-500">{p.workingDaysCount} days</div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Invoices */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900">Recent Invoices</h3>
                <Link
                  to="/admin/invoices"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#08142C] hover:underline"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {summary.recentInvoices.length === 0 ? (
                <div className="p-6 text-xs text-gray-500">No invoices generated yet.</div>
              ) : (
                <div className="divide-y divide-gray-200 text-xs">
                  {summary.recentInvoices.map((inv) => (
                    <Link
                      key={inv.id}
                      to={`/admin/invoices/${inv.id}`}
                      className="px-5 py-3 flex items-center justify-between hover:bg-gray-50"
                    >
                      <div>
                        <div className="font-mono font-bold text-[#08142C]">
                          {inv.invoiceNumber}
                        </div>
                        <div className="text-[11px] text-gray-500">
                          {inv.customerSnapshot.name} •{' '}
                          {inv.status === 'Cancelled' ? 'Cancelled' : inv.paymentStatus}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold">{formatINR(inv.finalAmount)}</div>
                        {inv.outstandingBalance > 0 && inv.status !== 'Cancelled' && (
                          <div className="text-[11px] text-amber-800">
                            Due: {formatINR(inv.outstandingBalance)}
                          </div>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Customers */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900">Recent Customers</h3>
                <Link
                  to="/admin/customers"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#08142C] hover:underline"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {summary.recentCustomers.length === 0 ? (
                <div className="p-6 text-xs text-gray-500">No customers added yet.</div>
              ) : (
                <div className="divide-y divide-gray-200 text-xs">
                  {summary.recentCustomers.map((c) => (
                    <Link
                      key={c.id}
                      to={`/admin/customers/${c.id}`}
                      className="px-5 py-3 flex items-center justify-between hover:bg-gray-50"
                    >
                      <div>
                        <div className="font-semibold text-gray-900">{c.name}</div>
                        <div className="text-[11px] text-gray-500">{c.businessName}</div>
                      </div>
                      <div className="font-mono text-gray-600">{c.mobile}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Payments */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900">Recent Payments</h3>
                <Link
                  to="/admin/payments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#08142C] hover:underline"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {summary.recentPayments.length === 0 ? (
                <div className="p-6 text-xs text-gray-500">No payments recorded yet.</div>
              ) : (
                <div className="divide-y divide-gray-200 text-xs">
                  {summary.recentPayments.map((p) => (
                    <Link
                      key={p.id}
                      to={`/admin/invoices/${p.invoiceId}`}
                      className="px-5 py-3 flex items-center justify-between hover:bg-gray-50"
                    >
                      <div>
                        <div className="font-semibold text-gray-900">{p.customerName}</div>
                        <div className="text-[11px] text-gray-500">
                          {p.paymentDate} • {p.method} • {p.invoiceNumber}
                        </div>
                      </div>
                      <div className="font-bold text-emerald-700 tabular-nums">
                        {formatINR(p.amount)}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};
