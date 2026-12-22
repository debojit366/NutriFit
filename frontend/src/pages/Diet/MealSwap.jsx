import { useState } from 'react';
import toast from 'react-hot-toast';
import Button from '../../components/UI/Button';
import Card from '../../components/UI/Card';
import { dietAPI } from '../../utils/api';

const mealSlots = [
  ['breakfast', 'Breakfast'],
  ['midMorningSnack', 'Morning snack'],
  ['lunch', 'Lunch'],
  ['eveningSnack', 'Evening snack'],
  ['dinner', 'Dinner']
];

export default function MealSwap({ plan, onSwap }) {
  const [from, setFrom] = useState('0');
  const [to, setTo] = useState('1');
  const [meal, setMeal] = useState('dinner');
  const [saving, setSaving] = useState(false);
  const days = plan.weeklyPlan;

  async function swap(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await dietAPI.swapMeals(plan._id, { from: Number(from), to: Number(to), meal });
      onSwap(data.dietPlan);
      toast.success('Meals swapped.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not swap these meals.');
    } finally {
      setSaving(false);
    }
  }

  if (days.length < 2) return null;

  return (
    <Card>
      <h3 className="mb-3 text-lg font-semibold text-gray-900">Swap meals between days</h3>
      <form onSubmit={swap} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">First day
          <select className="rounded border border-gray-300 p-2" value={from} onChange={event => setFrom(event.target.value)}>
            {days.map((day, index) => <option key={day._id || index} value={index}>Day {day.day}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Second day
          <select className="rounded border border-gray-300 p-2" value={to} onChange={event => setTo(event.target.value)}>
            {days.map((day, index) => <option key={day._id || index} value={index}>Day {day.day}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Meal
          <select className="rounded border border-gray-300 p-2" value={meal} onChange={event => setMeal(event.target.value)}>
            {mealSlots.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <Button type="submit" loading={saving}
          disabled={from === to || !days[from]?.[meal] || !days[to]?.[meal]}>
          Swap meals
        </Button>
      </form>
    </Card>
  );
}
