import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Button from '../../components/UI/Button';
import Card from '../../components/UI/Card';
import { healthAPI } from '../../utils/api';

const metrics = [
  { key: 'weight', label: 'Weight', unit: 'kg' },
  { key: 'steps', label: 'Steps', unit: '' },
  { key: 'activeMinutes', label: 'Active minutes', unit: 'min' },
  { key: 'sleepHours', label: 'Sleep', unit: 'h' },
  { key: 'waterIntake', label: 'Water', unit: 'mL' },
  { key: 'caloriesConsumed', label: 'Calories eaten', unit: 'kcal' },
  { key: 'caloriesBurned', label: 'Calories burned', unit: 'kcal' },
  { key: 'energyLevel', label: 'Energy', unit: '/ 10' },
  { key: 'stressLevel', label: 'Stress', unit: '/ 10' }
];

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const formatDay = date => shortDate.format(new Date(date + 'T12:00:00'));

function formatValue(value, unit) {
  return Number.isFinite(value) ? [value.toLocaleString(), unit].filter(Boolean).join(' ') : '—';
}

function downloadHistory(records, days) {
  const heading = ['Date', ...metrics.map(metric => [metric.label, metric.unit].filter(Boolean).join(' '))];
  const rows = records.map(record => [
    record.logDate,
    ...metrics.map(({ key }) => Number.isFinite(record[key]) ? record[key] : '')
  ]);
  const csv = [heading, ...rows].map(row => row.join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nutrifit-health-' + days + '-days.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function HealthHistory({ refreshKey }) {
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState('weight');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    healthAPI.getRecords({ days, limit: days }).then(({ data }) => {
      if (!active) return;
      const entries = new Map();
      for (const record of data.healthRecords) {
        if (!entries.has(record.logDate) || record.dayKey) entries.set(record.logDate, record);
      }
      setResult({ days, attempt, refreshKey, records: [...entries.values()] });
    }).catch(() => {
      if (active) setResult({ days, attempt, refreshKey, failed: true });
    });
    return () => { active = false; };
  }, [days, attempt, refreshKey]);

  const current = result?.days === days && result.attempt === attempt && result.refreshKey === refreshKey
    ? result : null;
  const records = current?.records || [];
  const selection = metrics.find(item => item.key === metric);
  const points = [...records].reverse().filter(record => Number.isFinite(record[metric]));
  const values = points.map(record => record[metric]);
  const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const roundedAverage = average === null ? null : Math.round(average * 10) / 10;

  return (
    <Card padding="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="section-heading">Progress and history</h2>
        <Button size="sm" variant="secondary" disabled={!records.length} onClick={() => downloadHistory(records, days)}>
          <Download size={16} className="mr-2" aria-hidden="true" /> Export metrics CSV
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <label className="grid gap-1">
          Metric
          <select value={metric} onChange={event => setMetric(event.target.value)}
            className="rounded-lg border border-gray-300 bg-white p-2">
            {metrics.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1">
          Date range
          <select value={days} onChange={event => setDays(Number(event.target.value))}
            className="rounded-lg border border-gray-300 bg-white p-2">
            {[7, 30, 90].map(range => <option key={range} value={range}>Last {range} days</option>)}
          </select>
        </label>
      </div>

      {!current ? (
        <p className="mt-5 text-sm text-gray-600" role="status">Loading health history…</p>
      ) : current.failed ? (
        <div className="mt-5 flex flex-wrap items-center gap-3" role="status">
          <p className="text-sm text-gray-600">Could not load health history.</p>
          <Button size="sm" variant="secondary" onClick={() => setAttempt(value => value + 1)}>Retry</Button>
        </div>
      ) : (
        <>
          {points.length ? (
            <>
              <dl className="my-4 grid grid-cols-2 rounded-xl bg-gray-50 p-3 text-sm">
                <div><dt className="text-gray-600">Latest reading</dt><dd className="font-semibold">{formatValue(values.at(-1), selection.unit)}</dd></div>
                <div><dt className="text-gray-600">Logged average</dt><dd className="font-semibold">{formatValue(roundedAverage, selection.unit)}</dd></div>
              </dl>
              <div className="h-52 min-w-0" aria-label={selection.label + ' trend'}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={points} margin={{ top: 8, right: 14, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e2e7dc" />
                    <XAxis dataKey="logDate" tickFormatter={formatDay} minTickGap={18} fontSize={11} />
                    <YAxis width={42} fontSize={11} />
                    <Tooltip labelFormatter={formatDay} formatter={value => [formatValue(value, selection.unit), selection.label]} />
                    <Line type="monotone" dataKey={metric} stroke="#20523a" strokeWidth={2}
                      dot={points.length <= 14} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : <p className="mt-5 text-sm text-gray-600">No {selection.label.toLowerCase()} readings in this range.</p>}

          {records.length > 0 && (
            <details className="mt-5 border-t border-gray-200 pt-4">
              <summary className="text-sm font-semibold">Daily records ({records.length})</summary>
              <ul className="mt-3 divide-y divide-gray-100">
                {records.map(record => (
                  <li key={record.logDate} className="py-2.5 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <time className="font-medium" dateTime={record.logDate}>{formatDay(record.logDate)}</time>
                      <span className="text-gray-700">{formatValue(record[metric], selection.unit)}</span>
                    </div>
                    {record.mood && <p className="mt-1 capitalize text-gray-600">Mood · {record.mood}</p>}
                    {record.notes && <p className="mt-1 break-words text-gray-700">{record.notes}</p>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </Card>
  );
}