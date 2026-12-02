// The daily calendar reminder: a calendar file for Apple Calendar and Outlook,
// and a link for Google Calendar. Both repeat every day through the last day.
// Pure functions only (no page access), so they can be unit tested.

import { addDays, daysBetween } from './dates.js';

const pad = (n) => String(n).padStart(2, '0');
const stamp = (key, hour, minute) => `${key.replaceAll('-', '')}T${pad(hour)}${pad(minute)}00`;

/**
 * The first day the reminder should ring: today if the chosen time is still
 * ahead, otherwise tomorrow. Returns null when the push is already over.
 */
export function firstReminderDay({ today, lastDay, hour, minute, now = new Date() }) {
  const passed = now.getHours() > hour || (now.getHours() === hour && now.getMinutes() >= minute);
  const first = passed ? addDays(today, 1) : today;
  return daysBetween(first, lastDay) >= 0 ? first : null;
}

function escapeText(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

// Calendar files limit each line to 75 bytes; longer lines continue on the
// next line after a single space.
function fold(line) {
  const encoder = new TextEncoder();
  const out = [];
  let current = '';
  for (const char of line) {
    if (encoder.encode(current + char).length > (out.length ? 74 : 75)) {
      out.push(current);
      current = '';
    }
    current += char;
  }
  out.push(current);
  return out.join('\r\n ');
}

/**
 * A calendar file with one 15-minute event that repeats daily through lastDay.
 * Times carry no time zone, so the reminder rings at that time wherever the
 * advocate is.
 */
export function buildIcs({ firstDay, lastDay, hour, minute, title, description, url, uid = 'asap-social-toolkit' }) {
  const endMinute = minute + 15;
  const end = stamp(firstDay, hour + Math.floor(endMinute / 60), endMinute % 60);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Alzheimer\'s Impact Movement//ASAP Act Daily Action Toolkit//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}-${firstDay}@alzimpact.org`,
    `DTSTAMP:${stamp(firstDay, 0, 0)}Z`,
    `DTSTART:${stamp(firstDay, hour, minute)}`,
    `DTEND:${end}`,
    `RRULE:FREQ=DAILY;UNTIL=${stamp(lastDay, 23, 59)}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(`${description}\n\n${url}`)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** The same reminder as a link that opens Google Calendar with the event filled in. */
export function googleCalendarUrl({ firstDay, lastDay, hour, minute, title, description, url }) {
  const endMinute = minute + 15;
  const end = stamp(firstDay, hour + Math.floor(endMinute / 60), endMinute % 60);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    details: `${description}\n\n${url}`,
    dates: `${stamp(firstDay, hour, minute)}/${end}`,
    recur: `RRULE:FREQ=DAILY;UNTIL=${stamp(lastDay, 23, 59)}`,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
