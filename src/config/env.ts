import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config();

const envSchema = z.object({
  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().default(6379),
  QUEUE_NAME: z.string().default('job-queue'),
  DASHBOARD_PORT: z.coerce.number().default(3000),
  API_PORT: z.coerce.number().default(4000),
  API_KEY: z.string().min(8).default('super-secret-key'),
  WORKER_CONCURRENCY: z.coerce.number().default(5),
  WORKER_LIMIT_MAX: z.coerce.number().default(10),
  WORKER_LIMIT_DURATION: z.coerce.number().default(1000),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).default('info'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
