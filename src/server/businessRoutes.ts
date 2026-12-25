import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import type { BusinessId } from '../types/product.ts';
import {
  addProjectItem,
  cancelInvoice,
  createCustomer,
  createExpense,
  createInvoice,
  createProject,
  createWorkLog,
  deleteExpense,
  deleteProjectItem,
  deleteWorkLog,
  getAllBusinessBillingConfigs,
  getBusinessBillingConfig,
  getCustomerById,
  getCustomerHistory,
  getDashboardSummary,
  getInvoiceById,
  getPaymentById,
  getProjectDetail,
  listAuditLogs,
  listCustomers,
  listExpenses,
  listInvoices,
  listPayments,
  listProjects,
  listWorkLogs,
  recordInvoiceEmailAttempt,
  recordPayment,
  reversePayment,
  setCustomerArchived,
  updateBusinessBillingConfig,
  updateCustomer,
  updateExpense,
  updateProject,
  updateProjectItem,
  updateWorkLog,
} from '../db/businessManagement.ts';
import { updateBusinessInDb } from '../db/products.ts';
import { generateInvoicePdfBuffer } from './invoicePdf.ts';
import { isSmtpConfigured, sendInvoiceEmailWithPdf } from './invoiceMailer.ts';

const businessIdSchema = z.enum(['metapro', 'kumar-pvc']);
const projectStatusSchema = z.enum([
  'Not Started',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
]);
const workLogStatusSchema = z.enum(['Completed', 'Worked', 'Partial', 'Cancelled']);
const expenseCategorySchema = z.enum([
  'Materials purchased',
  'Labour paid',
  'Transportation',
  'Installation',
  'Equipment',
  'Miscellaneous',
]);
const paymentMethodSchema = z.enum(['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other']);
const projectItemTypeSchema = z.enum([
  'Material',
  'Installation',
  'Fitting',
  'Repair',
  'Labour',
  'Transportation',
  'Other',
]);
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.');

const customerCreateSchema = z.object({
  businessId: businessIdSchema,
  name: z.string().trim().min(2, 'Customer name is required.').max(160),
  mobile: z.string().trim().min(7, 'Valid mobile number is required.').max(25),
  email: z.union([z.literal(''), z.string().email('Enter a valid email address.')]).optional().default(''),
  billingAddress: z.string().max(500).optional().default(''),
  siteAddress: z.string().max(500).optional().default(''),
  city: z.string().max(100).optional().default(''),
  state: z.string().max(100).optional().default(''),
  pinCode: z.string().max(12).optional().default(''),
  customerType: z.string().max(80).optional().default(''),
  notes: z.string().max(1000).optional().default(''),
  allowDuplicate: z.boolean().optional(),
});

const customerUpdateSchema = customerCreateSchema.partial();

const projectCreateSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required.').max(200),
  customerId: z.string().min(1, 'Customer is required.'),
  businessId: businessIdSchema,
  siteAddress: z.string().max(500).optional().default(''),
  description: z.string().max(1000).optional().default(''),
  startDate: z.union([z.literal(''), isoDateSchema]).optional().default(''),
  expectedCompletionDate: z.union([z.literal(''), isoDateSchema]).optional().default(''),
  actualCompletionDate: z.union([z.literal(''), isoDateSchema]).optional().default(''),
  status: projectStatusSchema.optional().default('Not Started'),
  labourDetails: z.string().max(500).optional().default(''),
  additionalWorkDetails: z.string().max(500).optional().default(''),
  notes: z.string().max(1000).optional().default(''),
  labourCost: z.number().min(0).optional(),
  transportationCost: z.number().min(0).optional(),
  installationCost: z.number().min(0).optional(),
  additionalServicesCost: z.number().min(0).optional(),
  miscCost: z.number().min(0).optional(),
  otherAdjustment: z.number().optional(),
  discount: z.number().min(0).optional(),
  taxEnabled: z.boolean().optional(),
  taxRate: z.number().min(0).max(100).optional(),
});

const projectUpdateSchema = projectCreateSchema.partial();

const projectItemSchema = z.object({
  productId: z.string().optional(),
  itemType: projectItemTypeSchema.optional().default('Material'),
  description: z.string().trim().min(1, 'Item description is required.').max(300),
  quantity: z.number().positive('Quantity must be greater than zero.'),
  unit: z.string().trim().max(40).optional().default('Unit'),
  unitPrice: z.number().min(0, 'Unit price cannot be negative.'),
  notes: z.string().max(500).optional().default(''),
});

const workLogSchema = z.object({
  workDate: isoDateSchema,
  description: z.string().trim().min(2, 'Work description is required.').max(500),
  status: workLogStatusSchema.optional().default('Completed'),
  staffInfo: z.string().max(200).optional().default(''),
  notes: z.string().max(600).optional().default(''),
});

const expenseSchema = z.object({
  businessId: businessIdSchema,
  projectId: z.string().optional(),
  category: expenseCategorySchema,
  description: z.string().trim().min(2, 'Description is required.').max(400),
  amount: z.number().positive('Amount must be greater than zero.'),
  date: isoDateSchema,
  paymentMethod: paymentMethodSchema.optional().default('Cash'),
  receiptReference: z.string().max(120).optional().default(''),
  billableApproved: z.boolean().optional().default(false),
  notes: z.string().max(600).optional().default(''),
});

const invoiceCreateSchema = z.object({
  businessId: businessIdSchema,
  customerId: z.string().min(1),
  projectId: z.string().min(1),
  invoiceDate: isoDateSchema.optional(),
  dueDate: z.union([z.literal(''), isoDateSchema]).optional().default(''),
  items: z.array(
    z.object({
      category: z
        .enum([
          'Material',
          'Installation',
          'Fitting',
          'Repair',
          'Labour',
          'Transportation',
          'Other',
          'Expense',
          'Adjustment',
        ])
        .optional()
        .default('Material'),
      description: z.string().trim().min(1).max(300),
      quantity: z.number().positive(),
      unit: z.string().max(40).optional().default('Unit'),
      unitPrice: z.number().min(0),
      notes: z.string().max(400).optional(),
    })
  ),
  labourCharges: z.number().min(0).optional().default(0),
  installationCharges: z.number().min(0).optional().default(0),
  transportationCharges: z.number().min(0).optional().default(0),
  additionalCharges: z.number().min(0).optional().default(0),
  discount: z.number().min(0).optional().default(0),
  taxEnabled: z.boolean().optional(),
  taxRate: z.number().min(0).max(100).optional(),
  notes: z.string().max(1000).optional().default(''),
});

const paymentCreateSchema = z.object({
  invoiceId: z.string().min(1, 'Invoice is required.'),
  paymentDate: isoDateSchema.optional(),
  amount: z.number().positive('Payment amount must be greater than zero.'),
  method: paymentMethodSchema,
  transactionReference: z.string().max(120).optional().default(''),
  notes: z.string().max(500).optional().default(''),
  allowDuplicate: z.boolean().optional(),
});

const businessConfigPatchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  logoUrl: z.string().max(500).optional(),
  phone: z.string().max(30).optional(),
  whatsAppNumber: z.string().max(30).optional(),
  email: z.union([z.literal(''), z.string().email()]).optional(),
  businessAddress: z.string().max(500).optional(),
  billingAddress: z.string().max(500).optional(),
  description: z.string().max(500).optional(),
  gstin: z.string().max(25).optional(),
  gstEnabled: z.boolean().optional(),
  defaultTaxRate: z.number().min(0).max(100).optional(),
  taxLabel: z.string().max(30).optional(),
  bankName: z.string().max(120).optional(),
  bankAccountHolder: z.string().max(120).optional(),
  bankAccountNumber: z.string().max(60).optional(),
  bankIfsc: z.string().max(25).optional(),
  bankBranch: z.string().max(120).optional(),
  upiId: z.string().max(120).optional(),
  invoicePrefix: z.string().max(16).optional(),
  invoiceTerms: z.string().max(1200).optional(),
  instagramUrl: z.string().max(300).optional(),
  facebookUrl: z.string().max(300).optional(),
  youtubeUrl: z.string().max(300).optional(),
  linkedinUrl: z.string().max(300).optional(),
});

function formatZodError(err: z.ZodError): string {
  const first = err.issues[0];
  return first ? `${first.path.join('.') || 'Input'}: ${first.message}` : 'Invalid input data.';
}

function getActor(req: Request): string {
  return (req as any).adminUsername || 'admin';
}

export function createBusinessAdminRouter(
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void
) {
  const router = express.Router();
  router.use(requireAdmin);

  // Business billing configs (private — includes bank/GST/invoice settings)
  router.get('/businesses', (_req, res) => {
    res.json(getAllBusinessBillingConfigs());
  });

  router.get('/businesses/:id', (req, res) => {
    const parsed = businessIdSchema.safeParse(req.params.id);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid business ID.' });
      return;
    }
    const cfg = getBusinessBillingConfig(parsed.data);
    if (!cfg) {
      res.status(404).json({ error: 'Business not found.' });
      return;
    }
    res.json(cfg);
  });

  router.put('/businesses/:id', async (req, res) => {
    try {
      const idParse = businessIdSchema.safeParse(req.params.id);
      if (!idParse.success) {
        res.status(400).json({ error: 'Invalid business ID.' });
        return;
      }
      const bodyParse = businessConfigPatchSchema.safeParse(req.body || {});
      if (!bodyParse.success) {
        res.status(400).json({ error: formatZodError(bodyParse.error) });
        return;
      }
      const updated = await updateBusinessBillingConfig(idParse.data, bodyParse.data, getActor(req));
      // Also mirror public showroom contact fields into public businesses store
      try {
        await updateBusinessInDb(idParse.data as BusinessId, {
          name: updated.name,
          logoUrl: updated.logoUrl,
          phone: updated.phone,
          whatsAppNumber: updated.whatsAppNumber,
          email: updated.email,
          address: updated.businessAddress,
          description: updated.description,
          instagramUrl: updated.instagramUrl,
          facebookUrl: updated.facebookUrl,
          youtubeUrl: updated.youtubeUrl,
          linkedinUrl: updated.linkedinUrl,
        });
      } catch {
        // Non-blocking sync warning
      }
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to update business settings.' });
    }
  });

  // Customers
  router.get('/customers', (req, res) => {
    const list = listCustomers({
      search: String(req.query.search || ''),
      businessId: String(req.query.businessId || 'all'),
      includeArchived: req.query.includeArchived === 'true',
    });
    res.json(list);
  });

  router.get('/customers/:id', (req, res) => {
    const customer = getCustomerById(req.params.id);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    res.json(customer);
  });

  router.post('/customers', async (req, res) => {
    try {
      const parsed = customerCreateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await createCustomer(parsed.data, getActor(req));
      if (result.duplicate) {
        res.status(409).json({
          error: `A customer with this phone or email already exists: ${result.duplicate.name} (${result.duplicate.id}).`,
          duplicate: result.duplicate,
        });
        return;
      }
      res.status(201).json(result.customer);
    } catch {
      res.status(500).json({ error: 'Failed to create customer.' });
    }
  });

  router.put('/customers/:id', async (req, res) => {
    try {
      const parsed = customerUpdateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const updated = await updateCustomer(req.params.id, parsed.data, getActor(req));
      if (!updated) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to update customer.' });
    }
  });

  router.delete('/customers/:id', async (req, res) => {
    try {
      const archived = await setCustomerArchived(req.params.id, true, getActor(req));
      if (!archived) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      res.json({ archived: true, customer: archived });
    } catch {
      res.status(500).json({ error: 'Failed to archive customer.' });
    }
  });

  router.post('/customers/:id/restore', async (req, res) => {
    try {
      const restored = await setCustomerArchived(req.params.id, false, getActor(req));
      if (!restored) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      res.json({ restored: true, customer: restored });
    } catch {
      res.status(500).json({ error: 'Failed to restore customer.' });
    }
  });

  router.get('/customers/:id/history', async (req, res) => {
    try {
      const history = await getCustomerHistory(req.params.id);
      if (!history) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      res.json(history);
    } catch {
      res.status(500).json({ error: 'Failed to load customer history.' });
    }
  });

  // Projects
  router.get('/projects', (req, res) => {
    const list = listProjects({
      businessId: String(req.query.businessId || 'all'),
      customerId: String(req.query.customerId || 'all'),
      status: String(req.query.status || 'all'),
      search: String(req.query.search || ''),
      fromDate: String(req.query.fromDate || ''),
      toDate: String(req.query.toDate || ''),
    });
    res.json(list);
  });

  router.get('/projects/:id', (req, res) => {
    const detail = getProjectDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json(detail);
  });

  router.post('/projects', async (req, res) => {
    try {
      const parsed = projectCreateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const created = await createProject(parsed.data, getActor(req));
      if (!created) {
        res.status(404).json({ error: 'Customer not found for this project.' });
        return;
      }
      res.status(201).json(created);
    } catch {
      res.status(500).json({ error: 'Failed to create project.' });
    }
  });

  router.put('/projects/:id', async (req, res) => {
    try {
      const parsed = projectUpdateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const updated = await updateProject(req.params.id, parsed.data, getActor(req));
      if (!updated) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to update project.' });
    }
  });

  router.patch('/projects/:id/status', async (req, res) => {
    try {
      const parsed = z
        .object({
          status: projectStatusSchema,
          actualCompletionDate: z.union([z.literal(''), isoDateSchema]).optional(),
        })
        .safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const updated = await updateProject(req.params.id, parsed.data, getActor(req));
      if (!updated) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to update project status.' });
    }
  });

  // Project Items
  router.post('/projects/:id/items', async (req, res) => {
    try {
      const parsed = projectItemSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await addProjectItem(req.params.id, parsed.data, getActor(req));
      if (!result) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.status(201).json(result);
    } catch {
      res.status(500).json({ error: 'Failed to add project item.' });
    }
  });

  router.put('/projects/:id/items/:itemId', async (req, res) => {
    try {
      const parsed = projectItemSchema.partial().safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await updateProjectItem(req.params.id, req.params.itemId, parsed.data, getActor(req));
      if (!result) {
        res.status(404).json({ error: 'Project item not found.' });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to update project item.' });
    }
  });

  router.delete('/projects/:id/items/:itemId', async (req, res) => {
    try {
      const result = await deleteProjectItem(req.params.id, req.params.itemId, getActor(req));
      if (!result) {
        res.status(404).json({ error: 'Project item not found.' });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to delete project item.' });
    }
  });

  // Work Logs
  router.get('/work-logs', (req, res) => {
    const list = listWorkLogs({
      projectId: String(req.query.projectId || 'all'),
      businessId: String(req.query.businessId || 'all'),
      fromDate: String(req.query.fromDate || ''),
      toDate: String(req.query.toDate || ''),
    });
    res.json(list);
  });

  router.get('/projects/:id/work-logs', (req, res) => {
    const detail = getProjectDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({
      workingDaysCount: detail.project.workingDaysCount,
      workLogs: detail.workLogs,
    });
  });

  router.post('/projects/:id/work-logs', async (req, res) => {
    try {
      const parsed = workLogSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await createWorkLog(req.params.id, parsed.data, getActor(req));
      if (!result) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.status(201).json(result);
    } catch {
      res.status(500).json({ error: 'Failed to record work log.' });
    }
  });

  router.put('/projects/:id/work-logs/:workLogId', async (req, res) => {
    try {
      const parsed = workLogSchema.partial().safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await updateWorkLog(req.params.id, req.params.workLogId, parsed.data, getActor(req));
      if (!result) {
        res.status(404).json({ error: 'Work log not found.' });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to update work log.' });
    }
  });

  router.delete('/projects/:id/work-logs/:workLogId', async (req, res) => {
    try {
      const result = await deleteWorkLog(req.params.id, req.params.workLogId, getActor(req));
      if (!result) {
        res.status(404).json({ error: 'Work log not found.' });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to delete work log.' });
    }
  });

  // Expenses
  router.get('/expenses', (req, res) => {
    const list = listExpenses({
      businessId: String(req.query.businessId || 'all'),
      projectId: String(req.query.projectId || 'all'),
      category: String(req.query.category || 'all'),
      search: String(req.query.search || ''),
      fromDate: String(req.query.fromDate || ''),
      toDate: String(req.query.toDate || ''),
    });
    res.json(list);
  });

  router.post('/expenses', async (req, res) => {
    try {
      const parsed = expenseSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const created = await createExpense(parsed.data, getActor(req));
      res.status(201).json(created);
    } catch {
      res.status(500).json({ error: 'Failed to add expense.' });
    }
  });

  router.put('/expenses/:id', async (req, res) => {
    try {
      const parsed = expenseSchema.partial().safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const updated = await updateExpense(req.params.id, parsed.data, getActor(req));
      if (!updated) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to update expense.' });
    }
  });

  router.delete('/expenses/:id', async (req, res) => {
    try {
      const deleted = await deleteExpense(req.params.id, getActor(req));
      if (!deleted) {
        res.status(404).json({ error: 'Expense not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete expense.' });
    }
  });

  // Invoices (Final Invoices Only)
  router.get('/invoices/email-status', (_req, res) => {
    res.json({ smtpConfigured: isSmtpConfigured() });
  });

  router.get('/invoices', (req, res) => {
    const list = listInvoices({
      businessId: String(req.query.businessId || 'all'),
      customerId: String(req.query.customerId || 'all'),
      projectId: String(req.query.projectId || 'all'),
      paymentStatus: String(req.query.paymentStatus || 'all'),
      status: String(req.query.status || 'all'),
      search: String(req.query.search || ''),
      fromDate: String(req.query.fromDate || ''),
      toDate: String(req.query.toDate || ''),
    });
    res.json(list);
  });

  router.get('/invoices/:id', (req, res) => {
    const found = getInvoiceById(req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    res.json(found);
  });

  router.post('/invoices', async (req, res) => {
    try {
      const parsed = invoiceCreateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await createInvoice(parsed.data, getActor(req));
      if (result.error) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.status(201).json(result.invoice);
    } catch {
      res.status(500).json({ error: 'Failed to generate invoice.' });
    }
  });

  router.get('/invoices/:id/pdf', async (req, res) => {
    try {
      const found = getInvoiceById(req.params.id);
      if (!found) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      const pdfBuffer = await generateInvoicePdfBuffer(found.invoice, found.payments);
      const safeName = found.invoice.invoiceNumber.replace(/[^A-Za-z0-9-_]/g, '_') || 'invoice';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(pdfBuffer);
    } catch {
      res.status(500).json({ error: 'Failed to generate invoice PDF.' });
    }
  });

  router.post('/invoices/:id/send', async (req, res) => {
    try {
      const parsed = z
        .object({
          toEmail: z.string().email('Enter a valid customer email address.'),
          message: z.string().max(1000).optional(),
        })
        .safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }

      const found = getInvoiceById(req.params.id);
      if (!found) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }

      const pdfBuffer = await generateInvoicePdfBuffer(found.invoice, found.payments);
      const sendResult = await sendInvoiceEmailWithPdf({
        invoice: found.invoice,
        toEmail: parsed.data.toEmail,
        pdfBuffer,
        customMessage: parsed.data.message,
      });

      await recordInvoiceEmailAttempt(
        found.invoice.id,
        {
          sentAt: new Date().toISOString(),
          to: parsed.data.toEmail,
          status: sendResult.sent ? 'Sent' : 'Failed',
          messageId: sendResult.messageId,
          error: sendResult.error,
        },
        getActor(req)
      );

      if (!sendResult.configured) {
        res.status(503).json(sendResult);
        return;
      }
      if (!sendResult.sent) {
        res.status(502).json(sendResult);
        return;
      }
      res.json(sendResult);
    } catch {
      res.status(500).json({ error: 'Failed to send invoice email.' });
    }
  });

  router.post('/invoices/:id/cancel', async (req, res) => {
    try {
      const parsed = z
        .object({
          reason: z.string().trim().min(3, 'Please enter a cancellation reason.').max(400),
        })
        .safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const cancelled = await cancelInvoice(req.params.id, parsed.data.reason, getActor(req));
      if (!cancelled) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      res.json(cancelled);
    } catch {
      res.status(500).json({ error: 'Failed to cancel invoice.' });
    }
  });

  // Payments (Invoice payment ledger)
  router.get('/payments', (req, res) => {
    const list = listPayments({
      businessId: String(req.query.businessId || 'all'),
      customerId: String(req.query.customerId || 'all'),
      projectId: String(req.query.projectId || 'all'),
      invoiceId: String(req.query.invoiceId || 'all'),
      method: String(req.query.method || 'all'),
      includeReversed: req.query.includeReversed === 'true',
      fromDate: String(req.query.fromDate || ''),
      toDate: String(req.query.toDate || ''),
      search: String(req.query.search || ''),
    });
    res.json(list);
  });

  router.get('/payments/:id', (req, res) => {
    const payment = getPaymentById(req.params.id);
    if (!payment) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    res.json(payment);
  });

  router.post('/payments', async (req, res) => {
    try {
      const parsed = paymentCreateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await recordPayment(parsed.data, getActor(req));
      if (result.error) {
        res.status(400).json({ error: result.error });
        return;
      }
      if (result.duplicate) {
        res.status(409).json({
          error: 'A similar payment already exists for this invoice, amount, and date.',
          duplicate: result.duplicate,
        });
        return;
      }
      res.status(201).json({ payment: result.payment, invoice: result.invoice });
    } catch {
      res.status(500).json({ error: 'Failed to record payment.' });
    }
  });

  router.post('/payments/:id/reverse', async (req, res) => {
    try {
      const parsed = z
        .object({
          reason: z.string().trim().min(3, 'Please provide a reason for reversal.').max(400),
        })
        .safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ error: formatZodError(parsed.error) });
        return;
      }
      const result = await reversePayment(req.params.id, parsed.data.reason, getActor(req));
      if (!result) {
        res.status(404).json({ error: 'Payment not found.' });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to reverse payment.' });
    }
  });

  // Dashboard Summary
  router.get('/dashboard/summary', (req, res) => {
    const summary = getDashboardSummary({
      businessId: String(req.query.businessId || 'all'),
      fromDate: String(req.query.fromDate || ''),
      toDate: String(req.query.toDate || ''),
      projectStatus: String(req.query.projectStatus || 'all'),
      invoiceStatus: String(req.query.invoiceStatus || 'all'),
    });
    res.json(summary);
  });

  // Audit logs
  router.get('/audit-logs', (req, res) => {
    const limit = Number(req.query.limit) || 100;
    res.json(listAuditLogs(limit));
  });

  return router;
}
