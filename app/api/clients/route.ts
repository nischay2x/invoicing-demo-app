import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { 
  createClientSchema, 
  type CreateClientInput 
} from '@/lib/validations';
import {
  AuthenticationError,
  ValidationError,
  handleApiError,
} from '@/lib/errors';
import { getPaginationArgs, getSortArgs } from '@/lib/db';
import { RedisHelper } from '@/lib/redis';

/**
 * GET /api/clients
 * List all clients for authenticated user with pagination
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
    const { sortBy, sortOrder } = getSortArgs(searchParams);
    const search = searchParams.get('search') || '';

    // Build where clause
    const where: any = {
      userId: session.user.id,
    };

    // Add search filter if provided
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Check cache first
    const cacheKey = `clients:${session.user.id}:${page}:${limit}:${search}`;
    const cached = await RedisHelper.getCached(cacheKey);
    
    if (cached) {
      return NextResponse.json(cached);
    }

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        orderBy: sortBy ? { [sortBy]: sortOrder } : { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.client.count({ where }),
    ]);

    // Include invoice count for each client
    const clientsWithCount = await Promise.all(
      clients.map(async (client) => ({
        ...client,
        _count: {
          invoices: await prisma.invoice.count({
            where: { clientId: client.id },
          }),
        },
      }))
    );

    const totalPages = Math.ceil(total / limit);

    const response = {
      data: clientsWithCount,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };

    // Cache for 5 minutes
    await RedisHelper.setCached(cacheKey, response, 300);

    return NextResponse.json(response);
  } catch (error) {
    logger.error('Error fetching clients:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}

/**
 * POST /api/clients
 * Create a new client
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
    const validatedData = createClientSchema.parse(body) as CreateClientInput;

    // Check for duplicate email for this user
    const existingClient = await prisma.client.findFirst({
      where: {
        userId: session.user.id,
        email: validatedData.email,
      },
    });

    if (existingClient) {
      throw new ValidationError(
        'A client with this email already exists',
        { field: 'email' }
      );
    }

    // Create client
    const client = await prisma.client.create({
      data: {
        ...validatedData,
        userId: session.user.id,
      },
      include: {
        _count: {
          select: { invoices: true },
        },
      },
    });

    // Invalidate cache
    await RedisHelper.invalidateCache(`clients:${session.user.id}:*`);

    logger.info(`Client created: ${client.id} by user: ${session.user.id}`);

    return NextResponse.json(
      {
        message: 'Client created successfully',
        data: client,
      },
      { status: 201 }
    );
  } catch (error) {
    logger.error('Error creating client:', error);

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