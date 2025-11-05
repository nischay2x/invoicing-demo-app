// src/app/(dashboard)/invoices/new/page.tsx

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import InvoiceForm from '@/app/(main-app)/invoices/InvoiceForm';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'New Invoice | Invoice App',
  description: 'Create a new invoice',
};

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: { clientId?: string };
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login');
  }

  // Fetch user's clients for the dropdown
  const clients = await prisma.client.findMany({
    where: { userId: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
    },
    orderBy: { name: 'asc' },
  });

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Link
        href="/invoices"
        className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Invoices
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Create New Invoice</h1>
        <p className="text-gray-600 mt-1">
          Fill in the details below to create an invoice
        </p>
      </div>

      <InvoiceForm
        clients={clients}
        preselectedClientId={searchParams.clientId}
      />
    </div>
  );
}