# Distributed Job Queue System

A robust, production-ready distributed job queue system built with Node.js, BullMQ, Redis, and TypeScript.

## Features
- **Distributed Queuing**: Powered by BullMQ and Redis.
- **TypeScript**: Fully typed for safety.
- **Job Progress Tracking**: Real-time progress reporting.
- **Job Prioritization**: High-priority jobs jump to the front.
- **Job Flows**: Parent/Child dependencies (workflows).
- **Scheduled Jobs**: Support for cron-based recurring tasks.
- **Dead Letter Queue (DLQ)**: Automatic moving of failed jobs to a separate queue for inspection.
- **REST API**: Endpoint for job submission and status tracking.
- **Dashboard**: BullBoard UI for queue management.
- **Structured Logging**: Using Winston for consistent log output.
- **Graceful Shutdown**: Handles termination signals correctly.
- **Full Docker Stack**: One-command setup with Docker Compose.

## Prerequisites
- Docker & Docker Compose
- Node.js 20+

## Setup & Running

1. **Clone the repository**
2. **Environment Variables**: Create a `.env` file (see [.env.example](.env))
3. **Run with Docker**:
   ```bash
   docker compose up -d --build
   ```

## API Usage

All API requests must include the `x-api-key` header. The default key is `super-secret-key` (configurable via `API_KEY` in `.env`).

### Add a Job
```bash
curl -X POST http://localhost:4000/jobs \
  -H "Content-Type: application/json" \
  -H "x-api-key: super-secret-key" \
  -d '{"name": "test-job", "data": {"foo": "bar"}, "priority": 1}'
```

### List Jobs
```bash
curl -H "x-api-key: super-secret-key" "http://localhost:4000/jobs?start=0&end=10&types=active,waiting"
```

### Get Job Status
```bash
curl -H "x-api-key: super-secret-key" http://localhost:4000/jobs/<job-id>
```

### Retry a Specific Job
```bash
curl -X POST -H "x-api-key: super-secret-key" http://localhost:4000/jobs/<job-id>/retry
```

### Delete a Job
```bash
curl -X DELETE -H "x-api-key: super-secret-key" http://localhost:4000/jobs/<job-id>
```

### Re-queue All Jobs from DLQ
```bash
curl -X POST -H "x-api-key: super-secret-key" http://localhost:4000/jobs/dlq/retry
```

## Management
- **Dashboard**: [http://localhost:3000/admin/queues](http://localhost:3000/admin/queues)

## Scripts
- `npm run start:worker`: Run the job worker.
- `npm run start:api`: Run the REST API.
- `npm run start:dashboard`: Run the BullBoard UI.
- `npm run start:producer`: Add a sample job.
- `npm run start:flow-producer`: Add a job workflow.
- `npm run start:scheduled-producer`: Add a recurring job.
- `npm test`: Run integration tests.
