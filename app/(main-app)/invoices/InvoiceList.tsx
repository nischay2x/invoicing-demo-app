// src/components/invoices/InvoiceList.tsx

'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  Filter,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  Download,
  Send,
  FileText,
  Plus,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import StatusBadge from './StatusBadge';
import DeleteInvoiceDialog from './DeleteInvoiceDialog';
import Link from 'next/link';
import { formatDate, formatCurrency, isOverdue } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from 'sonner';

interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  total: number;
  dueDate: Date;
  issueDate: Date;
  createdAt: Date;
  client: {
    id: string;
    name: string;
    email: string;
  };
  _count: {
    items: number;
  };
}

interface PaginatedResponse {
  data: Invoice[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export default function InvoiceList({
  page = 1,
  search = '',
  status = '',
  clientId = '',
}: {
  page?: number;
  search?: string;
  status?: string;
  clientId?: string;
}) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(search);
  const [statusFilter, setStatusFilter] = useState(status);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    fetchInvoices();
  }, [page, search, status, clientId]);

  async function fetchInvoices() {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(search && { search }),
        ...(status && { status }),
        ...(clientId && { clientId }),
      });

      const response = await fetch(`/api/invoices?${params}`);
      if (!response.ok) throw new Error('Failed to fetch invoices');

      const data: PaginatedResponse = await response.json();
      setInvoices(data.data);
      setPagination(data.pagination);
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    updateFilters({ search: searchQuery });
  }

  function handleStatusFilter(newStatus: string) {
    setStatusFilter(newStatus === 'x' ? '' : newStatus);
    updateFilters({ status: newStatus === 'x' ? '' : newStatus });
  }

  function updateFilters(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });

    // Reset to page 1 when filters change
    if (!updates.page) {
      params.set('page', '1');
    }

    router.push(`/invoices?${params.toString()}`);
  }

  function clearFilters() {
    setSearchQuery('');
    setStatusFilter('');
    router.push('/invoices');
  }

  function handlePageChange(newPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', newPage.toString());
    router.push(`/invoices?${params.toString()}`);
  }

  function openDeleteDialog(invoice: Invoice) {
    setSelectedInvoice(invoice);
    setDeleteDialogOpen(true);
    setDropdownOpen(null);
  }

  async function handleDelete() {
    if (!selectedInvoice) return;

    try {
      const response = await fetch(`/api/invoices/${selectedInvoice.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error);
      }

      await fetchInvoices();
      setDeleteDialogOpen(false);
      setSelectedInvoice(null);
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  async function handleGeneratePDF(invoiceId: string) {
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/pdf`, {
        method: 'GET',
      });

      if (!response.ok) throw new Error('Failed to generate PDF');

      const data = await response.json();
      switch (data.status) {
        case "completed":
          window.open(data.pdfUrl, '_blank');
          break;
        case "processing":
          toast.info('PDF generation is in progress. Please check back later.');
          break;
        case "queued":
          toast.success(data.message);
          break;
        default: break;
      }
    } catch (error: any) {
      toast.error(error.message);
    }
  }

  const statusOptions = [
    { value: 'x', label: 'All Status' },
    { value: 'DRAFT', label: 'Draft' },
    { value: 'SENT', label: 'Sent' },
    { value: 'PAID', label: 'Paid' },
    { value: 'OVERDUE', label: 'Overdue' },
    { value: 'CANCELLED', label: 'Cancelled' },
  ];

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-32 bg-gray-100 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <form onSubmit={handleSearch} className="flex-1 flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                type="text"
                placeholder="Search by invoice number, client..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-400" />
            <Select value={statusFilter} onValueChange={handleStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {statusOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {/* Clear Filters */}
          {(search || status) && (
            <Button variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          )}
        </div>
      </Card>

      {/* Invoice Cards */}
      {invoices.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="text-gray-400 mb-4">
            <FileText className="w-16 h-16 mx-auto" strokeWidth={1.5} />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No invoices found
          </h3>
          <p className="text-gray-600 mb-6">
            {search || status
              ? 'Try adjusting your filters'
              : 'Create your first invoice to get started'}
          </p>
          {!search && !status && (
            <Link href="/invoices/new">
              <Button>
                <Plus className="w-5 h-5 mr-2" />
                Create Invoice
              </Button>
            </Link>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {invoices.map((invoice) => {
            const overdueFlag =
              (invoice.status === 'SENT' || invoice.status === 'OVERDUE') &&
              isOverdue(invoice.dueDate);

            return (
              <Card
                key={invoice.id}
                className="p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {/* Header */}
                    <div className="flex items-center gap-3 mb-3">
                      <Link href={`/invoices/${invoice.id}`}>
                        <h3 className="text-xl font-semibold text-gray-900 hover:text-blue-600">
                          {invoice.invoiceNumber}
                        </h3>
                      </Link>
                      <StatusBadge status={invoice.status} />
                      {overdueFlag && (
                        <span className="text-xs font-medium text-red-600 bg-red-50 px-2 py-1 rounded">
                          OVERDUE
                        </span>
                      )}
                    </div>

                    {/* Client & Details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Client:</span>
                        <Link
                          href={`/clients/${invoice.client.id}`}
                          className="block font-medium text-gray-900 hover:text-blue-600"
                        >
                          {invoice.client.name}
                        </Link>
                      </div>

                      <div>
                        <span className="text-gray-600">Amount:</span>
                        <div className="font-semibold text-gray-900">
                          {formatCurrency(Number(invoice.total))}
                        </div>
                      </div>

                      <div>
                        <span className="text-gray-600">Issue Date:</span>
                        <div className="text-gray-900">
                          {formatDate(invoice.issueDate)}
                        </div>
                      </div>

                      <div>
                        <span className="text-gray-600">Due Date:</span>
                        <div
                          className={
                            overdueFlag ? 'text-red-600 font-medium' : 'text-gray-900'
                          }
                        >
                          {formatDate(invoice.dueDate)}
                        </div>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="mt-3 text-xs text-gray-500">
                      {invoice._count.items} item
                      {invoice._count.items !== 1 ? 's' : ''} •{' '}
                      Created {formatDate(invoice.createdAt)}
                    </div>
                  </div>

                  {/* Actions Dropdown */}
                  <div className="relative ml-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDropdownOpen(
                          dropdownOpen === invoice.id ? null : invoice.id
                        )
                      }
                    >
                      <MoreVertical className="w-5 h-5" />
                    </Button>

                    {dropdownOpen === invoice.id && (
                      <>
                        {/* Backdrop */}
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => setDropdownOpen(null)}
                        />

                        {/* Dropdown Menu */}
                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                          <Link
                            href={`/invoices/${invoice.id}`}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                            onClick={() => setDropdownOpen(null)}
                          >
                            <Eye className="w-4 h-4" />
                            View Details
                          </Link>

                          {invoice.status === "DRAFT" && (
                            <Link
                            href={`/invoices/${invoice.id}/edit`}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                            onClick={() => setDropdownOpen(null)}
                            >
                            <Edit className="w-4 h-4" />
                            Edit Invoice
                          </Link>
                          )}

                          <button
                            onClick={() => {
                              handleGeneratePDF(invoice.id);
                              setDropdownOpen(null);
                            }}
                            className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                          >
                            <Download className="w-4 h-4" />
                            Download PDF
                          </button>

                          <div className="border-t border-gray-200 my-1" />

                          <button
                            onClick={() => openDeleteDialog(invoice)}
                            className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                            Delete Invoice
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
            {pagination.total} invoices
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={!pagination.hasPrev}
              onClick={() => handlePageChange(pagination.page - 1)}
            >
              Previous
            </Button>

            {[...Array(pagination.totalPages)].map((_, i) => {
              const pageNum = i + 1;
              if (
                pageNum === 1 ||
                pageNum === pagination.totalPages ||
                Math.abs(pageNum - pagination.page) <= 1
              ) {
                return (
                  <Button
                    key={pageNum}
                    variant={
                      pageNum === pagination.page ? 'default' : 'outline'
                    }
                    onClick={() => handlePageChange(pageNum)}
                  >
                    {pageNum}
                  </Button>
                );
              } else if (pageNum === 2 || pageNum === pagination.totalPages - 1) {
                return (
                  <span key={pageNum} className="px-2">
                    ...
                  </span>
                );
              }
              return null;
            })}

            <Button
              variant="outline"
              disabled={!pagination.hasNext}
              onClick={() => handlePageChange(pagination.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Delete Dialog */}
      <DeleteInvoiceDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        invoice={selectedInvoice}
      />
    </div>
  );
}