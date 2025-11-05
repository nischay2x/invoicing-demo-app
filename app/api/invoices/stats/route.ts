// src/app/api/invoices/stats/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { AuthenticationError, handleApiError } from '@/lib/errors';
import { RedisHelper } from '@/lib/redis';

/**
 * GET /api/invoices/stats
 * Get invoice statistics for dashboard
 */
export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    // Check cache
    const cacheKey = `invoice-stats:${session.user.id}`;
    const cached = await RedisHelper.getCached(cacheKey);
    
    if (cached) {
      logger.info(`Cache hit for invoice stats: ${session.user.id}`);
      return NextResponse.json(cached);
    }

    const userId = session.user.id;

    // Get overall statistics
    const [
      totalInvoices,
      draftInvoices,
      sentInvoices,
      paidInvoices,
      overdueInvoices,
      totalRevenue,
      pendingRevenue,
      recentInvoices,
    ] = await Promise.all([
      // Total invoices
      prisma.invoice.count({
        where: { userId },
      }),

      // Draft invoices
      prisma.invoice.count({
        where: { userId, status: 'DRAFT' },
      }),

      // Sent invoices
      prisma.invoice.count({
        where: { userId, status: 'SENT' },
      }),

      // Paid invoices
      prisma.invoice.count({
        where: { userId, status: 'PAID' },
      }),

      // Overdue invoices
      prisma.invoice.count({
        where: {
          userId,
          status: { in: ['SENT', 'OVERDUE'] },
          dueDate: { lt: new Date() },
        },
      }),

      // Total revenue (paid invoices)
      prisma.invoice.aggregate({
        where: { userId, status: 'PAID' },
        _sum: { total: true },
      }),

      // Pending revenue (sent but not paid)
      prisma.invoice.aggregate({
        where: { userId, status: { in: ['SENT', 'OVERDUE'] } },
        _sum: { total: true },
      }),

      // Recent invoices
      prisma.invoice.findMany({
        where: { userId },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          client: {
            select: { name: true },
          },
        },
      }),
    ]);

    // Revenue by month (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyRevenue = await prisma.$queryRaw<
      { month: string; revenue: number; count: number }[]
    >(
      `
      SELECT 
        TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') as month,
        SUM("total")::float as revenue,
        COUNT(*)::int as count
      FROM "Invoice"
      WHERE "userId" = $1
        AND "status" = 'PAID'
        AND "createdAt" >= $2
      GROUP BY DATE_TRUNC('month', "createdAt")
      ORDER BY month DESC
      ` as any,
      userId,
      sixMonthsAgo
    );

    // Status breakdown
    const statusBreakdown = await prisma.invoice.groupBy({
      by: ['status'],
      where: { userId },
      _count: { id: true },
      _sum: { total: true },
    });

    // Top clients by revenue
    const topClients = await prisma.invoice.groupBy({
      by: ['clientId'],
      where: { userId, status: 'PAID' },
      _sum: { total: true },
      _count: { id: true },
      orderBy: { _sum: { total: 'desc' } },
      take: 5,
    });

    // Fetch client details
    const topClientsWithDetails = await Promise.all(
      topClients.map(async (item) => {
        const client = await prisma.client.findUnique({
          where: { id: item.clientId },
          select: { id: true, name: true, email: true },
        });
        return {
          client,
          revenue: item._sum.total || 0,
          invoiceCount: item._count.id,
        };
      })
    );

    const stats = {
      overview: {
        totalInvoices,
        draftInvoices,
        sentInvoices,
        paidInvoices,
        overdueInvoices,
        totalRevenue: totalRevenue._sum.total || 0,
        pendingRevenue: pendingRevenue._sum.total || 0,
      },
      recentInvoices: recentInvoices.map(inv => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        clientName: inv.client.name,
        total: inv.total,
        status: inv.status,
        dueDate: inv.dueDate,
        createdAt: inv.createdAt,
      })),
      monthlyRevenue,
      statusBreakdown: statusBreakdown.map(item => ({
        status: item.status,
        count: item._count.id,
        total: item._sum.total || 0,
      })),
      topClients: topClientsWithDetails,
    };

    // Cache for 5 minutes
    await RedisHelper.setCached(cacheKey, stats, 300);

    logger.info(`Fetched invoice stats for user: ${session.user.id}`);

    console.log(stats);
    

    return NextResponse.json(stats);
  } catch (error) {
    logger.error('Error fetching invoice stats:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}