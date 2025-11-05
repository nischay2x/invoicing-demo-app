// src/app/api/clients/bulk/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { z } from 'zod';
import {
  AuthenticationError,
  ValidationError,
  handleApiError,
} from '@/lib/errors';
import { RedisHelper } from '@/lib/redis';

const bulkDeleteSchema = z.object({
  clientIds: z.array(z.string().cuid()).min(1, 'At least one client ID required'),
});

/**
 * DELETE /api/clients/bulk
 * Bulk delete clients (only those without invoices)
 */
export async function DELETE(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    // Validate request
    const body = await request.json();
    const { clientIds } = bulkDeleteSchema.parse(body);

    // Verify all clients belong to user
    const clients = await prisma.client.findMany({
      where: {
        id: { in: clientIds },
        userId: session.user.id,
      },
      select: {
        id: true,
        name: true,
        _count: {
          select: { invoices: true },
        },
      },
    });

    if (clients.length !== clientIds.length) {
      throw new ValidationError('Some clients not found or access denied');
    }

    // Separate clients with and without invoices
    const deletableClients = clients.filter(c => c._count.invoices === 0);
    const clientsWithInvoices = clients.filter(c => c._count.invoices > 0);

    if (deletableClients.length === 0) {
      throw new ValidationError(
        'None of the selected clients can be deleted (all have invoices)',
        { clientsWithInvoices: clientsWithInvoices.map(c => c.name) }
      );
    }

    // Delete clients without invoices
    const deleteResult = await prisma.client.deleteMany({
      where: {
        id: { in: deletableClients.map(c => c.id) },
      },
    });

    // Invalidate caches
    await RedisHelper.invalidateCache(`clients:${session.user.id}:*`);

    logger.info(
      `Bulk deleted ${deleteResult.count} clients by user: ${session.user.id}`
    );

    return NextResponse.json({
      message: `Successfully deleted ${deleteResult.count} client(s)`,
      deleted: deletableClients.map(c => ({ id: c.id, name: c.name })),
      skipped: clientsWithInvoices.length > 0 
        ? clientsWithInvoices.map(c => ({ 
            id: c.id, 
            name: c.name, 
            reason: `Has ${c._count.invoices} invoice(s)` 
          }))
        : undefined,
    });
  } catch (error) {
    logger.error('Error bulk deleting clients:', error);

    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: (error as any).errors,
        },
        { status: 400 }
      );
    }

    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}