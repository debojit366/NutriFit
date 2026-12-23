const { DelayedError } = require('bullmq');
const Reminder = require('../models/Reminder');
const User = require('../models/User');
const emailService = require('../utils/emailService');
const { calculateNextScheduled } = require('../utils/reminderSchedule');
const { enqueueReminder } = require('../utils/reminderQueue');

const enabledEmail = { isActive: true, 'preferences.email': true };

async function deliverReminder(job, token, queue) {
  const { reminderId, scheduledAt } = job.data;
  const now = new Date();
  const occurrence = {
    ...enabledEmail,
    _id: reminderId,
    scheduleVersion: 1,
    nextScheduled: new Date(scheduledAt)
  };
  const lease = new Date(now.getTime() + 5 * 60_000);
  const reminder = scheduledAt <= now.getTime() && await Reminder.findOneAndUpdate(
    { ...occurrence, $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: now } }] },
    { $set: { deliveryLeaseUntil: lease } },
    { returnDocument: 'after', timestamps: false }
  ).populate({ path: 'userId', model: User });

  if (!reminder) {
    const current = await Reminder.findOne(occurrence).select('nextScheduled deliveryLeaseUntil').lean();
    if (!current) return;
    const retryAt = Math.max(scheduledAt, current.deliveryLeaseUntil?.getTime() ?? 0, Date.now() + 1000);
    await job.moveToDelayed(retryAt, token);
    throw new DelayedError();
  }

  if (reminder.userId) await emailService.sendReminderEmail(reminder.userId, reminder);

  const changes = {
    nextScheduled: calculateNextScheduled(reminder.time, reminder.days, reminder.frequency)
  };
  if (reminder.userId) changes.lastSent = new Date();
  const updated = await Reminder.findOneAndUpdate(
    { ...occurrence, deliveryLeaseUntil: lease },
    { $set: changes, $unset: { deliveryLeaseUntil: 1 } },
    { returnDocument: 'after', timestamps: false }
  );
  if (updated) await enqueueReminder(queue, updated);
}

async function reconcileReminders(queue) {
  const reminders = Reminder.find({
    ...enabledEmail,
    $or: [{ scheduleVersion: { $ne: 1 } }, { nextScheduled: { $type: 'date' } }]
  }).select('time days frequency scheduleVersion nextScheduled deliveryLeaseUntil isActive preferences.email')
    .lean().cursor();

  for await (let reminder of reminders) {
    if (reminder.scheduleVersion !== 1) {
      reminder = await Reminder.findOneAndUpdate(
        { ...enabledEmail, _id: reminder._id, scheduleVersion: { $ne: 1 },
          nextScheduled: reminder.nextScheduled ?? null,
          $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: new Date() } }] },
        { $set: {
          nextScheduled: calculateNextScheduled(reminder.time, reminder.days, reminder.frequency),
          scheduleVersion: 1
        }, $unset: { deliveryLeaseUntil: 1 } },
        { returnDocument: 'after', timestamps: false }
      );
    }
    if (reminder) await enqueueReminder(queue, reminder);
  }
}

module.exports = { deliverReminder, reconcileReminders };
