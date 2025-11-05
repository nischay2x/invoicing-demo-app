import { prisma } from './prisma';
import { logger } from './logger';

export class DatabaseError extends Error {
  constructor(message: string, public originalError?: any) {
    super(message);
    this.name = 'DatabaseError';
  }
}

export interface PaginationArgs {
    page: number;
    limit: number;
}

export function getPaginationArgs(searchParams: URLSearchParams): PaginationArgs {
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '10', 10);
  return {
    page: Math.max(1, page),
    limit: Math.min(100, Math.max(1, limit)),
  };
}

export interface SortArgs {
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}

export function getSortArgs(searchParams: URLSearchParams, defaultSort?: string, defaultOrder?: 'asc' | 'desc'): SortArgs {
  const sortBy = searchParams.get('sortBy') || defaultSort;
  const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : defaultOrder;
  return {
    sortBy,
    sortOrder,
  };
}

// Transaction helper
export async function withTransaction<T>(
  callback: (tx: typeof prisma) => Promise<T>
): Promise<T> {
  try {
    return await prisma.$transaction(async (tx) => {
      return await callback(tx as typeof prisma);
    });
  } catch (error) {
    logger.error('Transaction failed:', error);
    throw new DatabaseError('Transaction failed', error);
  }
}

// Health check
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logger.error('Database connection check failed:', error);
    return false;
  }
}

// Pagination helper
export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface SortParams {
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}

// export interface PaginatedResult<T> {
//   data: T[];
//   pagination: {
//     page: number;
//     limit: number;
//     total: number;
//     totalPages: number;
//     hasNext: boolean;
//     hasPrev: boolean;
//   };
// }

// export async function paginate<T>(
//   model: any,
//   where: any,
//   params: PaginationParams = {},
//   orderBy?: any
// ): Promise<PaginatedResult<T>> {
//   const page = Math.max(1, params.page || 1);
//   const limit = Math.min(100, Math.max(1, params.limit || 10));
//   const skip = (page - 1) * limit;

//   const [data, total] = await Promise.all([
//     model.findMany({
//       where,
//       skip,
//       take: limit,
//       orderBy: orderBy || { createdAt: 'desc' },
//     }),
//     model.count({ where }),
//   ]);

//   const totalPages = Math.ceil(total / limit);

//   return {
//     data,
//     pagination: {
//       page,
//       limit,
//       total,
//       totalPages,
//       hasNext: page < totalPages,
//       hasPrev: page > 1,
//     },
//   };
// }

// Soft delete helper (if needed in future)
export async function softDelete(model: any, id: string): Promise<void> {
  await model.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

// Bulk operations helper
export async function bulkCreate<T>(
  model: any,
  data: T[]
): Promise<{ count: number }> {
  return await model.createMany({
    data,
    skipDuplicates: true,
  });
}

export default {
  withTransaction,
  checkDatabaseConnection,
//   paginate,
  softDelete,
  bulkCreate,
};