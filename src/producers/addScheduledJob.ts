import { jobQueue } from '../queues/jobQueue.js';
import { logger } from '../utils/logger.js';
import { fileURLToPath } from 'url';

export const addScheduledJob = async (name: string, data: any, cron: string) => {
  const job = await jobQueue.add(name, data, {
    repeat: {
      pattern: cron,
    },
  });
  logger.info(`Scheduled job '${name}' added with cron: ${cron}`, { data });
  return job;
};

// Example usage: Add a job that runs every minute
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  addScheduledJob('every-minute-job', { message: 'Running every minute!' }, '* * * * *')
    .then(() => {
      logger.info('Scheduled job submission finished.');
      setTimeout(() => process.exit(0), 1000);
    })
    .catch((err) => {
      logger.error('Failed to add scheduled job', { error: err.message });
      process.exit(1);
    });
}
