// Days and the countdown. A "day key" is the advocate's own calendar day,
// written YYYY-MM-DD, so the checklist resets at their midnight.
// Pure functions only (no page access), so they can be unit tested.

const pad = (n) => String(n).padStart(2, '0');

/** The local calendar day of a Date, as "2026-12-02". */
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isDayKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** A day key as a Date at local noon, which keeps clock changes from shifting the day. */
export function fromDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(key, amount) {
  const date = fromDayKey(key);
  date.setDate(date.getDate() + amount);
  return dayKey(date);
}

/** Whole days from one day key to another. Negative when "to" is earlier. */
export function daysBetween(from, to) {
  return Math.round((fromDayKey(to) - fromDayKey(from)) / 86400000);
}

/** Every day key from first to last, both included. */
export function dayRange(first, last) {
  const days = [];
  for (let key = first; daysBetween(key, last) >= 0 && days.length < 400; key = addDays(key, 1)) days.push(key);
  return days;
}

/** "Wednesday, December 2" */
export function longDate(key) {
  return fromDayKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/** { weekday: "Wed", day: 2, month: "Dec" } for the row of days. */
export function shortDate(key) {
  const date = fromDayKey(key);
  return {
    weekday: date.toLocaleDateString('en-US', { weekday: 'short' }),
    month: date.toLocaleDateString('en-US', { month: 'short' }),
    day: date.getDate(),
  };
}

/**
 * Time left until the deadline, split for the clock.
 * Once the deadline has passed every part is 0 and done is true.
 */
export function countdown(nowMs, deadlineMs) {
  const totalMs = Math.max(0, deadlineMs - nowMs);
  const totalSeconds = Math.floor(totalMs / 1000);
  return {
    done: totalMs === 0,
    totalMs,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

/** "9 days, 14 hours and 3 minutes", for screen readers and plain text. */
export function countdownWords({ days, hours, minutes }) {
  const part = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts = [];
  if (days) parts.push(part(days, 'day'));
  if (days || hours) parts.push(part(hours, 'hour'));
  parts.push(part(minutes, 'minute'));
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * Where today sits in the push.
 * number: 1 for the first day. total: how many days the push runs.
 * daysLeft: whole days after today, so 0 on the last day.
 * phase: "before", "during" or "after".
 */
export function campaignDay(today, firstDay, lastDay) {
  const total = daysBetween(firstDay, lastDay) + 1;
  const number = daysBetween(firstDay, today) + 1;
  const daysLeft = daysBetween(today, lastDay);
  const phase = daysLeft < 0 ? 'after' : number < 1 ? 'before' : 'during';
  return { number, total, daysLeft, phase };
}
