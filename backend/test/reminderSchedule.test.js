const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculateNextScheduled } = require('../utils/reminderSchedule');

test('daily reminders use India Standard Time regardless of the server timezone', () => {
  const now = new Date('2026-12-23T18:45:00Z');
  const next = calculateNextScheduled('00:30', [], 'daily', now);
  assert.equal(next.toISOString(), '2026-12-23T19:00:00.000Z');
});

test('weekly reminders roll to the following week after the only chosen day passes', () => {
  const now = new Date('2026-12-23T04:30:00Z');
  const next = calculateNextScheduled('09:00', ['wednesday'], 'weekly', now);
  assert.equal(next.toISOString(), '2026-12-30T03:30:00.000Z');
});

test('invalid times and missing weekly days are rejected', () => {
  assert.equal(calculateNextScheduled('24:00', [], 'daily'), null);
  assert.equal(calculateNextScheduled('09:00', [], 'weekly'), null);
});
