require('dotenv').config();

const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');
const mongoose = require('mongoose');
const { checkAndSendReminders } = require('./checkAndSendReminders');

const queueName = 'nutrifit-reminders';
const jobName = 'check-due-reminders';

async function startWorker() {
  if (!process.env.MONGODB_URI || !process.env.REDIS_URL) {
    throw new Error('MONGODB_URI and REDIS_URL are required by the reminder worker.');
  }

  const connection = new Redis(process.env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: null
  });
  connection.on('error', error => console.error('Reminder Redis connection:', error.message));

  let worker;
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await connection.connect();

    const queue = new Queue(queueName, { connection });
    try {
      await queue.setGlobalConcurrency(1);
      await queue.upsertJobScheduler(jobName, { every: 60_000 }, {
        name: jobName,
        opts: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 5000 },
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 100 }
        }
      });
    } finally {
      await queue.close();
    }

    worker = new Worker(queueName, async () => {
      if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB is unavailable.');
      }
      await checkAndSendReminders();
    }, { connection });
    worker.on('error', error => console.error('Reminder worker:', error.message));
    worker.on('failed', (job, error) => {
      console.error('Reminder job failed:', job?.id, error.message, error.cause?.message ?? '');
    });
    await worker.waitUntilReady();
  } catch (error) {
    try {
      await worker?.close();
    } finally {
      connection.disconnect();
      await mongoose.disconnect();
    }
    throw error;
  }

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    try {
      await worker.close();
    } finally {
      connection.disconnect();
      await mongoose.disconnect();
    }
  };
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      stop().catch(error => {
        console.error('Could not stop the reminder worker:', error.message);
        process.exitCode = 1;
      });
    });
  }
  console.log('Reminder worker ready.');
}

startWorker().catch(error => {
  console.error('Could not start the reminder worker:', error.message);
  process.exitCode = 1;
});
