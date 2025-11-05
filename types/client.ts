export interface ClientResponse {
  id: string;
  name: string;
  email: string;
  address: string | null;
  phone: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count: {
    invoices: number;
  };
}

export interface ClientDetailResponse extends ClientResponse {
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    total: number;
    dueDate: Date;
    createdAt: Date;
  }>;
  stats: {
    totalInvoices: number;
    totalRevenue: number;
  };
}

export interface PaginatedClientsResponse {
  data: ClientResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}