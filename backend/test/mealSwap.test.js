const { test } = require('node:test');
const assert = require('node:assert/strict');
const DietPlan = require('../models/DietPlan');
const { swapMeals } = require('../controllers/dietController');

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.data = data; return this; }
  };
}

test('swapping two dinners recomputes both days and scopes the update to the owner', async t => {
  const dinner = { name: 'Pasta', calories: 450, protein: 20, carbs: 60, fat: 10 };
  const otherDinner = { name: 'Soup', calories: 250, protein: 10, carbs: 30, fat: 5 };
  const updatedAt = new Date();
  const current = {
    updatedAt,
    __v: 0,
    weeklyPlan: [
      { breakfast: { calories: 350 }, dinner },
      { breakfast: { calories: 400 }, dinner: otherDinner }
    ]
  };
  t.mock.method(DietPlan, 'findOne', () => ({ lean: async () => current }));
  const write = t.mock.method(DietPlan, 'findOneAndUpdate', async () => current);
  const res = response();

  await swapMeals({ user: { id: 'account' }, params: { id: 'plan' }, body: { from: 0, to: 1, meal: 'dinner' } }, res);

  assert.equal(res.statusCode, 200);
  const [filter, update] = write.mock.calls[0].arguments;
  assert.deepEqual(filter, { _id: 'plan', userId: 'account', updatedAt, __v: 0 });
  assert.equal(update.$set['weeklyPlan.0.dinner'].name, 'Soup');
  assert.equal(update.$set['weeklyPlan.1.dinner'].name, 'Pasta');
  assert.equal(update.$set['weeklyPlan.0.totalCalories'], 600);
  assert.equal(update.$set['weeklyPlan.1.totalCalories'], 850);
  assert.equal(Object.hasOwn(update.$set, 'shoppingList'), false);
});

test('a meal swap rejects matching days before accessing the database', async t => {
  const read = t.mock.method(DietPlan, 'findOne', () => { throw new Error('Unexpected query'); });
  const res = response();
  await swapMeals({ body: { from: 0, to: 0, meal: 'breakfast' } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(read.mock.callCount(), 0);
});
