import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Bell, ChevronRight, Droplets, Dumbbell, Utensils } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/useAuth';
import { healthAPI, dietAPI, exerciseAPI, reminderAPI } from '../../utils/api';
import Card from '../../components/UI/Card';
import Button from '../../components/UI/Button';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import banner from '../../assets/nutrition-banner.jpg';

function Metric({ label, value, context, icon: Icon, color }) {
  return (
    <Card className="dashboard-metric" padding="p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <span className={'metric-icon ' + color}><Icon size={18} strokeWidth={1.8} /></span>
        <dt>{label}</dt>
      </div>
      <dd>{value}<span className="metric-context">{context}</span></dd>
    </Card>
  );
}

function PlanList({ title, plans, href, icon: Icon, describe, failed }) {
  return (
    <div className="min-w-0">
      <Link to={href} className="flex items-center justify-between gap-2 font-semibold text-gray-800 hover:text-green-800">
        <span className="flex items-center gap-2"><Icon size={17} aria-hidden="true" />{title}</span>
        <ChevronRight size={17} aria-hidden="true" />
      </Link>
      {plans.length ? (
        <ul className="mt-3 grid gap-2">
          {plans.map(plan => (
            <li key={plan._id}>
              <Link className="dashboard-plan" to={href + '/' + plan._id}>
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold">{plan.planName || title}</span>
                  <span className="mt-0.5 block text-xs capitalize text-gray-600">{describe(plan)}</span>
                </span>
                <ChevronRight className="shrink-0 text-gray-500" size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-gray-500">{failed ? 'Plans unavailable' : 'No saved plans yet'}</p>}
    </div>
  );
}

const dailyTasks = [
  { id: 'breakfast', label: 'Breakfast', to: '/diet' },
  { id: 'lunch', label: 'Lunch', to: '/diet' },
  { id: 'dinner', label: 'Dinner', to: '/diet' },
  { id: 'workout', label: 'Workout', to: '/exercise' }
];

const dashboardSections = [
  { label: 'health stats', load: () => healthAPI.getDashboardStats() },
  { label: 'reminders', load: () => reminderAPI.getTodaysReminders() },
  { label: 'diet plans', load: () => dietAPI.getPlans({ limit: 3 }) },
  { label: 'exercise plans', load: () => exerciseAPI.getPlans({ limit: 3 }) }
];

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [todaysReminders, setTodaysReminders] = useState([]);
  const [recentPlans, setRecentPlans] = useState({ diet: [], exercise: [] });
  const [loading, setLoading] = useState(true);

  const [failedSections, setFailedSections] = useState([]);
  const [savingWater, setSavingWater] = useState(false);
  const [savingTask, setSavingTask] = useState(false);

  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void Promise.allSettled(dashboardSections.map(section => section.load())).then(results => {
      if (!active) return;

      const [health, reminders, diet, exercise] = results;
      if (health.status === 'fulfilled') setStats(health.value.data.stats);
      if (reminders.status === 'fulfilled') setTodaysReminders(reminders.value.data.reminders);
      setRecentPlans(previous => ({
        diet: diet.status === 'fulfilled' ? diet.value.data.dietPlans : previous.diet,
        exercise: exercise.status === 'fulfilled' ? exercise.value.data.exercisePlans : previous.exercise
      }));
      setFailedSections(dashboardSections.filter((_, index) => results[index].status === 'rejected'));
      setLoading(false);
    });
    return () => { active = false; };
  }, [loadAttempt]);


  const quickUpdateWater = async (amount) => {
    setSavingWater(true);
    try {
      const { data } = await healthAPI.addWater(amount);
      setStats(previous => ({
        ...previous,
        today: { ...previous?.today, waterIntake: data.waterIntake }
      }));
    } catch {
      toast.error('Could not log water. Try again.');
    } finally {
      setSavingWater(false);
    }
  };

  const updateTask = async (task, completed) => {
    setSavingTask(true);
    try {
      const { data } = await healthAPI.updateDailyTask(task, completed);
      setStats(previous => ({
        ...previous,
        today: { ...previous?.today, completedTasks: data.completedTasks }
      }));
    } catch {
      toast.error('Could not update the checklist. Try again.');
    } finally {
      setSavingTask(false);
    }
  };

  const now = new Date();
  const name = user?.name?.trim().split(/\s+/)[0];
  const { today, profile, weekly } = stats || {};
  const water = today?.waterIntake;
  const completed = today?.completedTasks || [];
  const weight = profile?.currentWeight ?? user?.healthProfile?.weight;
  const unavailable = label => failedSections.some(section => section.label === label);
  const display = (value, unit) => value == null ? '—' : value.toLocaleString() + (unit ? ' ' + unit : '');

  if (loading) {
    return <div className="dashboard-frame grid min-h-[65vh] place-items-center" role="status">
      <LoadingSpinner size="lg" text="Loading your dashboard…" />
    </div>;
  }

  return (
    <div className="dashboard-frame">
      <section className="dashboard-hero" style={{ '--hero-image': 'url("' + banner + '")' }}>
        <div>
          <time dateTime={format(now, 'yyyy-MM-dd')}>{format(now, 'EEEE, MMMM d')}</time>
          <h1>{name ? 'Welcome back, ' + name + '.' : 'Your wellness dashboard'}</h1>
          <Link to="/health" className="hero-action">Log health data <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>

      {failedSections.length > 0 && (
        <div role="status" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>Could not load {failedSections.map(section => section.label).join(', ')}.</p>
          <Button size="sm" variant="secondary" onClick={() => {
            setLoading(true);
            setLoadAttempt(attempt => attempt + 1);
          }}>Retry</Button>
        </div>
      )}

      <section className="mt-7" aria-labelledby="metrics-heading">
        <h2 id="metrics-heading" className="section-heading">Today at a glance</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
          <Metric label="Calories eaten" value={display(today?.caloriesConsumed, 'kcal')}
            context={profile?.dailyCalorieTarget ? 'Goal · ' + display(profile.dailyCalorieTarget, 'kcal') : 'Daily intake'}
            icon={Utensils} color="metric-green" />
          <Metric label="Calories burned" value={display(today?.caloriesBurned, 'kcal')}
            context="Exercise logged today" icon={Dumbbell} color="metric-peach" />
          <Metric label="Water intake" value={display(water, 'mL')}
            context="Goal · 2,000 mL" icon={Droplets} color="metric-blue" />
          <Metric label="Current weight" value={display(weight, 'kg')}
            context={profile?.targetWeight ? 'Goal · ' + display(profile.targetWeight, 'kg') : 'Weight goal unavailable'}
            icon={Activity} color="metric-lilac" />
        </dl>
      </section>

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] xl:gap-5">
        <div className="contents lg:grid lg:min-w-0 lg:gap-4 xl:gap-5">
          <Card padding="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-heading">Today's checklist</h2>
              {today && <span className="completion-count">{completed.length} of {dailyTasks.length} complete</span>}
            </div>
            {today ? (
              <ul className="mt-3 divide-y divide-gray-100">
                {dailyTasks.map(task => {
                  const checked = completed.includes(task.id);
                  return (
                    <li key={task.id} className="flex min-h-13 items-center justify-between gap-3 py-2">
                      <label className="group flex min-w-0 cursor-pointer items-center gap-3 text-sm font-semibold">
                        <input type="checkbox" className="dashboard-check" checked={checked} disabled={savingTask}
                          onChange={event => updateTask(task.id, event.target.checked)} />
                        <span className={checked ? 'text-gray-500 line-through' : ''}>{task.label}</span>
                      </label>
                      <Link className="flex items-center gap-1 text-right text-xs font-semibold text-green-800 hover:underline sm:text-sm" to={task.to}>
                        {task.id === 'workout' ? 'Exercise plans' : 'Meal plans'} <ChevronRight size={15} aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-3 text-sm text-gray-600">Your checklist is temporarily unavailable.</p>}
          </Card>

          <Card padding="p-5 sm:p-6" className="order-4 lg:order-none">
            <h2 className="section-heading">Recent plans</h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <PlanList title="Meal plans" plans={recentPlans.diet} href="/diet" icon={Utensils}
                describe={plan => plan.targetCalories ? display(plan.targetCalories, 'kcal/day') : 'Meal plan'}
                failed={unavailable('diet plans')} />
              <PlanList title="Exercise plans" plans={recentPlans.exercise} href="/exercise" icon={Dumbbell}
                describe={plan => [plan.difficulty, plan.duration && plan.duration + ' weeks'].filter(Boolean).join(' · ')}
                failed={unavailable('exercise plans')} />
            </div>
          </Card>
        </div>

        <div className="contents lg:grid lg:min-w-0 lg:gap-4 xl:gap-5">
          <Card padding="p-5 sm:p-6" className="order-1 lg:order-none">
            <div className="flex items-center justify-between gap-3">
              <h2 className="section-heading">Hydration</h2>
              <span className="metric-icon metric-blue"><Droplets size={19} aria-hidden="true" /></span>
            </div>
            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight tabular-nums">{display(water, 'mL')}</span>
              <span className="text-sm text-gray-600">/ 2,000 mL goal</span>
            </div>
            <progress className="hydration-progress mt-3" aria-label="Daily water goal" value={Math.min(water ?? 0, 2000)} max={2000} />
            <div className="mt-4 flex flex-wrap gap-2">
              {[250, 500, 1000].map(amount => (
                <Button key={amount} size="sm" variant="secondary" disabled={savingWater || unavailable('health stats')}
                  onClick={() => quickUpdateWater(amount)}>
                  {amount < 1000 ? '+' + amount + ' mL' : '+1 L'}
                </Button>
              ))}
            </div>
          </Card>

          <Card padding="p-5 sm:p-6" className="order-2 lg:order-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-heading">Today's reminders</h2>
              <Link className="text-sm font-semibold text-green-800 hover:underline" to="/reminders">Manage</Link>
            </div>
            {todaysReminders.length ? (
              <ul className="mt-4 grid gap-2">
                {todaysReminders.slice(0, 4).map(reminder => (
                  <li key={reminder._id} className="dashboard-plan">
                    <Bell size={17} className="shrink-0 text-green-800" aria-hidden="true" />
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold">{reminder.title}</span>
                    <time className="shrink-0 text-xs text-gray-600">{reminder.time} IST</time>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-gray-600">
              {unavailable('reminders') ? 'Reminders unavailable' : 'No reminders scheduled today.'}
            </p>}
          </Card>

          {weekly && (
            <Card padding="p-5 sm:p-6" className="order-3 lg:order-none">
              <h2 className="section-heading">Last 7 days</h2>
              <dl className="mt-3 grid gap-3 text-sm">
                <div className="flex justify-between gap-3"><dt>Meals checked off</dt><dd className="font-semibold tabular-nums">{weekly.mealsCheckedOff}</dd></div>
                <div className="flex justify-between gap-3"><dt>Workouts checked off</dt><dd className="font-semibold tabular-nums">{weekly.workoutsCheckedOff}</dd></div>
                <div className="flex justify-between gap-3"><dt>Days at water goal</dt><dd className="font-semibold tabular-nums">{weekly.waterGoalDays} / 7</dd></div>
              </dl>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
