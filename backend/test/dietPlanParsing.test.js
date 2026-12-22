const { test } = require('node:test');
const assert = require('node:assert/strict');
const geminiAI = require('../utils/geminiAI');

test('the diet parser accepts a full week with complete meal nutrition', () => {
  const meal = { name: 'Oatmeal', calories: 300, protein: 10, carbs: 40, fat: 10 };
  const weeklyPlan = Array.from({ length: 7 }, (_, index) => ({
    day: index + 1, breakfast: meal, lunch: meal, dinner: meal
  }));
  const plan = { weeklyPlan, shoppingList: [] };
  assert.deepEqual(geminiAI.parseAIResponse(JSON.stringify(plan)), plan);
});

test('the diet parser rejects a missing week before any plan can be saved', t => {
  t.mock.method(console, 'error', () => {});
  assert.throws(
    () => geminiAI.parseAIResponse('{"weeklyPlan":[],"shoppingList":[]}'),
    /exactly 7 days/
  );
});
