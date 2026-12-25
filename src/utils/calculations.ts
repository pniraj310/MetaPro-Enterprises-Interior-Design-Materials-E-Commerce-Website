import type {
  InvoiceLineItem,
  InvoicePaymentStatus,
  ProjectCostFields,
  WorkLog,
} from '../types/business';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(value: number | undefined | null): string {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculates ACTUAL unique working days from recorded work logs.
 * - Multiple entries on the same date count as 1 working day.
 * - Cancelled entries do not count.
 * - Dates without recorded work do not count.
 * - Weekends/holidays count whenever valid work is recorded.
 */
export function calculateUniqueWorkingDays(workLogs: Pick<WorkLog, 'workDate' | 'status'>[]): number {
  const uniqueDates = new Set<string>();
  for (const log of workLogs) {
    if (!log || log.status === 'Cancelled') continue;
    const raw = (log.workDate || '').trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      uniqueDates.add(raw);
    }
  }
  return uniqueDates.size;
}

export function calculateProjectCosts(
  materialTotal: number,
  costs: ProjectCostFields
): {
  materialTotal: number;
  projectSubtotal: number;
  discount: number;
  taxAmount: number;
  finalProjectAmount: number;
} {
  const mat = Math.max(0, roundMoney(materialTotal));
  const labour = Math.max(0, roundMoney(costs.labourCost || 0));
  const transport = Math.max(0, roundMoney(costs.transportationCost || 0));
  const install = Math.max(0, roundMoney(costs.installationCost || 0));
  const additional = Math.max(0, roundMoney(costs.additionalServicesCost || 0));
  const misc = Math.max(0, roundMoney(costs.miscCost || 0));
  const adjustment = roundMoney(costs.otherAdjustment || 0);
  const discount = Math.max(0, roundMoney(costs.discount || 0));

  const projectSubtotal = roundMoney(
    mat + labour + transport + install + additional + misc + adjustment
  );
  const taxableBase = Math.max(0, roundMoney(projectSubtotal - discount));
  const taxRate = costs.taxEnabled ? Math.max(0, Math.min(100, Number(costs.taxRate) || 0)) : 0;
  const taxAmount = costs.taxEnabled ? roundMoney((taxableBase * taxRate) / 100) : 0;
  const finalProjectAmount = Math.max(0, roundMoney(taxableBase + taxAmount));

  return {
    materialTotal: mat,
    projectSubtotal,
    discount,
    taxAmount,
    finalProjectAmount,
  };
}

export function calculateInvoiceTotals(params: {
  items: Pick<InvoiceLineItem, 'quantity' | 'unitPrice'>[];
  labourCharges?: number;
  installationCharges?: number;
  transportationCharges?: number;
  additionalCharges?: number;
  discount?: number;
  taxEnabled?: boolean;
  taxRate?: number;
  totalValidPayments?: number;
  dueDate?: string;
}): {
  itemsTotal: number;
  subtotal: number;
  discount: number;
  taxAmount: number;
  finalAmount: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentStatus: InvoicePaymentStatus;
} {
  const itemsTotal = roundMoney(
    params.items.reduce(
      (sum, it) => sum + roundMoney(Math.max(0, Number(it.quantity) || 0) * Math.max(0, Number(it.unitPrice) || 0)),
      0
    )
  );
  const labour = Math.max(0, roundMoney(params.labourCharges || 0));
  const install = Math.max(0, roundMoney(params.installationCharges || 0));
  const transport = Math.max(0, roundMoney(params.transportationCharges || 0));
  const additional = Math.max(0, roundMoney(params.additionalCharges || 0));
  const subtotal = roundMoney(itemsTotal + labour + install + transport + additional);
  const discount = Math.min(subtotal, Math.max(0, roundMoney(params.discount || 0)));
  const taxable = Math.max(0, roundMoney(subtotal - discount));
  const taxEnabled = Boolean(params.taxEnabled);
  const taxRate = taxEnabled ? Math.max(0, Math.min(100, Number(params.taxRate) || 0)) : 0;
  const taxAmount = taxEnabled ? roundMoney((taxable * taxRate) / 100) : 0;
  const finalAmount = roundMoney(taxable + taxAmount);

  const amountPaid = Math.max(0, roundMoney(params.totalValidPayments || 0));
  const outstandingBalance = Math.max(0, roundMoney(finalAmount - amountPaid));

  let paymentStatus: InvoicePaymentStatus = 'Unpaid';
  if (finalAmount > 0 && outstandingBalance <= 0.009) {
    paymentStatus = 'Paid';
  } else if (finalAmount === 0 && amountPaid === 0) {
    paymentStatus = 'Unpaid';
  } else if (amountPaid > 0 && outstandingBalance > 0) {
    paymentStatus = 'Partially Paid';
  } else if (
    params.dueDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.dueDate) &&
    params.dueDate < todayIsoDate()
  ) {
    paymentStatus = 'Overdue';
  }

  return {
    itemsTotal,
    subtotal,
    discount,
    taxAmount,
    finalAmount,
    amountPaid,
    outstandingBalance,
    paymentStatus,
  };
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeDigits(raw?: string): string {
  return (raw || '').replace(/[^0-9]/g, '');
}
