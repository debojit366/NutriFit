const Reminder = require('../models/Reminder');
const User = require('../models/User');
const emailService = require('../utils/emailService');
const { calculateNextScheduled, timeZone } = require('../utils/reminderSchedule');
const { scheduleSavedReminder } = require('../utils/reminderQueue');

const createReminder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { type, title, description, time, days, frequency, preferences } = req.body;

    const reminder = new Reminder({
      userId,
      type,
      title,
      description,
      time,
      days: days || [],
      frequency: frequency || 'daily',
      preferences: preferences || { email: true, push: true }
    });

    reminder.nextScheduled = calculateNextScheduled(reminder.time, reminder.days, reminder.frequency);
    if (!reminder.nextScheduled) {
      return res.status(400).json({ message: 'Choose a valid time and at least one day for a weekly reminder.' });
    }
    reminder.scheduleVersion = 1;

    await reminder.save();
    await scheduleSavedReminder(reminder);

    res.status(201).json({
      success: true,
      message: 'Reminder created successfully',
      reminder
    });
  } catch (error) {
    console.error('Create reminder error:', error);
    res.status(500).json({ 
      message: 'Error creating reminder', 
      error: error.message 
    });
  }
};

const getReminders = async (req, res) => {
  try {
    const userId = req.user.id;
    const { type, isActive } = req.query;

    let query = { userId };
    if (type) query.type = type;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    const reminders = await Reminder.find(query).sort({ createdAt: -1 });

    res.json({
      success: true,
      reminders
    });
  } catch (error) {
    console.error('Get reminders error:', error);
    res.status(500).json({ 
      message: 'Error fetching reminders', 
      error: error.message 
    });
  }
};

const updateReminder = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const reminder = await Reminder.findOne({ _id: id, userId });
    if (!reminder) {
      return res.status(404).json({ message: 'Reminder not found' });
    }

    const fields = ['type', 'title', 'description', 'time', 'days', 'frequency', 'preferences', 'isActive'];
    for (const field of fields) {
      if (Object.hasOwn(req.body, field)) reminder.set(field, req.body[field]);
    }
    if (reminder.isActive && (reminder.scheduleVersion !== 1 || reminder.isModified('isActive') ||
        ['time', 'days', 'frequency', 'preferences'].some(field => reminder.isModified(field)))) {
      reminder.nextScheduled = calculateNextScheduled(reminder.time, reminder.days, reminder.frequency);
      if (!reminder.nextScheduled) {
        return res.status(400).json({ message: 'Choose a valid time and at least one day for a weekly reminder.' });
      }
      reminder.scheduleVersion = 1;
    }
    await reminder.save();
    await scheduleSavedReminder(reminder);

    res.json({
      success: true,
      message: 'Reminder updated successfully',
      reminder
    });
  } catch (error) {
    console.error('Update reminder error:', error);
    res.status(500).json({ 
      message: 'Error updating reminder', 
      error: error.message 
    });
  }
};

const deleteReminder = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const reminder = await Reminder.findOneAndDelete({ _id: id, userId });

    if (!reminder) {
      return res.status(404).json({ message: 'Reminder not found' });
    }

    res.json({
      success: true,
      message: 'Reminder deleted successfully'
    });
  } catch (error) {
    console.error('Delete reminder error:', error);
    res.status(500).json({ 
      message: 'Error deleting reminder', 
      error: error.message 
    });
  }
};

const getTodaysReminders = async (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toLocaleDateString('en', { weekday: 'long', timeZone }).toLowerCase();

    const reminders = await Reminder.find({
      userId,
      isActive: true,
      $or: [
        { frequency: 'daily' },
        { days: today }
      ]
    }).sort({ time: 1 });

    res.json({
      success: true,
      reminders
    });
  } catch (error) {
    console.error('Get today\'s reminders error:', error);
    res.status(500).json({ 
      message: 'Error fetching today\'s reminders', 
      error: error.message 
    });
  }
};

const snoozeReminder = async (req, res, next) => {
  const now = new Date();
  try {
    const reminder = await Reminder.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.user.id,
        scheduleVersion: 1,
        isActive: true,
        'preferences.email': true,
        nextScheduled: { $ne: null },
        $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: now } }]
      },
      [{
        $set: { nextScheduled: { $add: [{ $max: ['$nextScheduled', now] }, 60 * 60 * 1000] } }
      }],
      { new: true, updatePipeline: true }
    );
    if (!reminder) {
      return res.status(409).json({ message: 'This reminder is unavailable to snooze. Try again after delivery or re-enable it.' });
    }
    await scheduleSavedReminder(reminder);
    res.json({ reminder });
  } catch (error) {
    next(error);
  }
};

const sendTestReminder = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const reminder = await Reminder.findOne({ _id: id, userId });
    if (!reminder) {
      return res.status(404).json({ message: 'Reminder not found' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!reminder.preferences?.email) {
      return res.status(400).json({ message: 'Enable email for this reminder before sending a test.' });
    }
    await emailService.sendReminderEmail(user, reminder);

    res.json({
      success: true,
      message: 'Test reminder sent successfully'
    });
  } catch (error) {
    console.error('Send test reminder error:', error);
    res.status(500).json({ 
      message: 'Error sending test reminder', 
      error: error.message 
    });
  }
};


module.exports = {
  createReminder,
  getReminders,
  updateReminder,
  deleteReminder,
  getTodaysReminders,
  snoozeReminder,
  sendTestReminder
};

