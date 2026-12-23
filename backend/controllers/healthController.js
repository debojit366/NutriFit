const HealthRecord = require('../models/HealthRecord');
const User = require('../models/User');
const { getDay, updateDailyRecord } = require('../utils/todaysHealthRecord');

const editableFields = [
  'steps', 'activeMinutes', 'weight', 'bodyFat', 'muscleMass', 'waterIntake', 'caloriesConsumed', 'caloriesBurned',
  'sleepHours', 'mood', 'energyLevel', 'stressLevel', 'meals', 'exercises', 'vitals', 'notes'
];
const dailyTasks = ['breakfast', 'lunch', 'dinner', 'workout'];

function getHealthUpdates(body) {
  return Object.fromEntries(editableFields.filter(field => Object.hasOwn(body, field))
    .map(field => [field, body[field]]));
}

const createHealthRecord = async (req, res) => {
  try {
    const userId = req.user.id;
    const healthRecord = await updateDailyRecord(userId, { $set: getHealthUpdates(req.body) });

    res.status(201).json({
      success: true,
      message: 'Health record saved successfully',
      healthRecord
    });
  } catch (error) {
    console.error('Create health record error:', error);
    res.status(500).json({ 
      message: 'Error saving health record', 
      error: error.message 
    });
  }
};

const getHealthRecords = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, days, limit = 30 } = req.query;
    const count = Number(limit);
    if (!Number.isInteger(count) || count < 1 || count > 90 ||
        (days !== undefined && !['7', '30', '90'].includes(days))) {
      return res.status(400).json({ message: 'Choose a supported history range and a limit from 1 to 90.' });
    }

    let query = { userId };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    if (days !== undefined) {
      const { start, end } = getDay();
      start.setDate(start.getDate() - (Number(days) - 1));
      query.date = { $gte: start, $lt: end };
    }

    const records = await HealthRecord.find(query)
      .sort({ date: -1, _id: -1 })
      .limit(count)
      .lean();
    const healthRecords = records.map(record => ({
      ...record,
      logDate: record.date.toLocaleDateString('sv-SE')
    }));

    res.json({
      success: true,
      healthRecords
    });
  } catch (error) {
    console.error('Get health records error:', error);
    res.status(500).json({ 
      message: 'Error fetching health records', 
      error: error.message 
    });
  }
};

const getTodaysRecord = async (req, res) => {
  try {
    const userId = req.user.id;
    const healthRecord = await updateDailyRecord(userId);

    res.json({
      success: true,
      healthRecord
    });
  } catch (error) {
    console.error('Get today\'s record error:', error);
    res.status(500).json({ 
      message: 'Error fetching today\'s record', 
      error: error.message 
    });
  }
};

const updateTodaysRecord = async (req, res) => {
  try {
    const userId = req.user.id;
    const healthRecord = await updateDailyRecord(userId, { $set: getHealthUpdates(req.body) });

    res.json({
      success: true,
      message: 'Today\'s record updated successfully',
      healthRecord
    });
  } catch (error) {
    console.error('Update today\'s record error:', error);
    res.status(500).json({ 
      message: 'Error updating today\'s record', 
      error: error.message 
    });
  }
};

const addWater = async (req, res, next) => {
  const { amount } = req.body;
  if (!Number.isInteger(amount) || amount < 1 || amount > 2000) {
    return res.status(400).json({ message: 'Enter a whole number between 1 and 2000 ml.' });
  }
  try {
    const record = await updateDailyRecord(req.user.id, { $inc: { waterIntake: amount } });
    res.json({ waterIntake: record.waterIntake });
  } catch (error) {
    next(error);
  }
};

const updateDailyTask = async (req, res, next) => {
  const { task } = req.params;
  const { completed } = req.body;
  if (!dailyTasks.includes(task) || typeof completed !== 'boolean') {
    return res.status(400).json({ message: 'Choose a valid checklist item and completion status.' });
  }

  try {
    const operator = completed ? '$addToSet' : '$pull';
    const record = await updateDailyRecord(req.user.id, { [operator]: { completedTasks: task } });
    res.json({ completedTasks: record.completedTasks });
  } catch (error) {
    next(error);
  }
};

const getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get recent records for calculations
    const recentRecords = await HealthRecord.find({ userId })
      .sort({ date: -1 })
      .limit(30);

    const { start, end, key } = getDay();
    const todayRecord = recentRecords.find(record => record.dayKey === key)
      || recentRecords.find(record => record.date >= start && record.date < end);

    const weekStart = new Date(start);
    weekStart.setDate(weekStart.getDate() - 6);
    const dailyRecords = new Map();
    for (const record of recentRecords) {
      if (record.date < weekStart || record.date >= end) continue;
      const day = getDay(record.date).key;
      if (record.dayKey === day || !dailyRecords.has(day)) dailyRecords.set(day, record);
    }
    const weekRecords = [...dailyRecords.values()];

    const stats = {
      today: {
        waterIntake: todayRecord?.waterIntake || 0,
        completedTasks: todayRecord?.completedTasks || [],
        caloriesConsumed: todayRecord?.caloriesConsumed || 0,
        caloriesBurned: todayRecord?.caloriesBurned || 0,
        mood: todayRecord?.mood || null,
        energyLevel: todayRecord?.energyLevel || null
      },
      weekly: {
        mealsCheckedOff: weekRecords.reduce((sum, record) => sum +
          record.completedTasks.filter(task => task !== 'workout').length, 0),
        workoutsCheckedOff: weekRecords.filter(record => record.completedTasks.includes('workout')).length,
        waterGoalDays: weekRecords.filter(record => record.waterIntake >= 2000).length,
        avgCaloriesConsumed: weekRecords.length > 0 
          ? Math.round(weekRecords.reduce((sum, r) => sum + (r.caloriesConsumed || 0), 0) / weekRecords.length)
          : 0,
        avgCaloriesBurned: weekRecords.length > 0
          ? Math.round(weekRecords.reduce((sum, r) => sum + (r.caloriesBurned || 0), 0) / weekRecords.length)
          : 0,
        totalWorkouts: weekRecords.reduce((sum, r) => sum + (r.exercises?.length || 0), 0)
      },
      profile: {
        currentWeight: recentRecords.find(r => r.weight)?.weight || user.healthProfile.weight,
        targetWeight: user.healthProfile.targetWeight || user.healthProfile.weight,
        bmi: user.healthProfile.bmi,
        dailyCalorieTarget: user.getDailyCalorieNeeds()
      }
    };

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ 
      message: 'Error fetching dashboard stats', 
      error: error.message 
    });
  }
};

const getProgressChart = async (req, res) => {
  try {
    const userId = req.user.id;
    const { metric = 'weight', days = 30 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const records = await HealthRecord.find({
      userId,
      date: { $gte: startDate },
      [metric]: { $exists: true, $ne: null }
    }).sort({ date: 1 });

    const chartData = records.map(record => ({
      date: record.date.toISOString().split('T')[0],
      value: record[metric]
    }));

    res.json({
      success: true,
      chartData,
      metric
    });
  } catch (error) {
    console.error('Get progress chart error:', error);
    res.status(500).json({ 
      message: 'Error fetching progress chart', 
      error: error.message 
    });
  }
};

module.exports = {
  createHealthRecord,
  getHealthRecords,
  getTodaysRecord,
  updateTodaysRecord,
  addWater,
  updateDailyTask,
  getDashboardStats,
  getProgressChart
};