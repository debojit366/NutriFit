const { test } = require('node:test');
const assert = require('node:assert/strict');
const HealthRecord = require('../models/HealthRecord');
const { getDay, updateDailyRecord } = require('../utils/todaysHealthRecord');

function query(result) {
  return { select() { return this; }, sort() { return this; }, lean: async () => result };
}

test('daily bounds follow the process calendar date', () => {
  const { start, end, key } = getDay(new Date(2026, 11, 23, 15));
  assert.equal(start.getHours(), 0);
  assert.equal(start.getDate(), 23);
  assert.equal(end.getDate(), 24);
  assert.equal(key, start.toISOString());
});

test('water increments adopt an existing daily record without performing a new insert', async t => {
  const increment = { $inc: { waterIntake: 250 } };
  const find = t.mock.method(HealthRecord, 'findOne', filter => query(
    filter.date ? { _id: 'legacy-record' } : null
  ));
  const write = t.mock.method(HealthRecord, 'findOneAndUpdate', async () => ({ waterIntake: 500 }));
  assert.equal((await updateDailyRecord('user', increment)).waterIntake, 500);
  assert.equal(find.mock.callCount(), 2);
  const [filter, update, options] = write.mock.calls[0].arguments;
  assert.deepEqual(filter, { _id: 'legacy-record', userId: 'user' });
  assert.deepEqual(update.$inc, increment.$inc);
  assert.ok(update.$set.dayKey);
  assert.equal(options.upsert, undefined);
});

test('a concurrent insert retries the increment against the canonical daily record', async t => {
  const increment = { $inc: { waterIntake: 250 } };
  t.mock.method(HealthRecord, 'findOne', () => query(null));
  const write = t.mock.method(HealthRecord, 'findOneAndUpdate', async (_filter, _update, options) => {
    if (options.upsert) throw Object.assign(new Error('duplicate'), {
      code: 11000, keyPattern: { userId: 1, dayKey: 1 }
    });
    return { waterIntake: 500 };
  });
  assert.equal((await updateDailyRecord('user', increment)).waterIntake, 500);
  assert.equal(write.mock.callCount(), 2);
  assert.deepEqual(write.mock.calls[1].arguments[0], write.mock.calls[0].arguments[0]);
  assert.deepEqual(write.mock.calls[1].arguments[1], increment);
});
