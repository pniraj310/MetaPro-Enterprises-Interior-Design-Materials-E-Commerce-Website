import nodemailer from 'nodemailer';
import type { Invoice } from '../types/business.ts';

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  messageId?: string;
  error?: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      (process.env.SMTP_FROM || process.env.SMTP_USER)
  );
}

export async function sendInvoiceEmailWithPdf(params: {
  invoice: Invoice;
  toEmail: string;
  pdfBuffer: Buffer;
  customMessage?: string;
}): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    return {
      sent: false,
      configured: false,
      error:
        'Email delivery is not configured yet. Please set SMTP_HOST, SMTP_USER, SMTP_PASS, and SMTP_FROM on the server before sending invoices by email.',
    };
  }

  const host = process.env.SMTP_HOST as string;
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = String(process.env.SMTP_SECURE).toLowerCase() === 'true' || port === 465;
  const user = process.env.SMTP_USER as string;
  const pass = process.env.SMTP_PASS as string;
  const from = (process.env.SMTP_FROM || user).trim();

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const { invoice, toEmail, pdfBuffer, customMessage } = params;
  const subject = `Invoice ${invoice.invoiceNumber} from ${invoice.businessName}`;
  const formattedFinal = `INR ${invoice.finalAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const formattedBalance = `INR ${invoice.outstandingBalance.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const bodyText = [
    `Hello ${invoice.customerSnapshot.name},`,
    '',
    `Please find attached invoice ${invoice.invoiceNumber} from ${invoice.businessName}.`,
    `Project: ${invoice.projectName}`,
    `Invoice Date: ${invoice.invoiceDate}`,
    `Invoice Amount: ${formattedFinal}`,
    `Remaining Balance: ${formattedBalance}`,
    customMessage?.trim() ? `\n${customMessage.trim()}` : '',
    '',
    'Thank you,',
    invoice.businessName,
    invoice.businessSnapshot.phone ? `Phone: ${invoice.businessSnapshot.phone}` : '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  try {
    const info = await transporter.sendMail({
      from: `"${invoice.businessName.replace(/"/g, '')}" <${from}>`,
      to: toEmail.trim(),
      subject,
      text: bodyText,
      attachments: [
        {
          filename: `${invoice.invoiceNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ],
    });
    return {
      sent: true,
      configured: true,
      messageId: info.messageId,
    };
  } catch (err: any) {
    return {
      sent: false,
      configured: true,
      error: err?.message || 'Failed to send email via SMTP provider.',
    };
  }
}
