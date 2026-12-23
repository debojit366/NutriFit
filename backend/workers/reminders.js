require('dotenv').config();

const { Queue, Worker } = require('bullmq');
const Redis = require('ioredis');
const mongoose = require('mongoose');
const { deliverReminder, reconcileReminders } = require('./deliverReminder');
const { queueName, deliveryJob } = require('../utils/reminderQueue');

const reconciliationInterval = 15 * 60_000;

async function startWorker() {
  if (!process.env.MONGODB_URI || !process.env.REDIS_URL) {
    throw new Error('MONGODB_URI and REDIS_URL are required by the reminder worker.');
  }

  const connection = new Redis(process.env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: null
  });
  connection.on('error', error => console.error('Reminder Redis connection:', error.message));

  let queue;
  let worker;
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await connection.connect();

    queue = new Queue(queueName, { connection });
    queue.on('error', error => console.error('Reminder queue:', error.message));
    await queue.setGlobalConcurrency(1);
    await queue.removeJobScheduler('check-due-reminders');

    worker = new Worker(queueName, async (job, token) => {
      if (job.name !== deliveryJob) return;
      if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB is unavailable.');
      }
      await deliverReminder(job, token, queue);
    }, { connection });
    worker.on('error', error => console.error('Reminder worker:', error.message));
    worker.on('failed', (job, error) => {
      console.error('Reminder job failed:', job?.id, error.message, error.cause?.message ?? '');
    });
    await worker.waitUntilReady();
  } catch (error) {
    try {
      await worker?.close();
      await queue?.close();
    } finally {
      connection.disconnect();
      await mongoose.disconnect();
    }
    throw error;
  }

  let reconciliation;
  const reconcile = () => {
    reconciliation ??= reconcileReminders(queue)
      .catch(error => console.error('Reminder reconciliation failed:', error.message))
      .finally(() => { reconciliation = undefined; });
  };
  reconcile();
  const timer = setInterval(reconcile, reconciliationInterval);

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    clearInterval(timer);
    try {
      await worker.close();
      await reconciliation;
      await queue.close();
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
