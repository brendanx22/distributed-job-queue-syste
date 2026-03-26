import { FlowProducer } from 'bullmq';
import { connection } from '../config/redis.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { fileURLToPath } from 'url';

const flowProducer = new FlowProducer({ connection });

export const addFlow = async () => {
  const flow = await flowProducer.add({
    name: 'parent-job',
    queueName: env.QUEUE_NAME,
    children: [
      { name: 'child-job-1', data: { step: 1 }, queueName: env.QUEUE_NAME },
      { name: 'child-job-2', data: { step: 2 }, queueName: env.QUEUE_NAME },
    ],
  });

  logger.info(`Flow added: Parent Job ${flow.job.id} with ${flow.children?.length} children`);
  return flow;
};

// Example usage
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  addFlow()
    .then(() => {
      logger.info('Flow submission finished.');
      setTimeout(() => process.exit(0), 1000);
    })
    .catch((err) => {
      logger.error('Failed to add flow', { error: err.message });
      process.exit(1);
    });
}
