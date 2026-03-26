import express, { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { jobQueue } from '../queues/jobQueue.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { Queue, Job } from 'bullmq';
import { connection } from '../config/redis.js';
import { apiKeyAuth } from './middleware.js';

const app = express();
app.use(express.json());

// API Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});

app.use(limiter);

const dlqQueueName = `${env.QUEUE_NAME}-dlq`;
const dlqQueue = new Queue(dlqQueueName, { connection });

// Protected endpoints
app.use(apiKeyAuth);

// Job Payload Validation Schema
const jobSchema = z.object({
  name: z.string().min(1),
  data: z.record(z.string(), z.any()),
  priority: z.number().min(1).max(100).optional().default(10),
});

// POST /jobs - Add a new job
app.post('/jobs', async (req: Request, res: Response) => {
  try {
    const parsed = jobSchema.safeParse(req.body);
    
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid job data', details: parsed.error.format() });
    }

    const { name, data, priority } = parsed.data;

    const job = await jobQueue.add(name, data, {
      priority,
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
    });

    logger.info(`Job added via API: ${job.id}`, { name, priority });
    res.status(201).json({ id: job.id, name: job.name });
  } catch (error: any) {
    logger.error('Failed to add job via API', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /jobs - List jobs with pagination
app.get('/jobs', async (req: Request, res: Response) => {
  try {
    const start = parseInt(req.query.start as string) || 0;
    const end = parseInt(req.query.end as string) || 10;
    const types: any[] = (req.query.types as string || 'waiting,active,completed,failed,delayed').split(',');

    const jobs = await jobQueue.getJobs(types, start, end, true);

    const formattedJobs = jobs.map(job => ({
      id: job.id,
      name: job.name,
      data: job.data,
      state: (job as any).state, // state might not be on the job object directly in some BullMQ versions
      timestamp: job.timestamp,
    }));

    res.json({ jobs: formattedJobs, start, end, types });
  } catch (error: any) {
    logger.error('Failed to list jobs via API', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /jobs/:id - Get job status
app.get('/jobs/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (typeof id !== 'string') {
      return res.status(400).json({ error: 'Invalid job ID' });
    }
    const job = await jobQueue.getJob(id);

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const state = await job.getState();
    const progress = job.progress;
    const result = job.returnvalue;

    res.json({
      id: job.id,
      name: job.name,
      state,
      progress,
      result,
      data: job.data,
      timestamp: job.timestamp,
    });
  } catch (error: any) {
    logger.error('Failed to get job status via API', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /jobs/:id - Cancel/Remove a job
app.delete('/jobs/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (typeof id !== 'string') {
      return res.status(400).json({ error: 'Invalid job ID' });
    }
    const job = await jobQueue.getJob(id);

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    await job.remove();
    logger.info(`Job removed via API: ${id}`);
    res.json({ status: 'success', message: `Job ${id} removed` });
  } catch (error: any) {
    logger.error('Failed to remove job via API', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /jobs/:id/retry - Re-queue a specific job
app.post('/jobs/:id/retry', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (typeof id !== 'string') {
      return res.status(400).json({ error: 'Invalid job ID' });
    }
    const job = await jobQueue.getJob(id);

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    await job.retry();
    logger.info(`Job retried via API: ${id}`);
    res.json({ status: 'success', message: `Job ${id} retried` });
  } catch (error: any) {
    logger.error('Failed to retry job via API', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /jobs/dlq/retry - Re-queue all jobs from DLQ
app.post('/jobs/dlq/retry', async (_req: Request, res: Response) => {
  try {
    const jobs = await dlqQueue.getJobs(['failed', 'completed', 'waiting', 'active', 'delayed']);
    
    for (const job of jobs) {
      await jobQueue.add(job.name, job.data);
      await job.remove();
    }

    logger.info(`Re-queued ${jobs.length} jobs from DLQ`);
    res.json({ status: 'success', count: jobs.length });
  } catch (error: any) {
    logger.error('Failed to retry jobs from DLQ', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

const port = env.API_PORT;
const server = app.listen(port, () => {
  logger.info(`API server is running at http://localhost:${port}`);
});

// Graceful Shutdown
const gracefulShutdown = async (signal: string) => {
  logger.info(`Received ${signal}. Closing API server...`);
  server.close(() => {
    logger.info('API server closed.');
    process.exit(0);
  });
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
