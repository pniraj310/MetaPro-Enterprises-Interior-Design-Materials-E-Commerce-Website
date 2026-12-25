# MetaPro Enterprises & Kumar PVC — Client Handover & Backend Guide

## 1. Architecture Reality Note

- **Live Preview / Current Runtime**: Runs on the existing **Node.js + Express (`server.ts`) + React 19 + TypeScript + Vite** stack with atomic persistent storage (`data/business_management.json`), Zod validation, PDFKit A4 PDF generation, and optional Nodemailer SMTP delivery.
- **Why not Java 21 / Spring Boot / MongoDB Atlas in this preview?**: The AI Studio execution container has Node.js only (`java`, `mvn`, and MongoDB are not installed).
- **Production Migration Ready**: The frontend communicates strictly through the `/api/admin/*` REST contract via `src/services/businessApi.ts` (`VITE_API_BASE_URL`). When deploying a Java 21 + Spring Boot 3.x + MongoDB Atlas backend, implement the endpoints and collections below and point `VITE_API_BASE_URL` to the Spring Boot server — no React UI changes are needed.

---

## 2. Two Separate Businesses

| Business ID | Name | Owner / Configuration Status |
|---|---|---|
| `metapro` | MetaPro Enterprises | Owner: Dheeraj Patel (`pdheeraj351@gmail.com`). Configure phone, WhatsApp, address, GST, and bank details in **Business Settings**. |
| `kumar-pvc` | Kumar PVC | Kept completely blank until verified contact, address, GSTIN, and bank/UPI details are entered in **Business Settings**. |

Never share GSTIN, billing address, bank details, or invoice sequences between the two businesses.

---

## 3. Data Model (10 Collections — Mirrors MongoDB Atlas)

1. `businessConfigs` — `_id`: `'metapro' | 'kumar-pvc'`; name, logoUrl, phone, whatsAppNumber, email, businessAddress, billingAddress, gstin, gstEnabled, defaultTaxRate, taxLabel, bankName, bankAccountHolder, bankAccountNumber, bankIfsc, bankBranch, upiId, invoicePrefix, invoiceTerms, social links.
   - **Security**: Never return `gstin`, `bankAccountNumber`, `bankIfsc`, `upiId`, or `invoiceSequences` on public `GET /api/businesses`.
2. `customers` — Indexed on `{ businessId: 1, archived: 1 }`, `{ mobile: 1 }`, `{ email: 1 }`. Soft archival via `archived: true` so linked projects, invoices, and payments stay intact.
3. `projects` — Indexed on `{ businessId: 1, status: 1 }`, `{ customerId: 1 }`, unique `{ projectCode: 1 }`. Stores schedule dates, cost rollups, and `workingDaysCount`.
4. `projectItems` — Indexed on `{ projectId: 1 }`. Captures catalogue `productId` (optional) plus snapshot `description`, `unit`, `unitPrice`, and `totalAmount`.
5. `workLogs` — Indexed on `{ projectId: 1, workDate: -1 }`. Unique working days = count of distinct `YYYY-MM-DD` dates where `status !== 'Cancelled'`. Weekends count when logged.
6. `expenses` — Indexed on `{ businessId: 1, date: -1 }`, `{ projectId: 1 }`. Strictly separate from customer invoices.
7. `invoices` — Unique `{ invoiceNumber: 1 }`, indexed on `{ businessId: 1, invoiceDate: -1 }`, `{ customerId: 1 }`, `{ projectId: 1 }`, `{ paymentStatus: 1 }`. Immutable `businessSnapshot` and `customerSnapshot` at finalization; cancellation keeps the record with `cancellationReason`, `cancelledAt`, and `cancelledBy`.
8. `payments` — Indexed on `{ invoiceId: 1 }`, `{ businessId: 1, paymentDate: -1 }`. Reversals set `reversed: true`, `reversalReason`, `reversedAt`, `reversedBy` instead of deleting records.
9. `invoiceSequences` — Atomic sequential numbering per business + year (`_id: "{businessId}-{year}"`, `seq: number`).
   - **Spring Boot / MongoDB Atlas pattern**: Use `MongoTemplate.findAndModify()` with `Update().inc("seq", 1)` and `FindAndModifyOptions.options().upsert(true).returnNew(true)` inside a unique-indexed collection to guarantee concurrency-safe sequential invoice numbers (`MP-INV-2026-0001`, `KP-INV-2026-0001`).
10. `auditLogs` — Immutable log of create/update/archive/restore/cancel/reverse/email events with `actor` and `timestamp`.

---

## 4. Protected REST API Contract (`/api/admin/*`)

All routes require `Authorization: Bearer <token>` verified server-side (`requireAdmin`).

- **Businesses**: `GET /businesses`, `GET /businesses/:id`, `PUT /businesses/:id`
- **Customers**: `GET /customers`, `POST /customers` (409 on duplicate unless `allowDuplicate: true`), `GET /customers/:id`, `PUT /customers/:id`, `DELETE /customers/:id` (archives), `POST /customers/:id/restore`, `GET /customers/:id/history`
- **Projects**: `GET /projects`, `POST /projects`, `GET /projects/:id`, `PUT /projects/:id`, `PATCH /projects/:id/status`
- **Project Items**: `POST /projects/:id/items`, `PUT /projects/:id/items/:itemId`, `DELETE /projects/:id/items/:itemId`
- **Work Logs**: `GET /work-logs`, `GET /projects/:id/work-logs`, `POST /projects/:id/work-logs`, `PUT /projects/:id/work-logs/:workLogId`, `DELETE /projects/:id/work-logs/:workLogId`
- **Expenses**: `GET /expenses`, `POST /expenses`, `PUT /expenses/:id`, `DELETE /expenses/:id`
- **Invoices**: `GET /invoices/email-status`, `GET /invoices`, `POST /invoices`, `GET /invoices/:id`, `GET /invoices/:id/pdf` (`Cache-Control: private, no-store`), `POST /invoices/:id/send`, `POST /invoices/:id/cancel`
- **Payments**: `GET /payments`, `GET /payments/:id`, `POST /payments` (409 on duplicate unless `allowDuplicate: true`), `POST /payments/:id/reverse`
- **Dashboard & Audit**: `GET /dashboard/summary`, `GET /audit-logs`

*(Legacy Razorpay listing moved to `/api/admin/gateway-payments` to keep `/api/admin/payments` clean for the invoice ledger.)*

---

## 5. Required Environment Variables

Configure these in your host environment (never commit real secrets):

- `ADMIN_INITIAL_PASSWORD` — Strong password for the owner login at `/admin/login`.
- `ADMIN_TOKEN_SECRET` — Long random secret for signing admin session tokens.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — Optional; required only if sending invoice PDFs by email. When unset, the app honestly reports that SMTP is unconfigured and never fakes delivery.

---

## 6. Security Checklist

- Every `/api/admin/*` route and invoice PDF download enforces server-side Bearer authentication (`Cache-Control: private, no-store` on PDFs).
- Public `GET /api/businesses` excludes bank details, GSTIN, and invoice sequence state.
- All inputs validated with Zod schemas; React escapes rendered values safely (no raw HTML injection).
- Invoice logo resolution restricts local paths strictly inside `public/` to block path traversal.
- File persistence uses an async write mutex + atomic temp-file-then-rename.
- No hardcoded passwords, API keys, or fake revenue/customer records.
- For Spring Boot production, add role-based authorization (`ROLE_OWNER`, `ROLE_STAFF`), HTTPS enforcement, rate limiting on `/auth/login`, and automated daily MongoDB Atlas backups.

---

## 7. Quick Owner Workflow

1. **Business Settings**: Enter verified contact info, billing address, GSTIN (only if applicable), bank/UPI details, invoice prefix, and terms separately for MetaPro Enterprises and Kumar PVC.
2. **Customers**: Add customer details (duplicate phone/email warning prevents accidental duplicates).
3. **Site Projects**: Create one or more site projects under a customer.
4. **Work Logs**: Tap **Mark Work Completed for Today** on each day work occurs (unique dates only; weekends count when logged).
5. **Materials & Costs**: Pick catalogue products (prices snapshot as starting values) or enter custom services, then adjust labour, installation, transport, discount, and tax.
6. **Expenses**: Log internal purchases/payouts separately from customer bills.
7. **Invoices & Bills**: Generate a final sequential invoice, download/print PDF, share summary on WhatsApp (attach PDF manually or use **Share PDF File** on mobile), or email via configured SMTP.
8. **Payments**: Record advance, partial, or full payments; invoice status updates automatically to `Partially Paid` or `Paid`. Reversals require a reason and keep an audit trail.
