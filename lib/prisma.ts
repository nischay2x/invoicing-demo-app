import { PrismaClient } from '@prisma/client';
// import { logger } from './logger';

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

const prismaClientSingleton = () => {
  return new PrismaClient({
    log: [
      { level: 'query', emit: 'event' },
      { level: 'error', emit: 'stdout' },
      { level: 'warn', emit: 'stdout' },
    ],
  });
};

// Prevent multiple instances in development (hot reload)
export const prisma: PrismaClient = globalThis.prisma ?? prismaClientSingleton();

// Log slow queries in development
// if (process.env.NODE_ENV === 'development') {
//   prisma.$on('query', (e) => {
//     if (e.duration > 1000) {
//       console.warn(`Slow query detected: ${e.duration}ms`, {
//         query: e.query,
//         params: e.params,
//       });
//     }
//   });
// }

if (process.env.NODE_ENV !== 'production') {
  globalThis.prisma = prisma;
}

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

export default prisma;