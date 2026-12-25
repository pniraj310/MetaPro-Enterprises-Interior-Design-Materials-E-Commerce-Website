import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { BusinessId, EnquiryRecord } from '../types/product.ts';
import type {
  AuditLogEntry,
  BusinessBillingConfig,
  BusinessFinancialTotals,
  BusinessPayment,
  Customer,
  CustomerHistory,
  DashboardSummary,
  Expense,
  Invoice,
  InvoiceEmailAttempt,
  InvoiceLineItem,
  Project,
  ProjectItem,
  ProjectStatus,
  WorkLog,
} from '../types/business.ts';
import {
  calculateInvoiceTotals,
  calculateProjectCosts,
  calculateUniqueWorkingDays,
  normalizeDigits,
  roundMoney,
  todayIsoDate,
} from '../utils/calculations.ts';
import { getAllEnquiriesFromDb } from './products.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const STATE_FILE = path.resolve(DATA_DIR, 'business_management.json');

interface InvoiceSequenceRecord {
  businessId: BusinessId;
  year: number;
  lastNumber: number;
  prefix: string;
}

interface BusinessManagementState {
  businessConfigs: Record<BusinessId, BusinessBillingConfig>;
  customers: Customer[];
  projects: Project[];
  projectItems: ProjectItem[];
  workLogs: WorkLog[];
  expenses: Expense[];
  invoices: Invoice[];
  payments: BusinessPayment[];
  invoiceSequences: Record<string, InvoiceSequenceRecord>;
  auditLogs: AuditLogEntry[];
}

function defaultBusinessConfigs(): Record<BusinessId, BusinessBillingConfig> {
  return {
    metapro: {
      id: 'metapro',
      name: 'MetaPro Enterprises',
      logoUrl: '',
      phone: '7666323894',
      whatsAppNumber: '917666323894',
      email: 'pdheeraj351@gmail.com',
      businessAddress:
        'Pili Nadi, Sunday Market, Plot No. 02, Kamptee Road, Nagpur, Maharashtra 440026, India',
      billingAddress:
        'Pili Nadi, Sunday Market, Plot No. 02, Kamptee Road, Nagpur, Maharashtra 440026, India',
      description:
        'Interior materials, architectural wall and ceiling panels, and installation hardware for residential and commercial spaces.',
      gstin: '',
      gstEnabled: false,
      defaultTaxRate: 0,
      taxLabel: 'GST',
      bankName: '',
      bankAccountHolder: '',
      bankAccountNumber: '',
      bankIfsc: '',
      bankBranch: '',
      upiId: '',
      invoicePrefix: 'MP-INV',
      invoiceTerms: '',
      instagramUrl: '',
      facebookUrl: '',
      youtubeUrl: '',
      linkedinUrl: '',
    },
    'kumar-pvc': {
      id: 'kumar-pvc',
      name: 'Kumar PVC',
      logoUrl: '',
      phone: '',
      whatsAppNumber: '',
      email: '',
      businessAddress: '',
      billingAddress: '',
      description: '',
      gstin: '',
      gstEnabled: false,
      defaultTaxRate: 0,
      taxLabel: 'GST',
      bankName: '',
      bankAccountHolder: '',
      bankAccountNumber: '',
      bankIfsc: '',
      bankBranch: '',
      upiId: '',
      invoicePrefix: 'KP-INV',
      invoiceTerms: '',
      instagramUrl: '',
      facebookUrl: '',
      youtubeUrl: '',
      linkedinUrl: '',
    },
  };
}

function emptyState(): BusinessManagementState {
  return {
    businessConfigs: defaultBusinessConfigs(),
    customers: [],
    projects: [],
    projectItems: [],
    workLogs: [],
    expenses: [],
    invoices: [],
    payments: [],
    invoiceSequences: {},
    auditLogs: [],
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadState(): BusinessManagementState {
  ensureDataDir();
  if (!fs.existsSync(STATE_FILE)) {
    const initial = emptyState();
    saveState(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<BusinessManagementState>;
    const defaults = defaultBusinessConfigs();
    return {
      businessConfigs: {
        metapro: { ...defaults.metapro, ...(parsed.businessConfigs?.metapro || {}) },
        'kumar-pvc': { ...defaults['kumar-pvc'], ...(parsed.businessConfigs?.['kumar-pvc'] || {}) },
      },
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      projectItems: Array.isArray(parsed.projectItems) ? parsed.projectItems : [],
      workLogs: Array.isArray(parsed.workLogs) ? parsed.workLogs : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      invoiceSequences: parsed.invoiceSequences && typeof parsed.invoiceSequences === 'object'
        ? parsed.invoiceSequences
        : {},
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch (err) {
    console.error('Failed to read business_management.json:', err);
    return emptyState();
  }
}

function saveState(state: BusinessManagementState): void {
  ensureDataDir();
  const tmpFile = `${STATE_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STATE_FILE);
}

let stateCache: BusinessManagementState = loadState();

// Simple async mutex to serialize invoice numbering and financial writes
let writeChain: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const next = writeChain.then(() => fn(), () => fn());
  writeChain = next.catch(() => undefined);
  return next;
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function appendAudit(
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): void {
  const record: AuditLogEntry = {
    id: makeId('aud'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  stateCache.auditLogs.unshift(record);
  if (stateCache.auditLogs.length > 1000) {
    stateCache.auditLogs = stateCache.auditLogs.slice(0, 1000);
  }
}

function businessNameOf(businessId: BusinessId): string {
  return stateCache.businessConfigs[businessId]?.name ||
    (businessId === 'kumar-pvc' ? 'Kumar PVC' : 'MetaPro Enterprises');
}

function recomputeProjectRollups(project: Project): Project {
  const items = stateCache.projectItems.filter((it) => it.projectId === project.id);
  const logs = stateCache.workLogs.filter((wl) => wl.projectId === project.id);
  const materialTotal = roundMoney(items.reduce((sum, it) => sum + roundMoney(it.totalAmount), 0));
  const costs = calculateProjectCosts(materialTotal, {
    labourCost: project.labourCost,
    transportationCost: project.transportationCost,
    installationCost: project.installationCost,
    additionalServicesCost: project.additionalServicesCost,
    miscCost: project.miscCost,
    otherAdjustment: project.otherAdjustment,
    discount: project.discount,
    taxEnabled: project.taxEnabled,
    taxRate: project.taxRate,
  });

  project.workingDaysCount = calculateUniqueWorkingDays(logs);
  project.materialTotal = costs.materialTotal;
  project.projectSubtotal = costs.projectSubtotal;
  project.taxAmount = costs.taxAmount;
  project.finalProjectAmount = costs.finalProjectAmount;
  return project;
}

function recomputeInvoicePaymentRollup(invoice: Invoice): Invoice {
  const validPayments = stateCache.payments.filter(
    (p) => p.invoiceId === invoice.id && !p.reversed
  );
  const totalPaid = roundMoney(validPayments.reduce((sum, p) => sum + roundMoney(p.amount), 0));
  const outstanding = Math.max(0, roundMoney(invoice.finalAmount - totalPaid));
  invoice.amountPaid = totalPaid;
  invoice.outstandingBalance = outstanding;

  if (invoice.status === 'Cancelled') {
    invoice.paymentStatus = 'Unpaid';
    invoice.outstandingBalance = 0;
  } else if (invoice.finalAmount > 0 && outstanding <= 0.009) {
    invoice.paymentStatus = 'Paid';
  } else if (totalPaid > 0 && outstanding > 0) {
    invoice.paymentStatus = 'Partially Paid';
  } else if (invoice.dueDate && invoice.dueDate < todayIsoDate()) {
    invoice.paymentStatus = 'Overdue';
  } else {
    invoice.paymentStatus = 'Unpaid';
  }
  return invoice;
}

function emptyTotals(): BusinessFinancialTotals {
  return {
    invoicedAmount: 0,
    paymentsCollected: 0,
    outstandingBalance: 0,
    businessExpenses: 0,
    invoiceCount: 0,
    projectCount: 0,
  };
}

// ============================================================================
// BUSINESS BILLING CONFIGS
// ============================================================================

export function getAllBusinessBillingConfigs(): BusinessBillingConfig[] {
  return [stateCache.businessConfigs.metapro, stateCache.businessConfigs['kumar-pvc']];
}

export function getBusinessBillingConfig(id: BusinessId): BusinessBillingConfig | null {
  return stateCache.businessConfigs[id] || null;
}

export async function updateBusinessBillingConfig(
  id: BusinessId,
  patch: Partial<BusinessBillingConfig>,
  actor: string
): Promise<BusinessBillingConfig> {
  return withWriteLock(() => {
    const existing = stateCache.businessConfigs[id];
    const cleanPrefix = (patch.invoicePrefix ?? existing.invoicePrefix)
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 12) || (id === 'kumar-pvc' ? 'KP-INV' : 'MP-INV');

    const updated: BusinessBillingConfig = {
      ...existing,
      name: (patch.name ?? existing.name).trim() || existing.name,
      logoUrl: (patch.logoUrl ?? existing.logoUrl).trim(),
      phone: (patch.phone ?? existing.phone).trim(),
      whatsAppNumber: normalizeDigits(patch.whatsAppNumber ?? existing.whatsAppNumber),
      email: (patch.email ?? existing.email).trim(),
      businessAddress: (patch.businessAddress ?? existing.businessAddress).trim(),
      billingAddress: (patch.billingAddress ?? existing.billingAddress).trim(),
      description: (patch.description ?? existing.description).trim(),
      gstin: (patch.gstin ?? existing.gstin).trim().toUpperCase(),
      gstEnabled: typeof patch.gstEnabled === 'boolean' ? patch.gstEnabled : existing.gstEnabled,
      defaultTaxRate: Math.max(0, Math.min(100, Number(patch.defaultTaxRate ?? existing.defaultTaxRate) || 0)),
      taxLabel: (patch.taxLabel ?? existing.taxLabel).trim() || 'GST',
      bankName: (patch.bankName ?? existing.bankName).trim(),
      bankAccountHolder: (patch.bankAccountHolder ?? existing.bankAccountHolder).trim(),
      bankAccountNumber: (patch.bankAccountNumber ?? existing.bankAccountNumber).trim(),
      bankIfsc: (patch.bankIfsc ?? existing.bankIfsc).trim().toUpperCase(),
      bankBranch: (patch.bankBranch ?? existing.bankBranch).trim(),
      upiId: (patch.upiId ?? existing.upiId).trim(),
      invoicePrefix: cleanPrefix,
      invoiceTerms: (patch.invoiceTerms ?? existing.invoiceTerms).trim(),
      instagramUrl: (patch.instagramUrl ?? existing.instagramUrl).trim(),
      facebookUrl: (patch.facebookUrl ?? existing.facebookUrl).trim(),
      youtubeUrl: (patch.youtubeUrl ?? existing.youtubeUrl).trim(),
      linkedinUrl: (patch.linkedinUrl ?? existing.linkedinUrl).trim(),
      updatedAt: new Date().toISOString(),
    };

    stateCache.businessConfigs[id] = updated;
    appendAudit({
      entityType: 'business',
      entityId: id,
      businessId: id,
      action: 'UPDATE',
      summary: `Updated billing & profile settings for ${updated.name}`,
      actor,
    });
    saveState(stateCache);
    return updated;
  });
}

// ============================================================================
// CUSTOMERS
// ============================================================================

export function listCustomers(filters?: {
  search?: string;
  businessId?: string;
  includeArchived?: boolean;
}): Customer[] {
  const q = (filters?.search || '').trim().toLowerCase();
  return stateCache.customers
    .filter((c) => {
      if (!filters?.includeArchived && c.archived) return false;
      if (filters?.businessId && filters.businessId !== 'all' && c.businessId !== filters.businessId) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getCustomerById(id: string): Customer | null {
  return stateCache.customers.find((c) => c.id === id) || null;
}

export function findDuplicateCustomer(
  businessId: BusinessId,
  mobile: string,
  email: string,
  excludeId?: string
): Customer | null {
  const digits = normalizeDigits(mobile);
  const cleanEmail = email.trim().toLowerCase();
  return (
    stateCache.customers.find((c) => {
      if (excludeId && c.id === excludeId) return false;
      if (c.businessId !== businessId || c.archived) return false;
      if (digits.length >= 10 && normalizeDigits(c.mobile).endsWith(digits.slice(-10))) {
        return true;
      }
      if (cleanEmail && c.email && c.email.trim().toLowerCase() === cleanEmail) {
        return true;
      }
      return false;
    }) || null
  );
}

export async function createCustomer(
  input: Omit<Customer, 'id' | 'businessName' | 'archived' | 'createdAt' | 'updatedAt'> & {
    allowDuplicate?: boolean;
  },
  actor: string
): Promise<{ customer?: Customer; duplicate?: Customer }> {
  return withWriteLock(() => {
    if (!input.allowDuplicate) {
      const dup = findDuplicateCustomer(input.businessId, input.mobile, input.email);
      if (dup) return { duplicate: dup };
    }
    const now = new Date().toISOString();
    const prefix = input.businessId === 'kumar-pvc' ? 'KP-CUST' : 'MP-CUST';
    const customer: Customer = {
      id: makeId(prefix),
      businessId: input.businessId,
      businessName: businessNameOf(input.businessId),
      name: input.name.trim(),
      mobile: input.mobile.trim(),
      email: (input.email || '').trim(),
      billingAddress: (input.billingAddress || '').trim(),
      siteAddress: (input.siteAddress || '').trim(),
      city: (input.city || '').trim(),
      state: (input.state || '').trim(),
      pinCode: (input.pinCode || '').trim(),
      customerType: (input.customerType || '').trim(),
      notes: (input.notes || '').trim(),
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    stateCache.customers.unshift(customer);
    appendAudit({
      entityType: 'customer',
      entityId: customer.id,
      businessId: customer.businessId,
      action: 'CREATE',
      summary: `Created customer ${customer.name} (${customer.businessName})`,
      actor,
    });
    saveState(stateCache);
    return { customer };
  });
}

export async function updateCustomer(
  id: string,
  patch: Partial<Customer>,
  actor: string
): Promise<Customer | null> {
  return withWriteLock(() => {
    const idx = stateCache.customers.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const prev = stateCache.customers[idx];
    const businessId: BusinessId =
      patch.businessId === 'kumar-pvc' || patch.businessId === 'metapro'
        ? patch.businessId
        : prev.businessId;
    const updated: Customer = {
      ...prev,
      businessId,
      businessName: businessNameOf(businessId),
      name: (patch.name ?? prev.name).trim(),
      mobile: (patch.mobile ?? prev.mobile).trim(),
      email: (patch.email ?? prev.email).trim(),
      billingAddress: (patch.billingAddress ?? prev.billingAddress).trim(),
      siteAddress: (patch.siteAddress ?? prev.siteAddress).trim(),
      city: (patch.city ?? prev.city).trim(),
      state: (patch.state ?? prev.state).trim(),
      pinCode: (patch.pinCode ?? prev.pinCode).trim(),
      customerType: (patch.customerType ?? prev.customerType).trim(),
      notes: (patch.notes ?? prev.notes).trim(),
      updatedAt: new Date().toISOString(),
    };
    stateCache.customers[idx] = updated;
    appendAudit({
      entityType: 'customer',
      entityId: id,
      businessId,
      action: 'UPDATE',
      summary: `Updated customer ${updated.name}`,
      actor,
    });
    saveState(stateCache);
    return updated;
  });
}

export async function setCustomerArchived(
  id: string,
  archived: boolean,
  actor: string
): Promise<Customer | null> {
  return withWriteLock(() => {
    const customer = stateCache.customers.find((c) => c.id === id);
    if (!customer) return null;
    customer.archived = archived;
    customer.updatedAt = new Date().toISOString();
    appendAudit({
      entityType: 'customer',
      entityId: id,
      businessId: customer.businessId,
      action: archived ? 'ARCHIVE' : 'RESTORE',
      summary: `${archived ? 'Archived' : 'Restored'} customer ${customer.name}`,
      actor,
    });
    saveState(stateCache);
    return customer;
  });
}

// ============================================================================
// PROJECTS, ITEMS & WORK LOGS
// ============================================================================

export function listProjects(filters?: {
  businessId?: string;
  customerId?: string;
  status?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}): Project[] {
  const q = (filters?.search || '').trim().toLowerCase();
  return stateCache.projects
    .map((p) => recomputeProjectRollups({ ...p }))
    .filter((p) => {
      if (p.archived) return false;
      if (filters?.businessId && filters.businessId !== 'all' && p.businessId !== filters.businessId) {
        return false;
      }
      if (filters?.customerId && filters.customerId !== 'all' && p.customerId !== filters.customerId) {
        return false;
      }
      if (filters?.status && filters.status !== 'all' && p.status !== filters.status) {
        return false;
      }
      if (filters?.fromDate && p.startDate && p.startDate < filters.fromDate) return false;
      if (filters?.toDate && p.startDate && p.startDate > filters.toDate) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q) ||
        p.siteAddress.toLowerCase().includes(q) ||
        p.projectCode.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getProjectDetail(id: string): {
  project: Project;
  customer: Customer | null;
  items: ProjectItem[];
  workLogs: WorkLog[];
  expenses: Expense[];
  invoices: Invoice[];
} | null {
  const raw = stateCache.projects.find((p) => p.id === id);
  if (!raw) return null;
  const project = recomputeProjectRollups({ ...raw });
  const customer = getCustomerById(project.customerId);
  const items = stateCache.projectItems
    .filter((it) => it.projectId === id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const workLogs = stateCache.workLogs
    .filter((wl) => wl.projectId === id)
    .sort((a, b) => b.workDate.localeCompare(a.workDate) || b.createdAt.localeCompare(a.createdAt));
  const expenses = stateCache.expenses
    .filter((ex) => ex.projectId === id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const invoices = stateCache.invoices
    .filter((inv) => inv.projectId === id)
    .map((inv) => recomputeInvoicePaymentRollup({ ...inv }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { project, customer, items, workLogs, expenses, invoices };
}

export async function createProject(
  input: {
    name: string;
    customerId: string;
    businessId: BusinessId;
    siteAddress?: string;
    description?: string;
    startDate?: string;
    expectedCompletionDate?: string;
    actualCompletionDate?: string;
    status?: ProjectStatus;
    labourDetails?: string;
    additionalWorkDetails?: string;
    notes?: string;
    labourCost?: number;
    transportationCost?: number;
    installationCost?: number;
    additionalServicesCost?: number;
    miscCost?: number;
    otherAdjustment?: number;
    discount?: number;
    taxEnabled?: boolean;
    taxRate?: number;
  },
  actor: string
): Promise<Project | null> {
  return withWriteLock(() => {
    const customer = getCustomerById(input.customerId);
    if (!customer) return null;
    const now = new Date().toISOString();
    const prefix = input.businessId === 'kumar-pvc' ? 'KP-PRJ' : 'MP-PRJ';
    const seqNum = stateCache.projects.filter((p) => p.businessId === input.businessId).length + 1;
    const bizConfig = stateCache.businessConfigs[input.businessId];

    const project: Project = {
      id: makeId(prefix),
      projectCode: `${prefix}-${String(seqNum).padStart(4, '0')}`,
      name: input.name.trim(),
      customerId: customer.id,
      customerName: customer.name,
      businessId: input.businessId,
      businessName: businessNameOf(input.businessId),
      siteAddress: (input.siteAddress || customer.siteAddress || '').trim(),
      description: (input.description || '').trim(),
      startDate: (input.startDate || '').trim(),
      expectedCompletionDate: (input.expectedCompletionDate || '').trim(),
      actualCompletionDate: (input.actualCompletionDate || '').trim(),
      status: input.status || 'Not Started',
      labourDetails: (input.labourDetails || '').trim(),
      additionalWorkDetails: (input.additionalWorkDetails || '').trim(),
      notes: (input.notes || '').trim(),
      labourCost: Math.max(0, roundMoney(input.labourCost || 0)),
      transportationCost: Math.max(0, roundMoney(input.transportationCost || 0)),
      installationCost: Math.max(0, roundMoney(input.installationCost || 0)),
      additionalServicesCost: Math.max(0, roundMoney(input.additionalServicesCost || 0)),
      miscCost: Math.max(0, roundMoney(input.miscCost || 0)),
      otherAdjustment: roundMoney(input.otherAdjustment || 0),
      discount: Math.max(0, roundMoney(input.discount || 0)),
      taxEnabled: typeof input.taxEnabled === 'boolean' ? input.taxEnabled : Boolean(bizConfig?.gstEnabled),
      taxRate:
        input.taxRate !== undefined
          ? Math.max(0, Math.min(100, Number(input.taxRate) || 0))
          : bizConfig?.defaultTaxRate || 0,
      workingDaysCount: 0,
      materialTotal: 0,
      projectSubtotal: 0,
      taxAmount: 0,
      finalProjectAmount: 0,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    recomputeProjectRollups(project);
    stateCache.projects.unshift(project);
    appendAudit({
      entityType: 'project',
      entityId: project.id,
      businessId: project.businessId,
      action: 'CREATE',
      summary: `Created project ${project.projectCode} "${project.name}" for ${customer.name}`,
      actor,
    });
    saveState(stateCache);
    return project;
  });
}

export async function updateProject(
  id: string,
  patch: Partial<Project>,
  actor: string
): Promise<Project | null> {
  return withWriteLock(() => {
    const idx = stateCache.projects.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const prev = stateCache.projects[idx];
    const updated: Project = {
      ...prev,
      name: patch.name !== undefined ? patch.name.trim() : prev.name,
      siteAddress: patch.siteAddress !== undefined ? patch.siteAddress.trim() : prev.siteAddress,
      description: patch.description !== undefined ? patch.description.trim() : prev.description,
      startDate: patch.startDate !== undefined ? patch.startDate.trim() : prev.startDate,
      expectedCompletionDate:
        patch.expectedCompletionDate !== undefined
          ? patch.expectedCompletionDate.trim()
          : prev.expectedCompletionDate,
      actualCompletionDate:
        patch.actualCompletionDate !== undefined
          ? patch.actualCompletionDate.trim()
          : prev.actualCompletionDate,
      status: patch.status || prev.status,
      labourDetails:
        patch.labourDetails !== undefined ? patch.labourDetails.trim() : prev.labourDetails,
      additionalWorkDetails:
        patch.additionalWorkDetails !== undefined
          ? patch.additionalWorkDetails.trim()
          : prev.additionalWorkDetails,
      notes: patch.notes !== undefined ? patch.notes.trim() : prev.notes,
      labourCost:
        patch.labourCost !== undefined ? Math.max(0, roundMoney(patch.labourCost)) : prev.labourCost,
      transportationCost:
        patch.transportationCost !== undefined
          ? Math.max(0, roundMoney(patch.transportationCost))
          : prev.transportationCost,
      installationCost:
        patch.installationCost !== undefined
          ? Math.max(0, roundMoney(patch.installationCost))
          : prev.installationCost,
      additionalServicesCost:
        patch.additionalServicesCost !== undefined
          ? Math.max(0, roundMoney(patch.additionalServicesCost))
          : prev.additionalServicesCost,
      miscCost: patch.miscCost !== undefined ? Math.max(0, roundMoney(patch.miscCost)) : prev.miscCost,
      otherAdjustment:
        patch.otherAdjustment !== undefined
          ? roundMoney(patch.otherAdjustment)
          : prev.otherAdjustment,
      discount: patch.discount !== undefined ? Math.max(0, roundMoney(patch.discount)) : prev.discount,
      taxEnabled: typeof patch.taxEnabled === 'boolean' ? patch.taxEnabled : prev.taxEnabled,
      taxRate:
        patch.taxRate !== undefined
          ? Math.max(0, Math.min(100, Number(patch.taxRate) || 0))
          : prev.taxRate,
      updatedAt: new Date().toISOString(),
    };
    recomputeProjectRollups(updated);
    stateCache.projects[idx] = updated;
    appendAudit({
      entityType: 'project',
      entityId: id,
      businessId: updated.businessId,
      action: 'UPDATE',
      summary: `Updated project ${updated.projectCode} (${updated.status})`,
      actor,
    });
    saveState(stateCache);
    return updated;
  });
}

export async function addProjectItem(
  projectId: string,
  input: Omit<ProjectItem, 'id' | 'projectId' | 'businessId' | 'totalAmount' | 'createdAt' | 'updatedAt'>,
  actor: string
): Promise<{ item: ProjectItem; project: Project } | null> {
  return withWriteLock(() => {
    const project = stateCache.projects.find((p) => p.id === projectId);
    if (!project) return null;
    const qty = Math.max(0, Number(input.quantity) || 0);
    const price = Math.max(0, roundMoney(Number(input.unitPrice) || 0));
    const now = new Date().toISOString();
    const item: ProjectItem = {
      id: makeId('itm'),
      projectId,
      businessId: project.businessId,
      productId: input.productId || undefined,
      itemType: input.itemType || 'Material',
      description: input.description.trim(),
      quantity: qty,
      unit: (input.unit || 'Unit').trim(),
      unitPrice: price,
      totalAmount: roundMoney(qty * price),
      notes: (input.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    stateCache.projectItems.push(item);
    recomputeProjectRollups(project);
    project.updatedAt = now;
    appendAudit({
      entityType: 'projectItem',
      entityId: item.id,
      businessId: project.businessId,
      action: 'CREATE',
      summary: `Added ${item.itemType} "${item.description}" to ${project.projectCode}`,
      actor,
    });
    saveState(stateCache);
    return { item, project: { ...project } };
  });
}

export async function updateProjectItem(
  projectId: string,
  itemId: string,
  patch: Partial<ProjectItem>,
  actor: string
): Promise<{ item: ProjectItem; project: Project } | null> {
  return withWriteLock(() => {
    const project = stateCache.projects.find((p) => p.id === projectId);
    const idx = stateCache.projectItems.findIndex(
      (it) => it.id === itemId && it.projectId === projectId
    );
    if (!project || idx === -1) return null;
    const prev = stateCache.projectItems[idx];
    const qty = patch.quantity !== undefined ? Math.max(0, Number(patch.quantity) || 0) : prev.quantity;
    const price =
      patch.unitPrice !== undefined ? Math.max(0, roundMoney(Number(patch.unitPrice) || 0)) : prev.unitPrice;
    const updated: ProjectItem = {
      ...prev,
      itemType: patch.itemType || prev.itemType,
      description: patch.description !== undefined ? patch.description.trim() : prev.description,
      quantity: qty,
      unit: patch.unit !== undefined ? patch.unit.trim() : prev.unit,
      unitPrice: price,
      totalAmount: roundMoney(qty * price),
      notes: patch.notes !== undefined ? patch.notes.trim() : prev.notes,
      updatedAt: new Date().toISOString(),
    };
    stateCache.projectItems[idx] = updated;
    recomputeProjectRollups(project);
    project.updatedAt = updated.updatedAt;
    appendAudit({
      entityType: 'projectItem',
      entityId: itemId,
      businessId: project.businessId,
      action: 'UPDATE',
      summary: `Updated item "${updated.description}" on ${project.projectCode}`,
      actor,
    });
    saveState(stateCache);
    return { item: updated, project: { ...project } };
  });
}

export async function deleteProjectItem(
  projectId: string,
  itemId: string,
  actor: string
): Promise<{ deleted: boolean; project: Project } | null> {
  return withWriteLock(() => {
    const project = stateCache.projects.find((p) => p.id === projectId);
    const idx = stateCache.projectItems.findIndex(
      (it) => it.id === itemId && it.projectId === projectId
    );
    if (!project || idx === -1) return null;
    const [removed] = stateCache.projectItems.splice(idx, 1);
    recomputeProjectRollups(project);
    project.updatedAt = new Date().toISOString();
    appendAudit({
      entityType: 'projectItem',
      entityId: itemId,
      businessId: project.businessId,
      action: 'DELETE',
      summary: `Removed item "${removed.description}" from ${project.projectCode}`,
      actor,
    });
    saveState(stateCache);
    return { deleted: true, project: { ...project } };
  });
}

// ============================================================================
// WORK LOGS (Actual Unique Working Days)
// ============================================================================

export function listWorkLogs(filters?: {
  projectId?: string;
  businessId?: string;
  fromDate?: string;
  toDate?: string;
}): WorkLog[] {
  return stateCache.workLogs
    .filter((wl) => {
      if (filters?.projectId && filters.projectId !== 'all' && wl.projectId !== filters.projectId) {
        return false;
      }
      if (filters?.businessId && filters.businessId !== 'all' && wl.businessId !== filters.businessId) {
        return false;
      }
      if (filters?.fromDate && wl.workDate < filters.fromDate) return false;
      if (filters?.toDate && wl.workDate > filters.toDate) return false;
      return true;
    })
    .map((wl) => {
      const proj = stateCache.projects.find((p) => p.id === wl.projectId);
      return {
        ...wl,
        projectName: proj?.name || '',
        customerName: proj?.customerName || '',
        businessName: businessNameOf(wl.businessId),
      };
    })
    .sort((a, b) => b.workDate.localeCompare(a.workDate) || b.createdAt.localeCompare(a.createdAt));
}

export async function createWorkLog(
  projectId: string,
  input: {
    workDate: string;
    description: string;
    status?: WorkLog['status'];
    staffInfo?: string;
    notes?: string;
  },
  actor: string
): Promise<{ workLog: WorkLog; workingDaysCount: number } | null> {
  return withWriteLock(() => {
    const project = stateCache.projects.find((p) => p.id === projectId);
    if (!project) return null;
    const now = new Date().toISOString();
    const wl: WorkLog = {
      id: makeId('wrk'),
      projectId,
      businessId: project.businessId,
      workDate: input.workDate.trim().slice(0, 10),
      description: input.description.trim(),
      status: input.status || 'Completed',
      staffInfo: (input.staffInfo || '').trim(),
      notes: (input.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    stateCache.workLogs.unshift(wl);
    recomputeProjectRollups(project);
    if (project.status === 'Not Started' && wl.status !== 'Cancelled') {
      project.status = 'In Progress';
    }
    project.updatedAt = now;
    appendAudit({
      entityType: 'workLog',
      entityId: wl.id,
      businessId: project.businessId,
      action: 'CREATE',
      summary: `Logged work on ${wl.workDate} for ${project.projectCode} (total unique days: ${project.workingDaysCount})`,
      actor,
    });
    saveState(stateCache);
    return { workLog: wl, workingDaysCount: project.workingDaysCount };
  });
}

export async function updateWorkLog(
  projectId: string,
  workLogId: string,
  patch: Partial<WorkLog>,
  actor: string
): Promise<{ workLog: WorkLog; workingDaysCount: number } | null> {
  return withWriteLock(() => {
    const project = stateCache.projects.find((p) => p.id === projectId);
    const idx = stateCache.workLogs.findIndex(
      (wl) => wl.id === workLogId && wl.projectId === projectId
    );
    if (!project || idx === -1) return null;
    const prev = stateCache.workLogs[idx];
    const updated: WorkLog = {
      ...prev,
      workDate: patch.workDate ? patch.workDate.trim().slice(0, 10) : prev.workDate,
      description: patch.description !== undefined ? patch.description.trim() : prev.description,
      status: patch.status || prev.status,
      staffInfo: patch.staffInfo !== undefined ? patch.staffInfo.trim() : prev.staffInfo,
      notes: patch.notes !== undefined ? patch.notes.trim() : prev.notes,
      updatedAt: new Date().toISOString(),
    };
    stateCache.workLogs[idx] = updated;
    recomputeProjectRollups(project);
    project.updatedAt = updated.updatedAt;
    appendAudit({
      entityType: 'workLog',
      entityId: workLogId,
      businessId: project.businessId,
      action: 'UPDATE',
      summary: `Updated work log ${updated.workDate} on ${project.projectCode} (unique days: ${project.workingDaysCount})`,
      actor,
    });
    saveState(stateCache);
    return { workLog: updated, workingDaysCount: project.workingDaysCount };
  });
}

export async function deleteWorkLog(
  projectId: string,
  workLogId: string,
  actor: string
): Promise<{ deleted: boolean; workingDaysCount: number } | null> {
  return withWriteLock(() => {
    const project = stateCache.projects.find((p) => p.id === projectId);
    const idx = stateCache.workLogs.findIndex(
      (wl) => wl.id === workLogId && wl.projectId === projectId
    );
    if (!project || idx === -1) return null;
    const [removed] = stateCache.workLogs.splice(idx, 1);
    recomputeProjectRollups(project);
    project.updatedAt = new Date().toISOString();
    appendAudit({
      entityType: 'workLog',
      entityId: workLogId,
      businessId: project.businessId,
      action: 'DELETE',
      summary: `Removed work log ${removed.workDate} from ${project.projectCode} (unique days: ${project.workingDaysCount})`,
      actor,
    });
    saveState(stateCache);
    return { deleted: true, workingDaysCount: project.workingDaysCount };
  });
}

// ============================================================================
// EXPENSES (Separate from Customer Bills)
// ============================================================================

export function listExpenses(filters?: {
  businessId?: string;
  projectId?: string;
  category?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}): Expense[] {
  const q = (filters?.search || '').trim().toLowerCase();
  return stateCache.expenses
    .filter((ex) => {
      if (filters?.businessId && filters.businessId !== 'all' && ex.businessId !== filters.businessId) {
        return false;
      }
      if (filters?.projectId && filters.projectId !== 'all' && ex.projectId !== filters.projectId) {
        return false;
      }
      if (filters?.category && filters.category !== 'all' && ex.category !== filters.category) {
        return false;
      }
      if (filters?.fromDate && ex.date < filters.fromDate) return false;
      if (filters?.toDate && ex.date > filters.toDate) return false;
      if (!q) return true;
      return (
        ex.description.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        (ex.receiptReference || '').toLowerCase().includes(q) ||
        (ex.projectName || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export async function createExpense(
  input: Omit<Expense, 'id' | 'businessName' | 'projectName' | 'createdAt' | 'updatedAt'>,
  actor: string
): Promise<Expense> {
  return withWriteLock(() => {
    const project = input.projectId
      ? stateCache.projects.find((p) => p.id === input.projectId)
      : undefined;
    const now = new Date().toISOString();
    const expense: Expense = {
      id: makeId('exp'),
      businessId: input.businessId,
      businessName: businessNameOf(input.businessId),
      projectId: project?.id,
      projectName: project?.name,
      category: input.category,
      description: input.description.trim(),
      amount: Math.max(0, roundMoney(Number(input.amount) || 0)),
      date: input.date.trim().slice(0, 10),
      paymentMethod: input.paymentMethod || 'Cash',
      receiptReference: (input.receiptReference || '').trim(),
      billableApproved: Boolean(input.billableApproved),
      notes: (input.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    stateCache.expenses.unshift(expense);
    appendAudit({
      entityType: 'expense',
      entityId: expense.id,
      businessId: expense.businessId,
      action: 'CREATE',
      summary: `Recorded expense ${expense.category} (${expense.amount})`,
      actor,
    });
    saveState(stateCache);
    return expense;
  });
}

export async function updateExpense(
  id: string,
  patch: Partial<Expense>,
  actor: string
): Promise<Expense | null> {
  return withWriteLock(() => {
    const idx = stateCache.expenses.findIndex((ex) => ex.id === id);
    if (idx === -1) return null;
    const prev = stateCache.expenses[idx];
    const businessId: BusinessId =
      patch.businessId === 'kumar-pvc' || patch.businessId === 'metapro'
        ? patch.businessId
        : prev.businessId;
    const projectId = patch.projectId !== undefined ? patch.projectId || undefined : prev.projectId;
    const project = projectId ? stateCache.projects.find((p) => p.id === projectId) : undefined;
    const updated: Expense = {
      ...prev,
      businessId,
      businessName: businessNameOf(businessId),
      projectId: project?.id,
      projectName: project?.name,
      category: patch.category || prev.category,
      description: patch.description !== undefined ? patch.description.trim() : prev.description,
      amount: patch.amount !== undefined ? Math.max(0, roundMoney(Number(patch.amount) || 0)) : prev.amount,
      date: patch.date ? patch.date.trim().slice(0, 10) : prev.date,
      paymentMethod: patch.paymentMethod || prev.paymentMethod,
      receiptReference:
        patch.receiptReference !== undefined
          ? patch.receiptReference.trim()
          : prev.receiptReference,
      billableApproved:
        typeof patch.billableApproved === 'boolean'
          ? patch.billableApproved
          : prev.billableApproved,
      notes: patch.notes !== undefined ? patch.notes.trim() : prev.notes,
      updatedAt: new Date().toISOString(),
    };
    stateCache.expenses[idx] = updated;
    appendAudit({
      entityType: 'expense',
      entityId: id,
      businessId,
      action: 'UPDATE',
      summary: `Updated expense "${updated.description}" (${updated.amount})`,
      actor,
    });
    saveState(stateCache);
    return updated;
  });
}

export async function deleteExpense(id: string, actor: string): Promise<boolean> {
  return withWriteLock(() => {
    const idx = stateCache.expenses.findIndex((ex) => ex.id === id);
    if (idx === -1) return false;
    const [removed] = stateCache.expenses.splice(idx, 1);
    appendAudit({
      entityType: 'expense',
      entityId: id,
      businessId: removed.businessId,
      action: 'DELETE',
      summary: `Deleted expense "${removed.description}" (${removed.amount})`,
      actor,
    });
    saveState(stateCache);
    return true;
  });
}

// ============================================================================
// FINAL INVOICES & SEQUENTIAL CONCURRENCY-SAFE NUMBERING
// ============================================================================

function allocateNextInvoiceNumber(businessId: BusinessId, invoiceDate: string): string {
  const biz = stateCache.businessConfigs[businessId];
  const prefix = (biz?.invoicePrefix || (businessId === 'kumar-pvc' ? 'KP-INV' : 'MP-INV')).toUpperCase();
  const yearMatch = /^(\d{4})/.exec(invoiceDate);
  const year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
  const key = `${businessId}:${year}`;

  const seq = stateCache.invoiceSequences[key] || {
    businessId,
    year,
    lastNumber: 0,
    prefix,
  };
  seq.lastNumber += 1;
  seq.prefix = prefix;
  stateCache.invoiceSequences[key] = seq;

  let candidate = `${prefix}-${year}-${String(seq.lastNumber).padStart(4, '0')}`;
  while (stateCache.invoices.some((inv) => inv.invoiceNumber === candidate)) {
    seq.lastNumber += 1;
    candidate = `${prefix}-${year}-${String(seq.lastNumber).padStart(4, '0')}`;
  }
  return candidate;
}

export function listInvoices(filters?: {
  businessId?: string;
  customerId?: string;
  projectId?: string;
  paymentStatus?: string;
  status?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
}): Invoice[] {
  const q = (filters?.search || '').trim().toLowerCase();
  return stateCache.invoices
    .map((inv) => recomputeInvoicePaymentRollup({ ...inv }))
    .filter((inv) => {
      if (filters?.businessId && filters.businessId !== 'all' && inv.businessId !== filters.businessId) {
        return false;
      }
      if (filters?.customerId && filters.customerId !== 'all' && inv.customerId !== filters.customerId) {
        return false;
      }
      if (filters?.projectId && filters.projectId !== 'all' && inv.projectId !== filters.projectId) {
        return false;
      }
      if (filters?.status && filters.status !== 'all' && inv.status !== filters.status) {
        return false;
      }
      if (
        filters?.paymentStatus &&
        filters.paymentStatus !== 'all' &&
        inv.paymentStatus !== filters.paymentStatus
      ) {
        return false;
      }
      if (filters?.fromDate && inv.invoiceDate < filters.fromDate) return false;
      if (filters?.toDate && inv.invoiceDate > filters.toDate) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerSnapshot.name.toLowerCase().includes(q) ||
        inv.projectName.toLowerCase().includes(q) ||
        inv.customerSnapshot.mobile.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.createdAt.localeCompare(a.createdAt));
}

export function getInvoiceById(id: string): {
  invoice: Invoice;
  payments: BusinessPayment[];
} | null {
  const raw = stateCache.invoices.find((inv) => inv.id === id);
  if (!raw) return null;
  const invoice = recomputeInvoicePaymentRollup({ ...raw });
  const payments = stateCache.payments
    .filter((p) => p.invoiceId === id)
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));
  return { invoice, payments };
}

export async function createInvoice(
  input: {
    businessId: BusinessId;
    customerId: string;
    projectId: string;
    invoiceDate?: string;
    dueDate?: string;
    items: Omit<InvoiceLineItem, 'id' | 'totalAmount'>[];
    labourCharges?: number;
    installationCharges?: number;
    transportationCharges?: number;
    additionalCharges?: number;
    discount?: number;
    taxEnabled?: boolean;
    taxRate?: number;
    notes?: string;
  },
  actor: string
): Promise<{ invoice?: Invoice; error?: string }> {
  return withWriteLock(() => {
    const customer = getCustomerById(input.customerId);
    if (!customer) return { error: 'Selected customer was not found.' };
    const project = stateCache.projects.find((p) => p.id === input.projectId);
    if (!project) return { error: 'Selected project was not found.' };
    if (project.customerId !== customer.id) {
      return { error: 'Selected project does not belong to the chosen customer.' };
    }

    const biz = stateCache.businessConfigs[input.businessId];
    if (!biz) return { error: 'Invalid business selected.' };

    const invoiceDate = (input.invoiceDate || todayIsoDate()).trim().slice(0, 10);
    const dueDate = (input.dueDate || '').trim().slice(0, 10);

    const lineItems: InvoiceLineItem[] = (input.items || [])
      .filter((it) => it && it.description && it.description.trim().length > 0)
      .map((it) => {
        const qty = Math.max(0, Number(it.quantity) || 0);
        const rate = Math.max(0, roundMoney(Number(it.unitPrice) || 0));
        return {
          id: makeId('line'),
          category: it.category || 'Material',
          description: it.description.trim(),
          quantity: qty,
          unit: (it.unit || 'Unit').trim(),
          unitPrice: rate,
          totalAmount: roundMoney(qty * rate),
          notes: (it.notes || '').trim(),
        };
      });

    const taxEnabled =
      typeof input.taxEnabled === 'boolean' ? input.taxEnabled : Boolean(biz.gstEnabled);
    const taxRate =
      input.taxRate !== undefined
        ? Math.max(0, Math.min(100, Number(input.taxRate) || 0))
        : biz.defaultTaxRate || 0;

    const totals = calculateInvoiceTotals({
      items: lineItems,
      labourCharges: input.labourCharges,
      installationCharges: input.installationCharges,
      transportationCharges: input.transportationCharges,
      additionalCharges: input.additionalCharges,
      discount: input.discount,
      taxEnabled,
      taxRate,
      totalValidPayments: 0,
      dueDate,
    });

    if (totals.finalAmount <= 0 && lineItems.length === 0) {
      return { error: 'Invoice must include at least one billable item or charge.' };
    }

    const invoiceNumber = allocateNextInvoiceNumber(input.businessId, invoiceDate);
    const now = new Date().toISOString();

    const invoice: Invoice = {
      id: makeId(input.businessId === 'kumar-pvc' ? 'kp-inv' : 'mp-inv'),
      invoiceNumber,
      businessId: input.businessId,
      businessName: biz.name,
      customerId: customer.id,
      projectId: project.id,
      projectName: project.name,
      projectSiteAddress: project.siteAddress || customer.siteAddress || '',
      invoiceDate,
      dueDate,
      status: 'Finalized',
      paymentStatus: totals.paymentStatus,
      businessSnapshot: {
        id: biz.id,
        name: biz.name,
        logoUrl: biz.logoUrl,
        phone: biz.phone,
        whatsAppNumber: biz.whatsAppNumber,
        email: biz.email,
        address: biz.billingAddress || biz.businessAddress,
        gstin: biz.gstEnabled ? biz.gstin : '',
        gstEnabled: biz.gstEnabled,
        taxLabel: biz.taxLabel || 'GST',
        bankName: biz.bankName,
        bankAccountHolder: biz.bankAccountHolder,
        bankAccountNumber: biz.bankAccountNumber,
        bankIfsc: biz.bankIfsc,
        bankBranch: biz.bankBranch,
        upiId: biz.upiId,
        invoiceTerms: biz.invoiceTerms,
      },
      customerSnapshot: {
        id: customer.id,
        name: customer.name,
        mobile: customer.mobile,
        email: customer.email,
        billingAddress: customer.billingAddress,
        siteAddress: project.siteAddress || customer.siteAddress,
        city: customer.city,
        state: customer.state,
        pinCode: customer.pinCode,
      },
      items: lineItems,
      labourCharges: Math.max(0, roundMoney(input.labourCharges || 0)),
      installationCharges: Math.max(0, roundMoney(input.installationCharges || 0)),
      transportationCharges: Math.max(0, roundMoney(input.transportationCharges || 0)),
      additionalCharges: Math.max(0, roundMoney(input.additionalCharges || 0)),
      subtotal: totals.subtotal,
      discount: totals.discount,
      taxRate,
      taxEnabled,
      taxAmount: totals.taxAmount,
      finalAmount: totals.finalAmount,
      amountPaid: 0,
      outstandingBalance: totals.finalAmount,
      notes: (input.notes || '').trim(),
      emailHistory: [],
      createdAt: now,
      updatedAt: now,
      createdBy: actor,
    };

    stateCache.invoices.unshift(invoice);
    appendAudit({
      entityType: 'invoice',
      entityId: invoice.id,
      businessId: invoice.businessId,
      action: 'CREATE',
      summary: `Finalized invoice ${invoice.invoiceNumber} (${invoice.businessName}) for ${customer.name} — amount ${invoice.finalAmount}`,
      actor,
    });
    saveState(stateCache);
    return { invoice };
  });
}

export async function cancelInvoice(
  id: string,
  reason: string,
  actor: string
): Promise<Invoice | null> {
  return withWriteLock(() => {
    const invoice = stateCache.invoices.find((inv) => inv.id === id);
    if (!invoice) return null;
    if (invoice.status === 'Cancelled') return invoice;
    const now = new Date().toISOString();
    invoice.status = 'Cancelled';
    invoice.cancellationReason = reason.trim() || 'Cancelled by owner';
    invoice.cancelledAt = now;
    invoice.cancelledBy = actor;
    invoice.updatedAt = now;
    recomputeInvoicePaymentRollup(invoice);
    appendAudit({
      entityType: 'invoice',
      entityId: invoice.id,
      businessId: invoice.businessId,
      action: 'CANCEL',
      summary: `Cancelled invoice ${invoice.invoiceNumber}: ${invoice.cancellationReason}`,
      actor,
    });
    saveState(stateCache);
    return { ...invoice };
  });
}

export async function recordInvoiceEmailAttempt(
  invoiceId: string,
  attempt: InvoiceEmailAttempt,
  actor: string
): Promise<Invoice | null> {
  return withWriteLock(() => {
    const invoice = stateCache.invoices.find((inv) => inv.id === invoiceId);
    if (!invoice) return null;
    if (!Array.isArray(invoice.emailHistory)) invoice.emailHistory = [];
    invoice.emailHistory.unshift({ ...attempt, actor });
    invoice.updatedAt = new Date().toISOString();
    appendAudit({
      entityType: 'invoice',
      entityId: invoiceId,
      businessId: invoice.businessId,
      action: attempt.status === 'Sent' ? 'EMAIL_SENT' : 'EMAIL_FAILED',
      summary: `Invoice ${invoice.invoiceNumber} email ${attempt.status.toLowerCase()} to ${attempt.to}`,
      actor,
    });
    saveState(stateCache);
    return { ...invoice };
  });
}

// ============================================================================
// PAYMENTS (Offline/Manual Recording + Duplicate Warning + Reversal Audit)
// ============================================================================

export function listPayments(filters?: {
  businessId?: string;
  customerId?: string;
  projectId?: string;
  invoiceId?: string;
  method?: string;
  includeReversed?: boolean;
  fromDate?: string;
  toDate?: string;
  search?: string;
}): BusinessPayment[] {
  const q = (filters?.search || '').trim().toLowerCase();
  return stateCache.payments
    .filter((p) => {
      if (!filters?.includeReversed && p.reversed) return false;
      if (filters?.businessId && filters.businessId !== 'all' && p.businessId !== filters.businessId) {
        return false;
      }
      if (filters?.customerId && filters.customerId !== 'all' && p.customerId !== filters.customerId) {
        return false;
      }
      if (filters?.projectId && filters.projectId !== 'all' && p.projectId !== filters.projectId) {
        return false;
      }
      if (filters?.invoiceId && filters.invoiceId !== 'all' && p.invoiceId !== filters.invoiceId) {
        return false;
      }
      if (filters?.method && filters.method !== 'all' && p.method !== filters.method) {
        return false;
      }
      if (filters?.fromDate && p.paymentDate < filters.fromDate) return false;
      if (filters?.toDate && p.paymentDate > filters.toDate) return false;
      if (!q) return true;
      return (
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q) ||
        p.projectName.toLowerCase().includes(q) ||
        (p.transactionReference || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));
}

export function getPaymentById(id: string): BusinessPayment | null {
  return stateCache.payments.find((p) => p.id === id) || null;
}

export async function recordPayment(
  input: {
    invoiceId: string;
    paymentDate?: string;
    amount: number;
    method: BusinessPayment['method'];
    transactionReference?: string;
    notes?: string;
    allowDuplicate?: boolean;
  },
  actor: string
): Promise<{
  payment?: BusinessPayment;
  invoice?: Invoice;
  duplicate?: BusinessPayment;
  error?: string;
}> {
  return withWriteLock(() => {
    const invoice = stateCache.invoices.find((inv) => inv.id === input.invoiceId);
    if (!invoice) return { error: 'Invoice not found.' };
    if (invoice.status === 'Cancelled') {
      return { error: 'Cannot record a payment against a cancelled invoice.' };
    }
    const amount = roundMoney(Number(input.amount) || 0);
    if (amount <= 0) {
      return { error: 'Payment amount must be greater than zero.' };
    }

    recomputeInvoicePaymentRollup(invoice);
    const paymentDate = (input.paymentDate || todayIsoDate()).trim().slice(0, 10);
    const txRef = (input.transactionReference || '').trim();

    if (!input.allowDuplicate) {
      const dup = stateCache.payments.find(
        (p) =>
          !p.reversed &&
          p.invoiceId === invoice.id &&
          roundMoney(p.amount) === amount &&
          p.paymentDate === paymentDate &&
          (p.transactionReference || '').toLowerCase() === txRef.toLowerCase()
      );
      if (dup) {
        return { duplicate: dup };
      }
    }

    const now = new Date().toISOString();
    const payment: BusinessPayment = {
      id: makeId('pay'),
      businessId: invoice.businessId,
      businessName: invoice.businessName,
      customerId: invoice.customerId,
      customerName: invoice.customerSnapshot.name,
      projectId: invoice.projectId,
      projectName: invoice.projectName,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      paymentDate,
      amount,
      method: input.method || 'Cash',
      transactionReference: txRef,
      notes: (input.notes || '').trim(),
      reversed: false,
      createdAt: now,
      createdBy: actor,
    };

    stateCache.payments.unshift(payment);
    recomputeInvoicePaymentRollup(invoice);
    invoice.updatedAt = now;

    appendAudit({
      entityType: 'payment',
      entityId: payment.id,
      businessId: invoice.businessId,
      action: 'CREATE',
      summary: `Recorded ${payment.method} payment of ${payment.amount} for ${invoice.invoiceNumber} (status: ${invoice.paymentStatus})`,
      actor,
    });
    saveState(stateCache);
    return { payment, invoice: { ...invoice } };
  });
}

export async function reversePayment(
  id: string,
  reason: string,
  actor: string
): Promise<{ payment: BusinessPayment; invoice?: Invoice } | null> {
  return withWriteLock(() => {
    const payment = stateCache.payments.find((p) => p.id === id);
    if (!payment) return null;
    if (payment.reversed) return { payment };
    const now = new Date().toISOString();
    payment.reversed = true;
    payment.reversalReason = reason.trim() || 'Reversed by owner';
    payment.reversedAt = now;
    payment.reversedBy = actor;

    const invoice = stateCache.invoices.find((inv) => inv.id === payment.invoiceId);
    if (invoice) {
      recomputeInvoicePaymentRollup(invoice);
      invoice.updatedAt = now;
    }

    appendAudit({
      entityType: 'payment',
      entityId: id,
      businessId: payment.businessId,
      action: 'REVERSE',
      summary: `Reversed payment ${id} (${payment.amount}) on ${payment.invoiceNumber}: ${payment.reversalReason}`,
      actor,
    });
    saveState(stateCache);
    return { payment: { ...payment }, invoice: invoice ? { ...invoice } : undefined };
  });
}

// ============================================================================
// DASHBOARD SUMMARY & CUSTOMER HISTORY
// ============================================================================

export function getDashboardSummary(filters?: {
  businessId?: string;
  fromDate?: string;
  toDate?: string;
  projectStatus?: string;
  invoiceStatus?: string;
}): DashboardSummary {
  const bizFilter = filters?.businessId && filters.businessId !== 'all' ? filters.businessId : null;
  const from = filters?.fromDate || '';
  const to = filters?.toDate || '';

  const customers = stateCache.customers.filter(
    (c) => !c.archived && (!bizFilter || c.businessId === bizFilter)
  );

  const projects = stateCache.projects
    .filter((p) => !p.archived)
    .map((p) => recomputeProjectRollups({ ...p }))
    .filter((p) => {
      if (bizFilter && p.businessId !== bizFilter) return false;
      if (filters?.projectStatus && filters.projectStatus !== 'all' && p.status !== filters.projectStatus) {
        return false;
      }
      if (from && p.startDate && p.startDate < from) return false;
      if (to && p.startDate && p.startDate > to) return false;
      return true;
    });

  const invoices = stateCache.invoices
    .map((inv) => recomputeInvoicePaymentRollup({ ...inv }))
    .filter((inv) => {
      if (inv.status === 'Cancelled') return false;
      if (bizFilter && inv.businessId !== bizFilter) return false;
      if (
        filters?.invoiceStatus &&
        filters.invoiceStatus !== 'all' &&
        inv.paymentStatus !== filters.invoiceStatus
      ) {
        return false;
      }
      if (from && inv.invoiceDate < from) return false;
      if (to && inv.invoiceDate > to) return false;
      return true;
    });

  const payments = stateCache.payments.filter((p) => {
    if (p.reversed) return false;
    if (bizFilter && p.businessId !== bizFilter) return false;
    if (from && p.paymentDate < from) return false;
    if (to && p.paymentDate > to) return false;
    return true;
  });

  const expenses = stateCache.expenses.filter((ex) => {
    if (bizFilter && ex.businessId !== bizFilter) return false;
    if (from && ex.date < from) return false;
    if (to && ex.date > to) return false;
    return true;
  });

  const byBusiness: Record<BusinessId, BusinessFinancialTotals> = {
    metapro: emptyTotals(),
    'kumar-pvc': emptyTotals(),
  };

  for (const p of projects) {
    byBusiness[p.businessId].projectCount += 1;
  }
  for (const inv of invoices) {
    byBusiness[inv.businessId].invoiceCount += 1;
    byBusiness[inv.businessId].invoicedAmount = roundMoney(
      byBusiness[inv.businessId].invoicedAmount + inv.finalAmount
    );
    byBusiness[inv.businessId].outstandingBalance = roundMoney(
      byBusiness[inv.businessId].outstandingBalance + inv.outstandingBalance
    );
  }
  for (const pay of payments) {
    byBusiness[pay.businessId].paymentsCollected = roundMoney(
      byBusiness[pay.businessId].paymentsCollected + pay.amount
    );
  }
  for (const ex of expenses) {
    byBusiness[ex.businessId].businessExpenses = roundMoney(
      byBusiness[ex.businessId].businessExpenses + ex.amount
    );
  }

  return {
    totalCustomers: customers.length,
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => p.status !== 'Completed' && p.status !== 'Cancelled').length,
    ongoingProjects: projects.filter((p) => p.status === 'In Progress').length,
    completedProjects: projects.filter((p) => p.status === 'Completed').length,
    totalWorkingDaysAcrossProjects: projects.reduce((sum, p) => sum + p.workingDaysCount, 0),
    totalInvoices: invoices.length,
    unpaidInvoices: invoices.filter((i) => i.paymentStatus === 'Unpaid' || i.paymentStatus === 'Overdue').length,
    partiallyPaidInvoices: invoices.filter((i) => i.paymentStatus === 'Partially Paid').length,
    paidInvoices: invoices.filter((i) => i.paymentStatus === 'Paid').length,
    totalInvoicedAmount: roundMoney(invoices.reduce((s, i) => s + i.finalAmount, 0)),
    totalPaymentsCollected: roundMoney(payments.reduce((s, p) => s + p.amount, 0)),
    totalOutstandingBalance: roundMoney(invoices.reduce((s, i) => s + i.outstandingBalance, 0)),
    totalBusinessExpenses: roundMoney(expenses.reduce((s, e) => s + e.amount, 0)),
    byBusiness,
    recentCustomers: [...customers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    recentProjects: [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    recentInvoices: [...invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    recentPayments: [...payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
  };
}

export async function getCustomerHistory(customerId: string): Promise<CustomerHistory | null> {
  const customer = getCustomerById(customerId);
  if (!customer) return null;

  const projects = stateCache.projects
    .filter((p) => p.customerId === customerId && !p.archived)
    .map((raw) => {
      const p = recomputeProjectRollups({ ...raw });
      return {
        ...p,
        items: stateCache.projectItems.filter((it) => it.projectId === p.id),
        workLogs: stateCache.workLogs
          .filter((wl) => wl.projectId === p.id)
          .sort((a, b) => b.workDate.localeCompare(a.workDate)),
        expenses: stateCache.expenses
          .filter((ex) => ex.projectId === p.id)
          .sort((a, b) => b.date.localeCompare(a.date)),
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const invoices = stateCache.invoices
    .filter((inv) => inv.customerId === customerId)
    .map((inv) => recomputeInvoicePaymentRollup({ ...inv }))
    .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate));

  const payments = stateCache.payments
    .filter((p) => p.customerId === customerId)
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  // Match showroom enquiries by phone (last 10 digits) or email
  let enquiries: EnquiryRecord[] = [];
  try {
    const allEnquiries = (await getAllEnquiriesFromDb()) as EnquiryRecord[];
    const custDigits = normalizeDigits(customer.mobile).slice(-10);
    const custEmail = customer.email.trim().toLowerCase();
    enquiries = allEnquiries.filter((e) => {
      const enqDigits = normalizeDigits(e.customerPhone).slice(-10);
      const enqEmail = (e.customerEmail || '').trim().toLowerCase();
      if (custDigits.length >= 10 && enqDigits === custDigits) return true;
      if (custEmail && enqEmail && enqEmail === custEmail) return true;
      return false;
    });
  } catch {
    enquiries = [];
  }

  const totalsByBusiness: Record<BusinessId, BusinessFinancialTotals> = {
    metapro: emptyTotals(),
    'kumar-pvc': emptyTotals(),
  };

  for (const p of projects) {
    totalsByBusiness[p.businessId].projectCount += 1;
    totalsByBusiness[p.businessId].businessExpenses = roundMoney(
      totalsByBusiness[p.businessId].businessExpenses +
        p.expenses.reduce((s, ex) => s + ex.amount, 0)
    );
  }
  for (const inv of invoices) {
    if (inv.status === 'Cancelled') continue;
    totalsByBusiness[inv.businessId].invoiceCount += 1;
    totalsByBusiness[inv.businessId].invoicedAmount = roundMoney(
      totalsByBusiness[inv.businessId].invoicedAmount + inv.finalAmount
    );
    totalsByBusiness[inv.businessId].outstandingBalance = roundMoney(
      totalsByBusiness[inv.businessId].outstandingBalance + inv.outstandingBalance
    );
  }
  for (const pay of payments) {
    if (pay.reversed) continue;
    totalsByBusiness[pay.businessId].paymentsCollected = roundMoney(
      totalsByBusiness[pay.businessId].paymentsCollected + pay.amount
    );
  }

  const overallTotals: BusinessFinancialTotals = {
    invoicedAmount: roundMoney(
      totalsByBusiness.metapro.invoicedAmount + totalsByBusiness['kumar-pvc'].invoicedAmount
    ),
    paymentsCollected: roundMoney(
      totalsByBusiness.metapro.paymentsCollected + totalsByBusiness['kumar-pvc'].paymentsCollected
    ),
    outstandingBalance: roundMoney(
      totalsByBusiness.metapro.outstandingBalance + totalsByBusiness['kumar-pvc'].outstandingBalance
    ),
    businessExpenses: roundMoney(
      totalsByBusiness.metapro.businessExpenses + totalsByBusiness['kumar-pvc'].businessExpenses
    ),
    invoiceCount: totalsByBusiness.metapro.invoiceCount + totalsByBusiness['kumar-pvc'].invoiceCount,
    projectCount: totalsByBusiness.metapro.projectCount + totalsByBusiness['kumar-pvc'].projectCount,
  };

  return {
    customer,
    projects,
    invoices,
    payments,
    enquiries,
    totalsByBusiness,
    overallTotals,
  };
}

export function listAuditLogs(limit = 100): AuditLogEntry[] {
  return stateCache.auditLogs.slice(0, Math.max(1, Math.min(500, limit)));
}
