import { jobQueue } from '../queues/jobQueue.js';
import { logger } from '../utils/logger.js';
import { fileURLToPath } from 'url';

export const addJob = async (name: string, data: any, priority: number = 10) => {
  const job = await jobQueue.add(name, data, {
    attempts: 3,
    priority,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
  });
  logger.info(`Job added: ${job.id} (Priority: ${priority})`, { name, data });
  return job;
};

// Example usage
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Add a high priority job
  addJob('high-priority-job', { foo: 'urgent' }, 1)
    .then(() => addJob('low-priority-job', { foo: 'not-urgent' }, 20))
    .then(() => {
      logger.info('Job submission finished.');
      setTimeout(() => process.exit(0), 1000);
    })
    .catch((err) => {
      logger.error('Failed to add job', { error: err.message });
      process.exit(1);
    });
}
