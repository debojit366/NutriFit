import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { dietAPI } from '../../utils/api';
import Button from '../../components/UI/Button';
import Card from '../../components/UI/Card';

const slots = [
  ['breakfast', 'Breakfast'],
  ['midMorningSnack', 'Mid-morning snack'],
  ['lunch', 'Lunch'],
  ['eveningSnack', 'Evening snack'],
  ['dinner', 'Dinner']
];
const nutrients = [
  ['calories', 'Calories (kcal)'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fat', 'Fat (g)']
];

export default function CustomDietPlan() {
  const [dayCount, setDayCount] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    const fields = new FormData(event.currentTarget);
    const weeklyPlan = Array.from({ length: dayCount }, (_, index) => {
      const day = {};
      for (const [slot] of slots) {
        const name = fields.get(`${index}-${slot}`).trim();
        if (!name) continue;
        day[slot] = { name };
        for (const [key] of nutrients) {
          day[slot][key] = Number(fields.get(`${index}-${slot}-${key}`));
        }
      }
      return day;
    });
    const emptyDay = weeklyPlan.findIndex(day => !Object.keys(day).length);
    if (emptyDay !== -1) {
      setError(`Add at least one meal to day ${emptyDay + 1}.`);
      return;
    }
    setSaving(true);
    try {
      const { data } = await dietAPI.createPlan({
        planName: fields.get('planName'),
        description: fields.get('description'),
        weeklyPlan
      });
      navigate(`/diet/${data.dietPlan._id}`, { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || 'Could not save your diet plan. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link to="/diet" className="font-medium text-green-800 hover:underline">Back to Diet Plans</Link>
      <h1 className="mb-5 mt-3 text-3xl font-bold text-gray-900">Create Custom Plan</h1>
      <form onSubmit={save} className="space-y-5">
        <fieldset disabled={saving} className="space-y-5">
          <Card>
            <label className="auth-label" htmlFor="custom-plan-name">Plan name</label>
            <input className="auth-input" id="custom-plan-name" name="planName" required maxLength={100} />
            <label className="auth-label mt-4" htmlFor="custom-plan-description">Description (optional)</label>
            <textarea className="auth-input" id="custom-plan-description" name="description" maxLength={1000} rows={2} />
          </Card>
          <p className="text-sm text-gray-600">Add at least one meal per day. Leave unused meals blank. Blank nutrition values count as zero.</p>
          {Array.from({ length: dayCount }, (_, day) => (
            <Card key={day}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Day {day + 1}</h2>
                {day > 0 && day === dayCount - 1 && (
                  <Button variant="ghost" onClick={() => setDayCount(count => count - 1)}>Remove day</Button>
                )}
              </div>
              <div className="space-y-4">
                {slots.map(([slot, label]) => (
                  <fieldset key={slot} className="rounded-lg border border-gray-200 p-3">
                    <legend className="px-1 text-sm font-semibold">{label}</legend>
                    <input className="auth-input mb-3" name={`${day}-${slot}`} maxLength={120}
                      aria-label={`Day ${day + 1} ${label} name`} placeholder="Meal name" />
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {nutrients.map(([key, title]) => (
                        <label key={key} className="text-sm">
                          {title}
                          <input className="auth-input mt-1" name={`${day}-${slot}-${key}`}
                            type="number" min="0" max="100000" step="any" />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </Card>
          ))}
          {dayCount < 7 && <Button variant="outline" onClick={() => setDayCount(count => count + 1)}>Add day</Button>}
        </fieldset>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <Button type="submit" loading={saving}>Save Diet Plan</Button>
      </form>
    </main>
  );
}
