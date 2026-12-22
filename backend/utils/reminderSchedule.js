const timeZone = 'Asia/Kolkata';
const offsetMs = (5 * 60 + 30) * 60 * 1000;
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function calculateNextScheduled(time, days, frequency = 'daily', now = new Date()) {
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  if (frequency !== 'daily' && !Array.isArray(days)) return null;

  // India Standard Time has a fixed UTC offset.
  const local = new Date(now.getTime() + offsetMs);
  const [hours, minutes] = time.split(':').map(Number);
  local.setUTCHours(hours, minutes, 0, 0);
  for (let day = 0; day <= 7; day += 1) {
    const candidate = new Date(local.getTime() - offsetMs);
    if (candidate > now && (frequency === 'daily' || days.includes(weekdays[local.getUTCDay()]))) {
      return candidate;
    }
    local.setUTCDate(local.getUTCDate() + 1);
  }
  return null;
}

module.exports = { calculateNextScheduled, timeZone };
