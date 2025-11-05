// src/lib/auth.ts (Enhanced version)

import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { compare } from 'bcryptjs';
import { prisma } from './prisma';
import { logger } from './logger';
import { RedisHelper } from './redis';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: 'credentials',
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email', placeholder: 'you@example.com' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          logger.warn('Login attempt with missing credentials');
          throw new Error('Please enter your email and password');
        }

        try {
          const user = await prisma.user.findUnique({
            where: { email: credentials.email.toLowerCase() },
            select: {
              id: true,
              email: true,
              name: true,
              password: true,
            },
          });

          if (!user) {
            logger.warn(`Login attempt for non-existent user: ${credentials.email}`);
            throw new Error('Invalid email or password');
          }

          const isPasswordValid = await compare(credentials.password, user.password);

          if (!isPasswordValid) {
            logger.warn(`Invalid password attempt for user: ${credentials.email}`);
            throw new Error('Invalid email or password');
          }

          logger.info(`User logged in successfully: ${user.email}`);

          return {
            id: user.id,
            email: user.email,
            name: user.name,
          };
        } catch (error) {
          logger.error('Error during authentication:', error);
          if (error instanceof Error) {
            throw error;
          }
          throw new Error('Authentication failed');
        }
      },
    }),
  ],

  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
    updateAge: 24 * 60 * 60, // 24 hours
  },

  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
    verifyRequest: '/login',
    newUser: '/dashboard',
  },

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // Initial sign in
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
      }

      // Handle session updates
      if (trigger === 'update' && session) {
        token.name = session.name;
      }

      return token;
    },

    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.name = token.name as string;
      }

      // Store session in Redis for tracking and quick invalidation
      if (session.user?.id) {
        await RedisHelper.setSession(session.user.id, {
          userId: session.user.id,
          email: session.user.email,
          lastActive: new Date().toISOString(),
        }).catch((err) => {
          logger.error('Failed to store session in Redis:', err);
        });
      }

      return session;
    },

    async redirect({ url, baseUrl }) {
      // Allows relative callback URLs
      if (url.startsWith('/')) return `${baseUrl}${url}`;
      // Allows callback URLs on the same origin
      else if (new URL(url).origin === baseUrl) return url;
      return baseUrl;
    },
  },

  events: {
    async signIn({ user, isNewUser }) {
      logger.info(`User signed in: ${user.email}`, { isNewUser });
    },
    async signOut({ token }) {
      if (token?.id) {
        logger.info(`User signed out: ${token.email}`);
        await RedisHelper.deleteSession(token.id as string).catch((err) => {
          logger.error('Failed to delete session from Redis:', err);
        });
      }
    },
    async createUser({ user }) {
      logger.info(`New user created: ${user.email}`);
    },
  },

  secret: process.env.NEXTAUTH_SECRET,

  debug: process.env.NODE_ENV === 'development',
};

// Helper to get server-side session
export { getServerSession } from 'next-auth';

// Type augmentation for session
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string | null;
    };
  }

  interface User {
    id: string;
    email: string;
    name: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    email: string;
    name: string | null;
  }
}