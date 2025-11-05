import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { 
  updateClientSchema, 
  type UpdateClientInput 
} from '@/lib/validations';
import {
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
  handleApiError,
} from '@/lib/errors';
import { RedisHelper } from '@/lib/redis';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Helper function to check client ownership
 */
async function verifyClientOwnership(clientId: string, userId: string) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, userId: true },
  });

  if (!client) {
    throw new NotFoundError('Client');
  }

  if (client.userId !== userId) {
    throw new AuthorizationError('You do not have access to this client');
  }

  return client;
}

/**
 * GET /api/clients/[id]
 * Get a single client by ID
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
    await verifyClientOwnership(id, session.user.id);

    // Check cache
    const cacheKey = `client:${id}`;
    const cached = await RedisHelper.getCached(cacheKey);
    
    if (cached) {
      logger.info(`Cache hit for client: ${id}`);
      return NextResponse.json(cached);
    }

    // Fetch client with related data
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        invoices: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            total: true,
            dueDate: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 10, // Latest 10 invoices
        },
        _count: {
          select: { invoices: true },
        },
      },
    });

    if (!client) {
      throw new NotFoundError('Client');
    }

    // Calculate client statistics
    const stats = await prisma.invoice.aggregate({
      where: {
        clientId: id,
      },
      _sum: {
        total: true,
      },
      _count: {
        id: true,
      },
    });

    const response = {
      ...client,
      stats: {
        totalInvoices: stats._count.id,
        totalRevenue: stats._sum.total || 0,
      },
    };

    // Cache for 5 minutes
    await RedisHelper.setCached(cacheKey, response, 300);

    logger.info(`Fetched client: ${id} by user: ${session.user.id}`);

    return NextResponse.json(response);
  } catch (error) {
    logger.error('Error fetching client:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}

/**
 * PUT /api/clients/[id]
 * Update a client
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
    await verifyClientOwnership(id, session.user.id);

    // Parse and validate request body
    const body = await request.json();
    const validatedData = updateClientSchema.parse(body) as UpdateClientInput;

    // Check if no data to update
    if (Object.keys(validatedData).length === 0) {
      throw new ValidationError('No data provided for update');
    }

    // If email is being updated, check for duplicates
    if (validatedData.email) {
      const existingClient = await prisma.client.findFirst({
        where: {
          userId: session.user.id,
          email: validatedData.email,
          NOT: { id },
        },
      });

      if (existingClient) {
        throw new ValidationError(
          'A client with this email already exists',
          { field: 'email' }
        );
      }
    }

    // Update client
    const updatedClient = await prisma.client.update({
      where: { id },
      data: validatedData,
      include: {
        _count: {
          select: { invoices: true },
        },
      },
    });

    // Invalidate caches
    await RedisHelper.invalidateCache(`client:${id}`);
    await RedisHelper.invalidateCache(`clients:${session.user.id}:*`);

    logger.info(`Client updated: ${id} by user: ${session.user.id}`);

    return NextResponse.json({
      message: 'Client updated successfully',
      data: updatedClient,
    });
  } catch (error) {
    logger.error('Error updating client:', error);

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
 * DELETE /api/clients/[id]
 * Delete a client (only if no invoices exist)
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
    await verifyClientOwnership(id, session.user.id);

    // Check if client has invoices
    const invoiceCount = await prisma.invoice.count({
      where: { clientId: id },
    });

    if (invoiceCount > 0) {
      throw new ValidationError(
        `Cannot delete client with ${invoiceCount} existing invoice(s). Please delete or reassign the invoices first.`,
        { invoiceCount }
      );
    }

    // Delete client
    await prisma.client.delete({
      where: { id },
    });

    // Invalidate caches
    await RedisHelper.invalidateCache(`client:${id}`);
    await RedisHelper.invalidateCache(`clients:${session.user.id}:*`);

    logger.info(`Client deleted: ${id} by user: ${session.user.id}`);

    return NextResponse.json({
      message: 'Client deleted successfully',
    });
  } catch (error) {
    logger.error('Error deleting client:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}