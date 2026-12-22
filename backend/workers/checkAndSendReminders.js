const Reminder = require('../models/Reminder');
const User = require('../models/User');
const emailService = require('../utils/emailService');
const { calculateNextScheduled } = require('../utils/reminderSchedule');

async function checkAndSendReminders() {
  const now = new Date();
  const due = {
    isActive: true,
    'preferences.email': true,
    $and: [
      { $or: [{ scheduleVersion: { $ne: 1 } }, { nextScheduled: { $lte: now } }] },
      { $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: now } }] }
    ]
  };

  try {
    const reminders = await Reminder.find(due).sort({ nextScheduled: 1 }).limit(100).lean();
    for (const candidate of reminders) {
      const lease = new Date(Date.now() + 5 * 60 * 1000);
      const reminder = await Reminder.findOneAndUpdate(
        { ...due, _id: candidate._id, nextScheduled: candidate.nextScheduled ?? null },
        { $set: { deliveryLeaseUntil: lease } },
        { returnDocument: 'after', timestamps: false }
      ).populate({ path: 'userId', model: User });
      if (!reminder) continue;

      const claim = { _id: reminder.id, deliveryLeaseUntil: lease, nextScheduled: reminder.nextScheduled ?? null };
      try {
        if (reminder.userId && reminder.scheduleVersion === 1) {
          await emailService.sendReminderEmail(reminder.userId, reminder);
        }
        const nextScheduled = calculateNextScheduled(reminder.time, reminder.days, reminder.frequency);
        const changes = { nextScheduled, scheduleVersion: 1 };
        if (reminder.userId && reminder.scheduleVersion === 1) changes.lastSent = new Date();
        await Reminder.updateOne(claim, {
          $set: changes,
          $unset: { deliveryLeaseUntil: 1 }
        }, { timestamps: false });
      } catch (error) {
        // Keep the lease until it expires so transient failures can be retried.
        console.error('Reminder delivery failed:', error.message);
      }
    }
  } catch (error) {
    throw new Error('Reminder polling failed', { cause: error });
  }
}

module.exports = { checkAndSendReminders };
