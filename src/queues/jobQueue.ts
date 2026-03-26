import { Queue } from 'bullmq';
import { connection } from '../config/redis.js';
import { env } from '../config/env.js';

const queueName = env.QUEUE_NAME;

export const jobQueue = new Queue(queueName, {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: {
      age: 3600, // 1 hour
      count: 1000,
    },
    removeOnFail: {
      age: 24 * 3600, // 24 hours
    },
  },
});
