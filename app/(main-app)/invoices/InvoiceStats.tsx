// src/components/invoices/InvoiceStats.tsx

import { prisma } from '@/lib/prisma';
import { Card } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import {
  FileText,
  DollarSign,
  Clock,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';

interface InvoiceStatsProps {
  userId: string;
}

export default async function InvoiceStats({ userId }: InvoiceStatsProps) {
  const [totalInvoices, totalRevenue, pendingInvoices, overdueInvoices] =
    await Promise.all([
      // Total invoices
      prisma.invoice.count({
        where: { userId },
      }),

      // Total revenue (paid invoices)
      prisma.invoice.aggregate({
        where: { userId, status: 'PAID' },
        _sum: { total: true },
      }),

      // Pending invoices
      prisma.invoice.aggregate({
        where: { userId, status: 'SENT' },
        _sum: { total: true },
        _count: { id: true },
      }),

      // Overdue invoices
      prisma.invoice.count({
        where: {
          userId,
          status: { in: ['SENT', 'OVERDUE'] },
          dueDate: { lt: new Date() },
        },
      }),
    ]);

  const stats = [
    {
      title: 'Total Invoices',
      value: totalInvoices.toString(),
      icon: FileText,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
    {
      title: 'Total Revenue',
      value: formatCurrency(Number(totalRevenue._sum.total || 0)),
      icon: DollarSign,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    {
      title: 'Pending',
      value: `${pendingInvoices._count.id} (${formatCurrency(
        Number(pendingInvoices._sum.total || 0)
      )})`,
      icon: Clock,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100',
    },
    {
      title: 'Overdue',
      value: overdueInvoices.toString(),
      icon: AlertCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">{stat.title}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
              <div className={`${stat.bgColor} p-3 rounded-lg`}>
                <Icon className={`w-6 h-6 ${stat.color}`} />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}