// src/app/api/auth/logout/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { RedisHelper } from '@/lib/redis';
import { AuthenticationError, handleApiError } from '@/lib/errors';

/**
 * POST /api/auth/logout
 * Logout user and clear session
 */
export async function POST(request: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      throw new AuthenticationError();
    }

    // Clear Redis session
    await RedisHelper.deleteSession(session.user.id);

    // Invalidate user caches
    await RedisHelper.invalidateCache(`user:${session.user.id}:*`);
    await RedisHelper.invalidateCache(`clients:${session.user.id}:*`);
    await RedisHelper.invalidateCache(`invoices:${session.user.id}:*`);

    logger.info(`User logged out: ${session.user.id}`);

    return NextResponse.json({
      message: 'Logged out successfully',
    });
  } catch (error) {
    logger.error('Error during logout:', error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json(
      { error: message, details },
      { status }
    );
  }
}