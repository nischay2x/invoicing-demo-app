import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import InvoiceForm from '@/app/(main-app)/invoices/InvoiceForm';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'Edit Invoice | Invoice App',
  description: 'Edit invoice details',
};

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login');
  }

  // Fetch invoice
  const invoice = await prisma.invoice.findFirst({
    where: {
      id: (await params).id,
      userId: session.user.id,
    },
    include: {
      items: true,
    },
  });

  if (!invoice) {
    notFound();
  }

  // Fetch user's clients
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
        href={`/invoices/${invoice.id}`}
        className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Invoice
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Edit Invoice</h1>
        <p className="text-gray-600 mt-1">
          Update invoice details for {invoice.invoiceNumber}
        </p>
      </div>

      <InvoiceForm clients={clients} invoice={invoice} />
    </div>
  );
}