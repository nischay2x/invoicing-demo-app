import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { 
  createInvoiceSchema, 
  type CreateInvoiceInput 
} from '@/lib/validations';
import {
  AuthenticationError,
  ValidationError,
  NotFoundError,
  handleApiError,
} from '@/lib/errors';
import { getPaginationArgs, getSortArgs } from '@/lib/db';
import { RedisHelper } from '@/lib/redis';
import { 
  generateInvoiceNumber, 
  calculateInvoiceTotals 
} from '@/lib/utils';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * GET /api/invoices
 * List all invoices for authenticated user with filters and pagination
 */
export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    const { searchParams } = new URL(request.url);
    const { page, limit } = getPaginationArgs(searchParams);
    const { sortBy, sortOrder } = getSortArgs(searchParams, "createdAt", "desc");
    const status = searchParams.get('status');
    const clientId = searchParams.get('clientId');
    const search = searchParams.get('search');

    // Build where clause
    const where: any = {
      userId: session.user.id,
    };

    // Filter by status
    if (status && status !== 'all') {
      where.status = status.toUpperCase();
    }

    // Filter by client
    if (clientId) {
      where.clientId = clientId;
    }

    // Search filter
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
        { client: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    // Check cache
    const cacheKey = `invoices:${session.user.id}:${page}:${limit}:${status}:${clientId}:${search}:${sortBy}:${sortOrder}`;
    const cached = await RedisHelper.getCached(cacheKey);
    
    if (cached) {
      logger.info(`Cache hit for invoices list: ${session.user.id}`);
      return NextResponse.json(cached);
    }

    const [invoices, count] = await Promise.all([
        prisma.invoice.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: sortBy ? { [sortBy]: sortOrder } : { createdAt: 'desc' },
          include: {
            client: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            items: {
              select: {
                id: true,
                description: true,
                quantity: true,
                unitPrice: true,
                amount: true,
              },
            },
            _count: {
              select: { items: true },
            },
          },
        }),
        prisma.invoice.count({ where }),
    ]);

    const totalPages = Math.ceil(count / limit);
    const response = {
      data: invoices,
      pagination: {
        total: count,
        page,
        limit,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };

    // Cache for 2 minutes
    await RedisHelper.setCached(cacheKey, response, 120);

    return NextResponse.json(response);
  } catch (error) {
    logger.error('Error fetching invoices:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}

/**
 * POST /api/invoices
 * Create a new invoice with items
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    // Parse and validate request body
    const body = await request.json();
    const validatedData = createInvoiceSchema.parse(body) as CreateInvoiceInput;

    // Verify client belongs to user
    const client = await prisma.client.findFirst({
      where: {
        id: validatedData.clientId,
        userId: session.user.id,
      },
    });

    if (!client) {
      throw new NotFoundError('Client not found or access denied');
    }

    // Calculate item amounts and totals
    const itemsWithAmounts = validatedData.items.map(item => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: item.quantity * item.unitPrice,
    }));

    const totals = calculateInvoiceTotals(
      validatedData.items,
      validatedData.taxRate || 0
    );

    // Generate unique invoice number
    let invoiceNumber = generateInvoiceNumber();
    
    // Ensure uniqueness
    let attempts = 0;
    while (attempts < 5) {
      const exists = await prisma.invoice.findUnique({
        where: { invoiceNumber },
      });
      if (!exists) break;
      invoiceNumber = generateInvoiceNumber();
      attempts++;
    }

    if (attempts === 5) {
      throw new Error('Failed to generate unique invoice number');
    }

    // Create invoice with items in a transaction
    const invoice = await prisma.$transaction(async (tx) => {
      // Create invoice
      const newInvoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          userId: session.user.id,
          clientId: validatedData.clientId,
          dueDate: new Date(validatedData.dueDate),
          notes: validatedData.notes,
          subtotal: totals.subtotal,
          tax: totals.tax,
          total: totals.total,
          status: 'DRAFT',
        },
      });

      // Create invoice items
      await tx.invoiceItem.createMany({
        data: itemsWithAmounts.map(item => ({
          invoiceId: newInvoice.id,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount: item.amount,
        })),
      });

      // Fetch complete invoice with items
      return await tx.invoice.findUnique({
        where: { id: newInvoice.id },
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
    await RedisHelper.invalidateCache(`invoices:${session.user.id}:*`);
    await RedisHelper.invalidateCache(`invoice-stats:${session.user.id}`);

    logger.info(`Invoice created: ${invoice?.id} by user: ${session.user.id}`);

    return NextResponse.json(
      {
        message: 'Invoice created successfully',
        data: invoice,
      },
      { status: 201 }
    );
  } catch (error) {
    logger.error('Error creating invoice:', error);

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