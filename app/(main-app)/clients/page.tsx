// src/app/(dashboard)/clients/page.tsx

import { Suspense } from 'react';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import ClientList from './ClientList';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'Clients | Invoice App',
  description: 'Manage your clients',
};

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {

  const { page, search } = await searchParams;

  const currentPage = parseInt(page || '1');
  const currentSearch = search || '';

  return (
    <div className="container mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Clients</h1>
          <p className="text-gray-600 mt-1">
            Manage your clients and their information
          </p>
        </div>
        <Link href="/clients/new">
          <Button size="lg">
            <Plus className="w-5 h-5 mr-2" />
            Add Client
          </Button>
        </Link>
      </div>

      {/* Client List */}
      <Suspense fallback={<ClientListSkeleton />}>
        <ClientList page={currentPage} search={currentSearch} />
      </Suspense>
    </div>
  );
}

function ClientListSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="h-24 bg-gray-100 rounded-lg animate-pulse"
        />
      ))}
    </div>
  );
}