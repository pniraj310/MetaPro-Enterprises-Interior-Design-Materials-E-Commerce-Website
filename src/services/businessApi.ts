import { apiUrl, getAuthHeaders } from './api';
import type { BusinessId } from '../types/product';
import type {
  AuditLogEntry,
  BusinessBillingConfig,
  BusinessPayment,
  Customer,
  CustomerHistory,
  DashboardSummary,
  Expense,
  Invoice,
  Project,
  ProjectItem,
  ProjectStatus,
  WorkLog,
} from '../types/business';

async function adminRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(apiUrl(endpoint), {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers as Record<string, string>),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let extra: Record<string, unknown> = {};
    try {
      const json = await response.json();
      message = json.error || json.message || message;
      extra = json;
    } catch {
      const text = await response.text().catch(() => '');
      if (text) message = text;
    }
    const err = new Error(message) as Error & { status?: number; payload?: Record<string, unknown> };
    err.status = response.status;
    err.payload = extra;
    throw err;
  }

  return response.json();
}

function buildQuery(params?: Record<string, string | boolean | number | undefined>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '' && v !== 'all') {
      search.set(k, String(v));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const businessApi = {
  // Business Billing & Identity Settings
  getBusinesses: () => adminRequest<BusinessBillingConfig[]>('/api/admin/businesses'),
  getBusiness: (id: BusinessId) => adminRequest<BusinessBillingConfig>(`/api/admin/businesses/${id}`),
  updateBusiness: (id: BusinessId, data: Partial<BusinessBillingConfig>) =>
    adminRequest<BusinessBillingConfig>(`/api/admin/businesses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Customers
  getCustomers: (filters?: { search?: string; businessId?: string; includeArchived?: boolean }) =>
    adminRequest<Customer[]>(`/api/admin/customers${buildQuery(filters)}`),
  getCustomer: (id: string) => adminRequest<Customer>(`/api/admin/customers/${encodeURIComponent(id)}`),
  createCustomer: (data: Partial<Customer> & { allowDuplicate?: boolean }) =>
    adminRequest<Customer>('/api/admin/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCustomer: (id: string, data: Partial<Customer>) =>
    adminRequest<Customer>(`/api/admin/customers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  archiveCustomer: (id: string) =>
    adminRequest<{ archived: boolean; customer: Customer }>(`/api/admin/customers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  restoreCustomer: (id: string) =>
    adminRequest<{ restored: boolean; customer: Customer }>(
      `/api/admin/customers/${encodeURIComponent(id)}/restore`,
      { method: 'POST' }
    ),
  getCustomerHistory: (id: string) =>
    adminRequest<CustomerHistory>(`/api/admin/customers/${encodeURIComponent(id)}/history`),

  // Projects
  getProjects: (filters?: {
    businessId?: string;
    customerId?: string;
    status?: string;
    search?: string;
    fromDate?: string;
    toDate?: string;
  }) => adminRequest<Project[]>(`/api/admin/projects${buildQuery(filters)}`),
  getProjectDetail: (id: string) =>
    adminRequest<{
      project: Project;
      customer: Customer | null;
      items: ProjectItem[];
      workLogs: WorkLog[];
      expenses: Expense[];
      invoices: Invoice[];
    }>(`/api/admin/projects/${encodeURIComponent(id)}`),
  createProject: (data: Partial<Project>) =>
    adminRequest<Project>('/api/admin/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateProject: (id: string, data: Partial<Project>) =>
    adminRequest<Project>(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  updateProjectStatus: (id: string, status: ProjectStatus, actualCompletionDate?: string) =>
    adminRequest<Project>(`/api/admin/projects/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, actualCompletionDate }),
    }),

  // Project Items
  addProjectItem: (projectId: string, data: Partial<ProjectItem>) =>
    adminRequest<{ item: ProjectItem; project: Project }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/items`,
      { method: 'POST', body: JSON.stringify(data) }
    ),
  updateProjectItem: (projectId: string, itemId: string, data: Partial<ProjectItem>) =>
    adminRequest<{ item: ProjectItem; project: Project }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),
  deleteProjectItem: (projectId: string, itemId: string) =>
    adminRequest<{ deleted: boolean; project: Project }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' }
    ),

  // Work Logs
  getAllWorkLogs: (filters?: {
    projectId?: string;
    businessId?: string;
    fromDate?: string;
    toDate?: string;
  }) => adminRequest<WorkLog[]>(`/api/admin/work-logs${buildQuery(filters)}`),
  getProjectWorkLogs: (projectId: string) =>
    adminRequest<{ workingDaysCount: number; workLogs: WorkLog[] }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/work-logs`
    ),
  addWorkLog: (projectId: string, data: Partial<WorkLog>) =>
    adminRequest<{ workLog: WorkLog; workingDaysCount: number }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/work-logs`,
      { method: 'POST', body: JSON.stringify(data) }
    ),
  updateWorkLog: (projectId: string, workLogId: string, data: Partial<WorkLog>) =>
    adminRequest<{ workLog: WorkLog; workingDaysCount: number }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/work-logs/${encodeURIComponent(workLogId)}`,
      { method: 'PUT', body: JSON.stringify(data) }
    ),
  deleteWorkLog: (projectId: string, workLogId: string) =>
    adminRequest<{ deleted: boolean; workingDaysCount: number }>(
      `/api/admin/projects/${encodeURIComponent(projectId)}/work-logs/${encodeURIComponent(workLogId)}`,
      { method: 'DELETE' }
    ),

  // Expenses
  getExpenses: (filters?: {
    businessId?: string;
    projectId?: string;
    category?: string;
    search?: string;
    fromDate?: string;
    toDate?: string;
  }) => adminRequest<Expense[]>(`/api/admin/expenses${buildQuery(filters)}`),
  createExpense: (data: Partial<Expense>) =>
    adminRequest<Expense>('/api/admin/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateExpense: (id: string, data: Partial<Expense>) =>
    adminRequest<Expense>(`/api/admin/expenses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteExpense: (id: string) =>
    adminRequest<{ deleted: boolean }>(`/api/admin/expenses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Invoices
  getEmailStatus: () => adminRequest<{ smtpConfigured: boolean }>('/api/admin/invoices/email-status'),
  getInvoices: (filters?: {
    businessId?: string;
    customerId?: string;
    projectId?: string;
    paymentStatus?: string;
    status?: string;
    search?: string;
    fromDate?: string;
    toDate?: string;
  }) => adminRequest<Invoice[]>(`/api/admin/invoices${buildQuery(filters)}`),
  getInvoiceDetail: (id: string) =>
    adminRequest<{ invoice: Invoice; payments: BusinessPayment[] }>(
      `/api/admin/invoices/${encodeURIComponent(id)}`
    ),
  createInvoice: (data: {
    businessId: BusinessId;
    customerId: string;
    projectId: string;
    invoiceDate?: string;
    dueDate?: string;
    items: {
      category?: string;
      description: string;
      quantity: number;
      unit?: string;
      unitPrice: number;
      notes?: string;
    }[];
    labourCharges?: number;
    installationCharges?: number;
    transportationCharges?: number;
    additionalCharges?: number;
    discount?: number;
    taxEnabled?: boolean;
    taxRate?: number;
    notes?: string;
  }) =>
    adminRequest<Invoice>('/api/admin/invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  fetchInvoicePdfBlob: async (id: string): Promise<Blob> => {
    const res = await fetch(apiUrl(`/api/admin/invoices/${encodeURIComponent(id)}/pdf`), {
      method: 'GET',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      let msg = `Could not download PDF (${res.status})`;
      try {
        const j = await res.json();
        msg = j.error || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    return res.blob();
  },
  sendInvoiceEmail: (id: string, toEmail: string, message?: string) =>
    adminRequest<{ sent: boolean; configured: boolean; messageId?: string; error?: string }>(
      `/api/admin/invoices/${encodeURIComponent(id)}/send`,
      { method: 'POST', body: JSON.stringify({ toEmail, message }) }
    ),
  cancelInvoice: (id: string, reason: string) =>
    adminRequest<Invoice>(`/api/admin/invoices/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Payments
  getPayments: (filters?: {
    businessId?: string;
    customerId?: string;
    projectId?: string;
    invoiceId?: string;
    method?: string;
    includeReversed?: boolean;
    fromDate?: string;
    toDate?: string;
    search?: string;
  }) => adminRequest<BusinessPayment[]>(`/api/admin/payments${buildQuery(filters)}`),
  recordPayment: (data: {
    invoiceId: string;
    paymentDate?: string;
    amount: number;
    method: BusinessPayment['method'];
    transactionReference?: string;
    notes?: string;
    allowDuplicate?: boolean;
  }) =>
    adminRequest<{ payment: BusinessPayment; invoice: Invoice }>('/api/admin/payments', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  reversePayment: (id: string, reason: string) =>
    adminRequest<{ payment: BusinessPayment; invoice?: Invoice }>(
      `/api/admin/payments/${encodeURIComponent(id)}/reverse`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),

  // Dashboard & Audit
  getDashboardSummary: (filters?: {
    businessId?: string;
    fromDate?: string;
    toDate?: string;
    projectStatus?: string;
    invoiceStatus?: string;
  }) => adminRequest<DashboardSummary>(`/api/admin/dashboard/summary${buildQuery(filters)}`),
  getAuditLogs: (limit = 100) =>
    adminRequest<AuditLogEntry[]>(`/api/admin/audit-logs?limit=${encodeURIComponent(String(limit))}`),
};
