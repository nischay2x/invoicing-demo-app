import Redis, { RedisOptions } from 'ioredis';
// import { logger } from './logger';

const redisConfig: RedisOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  db: parseInt(process.env.REDIS_DB || '0'),
  retryStrategy: (times: number) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  maxRetriesPerRequest: 3,
  lazyConnect: true,
};

class RedisClient {
  private static instance: Redis | null = null;
  private static connecting = false;

  public static getInstance(): Redis {
    if (!RedisClient.instance) {
      RedisClient.instance = new Redis(redisConfig);

      RedisClient.instance.on('connect', () => {
        console.info('Redis connected successfully');
      });

      RedisClient.instance.on('error', (err) => {
        console.error('Redis error:', err);
      });

      RedisClient.instance.on('close', () => {
        console.warn('Redis connection closed');
      });
    }

    return RedisClient.instance;
  }

  public static async disconnect(): Promise<void> {
    if (RedisClient.instance) {
      await RedisClient.instance.quit();
      RedisClient.instance = null;
    }
  }
}

export const redis = RedisClient.getInstance();

// Helper functions for common operations
export const RedisHelper = {
  // Session management
  async getSession(sessionId: string): Promise<any | null> {
    const data = await redis.get(`session:${sessionId}`);
    return data ? JSON.parse(data) : null;
  },

  async setSession(sessionId: string, data: any, ttl: number = 604800): Promise<void> {
    await redis.setex(`session:${sessionId}`, ttl, JSON.stringify(data));
  },

  async deleteSession(sessionId: string): Promise<void> {
    await redis.del(`session:${sessionId}`);
  },

  // PDF Queue management
  async enqueuePdfJob(invoiceId: string, jobData: any): Promise<void> {
    const job = {
      id: `pdf:${invoiceId}:${Date.now()}`,
      invoiceId,
      status: 'pending',
      createdAt: new Date().toISOString(),
      ...jobData,
    };
    await redis.lpush('pdf:queue', JSON.stringify(job));
    console.info(`PDF job enqueued for invoice: ${invoiceId}`);
  },

  async dequeuePdfJob(): Promise<any | null> {
    const data = await redis.rpop('pdf:queue');
    return data ? JSON.parse(data) : null;
  },

  async getPdfJobStatus(invoiceId: string): Promise<string | null> {
    return await redis.get(`pdf:status:${invoiceId}`);
  },

  async setPdfJobStatus(invoiceId: string, status: string): Promise<void> {
    await redis.setex(`pdf:status:${invoiceId}`, 3600, status);
  },

  async completePdfJob(invoiceId: string): Promise<void> {
    await redis.del(`pdf:status:${invoiceId}`);
    console.info(`PDF job completed for invoice: ${invoiceId}`);
  },

  // Cache helpers
  async getCached<T>(key: string): Promise<T | null> {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  },

  async setCached(key: string, value: any, ttl: number = 300): Promise<void> {
    await redis.setex(key, ttl, JSON.stringify(value));
  },

  async invalidateCache(pattern: string): Promise<void> {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  },
};

// Graceful shutdown
process.on('beforeExit', async () => {
  await RedisClient.disconnect();
});

export default redis;