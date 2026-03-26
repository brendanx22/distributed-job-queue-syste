import { Queue, Worker, Job } from 'bullmq';
import { connection } from '../config/redis.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

const dlqQueueName = `${env.QUEUE_NAME}-dlq`;
const dlqQueue = new Queue(dlqQueueName, { connection });

// Function to move failed jobs to DLQ
export const moveToDLQ = async (job: Job, err: Error) => {
  if (job.attemptsMade >= (job.opts.attempts || 1)) {
    logger.warn(`Job ${job.id} failed after maximum attempts. Moving to DLQ.`, {
      error: err.message,
      data: job.data,
    });
    
    await dlqQueue.add(job.name, {
      originalJobId: job.id,
      data: job.data,
      error: err.message,
      failedAt: new Date().toISOString(),
    });
  }
};

// DLQ Worker to monitor the DLQ queue (optional, for manual inspection/processing)
export const dlqWorker = new Worker(
  dlqQueueName,
  async (job: Job) => {
    logger.info(`Inspecting failed job in DLQ: ${job.id}`, { data: job.data });
    // Here you could implement logic to alert admins or try to fix/re-queue the job
  },
  { connection }
);

dlqWorker.on('completed', (job) => {
  logger.info(`DLQ Job ${job.id} processed.`);
});

logger.info(`DLQ system initialized. Monitoring queue: ${dlqQueueName}`);
