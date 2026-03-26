import express from 'express';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { jobQueue } from './queues/jobQueue.js';
import { Queue } from 'bullmq';
import { connection } from './config/redis.js';
import { logger } from './utils/logger.js';
import { env } from './config/env.js';

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

const dlqQueueName = `${env.QUEUE_NAME}-dlq`;
const dlqQueue = new Queue(dlqQueueName, { connection });

createBullBoard({
  queues: [
    new BullMQAdapter(jobQueue),
    new BullMQAdapter(dlqQueue),
  ],
  serverAdapter: serverAdapter,
});

const app = express();

app.use('/admin/queues', serverAdapter.getRouter());

const port = env.DASHBOARD_PORT;
const server = app.listen(port, () => {
  logger.info(`BullBoard is running at http://localhost:${port}/admin/queues`);
});

// Graceful Shutdown
const gracefulShutdown = async (signal: string) => {
  logger.info(`Received ${signal}. Closing dashboard...`);
  server.close(() => {
    logger.info('Dashboard server closed.');
    process.exit(0);
  });
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
