import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  ArrowLeft,
  Edit,
  Download,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Calendar,
  FileText,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate, formatCurrency } from '@/lib/utils';
import StatusBadge from '@/app/(main-app)/invoices/StatusBadge';
import { Suspense } from 'react';
import { MarkAsSentButton } from '../MarkAsSentButton';
import { MarkAsPaidButton } from '../MarkAsPaidButton';
import { DownloadPdfButton } from '../DownloadPdfButton';
import { MailInvoiceButton } from '../MailInvoiceButton';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: (await params).id },
    select: { invoiceNumber: true },
  });

  return {
    title: `Invoice ${invoice?.invoiceNumber || ''} | Invoice App`,
  };
}

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login');
  }

  // Fetch invoice with all details
  const invoice = await prisma.invoice.findFirst({
    where: {
      id: (await params).id,
      userId: session.user.id,
    },
    include: {
      client: true,
      items: {
        orderBy: { createdAt: 'asc' },
      },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  if (!invoice) {
    notFound();
  }

  const isOverdue =
    (invoice.status === 'SENT' || invoice.status === 'OVERDUE') &&
    new Date(invoice.dueDate) < new Date();

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Back Button */}
      <Link
        href="/invoices"
        className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Invoices
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-gray-900">
              {invoice.invoiceNumber}
            </h1>
            <StatusBadge status={invoice.status} />
            {isOverdue && (
              <span className="text-sm font-medium text-red-600 bg-red-50 px-3 py-1 rounded">
                OVERDUE
              </span>
            )}
          </div>
          <p className="text-gray-600">
            Created {formatDate(invoice.createdAt)}
          </p>
        </div>

        <div className="flex gap-3">
          {invoice.status === "DRAFT" && (
          <Link href={`/invoices/${invoice.id}/edit`}>
            <Button variant="outline">
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
          </Link>
          )}
          <Suspense>
            <DownloadPdfButton id={invoice.id} />
          </Suspense>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Invoice Details */}
          <Card className="p-6">
            <div className="grid grid-cols-2 gap-6">
              {/* From */}
              <div>
                <h3 className="text-sm font-semibold text-gray-600 mb-3">
                  From
                </h3>
                <div className="space-y-1">
                  <p className="font-medium text-gray-900">
                    {invoice.user.name || 'Your Business'}
                  </p>
                  <p className="text-sm text-gray-600">{invoice.user.email}</p>
                </div>
              </div>

              {/* To */}
              <div>
                <h3 className="text-sm font-semibold text-gray-600 mb-3">
                  Bill To
                </h3>
                <div className="space-y-1">
                  <p className="font-medium text-gray-900">
                    {invoice.client.name}
                  </p>
                  <p className="text-sm text-gray-600">{invoice.client.email}</p>
                  {invoice.client.phone && (
                    <p className="text-sm text-gray-600">
                      {invoice.client.phone}
                    </p>
                  )}
                  {invoice.client.address && (
                    <p className="text-sm text-gray-600 whitespace-pre-line">
                      {invoice.client.address}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-gray-200 mt-6 pt-6 grid grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-gray-600">Issue Date</p>
                <p className="font-medium text-gray-900">
                  {formatDate(invoice.issueDate)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Due Date</p>
                <p
                  className={`font-medium ${
                    isOverdue ? 'text-red-600' : 'text-gray-900'
                  }`}
                >
                  {formatDate(invoice.dueDate)}
                </p>
              </div>
            </div>
          </Card>

          {/* Line Items */}
          <Card>
            <div className="border-b border-gray-200 px-6 py-4">
              <h2 className="text-lg font-semibold">Line Items</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                      Description
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-600 uppercase tracking-wider">
                      Qty
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-600 uppercase tracking-wider">
                      Unit Price
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-600 uppercase tracking-wider">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {invoice.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {item.description}
                      </td>
                      <td className="px-6 py-4 text-sm text-center text-gray-900">
                        {item.quantity}
                      </td>
                      <td className="px-6 py-4 text-sm text-right text-gray-900">
                        {formatCurrency(Number(item.unitPrice))}
                      </td>
                      <td className="px-6 py-4 text-sm text-right font-medium text-gray-900">
                        {formatCurrency(Number(item.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
              <div className="max-w-xs ml-auto space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal:</span>
                  <span className="font-medium text-gray-900">
                    {formatCurrency(Number(invoice.subtotal))}
                  </span>
                </div>
                {Number(invoice.tax) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Tax:</span>
                    <span className="font-medium text-gray-900">
                      {formatCurrency(Number(invoice.tax))}
                    </span>
                  </div>
                )}
                <div className="border-t border-gray-300 pt-2">
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total:</span>
                    <span className="text-blue-600">
                      {formatCurrency(Number(invoice.total))}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Notes */}
          {invoice.notes && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-3">Notes</h2>
              <p className="text-gray-700 whitespace-pre-line">
                {invoice.notes}
              </p>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Stats */}
          <Card className="p-6">
            <h3 className="text-sm font-semibold text-gray-600 mb-4">
              Invoice Information
            </h3>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-gray-600">Status</p>
                <StatusBadge status={invoice.status} className="mt-1" />
              </div>
              <div>
                <p className="text-xs text-gray-600">Amount</p>
                <p className="text-lg font-bold text-gray-900">
                  {formatCurrency(Number(invoice.total))}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-600">Items</p>
                <p className="font-medium text-gray-900">
                  {invoice.items.length} item
                  {invoice.items.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
          </Card>

          {/* Client Quick Info */}
          <Card className="p-6">
            <h3 className="text-sm font-semibold text-gray-600 mb-4">
              Client
            </h3>
            <div className="space-y-3">
              <Link
                href={`/clients/${invoice.client.id}`}
                className="block font-medium text-gray-900 hover:text-blue-600"
              >
                {invoice.client.name}
              </Link>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Mail className="w-4 h-4" />
                <Link
                  href={`mailto:${invoice.client.email}`}
                  className="hover:text-blue-600"
                >
                  {invoice.client.email}
                </Link>
              </div>
              {invoice.client.phone && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Phone className="w-4 h-4" />
                  <Link
                    href={`tel:${invoice.client.phone}`}
                    className="hover:text-blue-600"
                  >
                    {invoice.client.phone}
                  </Link>
                </div>
              )}
              <Link href={`/clients/${invoice.client.id}`}>
                <Button variant="outline" size="sm" className="w-full mt-2">
                  View Client
                </Button>
              </Link>
            </div>
          </Card>

          {/* Actions */}
          <Card className="p-6">
            <h3 className="text-sm font-semibold text-gray-600 mb-4">
              Actions
            </h3>
            <div className="space-y-2">
              <Suspense>
                <MailInvoiceButton id={invoice.id} />
              </Suspense>
              {invoice.status === 'DRAFT' && (
                <Suspense>
                  <MarkAsSentButton id={invoice.id} />
                </Suspense>
              )}
              {invoice.status === 'SENT' && (
                <Suspense>
                  <MarkAsPaidButton id={invoice.id} />
                </Suspense>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}