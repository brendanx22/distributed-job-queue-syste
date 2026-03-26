import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { GenericContainer } from 'testcontainers';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
describe('Job Queue Integration Test', () => {
    let redisContainer;
    let redisClient;
    let queue;
    let worker;
    beforeAll(async () => {
        // Start a Redis container for testing
        redisContainer = await new GenericContainer('redis:alpine')
            .withExposedPorts(6379)
            .start();
        const host = redisContainer.getHost();
        const port = redisContainer.getMappedPort(6379);
        const connection = { host, port };
        redisClient = new IORedis(connection, { maxRetriesPerRequest: null });
        queue = new Queue('test-queue', { connection });
    }, 30000);
    afterAll(async () => {
        if (worker)
            await worker.close();
        if (queue)
            await queue.close();
        if (redisClient)
            await redisClient.quit();
        if (redisContainer)
            await redisContainer.stop();
    });
    it('should process a job successfully', async () => {
        const jobData = { message: 'test-job' };
        // Promise that resolves when the job is completed
        const jobProcessed = new Promise((resolve) => {
            worker = new Worker('test-queue', async (job) => {
                expect(job.data).toEqual(jobData);
                return { status: 'success' };
            }, { connection: { host: redisContainer.getHost(), port: redisContainer.getMappedPort(6379) } });
            worker.on('completed', (job, result) => {
                resolve(result);
            });
        });
        await queue.add('test-job', jobData);
        const result = await jobProcessed;
        expect(result.status).toBe('success');
    }, 10000);
});
