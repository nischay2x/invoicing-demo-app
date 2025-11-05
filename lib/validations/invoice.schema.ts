import { z } from 'zod';

export const invoiceItemSchema = z.object({
  description: z.string().min(1, 'Description is required').max(500),
  quantity: z.number().int().positive('Quantity must be positive'),
  unitPrice: z.number().positive('Unit price must be positive'),
});

export const createInvoiceSchema = z.object({
  clientId: z.string().cuid('Invalid client ID'),
  dueDate: z.string().datetime('Invalid date format'),
  notes: z.string().max(1000).optional(),
  items: z.array(invoiceItemSchema).min(1, 'At least one item is required'),
  taxRate: z.number().min(0).default(0),
});

export const updateInvoiceSchema = z.object({
  clientId: z.string().optional(),
  status: z.enum(['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED']).optional(),
  dueDate: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
  items: z.array(invoiceItemSchema).optional(),
  taxRate: z.number().min(0).optional(),
});

export type InvoiceItemInput = z.infer<typeof invoiceItemSchema>;
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;