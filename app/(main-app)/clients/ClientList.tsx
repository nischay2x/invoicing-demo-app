// src/components/clients/ClientList.tsx

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, MoreVertical, Mail, Phone, MapPin, Trash2, Edit, Plus, Eye } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import DeleteClientDialog from './DeleteClientDialog';
import Link from 'next/link';
import { formatDate } from '@/lib/utils';

interface Client {
  id: string;
  name: string;
  email: string;
  address: string | null;
  phone: string | null;
  createdAt: Date;
  _count: {
    invoices: number;
  };
}

interface PaginatedResponse {
  data: Client[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export default function ClientList({
  page = 1,
  search = '',
}: {
  page?: number;
  search?: string;
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(search);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchClients();
  }, [page, search]);

  async function fetchClients() {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(search && { search }),
      });

      const response = await fetch(`/api/clients?${params}`);
      if (!response.ok) throw new Error('Failed to fetch clients');

      const data: PaginatedResponse = await response.json();
      setClients(data.data);
      setPagination(data.pagination);
    } catch (error) {
      console.error('Error fetching clients:', error);
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery) params.set('search', searchQuery);
    router.push(`/clients?${params.toString()}`);
  }

  function handlePageChange(newPage: number) {
    const params = new URLSearchParams();
    params.set('page', newPage.toString());
    if (search) params.set('search', search);
    router.push(`/clients?${params.toString()}`);
  }

  function openDeleteDialog(client: Client) {
    setSelectedClient(client);
    setDeleteDialogOpen(true);
    setDropdownOpen(null);
  }

  async function handleDelete() {
    if (!selectedClient) return;

    try {
      const response = await fetch(`/api/clients/${selectedClient.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error);
      }

      // Refresh list
      await fetchClients();
      setDeleteDialogOpen(false);
      setSelectedClient(null);
    } catch (error: any) {
      alert(error.message);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="h-32 bg-gray-100 rounded-lg animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <Card>
        <form onSubmit={handleSearch} className="flex gap-4 px-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              type="text"
              placeholder="Search clients by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button type="submit">Search</Button>
          {search && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearchQuery('');
                router.push('/clients');
              }}
            >
              Clear
            </Button>
          )}
        </form>
      </Card>

      {/* Stats */}
      {pagination && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="text-sm text-gray-600">Total Clients</div>
            <div className="text-2xl font-bold">{pagination.total}</div>
          </Card>
          <Card className="p-4">
            <div className="text-sm text-gray-600">Active Clients</div>
            <div className="text-2xl font-bold">
              {clients.filter(c => c._count.invoices > 0).length}
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-sm text-gray-600">Total Invoices</div>
            <div className="text-2xl font-bold">
              {clients.reduce((sum, c) => sum + c._count.invoices, 0)}
            </div>
          </Card>
        </div>
      )}

      {/* Client Cards */}
      {clients.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="text-gray-400 mb-4">
            <svg
              className="w-16 h-16 mx-auto"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No clients found
          </h3>
          <p className="text-gray-600 mb-6">
            {search
              ? 'Try adjusting your search criteria'
              : 'Get started by adding your first client'}
          </p>
          {!search && (
            <Link href="/clients/new">
              <Button>
                <Plus className="w-5 h-5 mr-2" />
                Add Your First Client
              </Button>
            </Link>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {clients.map((client) => (
            <Card key={client.id} className="p-6 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <Link href={`/clients/${client.id}`}>
                      <h3 className="text-xl font-semibold text-gray-900 hover:text-blue-600">
                        {client.name}
                      </h3>
                    </Link>
                    <span className="text-sm text-gray-500">
                      {client._count.invoices} invoice
                      {client._count.invoices !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Mail className="w-4 h-4" />
                      <Link
                        href={`mailto:${client.email}`}
                        className="hover:text-blue-600"
                      >
                        {client.email}
                      </Link>
                    </div>

                    {client.phone && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Phone className="w-4 h-4" />
                        <Link
                          href={`tel:${client.phone}`}
                          className="hover:text-blue-600"
                        >
                          {client.phone}
                        </Link>
                      </div>
                    )}

                    {client.address && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <MapPin className="w-4 h-4" />
                        <span className="line-clamp-1">{client.address}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 text-xs text-gray-500">
                    Added {formatDate(client.createdAt)}
                  </div>
                </div>

                {/* Actions Dropdown */}
                <div className="relative">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDropdownOpen(
                        dropdownOpen === client.id ? null : client.id
                      )
                    }
                  >
                    <MoreVertical className="w-5 h-5" />
                  </Button>

                  {dropdownOpen === client.id && (
                    <>
                      {/* Backdrop */}
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setDropdownOpen(null)}
                      />

                      {/* Dropdown Menu */}
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                        <Link
                          href={`/clients/${client.id}`}
                          className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                          onClick={() => setDropdownOpen(null)}
                        >
                          <Eye className="w-4 h-4" />
                          View Details
                        </Link>
                        <Link
                          href={`/clients/${client.id}/edit`}
                          className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                          onClick={() => setDropdownOpen(null)}
                        >
                          <Edit className="w-4 h-4" />
                          Edit Client
                        </Link>
                        <button
                          onClick={() => openDeleteDialog(client)}
                          className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete Client
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
            {pagination.total} clients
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
              // Show first, last, current, and adjacent pages
              if (
                pageNum === 1 ||
                pageNum === pagination.totalPages ||
                Math.abs(pageNum - pagination.page) <= 1
              ) {
                return (
                  <Button
                    key={pageNum}
                    variant={pageNum === pagination.page ? 'default' : 'outline'}
                    onClick={() => handlePageChange(pageNum)}
                  >
                    {pageNum}
                  </Button>
                );
              } else if (
                pageNum === 2 ||
                pageNum === pagination.totalPages - 1
              ) {
                return <span key={pageNum} className="px-2">...</span>;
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
      <DeleteClientDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        client={selectedClient}
      />
    </div>
  );
}