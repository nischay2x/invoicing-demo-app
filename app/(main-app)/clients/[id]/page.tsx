// src/app/(dashboard)/clients/[id]/page.tsx

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Edit,
  Trash2,
  FileText,
} from "lucide-react";
import Link from "next/link";
import { formatDate, formatCurrency } from "@/lib/utils";
// import ClientStats from '@/components/clients/ClientStats';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const client = await prisma.client.findUnique({
    where: { id: (await params).id },
    select: { name: true },
  });

  return {
    title: `${client?.name || "Client"} | Invoice App`,
  };
}

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  // Fetch client with invoices
  const client = await prisma.client.findFirst({
    where: {
      id,
      userId: session.user.id,
    },
    include: {
      invoices: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: {
        select: { invoices: true },
      },
    },
  });

  if (!client) {
    notFound();
  }

  // Calculate statistics
  const stats = await prisma.invoice.aggregate({
    where: {
      clientId: client.id,
    },
    _sum: {
      total: true,
    },
    _count: {
      id: true,
    },
  });

  const paidInvoices = await prisma.invoice.count({
    where: {
      clientId: client.id,
      status: "PAID",
    },
  });

  return (
    <div className="container mx-auto">
      <Link
        href="/clients"
        className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Clients
      </Link>

      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{client.name}</h1>
          <p className="text-gray-600 mt-1">
            Client since {formatDate(client.createdAt)}
          </p>
        </div>
        <div className="flex gap-3">
          <Link href={`/clients/${client.id}/edit`}>
            <Button variant="outline">
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
          </Link>
          <Link href={`/invoices/new?clientId=${client.id}`}>
            <Button>
              <FileText className="w-4 h-4 mr-2" />
              New Invoice
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <div className="border-b border-gray-200 px-6 pb-4">
              <h2 className="text-lg font-semibold">Contact Information</h2>
            </div>
            <div className="px-6 space-y-4">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-gray-400" />
                <div>
                  <div className="text-sm text-gray-600">Email</div>
                  <Link
                    href={`mailto:${client.email}`}
                    className="text-blue-600 hover:underline"
                  >
                    {client.email}
                  </Link>
                </div>
              </div>

              {client.phone && (
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-gray-400" />
                  <div>
                    <div className="text-sm text-gray-600">Phone</div>
                    <Link
                      href={`tel:${client.phone}`}
                      className="text-blue-600 hover:underline"
                    >
                      {client.phone}
                    </Link>
                  </div>
                </div>
              )}

              {client.address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <div className="text-sm text-gray-600">Address</div>
                    <div className="text-gray-900 whitespace-pre-line">
                      {client.address}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <div className="border-b border-gray-200 px-6 pb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Recent Invoices</h2>
              <Link
                href={`/invoices?clientId=${client.id}`}
                className="text-sm text-blue-600 hover:underline"
              >
                View All
              </Link>
            </div>
            {client.invoices.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p>No invoices yet</p>
                <Link href={`/invoices/new?clientId=${client.id}`}>
                  <Button size="sm" className="mt-4">
                    Create First Invoice
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {client.invoices.map((invoice) => (
                  <Link
                    key={invoice.id}
                    href={`/invoices/${invoice.id}`}
                    className="block p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-gray-900">
                          Invoice #{invoice.invoiceNumber}
                        </div>
                        <div className="text-gray-600 text-sm">
                          {formatDate(invoice.createdAt)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-gray-900">
                          {formatCurrency(invoice.total)}
                        </div>
                        <div
                          className={`text-xs mt-1 ${
                            invoice.status === "PAID"
                              ? "text-green-600"
                              : "text-yellow-600"
                          }`}
                        >
                          {invoice.status}
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <div className="border-b border-gray-200 px-6 pb-4">
              <h2 className="text-lg font-semibold">Client Stats</h2>
            </div>
            <div className="px-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Total Invoices</span>
                <span className="font-bold text-gray-900">
                  {stats._count.id}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Paid Invoices</span>
                <span className="font-bold text-green-700">{paidInvoices}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Total Billed</span>
                <span className="font-bold text-gray-900">
                  {formatCurrency(stats._sum.total || 0)}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
