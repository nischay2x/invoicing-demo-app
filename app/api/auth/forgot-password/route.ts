import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { randomString } from '@/lib/utils';
import { RedisHelper } from '@/lib/redis';
import { z } from 'zod';
import { handleApiError } from '@/lib/errors';

const forgotPasswordSchema = z.object({
  email: z.email('Invalid email address'),
});

/**
 * POST /api/auth/forgot-password
 * Request password reset link
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = forgotPasswordSchema.parse(body);

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, email: true, name: true },
    });

    // Always return success to prevent email enumeration
    if (!user) {
      logger.warn(`Password reset requested for non-existent email: ${email}`);
      return NextResponse.json({
        message: 'If an account exists with this email, a reset link will be sent',
      });
    }

    // Generate reset token
    const resetToken = randomString(32);
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour

    // Store reset token in Redis
    await RedisHelper.setCached(
      `password-reset:${resetToken}`,
      {
        userId: user.id,
        email: user.email,
        expiresAt: resetTokenExpiry.toISOString(),
      },
      3600 // 1 hour TTL
    );

    // TODO: Send email with reset link
    const resetUrl = `${process.env.NEXTAUTH_URL}/reset-password?token=${resetToken}`;
    // await sendPasswordResetEmail(user.email, resetUrl);

    logger.info(`Password reset requested for user: ${user.email}`);

    return NextResponse.json({
      message: 'If an account exists with this email, a reset link will be sent',
      url: resetUrl, // For demo purposes only; remove in production
    });
  } catch (error) {
    logger.error('Error in forgot password:', error);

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