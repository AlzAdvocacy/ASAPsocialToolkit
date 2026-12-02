// What an advocate has done: today's checklist, the running tally, the streak
// and the badges. Everything is worked out from one saved record of which
// actions were checked off on which day.
// Pure functions only (no page access), so they can be unit tested.

import { addDays, isDayKey } from './dates.js';

export const ACTION_TYPES = ['social', 'call', 'letter', 'share', 'bonus'];

/**
 * "call-rep" and "call-sen1" are both calls. "social" is the first post of a
 * day and "social-2", "social-3" are more posts that day. Every other action
 * is its own type.
 */
export function typeOf(actionId) {
  if (actionId.startsWith('call-')) return 'call';
  if (actionId.startsWith('social-')) return 'social';
  return actionId;
}

export function emptyState() {
  return { v: 1, days: {} };
}

/** Clean up whatever was saved, so a damaged or tampered record cannot break the page. */
export function sanitize(saved) {
  const state = emptyState();
  if (!saved || typeof saved !== 'object' || typeof saved.days !== 'object' || !saved.days) return state;
  for (const [day, record] of Object.entries(saved.days)) {
    if (!isDayKey(day) || !record || typeof record !== 'object') continue;
    const done = {};
    for (const [id, when] of Object.entries(record.done || {})) {
      if (/^[a-z0-9-]{1,40}$/.test(id) && ACTION_TYPES.includes(typeOf(id)) && Number.isFinite(when)) done[id] = when;
    }
    if (Object.keys(done).length) state.days[day] = { done, perfect: record.perfect === true };
  }
  return state;
}

/** The action ids checked off on one day. */
export function doneOn(state, day) {
  return Object.keys(state.days[day]?.done || {});
}

export function isDone(state, day, actionId) {
  return Boolean(state.days[day]?.done?.[actionId]);
}

/**
 * Check an action off (or take the check back) and return the new record.
 * checklist is every action id on that day's list, used to tell when the
 * whole day is complete.
 */
export function setDone(state, day, actionId, done, { now = Date.now(), checklist = [] } = {}) {
  const next = { v: 1, days: { ...state.days } };
  const record = { done: { ...(next.days[day]?.done || {}) }, perfect: false };
  if (done) record.done[actionId] = record.done[actionId] || now;
  else delete record.done[actionId];
  record.perfect = checklist.length > 0 && checklist.every((id) => record.done[id]);
  if (Object.keys(record.done).length) next.days[day] = record;
  else delete next.days[day];
  return next;
}

/**
 * The id to record the next post under: "social" for the first post of the
 * day (the one on the checklist), then "social-2", "social-3" and so on, so
 * every post an advocate shares adds to their tally.
 */
export function nextSocialId(state, day) {
  const done = state.days[day]?.done || {};
  if (!done.social) return 'social';
  let n = 2;
  while (done[`social-${n}`]) n += 1;
  return `social-${n}`;
}

/** How many posts were checked off on one day. */
export function postsOn(state, day) {
  return doneOn(state, day).filter((id) => typeOf(id) === 'social').length;
}

/** Take back every check of one type on one day (used to undo the day's posts). */
export function clearType(state, day, type, options = {}) {
  let next = state;
  for (const id of doneOn(state, day)) {
    if (typeOf(id) === type) next = setDone(next, day, id, false, options);
  }
  return next;
}

/** The running tally: every action ever checked off, in total and by type. */
export function tally(state) {
  const byType = Object.fromEntries(ACTION_TYPES.map((type) => [type, 0]));
  let total = 0;
  for (const record of Object.values(state.days)) {
    for (const id of Object.keys(record.done)) {
      byType[typeOf(id)] += 1;
      total += 1;
    }
  }
  return { total, byType, activeDays: Object.keys(state.days).length };
}

/**
 * Days in a row with at least one action.
 * current: the run that includes today, or that ended yesterday and can still
 *          be kept going today.
 * best:    the longest run ever.
 * doneToday: whether today already counts.
 */
export function streak(state, today) {
  const active = new Set(Object.keys(state.days));
  const doneToday = active.has(today);
  let current = 0;
  for (let day = doneToday ? today : addDays(today, -1); active.has(day); day = addDays(day, -1)) current += 1;

  let best = 0;
  for (const day of active) {
    if (active.has(addDays(day, -1))) continue; // not the start of a run
    let run = 0;
    for (let d = day; active.has(d); d = addDays(d, 1)) run += 1;
    best = Math.max(best, run);
  }
  return { current, best: Math.max(best, current), doneToday };
}

/**
 * Every badge, each marked earned or not. Badges are worked out from the
 * record every time, so they can never fall out of step with the tally.
 */
export function badges(state, today) {
  const { total, byType } = tally(state);
  const { best } = streak(state, today);
  const records = Object.values(state.days);
  const types = (record) => new Set(Object.keys(record.done).map(typeOf));
  const triple = records.some((r) => ['call', 'letter', 'social'].every((t) => types(r).has(t)));
  const perfect = records.some((r) => r.perfect);
  const shareDays = records.filter((r) => types(r).has('share')).length;

  return [
    { id: 'first-step', earned: total >= 1 },
    { id: 'triple-play', earned: triple },
    { id: 'perfect-day', earned: perfect },
    { id: 'streak-3', earned: best >= 3, progress: [Math.min(best, 3), 3] },
    { id: 'streak-5', earned: best >= 5, progress: [Math.min(best, 5), 5] },
    { id: 'streak-7', earned: best >= 7, progress: [Math.min(best, 7), 7] },
    { id: 'posts-5', earned: byType.social >= 5, progress: [Math.min(byType.social, 5), 5] },
    { id: 'calls-10', earned: byType.call >= 10, progress: [Math.min(byType.call, 10), 10] },
    { id: 'recruiter', earned: shareDays >= 3, progress: [Math.min(shareDays, 3), 3] },
    { id: 'total-10', earned: total >= 10, progress: [Math.min(total, 10), 10] },
    { id: 'total-25', earned: total >= 25, progress: [Math.min(total, 25), 25] },
    { id: 'total-50', earned: total >= 50, progress: [Math.min(total, 50), 50] },
  ];
}

/** Badge ids earned in "after" that were not earned in "before". */
export function newBadges(before, after, today) {
  const had = new Set(badges(before, today).filter((b) => b.earned).map((b) => b.id));
  return badges(after, today).filter((b) => b.earned && !had.has(b.id)).map((b) => b.id);
}
