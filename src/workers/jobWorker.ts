import { Worker, Job } from 'bullmq';
import { connection } from '../config/redis.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';
import { moveToDLQ } from '../queues/dlq.js';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const queueName = env.QUEUE_NAME;

// Worker with sandboxed processor
export const jobWorker = new Worker(
  queueName,
  path.join(__dirname, 'jobProcessor.js'),
  { 
    connection,
    concurrency: env.WORKER_CONCURRENCY,
    limiter: {
      max: env.WORKER_LIMIT_MAX,
      duration: env.WORKER_LIMIT_DURATION,
    },
    useWorkerThreads: false, // Use child processes instead of worker threads
  }
);

jobWorker.on('completed', (job) => {
  logger.info(`Job ${job.id} has completed!`);
});

jobWorker.on('failed', async (job, err) => {
  logger.error(`Job ${job?.id} has failed`, { error: err.message });
  if (job) {
    await moveToDLQ(job, err);
  }
});

// Graceful Shutdown
const gracefulShutdown = async (signal: string) => {
  logger.info(`Received ${signal}. Closing worker...`);
  await jobWorker.close();
  logger.info('Worker closed.');
  process.exit(0);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

logger.info('Worker is running...');
