import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { 
  updateInvoiceSchema, 
  type UpdateInvoiceInput 
} from '@/lib/validations';
import {
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
  handleApiError,
} from '@/lib/errors';
import { RedisHelper } from '@/lib/redis';
import { calculateInvoiceTotals } from '@/lib/utils';
import { Decimal } from '@prisma/client/runtime/library';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Helper function to check invoice ownership
 */
export async function verifyInvoiceOwnership(invoiceId: string, userId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { id: true, userId: true },
  });

  if (!invoice) {
    throw new NotFoundError('Invoice');
  }

  if (invoice.userId !== userId) {
    throw new AuthorizationError('You do not have access to this invoice');
  }

  return invoice;
}

/**
 * GET /api/invoices/[id]
 * Get a single invoice by ID with all details
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    const { id } = await params;

    // Verify ownership
    await verifyInvoiceOwnership(id, session.user.id);

    // Check cache
    const cacheKey = `invoice:${id}`;
    const cached = await RedisHelper.getCached(cacheKey);
    
    if (cached) {
      logger.info(`Cache hit for invoice: ${id}`);
      return NextResponse.json(cached);
    }

    // Fetch invoice with all related data
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            email: true,
            address: true,
            phone: true,
          },
        },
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
      throw new NotFoundError('Invoice');
    }

    // Cache for 5 minutes
    await RedisHelper.setCached(cacheKey, invoice, 300);

    logger.info(`Fetched invoice: ${id} by user: ${session.user.id}`);

    return NextResponse.json(invoice);
  } catch (error) {
    logger.error('Error fetching invoice:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}

/**
 * PUT /api/invoices/[id]
 * Update an invoice and/or its items
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    const { id } = await params;

    // Verify ownership
    await verifyInvoiceOwnership(id, session.user.id);

    // Parse and validate request body
    const body = await request.json();
    const validatedData = updateInvoiceSchema.parse(body) as UpdateInvoiceInput;

    // Check if no data to update
    if (Object.keys(validatedData).length === 0) {
      throw new ValidationError('No data provided for update');
    }

    // If clientId is being updated, verify it belongs to user
    if (validatedData.clientId) {
      const client = await prisma.client.findFirst({
        where: {
          id: validatedData.clientId,
          userId: session.user.id,
        },
      });

      if (!client) {
        throw new NotFoundError('Client not found or access denied');
      }
    }

    // Update invoice in a transaction
    const updatedInvoice = await prisma.$transaction(async (tx) => {
      // Prepare update data
      const updateData: any = {};

      if (validatedData.clientId) updateData.clientId = validatedData.clientId;
      if (validatedData.status) updateData.status = validatedData.status;
      if (validatedData.dueDate) updateData.dueDate = new Date(validatedData.dueDate);
      if (validatedData.notes !== undefined) updateData.notes = validatedData.notes;

      // If items are being updated, recalculate totals
      if (validatedData.items && validatedData.items.length > 0) {
        // Delete existing items
        await tx.invoiceItem.deleteMany({
          where: { invoiceId: id },
        });

        // Calculate new totals
        const totals = calculateInvoiceTotals(
          validatedData.items,
          validatedData.taxRate || 0
        );

        updateData.subtotal = Number(totals.subtotal);
        updateData.tax = Number(totals.tax);
        updateData.total = Number(totals.total);

        // nullify pdfUrl to force regeneration
        updateData.pdfUrl = null;

        // Create new items
        await tx.invoiceItem.createMany({
          data: validatedData.items.map(item => ({
            invoiceId: id,
            description: item.description,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            amount: Number(item.quantity * item.unitPrice),
          })),
        });
      }

      // Update invoice
      return await tx.invoice.update({
        where: { id },
        data: updateData,
        include: {
          client: {
            select: {
              id: true,
              name: true,
              email: true,
              address: true,
              phone: true,
            },
          },
          items: true,
        },
      });
    });

    // Invalidate caches
    await RedisHelper.invalidateCache(`invoice:${id}`);
    await RedisHelper.invalidateCache(`invoices:${session.user.id}:*`);
    await RedisHelper.invalidateCache(`invoice-stats:${session.user.id}`);

    logger.info(`Invoice updated: ${id} by user: ${session.user.id}`);

    return NextResponse.json({
      message: 'Invoice updated successfully',
      data: updatedInvoice,
    });
  } catch (error) {
    logger.error('Error updating invoice:', error);

    // Handle Zod validation errors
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

/**
 * DELETE /api/invoices/[id]
 * Delete an invoice and its items
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    const { id } = await params;

    // Verify ownership
    await verifyInvoiceOwnership(id, session.user.id);

    // Check if invoice can be deleted (e.g., not PAID)
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      select: { status: true, invoiceNumber: true },
    });

    if (invoice?.status === 'PAID') {
      throw new ValidationError(
        'Cannot delete a paid invoice. Consider cancelling it instead.',
        { status: invoice.status }
      );
    }

    // Delete invoice (items will be cascade deleted)
    await prisma.invoice.delete({
      where: { id },
    });

    // Invalidate caches
    await RedisHelper.invalidateCache(`invoice:${id}`);
    await RedisHelper.invalidateCache(`invoices:${session.user.id}:*`);
    await RedisHelper.invalidateCache(`invoice-stats:${session.user.id}`);

    logger.info(`Invoice deleted: ${id} by user: ${session.user.id}`);

    return NextResponse.json({
      message: 'Invoice deleted successfully',
    });
  } catch (error) {
    logger.error('Error deleting invoice:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}