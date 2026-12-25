import type { BusinessId, EnquiryRecord } from './product';

export type ProjectStatus =
  | 'Not Started'
  | 'In Progress'
  | 'On Hold'
  | 'Completed'
  | 'Cancelled';

export type WorkLogStatus = 'Completed' | 'Worked' | 'Partial' | 'Cancelled';

export type ExpenseCategory =
  | 'Materials purchased'
  | 'Labour paid'
  | 'Transportation'
  | 'Installation'
  | 'Equipment'
  | 'Miscellaneous';

export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Bank Transfer'
  | 'Cheque'
  | 'Other';

export type InvoiceStatus = 'Finalized' | 'Cancelled';
export type InvoicePaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overdue';

export interface BusinessBillingConfig {
  id: BusinessId;
  name: string;
  logoUrl: string;
  phone: string;
  whatsAppNumber: string;
  email: string;
  businessAddress: string;
  billingAddress: string;
  description: string;
  gstin: string;
  gstEnabled: boolean;
  defaultTaxRate: number;
  taxLabel: string;
  bankName: string;
  bankAccountHolder: string;
  bankAccountNumber: string;
  bankIfsc: string;
  bankBranch: string;
  upiId: string;
  invoicePrefix: string;
  invoiceTerms: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  linkedinUrl: string;
  updatedAt?: string;
}

export interface Customer {
  id: string;
  businessId: BusinessId;
  businessName: string;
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
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectCostFields {
  labourCost: number;
  transportationCost: number;
  installationCost: number;
  additionalServicesCost: number;
  miscCost: number;
  otherAdjustment: number;
  discount: number;
  taxEnabled: boolean;
  taxRate: number;
}

export interface Project extends ProjectCostFields {
  id: string;
  projectCode: string;
  name: string;
  customerId: string;
  customerName: string;
  businessId: BusinessId;
  businessName: string;
  siteAddress: string;
  description: string;
  startDate: string;
  expectedCompletionDate: string;
  actualCompletionDate: string;
  status: ProjectStatus;
  labourDetails: string;
  additionalWorkDetails: string;
  notes: string;
  workingDaysCount: number;
  materialTotal: number;
  projectSubtotal: number;
  taxAmount: number;
  finalProjectAmount: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProjectItemType =
  | 'Material'
  | 'Installation'
  | 'Fitting'
  | 'Repair'
  | 'Labour'
  | 'Transportation'
  | 'Other';

export interface ProjectItem {
  id: string;
  projectId: string;
  businessId: BusinessId;
  productId?: string;
  itemType: ProjectItemType;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalAmount: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkLog {
  id: string;
  projectId: string;
  projectName?: string;
  businessId: BusinessId;
  businessName?: string;
  customerName?: string;
  workDate: string; // YYYY-MM-DD
  description: string;
  status: WorkLogStatus;
  staffInfo: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  businessId: BusinessId;
  businessName: string;
  projectId?: string;
  projectName?: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  receiptReference: string;
  billableApproved: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: string;
  category: ProjectItemType | 'Expense' | 'Adjustment';
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalAmount: number;
  notes?: string;
}

export interface InvoiceEmailAttempt {
  sentAt: string;
  to: string;
  status: 'Sent' | 'Failed';
  messageId?: string;
  error?: string;
  actor?: string;
}

export interface InvoiceSnapshotBusiness {
  id: BusinessId;
  name: string;
  logoUrl: string;
  phone: string;
  whatsAppNumber: string;
  email: string;
  address: string;
  gstin: string;
  gstEnabled: boolean;
  taxLabel: string;
  bankName: string;
  bankAccountHolder: string;
  bankAccountNumber: string;
  bankIfsc: string;
  bankBranch: string;
  upiId: string;
  invoiceTerms: string;
}

export interface InvoiceSnapshotCustomer {
  id: string;
  name: string;
  mobile: string;
  email: string;
  billingAddress: string;
  siteAddress: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  businessId: BusinessId;
  businessName: string;
  customerId: string;
  projectId: string;
  projectName: string;
  projectSiteAddress: string;
  invoiceDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD or ''
  status: InvoiceStatus;
  paymentStatus: InvoicePaymentStatus;
  businessSnapshot: InvoiceSnapshotBusiness;
  customerSnapshot: InvoiceSnapshotCustomer;
  items: InvoiceLineItem[];
  labourCharges: number;
  installationCharges: number;
  transportationCharges: number;
  additionalCharges: number;
  subtotal: number;
  discount: number;
  taxRate: number;
  taxEnabled: boolean;
  taxAmount: number;
  finalAmount: number;
  amountPaid: number;
  outstandingBalance: number;
  notes: string;
  cancellationReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  emailHistory: InvoiceEmailAttempt[];
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface BusinessPayment {
  id: string;
  businessId: BusinessId;
  businessName: string;
  customerId: string;
  customerName: string;
  projectId: string;
  projectName: string;
  invoiceId: string;
  invoiceNumber: string;
  paymentDate: string; // YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  transactionReference: string;
  notes: string;
  reversed: boolean;
  reversalReason?: string;
  reversedAt?: string;
  reversedBy?: string;
  createdAt: string;
  createdBy?: string;
}

export interface AuditLogEntry {
  id: string;
  entityType:
    | 'business'
    | 'customer'
    | 'project'
    | 'projectItem'
    | 'workLog'
    | 'expense'
    | 'invoice'
    | 'payment';
  entityId: string;
  businessId?: BusinessId;
  action: string;
  summary: string;
  actor: string;
  timestamp: string;
}

export interface BusinessFinancialTotals {
  invoicedAmount: number;
  paymentsCollected: number;
  outstandingBalance: number;
  businessExpenses: number;
  invoiceCount: number;
  projectCount: number;
}

export interface DashboardSummary {
  totalCustomers: number;
  activeProjects: number;
  ongoingProjects: number;
  completedProjects: number;
  totalProjects: number;
  totalWorkingDaysAcrossProjects: number;
  totalInvoices: number;
  unpaidInvoices: number;
  partiallyPaidInvoices: number;
  paidInvoices: number;
  totalInvoicedAmount: number;
  totalPaymentsCollected: number;
  totalOutstandingBalance: number;
  totalBusinessExpenses: number;
  byBusiness: Record<BusinessId, BusinessFinancialTotals>;
  recentCustomers: Customer[];
  recentProjects: Project[];
  recentInvoices: Invoice[];
  recentPayments: BusinessPayment[];
}

export interface CustomerHistory {
  customer: Customer;
  projects: (Project & {
    items: ProjectItem[];
    workLogs: WorkLog[];
    expenses: Expense[];
  })[];
  invoices: Invoice[];
  payments: BusinessPayment[];
  enquiries: EnquiryRecord[];
  totalsByBusiness: Record<BusinessId, BusinessFinancialTotals>;
  overallTotals: BusinessFinancialTotals;
}
