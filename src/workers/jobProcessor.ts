import { Job } from 'bullmq';
import { logger } from '../utils/logger.js';

export default async (job: Job) => {
  logger.info(`Processing job ${job.id} (Sandboxed)`, { data: job.data });
  
  // Report initial progress
  await job.updateProgress(0);
  
  // Simulate multi-step work with progress updates
  const steps = 5;
  for (let i = 1; i <= steps; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const progress = Math.round((i / steps) * 100);
    await job.updateProgress(progress);
    logger.info(`Job ${job.id} progress: ${progress}%`);
  }
  
  logger.info(`Job ${job.id} completed!`);
  return { status: 'success', jobId: job.id };
};
