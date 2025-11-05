// src/app/api/auth/me/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  AuthenticationError,
  NotFoundError,
  ValidationError,
  handleApiError,
} from '@/lib/errors';
import { RedisHelper } from '@/lib/redis';

/**
 * GET /api/auth/me
 * Get current user profile with statistics
 */
export async function GET(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    // Check cache
    const cacheKey = `user:${session.user.id}:profile`;
    const cached = await RedisHelper.getCached(cacheKey);
    
    if (cached) {
      logger.info(`Cache hit for user profile: ${session.user.id}`);
      return NextResponse.json(cached);
    }

    // Fetch user with statistics
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            clients: true,
            invoices: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User');
    }

    // Get additional statistics
    const [totalRevenue, paidInvoices] = await Promise.all([
      prisma.invoice.aggregate({
        where: {
          userId: session.user.id,
          status: 'PAID',
        },
        _sum: {
          total: true,
        },
      }),
      prisma.invoice.count({
        where: {
          userId: session.user.id,
          status: 'PAID',
        },
      }),
    ]);

    const profile = {
      ...user,
      stats: {
        totalClients: user._count.clients,
        totalInvoices: user._count.invoices,
        paidInvoices,
        totalRevenue: totalRevenue._sum.total || 0,
      },
    };

    // Cache for 5 minutes
    await RedisHelper.setCached(cacheKey, profile, 300);

    logger.info(`Fetched profile for user: ${session.user.id}`);

    return NextResponse.json(profile);
  } catch (error) {
    logger.error('Error fetching user profile:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}

/**
 * PUT /api/auth/me
 * Update current user profile
 */
export async function PUT(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    // Parse request body
    const body = await request.json();
    const { name } = body;

    // Validate input
    if (!name || typeof name !== 'string') {
      throw new ValidationError('Name is required and must be a string');
    }

    if (name.trim().length < 2) {
      throw new ValidationError('Name must be at least 2 characters long');
    }

    // Update user
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: { name: name.trim() },
      select: {
        id: true,
        email: true,
        name: true,
        updatedAt: true,
      },
    });

    // Invalidate cache
    await RedisHelper.invalidateCache(`user:${session.user.id}:profile`);

    logger.info(`User profile updated: ${session.user.id}`);

    return NextResponse.json({
      message: 'Profile updated successfully',
      user: updatedUser,
    });
  } catch (error) {
    logger.error('Error updating user profile:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}