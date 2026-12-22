const HealthRecord = require('../models/HealthRecord');

function getDay(now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end, key: start.toISOString() };
}

async function updateDailyRecord(userId, update = {}) {
  const now = new Date();
  const { start, end, key } = getDay(now);
  const dailyFilter = { userId, dayKey: key };
  const existing = await HealthRecord.findOne(dailyFilter).select('_id').lean()
    || await HealthRecord.findOne({ userId, date: { $gte: start, $lt: end } })
      .sort({ date: -1, _id: -1 }).select('_id').lean();

  const options = { new: true, runValidators: true };
  const set = { ...update.$set, dayKey: key };
  try {
    if (existing) {
      return await HealthRecord.findOneAndUpdate(
        { _id: existing._id, userId }, { ...update, $set: set }, options
      );
    }
    return await HealthRecord.findOneAndUpdate(dailyFilter, {
      ...update,
      $set: set,
      $setOnInsert: { date: now }
    }, { ...options, upsert: true });
  } catch (error) {
    if (error.code !== 11000 || !error.keyPattern?.dayKey) throw error;
    return HealthRecord.findOneAndUpdate(dailyFilter, update, options);
  }
}

module.exports = { getDay, updateDailyRecord };
