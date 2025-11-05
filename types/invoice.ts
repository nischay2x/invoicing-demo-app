// src/types/invoice.ts

import { Invoice, InvoiceStatus, Client, InvoiceItem, User } from '@prisma/client';

export interface InvoiceWithDetails extends Invoice {
  client: Pick<Client, 'id' | 'name' | 'email' | 'address' | 'phone'>;
  items: InvoiceItem[];
  user: Pick<User, 'id' | 'name' | 'email'>;
  _count?: {
    items: number;
  };
}

export interface InvoiceListItem extends Invoice {
  client: Pick<Client, 'id' | 'name' | 'email'>;
  _count: {
    items: number;
  };
}

export interface InvoiceStats {
  overview: {
    totalInvoices: number;
    draftInvoices: number;
    sentInvoices: number;
    paidInvoices: number;
    overdueInvoices: number;
    totalRevenue: number;
    pendingRevenue: number;
  };
  recentInvoices: Array<{
    id: string;
    invoiceNumber: string;
    clientName: string;
    total: number;
    status: InvoiceStatus;
    dueDate: Date;
    createdAt: Date;
  }>;
  monthlyRevenue: Array<{
    month: string;
    revenue: number;
    count: number;
  }>;
  statusBreakdown: Array<{
    status: InvoiceStatus;
    count: number;
    total: number;
  }>;
  topClients: Array<{
    client: Pick<Client, 'id' | 'name' | 'email'> | null;
    revenue: number;
    invoiceCount: number;
  }>;
}

export interface PdfGenerationJob {
  id: string;
  invoiceId: string;
  userId: string;
  invoiceNumber: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  createdAt: string;
}