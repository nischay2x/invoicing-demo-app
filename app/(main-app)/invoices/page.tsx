// src/app/(dashboard)/invoices/page.tsx

import { Suspense } from 'react';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import InvoiceList from './InvoiceList';
import InvoiceStats from './InvoiceStats';
import { Button } from '@/components/ui/button';
import { Plus, FileText } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'Invoices | Invoice App',
  description: 'Manage your invoices',
};

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    clientId?: string;
  }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login');
  }

  const { page, search, status, clientId } = await searchParams;

  const currentPage = parseInt(page || '1');
  const currentSearch = search || '';
  const currentStatus = status || '';
  const currentClientId = clientId || '';

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Invoices</h1>
          <p className="text-gray-600 mt-1">
            Create and manage your invoices
          </p>
        </div>
        <Link href="/invoices/new">
          <Button size="lg">
            <Plus className="w-5 h-5 mr-2" />
            Create Invoice
          </Button>
        </Link>
      </div>

      {/* Statistics */}
      <Suspense fallback={<StatsSkeleton />}>
        <InvoiceStats userId={session.user.id} />
      </Suspense>

      {/* Invoice List */}
      <Suspense fallback={<InvoiceListSkeleton />}>
        <InvoiceList
          page={currentPage}
          search={currentSearch}
          status={currentStatus}
          clientId={currentClientId}
        />
      </Suspense>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-24 bg-gray-100 rounded-lg animate-pulse" />
      ))}
    </div>
  );
}

function InvoiceListSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="h-32 bg-gray-100 rounded-lg animate-pulse" />
      ))}
    </div>
  );
}