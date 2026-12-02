// Picks today's talking point and today's extra credit from the lists in
// js/content.js. Pure functions only (no page access), so they can be unit tested.

import { daysBetween } from './dates.js';

/**
 * The entry for a day: the one dated that day, or, outside the dated days,
 * the list taken in order from the first day of the push and repeated.
 */
export function pickForDay(list, today, firstDay) {
  if (!list.length) return null;
  const dated = list.find((entry) => entry.day === today);
  if (dated) return dated;
  const index = ((daysBetween(firstDay, today) % list.length) + list.length) % list.length;
  return list[index];
}

/** Today's extra credit. A video entry falls back to its stand-in while there is no video page. */
export function bonusForDay(list, today, firstDay, { videoUrl = '' } = {}) {
  const entry = pickForDay(list, today, firstDay);
  if (!entry) return null;
  if (entry.kind === 'video' && !videoUrl) return entry.fallback || null;
  return entry;
}

/** The line under the page heading for the number of days left after today. */
export function statusLine(lines, daysLeft) {
  const sorted = [...lines].sort((a, b) => b.daysLeft - a.daysLeft);
  return (sorted.find((line) => daysLeft >= line.daysLeft) || sorted[sorted.length - 1]).text;
}
