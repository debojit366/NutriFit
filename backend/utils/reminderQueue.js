const { Queue } = require('bullmq');
const Redis = require('ioredis');

const queueName = 'nutrifit-reminders';
const deliveryJob = 'send-reminder';
let producerConnection;
let producerReady;

async function enqueueReminder(queue, reminder) {
  if (!reminder.isActive || !reminder.preferences?.email ||
      reminder.scheduleVersion !== 1 || !reminder.nextScheduled) return;

  const reminderId = String(reminder._id);
  const scheduledAt = reminder.nextScheduled.getTime();
  const runAt = Math.max(scheduledAt, reminder.deliveryLeaseUntil?.getTime() ?? 0);
  // An edited occurrence gets a new ID. Old jobs are harmless because delivery
  // checks the exact scheduled time in MongoDB before claiming the reminder.
  await queue.add(deliveryJob, { reminderId, scheduledAt }, {
    jobId: `reminder-${reminderId}-${scheduledAt}`,
    delay: Math.max(0, runAt - Date.now()),
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: true,
    removeOnFail: true
  });
}

async function scheduleSavedReminder(reminder) {
  if (!process.env.REDIS_URL || !reminder.isActive || !reminder.preferences?.email) return;
  try {
    if (!producerReady || producerConnection.status === 'end') {
      producerConnection = new Redis(process.env.REDIS_URL, {
        lazyConnect: true,
        connectTimeout: 1000,
        commandTimeout: 1500,
        enableOfflineQueue: false,
        retryStrategy: () => null
      });
      const connection = producerConnection;
      connection.once('error', () => {
        // The connection promise reports startup failures to the caller.
      });
      producerReady = connection.connect().then(async () => {
        const queue = new Queue(queueName, { connection });
        queue.on('error', error => console.error('Reminder queue:', error.message));
        connection.once('end', () => {
          void queue.close().catch(error => console.error('Reminder queue close:', error.message));
        });
        await queue.waitUntilReady();
        return queue;
      }).catch(error => {
        connection.disconnect();
        throw error;
      });
    }
    await enqueueReminder(await producerReady, reminder);
  } catch (error) {
    // MongoDB already holds the schedule. Reconciliation repairs a missed enqueue.
    console.error('Could not schedule saved reminder:', error.message);
  }
}

module.exports = { queueName, deliveryJob, enqueueReminder, scheduleSavedReminder };
