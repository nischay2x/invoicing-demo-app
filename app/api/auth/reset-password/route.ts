// src/app/api/auth/reset-password/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { RedisHelper } from '@/lib/redis';
import { z } from 'zod';
import { ValidationError, handleApiError } from '@/lib/errors';

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

/**
 * POST /api/auth/reset-password
 * Reset password using token
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = resetPasswordSchema.parse(body);

    // Get reset token data from Redis
    const tokenData = await RedisHelper.getCached<{
      userId: string;
      email: string;
      expiresAt: string;
    }>(`password-reset:${validatedData.token}`);

    if (!tokenData) {
      throw new ValidationError('Invalid or expired reset token');
    }

    // Check if token has expired
    if (new Date(tokenData.expiresAt) < new Date()) {
      await RedisHelper.invalidateCache(`password-reset:${validatedData.token}`);
      throw new ValidationError('Reset token has expired');
    }

    // Hash new password
    const hashedPassword = await hash(validatedData.password, 10);

    // Update user password
    await prisma.user.update({
      where: { id: tokenData.userId },
      data: { password: hashedPassword },
    });

    // Delete reset token
    await RedisHelper.invalidateCache(`password-reset:${validatedData.token}`);

    // Clear user sessions
    await RedisHelper.deleteSession(tokenData.userId);

    logger.info(`Password reset successful for user: ${tokenData.email}`);

    return NextResponse.json({
      message: 'Password reset successfully. You can now login with your new password.',
    });
  } catch (error) {
    logger.error('Error resetting password:', error);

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