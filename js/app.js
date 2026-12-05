// The page: the countdown, the post gallery with its ZIP code lookup and
// step-by-step directions, the rest of today's checklist, the running tally
// and the celebrations.
//
// The words live in content.js, the settings in config.js, the posts in
// data/posts.json, and the rules in js/lib/.

import { CONFIG } from './config.js';
import { CONTENT } from './content.js';
import { icon, platformIcon, BADGE_ICONS } from './lib/icons.js';
import { readJson, writeJson } from './lib/store.js';
import {
  dayKey, isDayKey, addDays, dayRange, longDate, shortDate, countdown, countdownWords, campaignDay,
} from './lib/dates.js';
import {
  sanitize, emptyState, setDone, isDone, doneOn, tally, streak, badges, newBadges, typeOf, ACTION_TYPES,
  nextSocialId, postsOn, clearType,
} from './lib/progress.js';
import { callSlots, fillTemplate } from './lib/checklist.js';
import { bonusForDay, statusLine } from './lib/daily.js';
import { firstReminderDay, buildIcs, googleCalendarUrl } from './lib/ics.js';
import { drawImpactCard, canvasToBlob } from './lib/sharecard.js';
import { parseDistricts, delegationFor, districtLabel, targetMembers, fullTitle } from './lib/members.js';
import {
  renderPost, xLength, X_LIMIT, blueskyLength, BLUESKY_LIMIT, QUOTE_ROOM, quoteFor, quoteAuthor, platformsFor, copyTextFor,
} from './lib/posttext.js';
import {
  indexCampaign, qualifies, isRestricted, tailorPost, usesLeader, committeeLeaderFor, usesHouseLeader, houseLeaderFor,
  senateAsksFor, senateWording, senatePostFor, applyRedirects, arrangePosts,
} from './lib/audience.js';
import { PLATFORMS, PLATFORM_ORDER, shareUrl, buildSteps } from './lib/platforms.js';
import {
  galleryOrder, stepIndex, keepPlace, thumbFor, sharedPostIds, sharedPlatformsFor, cleanShareLog,
} from './lib/gallery.js';

const RECORD_KEY = 'asapToolkit.record';
const PREFS_KEY = 'asapToolkit.prefs';
const SHARES_KEY = 'asapToolkit.shares';
const ME_KEY = 'asapToolkit.me';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');

const ua = navigator.userAgent || '';
const IS_PHONE = /Android|iPhone|iPod/i.test(ua) || (/iPad|Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
const IS_APPLE = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || ua);
const PASTE_KEYS = IS_APPLE ? ['Command (⌘)', 'V'] : ['Ctrl', 'V'];
const CAN_COPY_IMAGE = Boolean(window.isSecureContext && navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);

// ------------------------------------------------------------------ state

const params = new URLSearchParams(location.search);
// ?preview=2026-12-08 shows that day's checklist without saving anything,
// so staff can check a day's extra credit ahead of time.
const preview = isDayKey(params.get('preview')) ? params.get('preview') : null;

// Whether the offer to post to a Senate Finance senator is switched on for
// this visit: for everyone, or only on a staff preview link (?senate=preview).
const SENATE_OFFER_ON = CONFIG.senateOffer === 'on' || (CONFIG.senateOffer === 'preview' && params.get('senate') === 'preview');

let record = preview ? emptyState() : sanitize(readJson(RECORD_KEY, null));
let prefs = cleanPrefs(preview ? {} : readJson(PREFS_KEY, {}));
// Which posts this advocate has shared, where and on which day:
// { "post-id:platform": "2026-12-02" }
let shares = preview ? {} : cleanShareLog(readJson(SHARES_KEY, {}));
let today = preview || dayKey();
let over = false;

const ui = {
  open: new Set(),
  shareTab: 'text',
  showReminder: false, // true when the advocate asks for the reminder panel back
  freshBadges: new Set(), // badges earned by the latest check-off, so they can arrive with a flourish
};
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const deadlineMs = new Date(CONFIG.deadline).getTime();

// Everything the post gallery needs.
const social = {
  status: 'loading', // 'loading', 'ready' or 'failed'
  posts: [],
  campaign: null, // who qualifies for the posts that are limited to some advocates
  data: null, // members of Congress by state
  delegation: null, // the advocate's own members, once a ZIP code is entered
  zip: { status: 'empty', value: '', options: [], error: '', offerManual: false },
  rank: new Map(), // a random number per post, set once per visit, that decides the order
  spot: Math.random(), // set once per visit: where among the first posts the featured one lands
  sharedAtLoad: sharedPostIds(shares), // posts shared before this visit go to the back
  order: [], // the posts this advocate sees, in gallery order
  index: 0, // the post on show
  auto: { on: CONFIG.galleryAutoplaySeconds > 0 && !reducedMotion.matches, elapsed: 0 },
  modal: null, // the pop-up with the directions, while it is open
};

function cleanPrefs(saved) {
  const p = saved && typeof saved === 'object' ? saved : {};
  return {
    // True for advocates in D.C. or a U.S. territory, who have 1 office to call.
    oneCall: p.oneCall === true,
    remindAt: /^\d{2}:\d{2}$/.test(p.remindAt) ? p.remindAt : '',
    // True once the advocate has added the daily reminder to a calendar.
    // The reminder panel then stays out of the way.
    reminderSet: p.reminderSet === true,
  };
}

function saveRecord() {
  if (!preview) writeJson(RECORD_KEY, record);
}
function savePrefs() {
  if (!preview) writeJson(PREFS_KEY, prefs);
}
function saveShares() {
  if (!preview) writeJson(SHARES_KEY, shares);
}
function saveMe(value) {
  if (preview) return;
  if (value) writeJson(ME_KEY, value);
  else try { localStorage.removeItem(ME_KEY); } catch { /* nothing was saved */ }
}

const shareLink = () => CONFIG.shareUrl || `${location.origin}${location.pathname}`;
const day = () => campaignDay(today, CONFIG.firstDay, CONFIG.lastDay);
const bonus = () => bonusForDay(CONTENT.bonus, today, CONFIG.firstDay, { videoUrl: CONFIG.videoUrl });
/** The sentence that counts down to the deadline in the messages advocates send. It changes every day. */
const daysLeftLine = () => (over ? '' : CONTENT.shareMessages.daysLeft(day().daysLeft));

// ------------------------------------------------------- today's checklist

/** The calls to check off: the advocate's own members once a ZIP code is entered. */
const slots = () => callSlots(prefs.oneCall, social.delegation, fullTitle);

/** The actions on today's list, each with the ids that get checked off. Posting is always first. */
function actionList() {
  const list = [{ key: 'social', ids: ['social'] }];
  if (CONFIG.callUrl) list.push({ key: 'call', ids: slots().map((slot) => slot.id) });
  if (CONFIG.letterUrl) list.push({ key: 'letter', ids: ['letter'] });
  list.push({ key: 'share', ids: ['share'] });
  if (bonus()) list.push({ key: 'bonus', ids: ['bonus'] });
  return list;
}
const checklistIds = () => actionList().flatMap((action) => action.ids);
const doneCount = (ids) => ids.filter((id) => isDone(record, today, id)).length;
const nextToDo = () => actionList().find(({ ids }) => doneCount(ids) < ids.length);

function actionTitle(key) {
  return key === 'bonus' ? bonus().title : CONTENT.actions[key].title;
}
function actionTime(key) {
  return key === 'bonus' ? bonus().time : CONTENT.actions[key].time;
}

/** Re-judge "everything done today" after the list itself changes (a new ZIP code, or 1 call instead of 3). */
function rejudgeToday() {
  if (!record.days[today]) return;
  const ids = checklistIds();
  record = { v: 1, days: { ...record.days, [today]: { ...record.days[today], perfect: ids.every((id) => isDone(record, today, id)) } } };
  saveRecord();
}

// ------------------------------------------------------------- rendering

function renderStatic() {
  $('#hero-project').textContent = CONTENT.heading.project;
  $('#hero-title').textContent = CONTENT.heading.title;
  $('#hero-context').textContent = CONTENT.heading.context;
  $('#clock-label').textContent = CONTENT.countdownLabel;
  $('#clock-note').textContent = CONTENT.countdownNote;
  $('#today-title').textContent = CONTENT.checklist.title;
  $('#more-title').textContent = CONTENT.checklist.moreTitle;
  $('#more-hint').textContent = CONTENT.checklist.moreHint;
  $('#today-resets').textContent = CONTENT.checklist.resets;
  renderFooter();
}

function renderFooter() {
  const generated = social.data && social.data.generated;
  const date = generated
    ? new Date(`${generated}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '';
  $('#footer-text').innerHTML = [CONTENT.footer.privacy, CONTENT.footer.accounts(date), CONTENT.footer.help]
    .map((line) => `<p>${esc(line)}</p>`).join('');
}

function renderHero() {
  const { number, total, daysLeft, phase } = day();
  $('#day-label').textContent = phase === 'during' ? `Day ${number} of ${total}` : '';
  $('#hero-status').textContent = over ? '' : statusLine(CONTENT.statusLines, daysLeft);
  $('#today-date').textContent = preview ? `Preview of ${longDate(today)}. Nothing you check here is saved.` : longDate(today);
  $('#today-date').classList.toggle('is-preview', Boolean(preview));

  const clock = $('#clock');
  clock.classList.toggle('is-over', over);
  if (over) {
    clock.innerHTML = `<p class="clock__thanks-title">${esc(CONTENT.afterDeadline.title)}</p><p class="clock__thanks">${esc(CONTENT.afterDeadline.text)}</p>`;
  }
  $('#today').hidden = over;
  $('#more').hidden = over;
  $('#layout').classList.toggle('is-over', over);
}

function renderClock() {
  if (over) return;
  const parts = countdown(Date.now(), deadlineMs);
  const show = { days: String(parts.days), hours: pad2(parts.hours), minutes: pad2(parts.minutes), seconds: pad2(parts.seconds) };
  for (const [unit, value] of Object.entries(show)) {
    const el = $(`[data-clock="${unit}"]`);
    if (el && el.textContent !== value) el.textContent = value;
    const label = $(`[data-unit="${unit}"]`);
    const word = Number(value) === 1 ? unit.slice(0, -1) : unit;
    if (label && label.textContent !== word) label.textContent = word;
  }
  const words = `${countdownWords(parts)} left.`;
  if ($('#clock-words').textContent !== words) $('#clock-words').textContent = words;
}

function renderMeter() {
  const ids = checklistIds();
  const done = doneCount(ids);
  const total = ids.length;
  const r = 26;
  const c = 2 * Math.PI * r;
  const message = done === 0 ? CONTENT.checklist.start
    : done >= total ? CONTENT.checklist.allDone
      : `${done} down, ${total - done} to go today.`;
  $('#meter').innerHTML = `
    <svg class="meter__ring${done >= total ? ' is-full' : ''}" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <circle cx="32" cy="32" r="${r}" class="meter__track"/>
      <circle cx="32" cy="32" r="${r}" class="meter__fill" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - done / Math.max(total, 1))).toFixed(2)}" transform="rotate(-90 32 32)"/>
      <text x="32" y="38" text-anchor="middle" class="meter__text">${done}/${total}</text>
    </svg>
    <p class="meter__words"><strong>${done} of ${total} done today</strong><span>${esc(message)}</span></p>`;
}

function renderNudge() {
  const run = streak(record, today);
  const { total } = tally(record);
  // On a phone the tally sits far down the page, so a short version rides
  // along at the top and links to the full one.
  const bar = total > 0
    ? `<a class="tallybar" href="#impact"><span><strong>${total.toLocaleString('en-US')}</strong> ${esc(CONTENT.impact.totalLabel(total))} so far</span>${run.current > 1 ? `<span class="tallybar__streak">${icon('flame', 18)}${run.current}-day streak</span>` : ''}</a>`
    : '';
  let nudge = '';
  if (!run.doneToday && run.current >= 1) {
    const yesterday = doneOn(record, addDays(today, -1)).length;
    nudge = `<p class="nudge">${icon('flame', 22)}<span>${esc(CONTENT.impact.yesterday(yesterday))} ${esc(CONTENT.impact.streakKeep(run.current))}</span></p>`;
  }
  $('#nudge').innerHTML = bar + nudge;
}

function doneControl(id, label) {
  if (isDone(record, today, id)) {
    return `<div class="donebar"><span class="donebar__ok">${icon('check', 20)}Done today</span><button type="button" class="alz-btn alz-btn--ghost alz-btn--sm" data-undo="${id}" data-fid="done-${id}">Undo</button></div>`;
  }
  return `<button type="button" class="alz-btn alz-btn--donate alz-btn--lg done-btn" data-done="${id}" data-fid="done-${id}">${icon('check', 20)}<span>${esc(label)}</span></button>`;
}

const stepsList = (steps) => `<ol class="steps">${steps.map((step) => `<li>${esc(step)}</li>`).join('')}</ol>`;
const linkButton = (href, label, style = 'primary') =>
  `<a class="alz-btn alz-btn--${style} alz-btn--lg" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}${icon('external', 18)}</a>`;

// ------------------------------------------------- the post action: heading

function renderSocialHead() {
  const words = CONTENT.actions.social;
  const posts = postsOn(record, today);
  $('#action-social').classList.toggle('is-done', posts > 0);
  $('#social-head').innerHTML = `
    <div class="social__top">
      <span class="action__icon">${icon(posts ? 'check' : 'social', 26)}</span>
      <div class="action__titles">
        <span class="action__tag">${esc(words.tag)}</span>
        <h3 class="social__title" id="social-title">${esc(words.title)}</h3>
        <span class="action__meta">${esc(words.time)}</span>
      </div>
    </div>
    <p class="action__why">${esc(words.why)}</p>`;
}

/** The button that opens the action report form, where an advocate logs a post they shared. */
function reportButton(style = 'secondary', size = 'sm') {
  if (!CONFIG.reportUrl) return '';
  return `<a class="alz-btn alz-btn--${style} alz-btn--${size}" href="${esc(CONFIG.reportUrl)}" target="_blank" rel="noopener" data-report>${icon('external', size === 'sm' ? 16 : 18)}<span>${esc(CONTENT.actions.social.report)}</span></a>`;
}

function renderSocialFoot() {
  const words = CONTENT.actions.social;
  const posts = postsOn(record, today);
  // The report button shows once the advocate has a post to report, today's or an earlier day's.
  const report = CONFIG.reportUrl && tally(record).byType.social > 0
    ? `<div class="social__report">${reportButton(posts ? 'primary' : 'secondary')}<p class="social__more">${esc(words.reportHint)}</p></div>`
    : '';
  $('#social-foot').innerHTML = (posts
    ? `<div class="donebar"><span class="donebar__ok">${icon('check', 20)}${esc(posts > 1 ? words.doneMany(posts) : words.doneOne)}</span><button type="button" class="alz-btn alz-btn--ghost alz-btn--sm" data-undo-social data-fid="done-social">Undo</button></div>
       ${report}
       <p class="social__more">${esc(words.another)}</p>`
    : `<p class="social__more">${esc(words.doneHint)}</p>
       <button type="button" class="alz-btn alz-btn--secondary alz-btn--sm" data-done="social" data-fid="done-social">${icon('check', 18)}<span>${esc(words.done)}</span></button>
       ${report}`);
}

// -------------------------------------------------------------- ZIP lookup

const shardCache = new Map();
function getShard(digit) {
  if (!shardCache.has(digit)) {
    const load = fetch(`data/zips/${digit}.json`).then((res) => {
      if (!res.ok) throw new Error('ZIP list unavailable');
      return res.json();
    });
    load.catch(() => shardCache.delete(digit));
    shardCache.set(digit, load);
  }
  return shardCache.get(digit);
}

function initials(member) {
  return ((member.name.trim()[0] || '') + (member.last.trim()[0] || '')).toUpperCase();
}

function memberRow(member, place) {
  return `<li class="member">
    <span class="alz-avatar alz-avatar--md" aria-hidden="true">${esc(initials(member))}</span>
    <span class="member__text"><strong>${esc(fullTitle(member))}</strong><span>${esc(place)}</span></span>
  </li>`;
}

/**
 * Who the posts tag: "house", "senate" or "all". The wording and the list of
 * members shown follow this, so a set of posts that only tags House members
 * talks about "your representative" and does not list senators.
 */
function taggedKind() {
  const kinds = new Set(social.posts.map((p) => p.targets || 'all'));
  if (kinds.size === 1 && kinds.has('house')) return 'house';
  if (kinds.size === 1 && kinds.has('senate')) return 'senate';
  return 'all';
}
const whoLabel = () => CONTENT.zip.who[taggedKind()];

/** The advocate's members that at least one post tags. */
function taggedMembers() {
  if (!social.delegation) return [];
  const seen = new Map();
  const kinds = social.posts.length ? social.posts.map((p) => p.targets || 'all') : ['all'];
  for (const kind of new Set(kinds)) {
    for (const m of targetMembers(social.delegation, kind)) seen.set(m.id, m);
  }
  const d = social.delegation;
  // Keep the usual order: senators first, then the representative.
  return [...d.senators, ...(d.rep ? [d.rep] : [])].filter((m) => seen.has(m.id));
}

function zipWidgetHtml(prefix, { heading = 'h4', inModal = false } = {}) {
  const z = social.zip;
  const H = heading;
  const kind = taggedKind();
  const words = CONTENT.zip;

  if (z.status === 'found' && social.delegation && !inModal) {
    const d = social.delegation;
    const senators = new Set(d.senators.map((m) => m.id));
    const rows = taggedMembers().map((m) =>
      memberRow(m, senators.has(m.id) ? `U.S. Senate, ${d.stateName}` : `U.S. House, ${districtLabel(social.data, d.state, d.district)}`));
    const title = d.standIn ? words.whoTitle.standIn
      : kind === 'house' && d.rep ? words.whoTitle.house : kind === 'senate' && d.senators.length ? words.whoTitle.senate : words.whoTitle.all;
    return `
      <${H} class="zip__title">${esc(title)}</${H}>
      <ul class="members">${rows.join('')}</ul>
      ${d.vacant ? `<p class="alz-hint">The U.S. House seat for ${esc(districtLabel(social.data, d.state, d.district))} is vacant right now, so posts will tag your senators.</p>` : ''}
      ${!d.senators.length && kind !== 'house' ? `<p class="alz-hint">${esc(d.stateName)} is represented in the U.S. House and does not have senators.</p>` : ''}
      <div class="zip__found">
        <p class="zip__ok">${icon('check', 18)}<span>${esc(words.tagged)}</span></p>
        <button type="button" class="alz-btn alz-btn--ghost alz-btn--sm" data-zip-reset>${esc(words.change)}</button>
      </div>`;
  }

  if (z.status === 'choose') {
    const options = z.options.map((o) => {
      const rep = social.data.states[o.state].rep[o.district];
      const standIn = social.data.standIns && social.data.standIns[`${o.state}${o.district}`];
      return `<button type="button" class="zip__option" data-zip-option="${esc(o.state)}:${esc(o.district)}">
        <strong>${standIn ? esc(fullTitle(standIn)) : rep ? esc(fullTitle(rep)) : 'Seat currently vacant'}</strong>
        <span>${esc(districtLabel(social.data, o.state, o.district))}</span>
      </button>`;
    });
    return `
      <${H} class="zip__title">${esc(words.chooseTitle)}</${H}>
      <p class="zip__intro">${z.value ? `ZIP code ${esc(z.value)} covers more than 1 congressional district.` : 'Choose your U.S. representative.'} Pick yours and you are all set.</p>
      <div class="zip__options">${options.join('')}</div>
      <p class="alz-hint">Not sure? <a href="${esc(CONFIG.findYourRepUrl)}" target="_blank" rel="noopener noreferrer">Look it up on house.gov</a> (opens in a new tab), then come back and choose.</p>
      <button type="button" class="alz-btn alz-btn--ghost alz-btn--sm" data-zip-reset>Use a Different ZIP Code</button>`;
  }

  if (z.status === 'manual') {
    const states = Object.entries(social.data.states)
      .filter(([, s]) => Object.keys(s.rep).length || s.sen.length)
      .sort((a, b) => a[1].name.localeCompare(b[1].name))
      .map(([abbr, s]) => `<option value="${esc(abbr)}">${esc(s.name)}</option>`);
    return `
      <${H} class="zip__title">${esc(words.chooseState)}</${H}>
      <div class="alz-field">
        <label class="alz-label" for="${prefix}-state">State or territory</label>
        <select class="alz-select" id="${prefix}-state" data-zip-state>
          <option value="">Select one</option>${states.join('')}
        </select>
      </div>
      <button type="button" class="alz-btn alz-btn--ghost alz-btn--sm" data-zip-reset>Enter a ZIP Code Instead</button>`;
  }

  return `
    <${H} class="zip__title">${esc(inModal ? words.startInPost(whoLabel()) : words.start)}</${H}>
    ${inModal ? `<p class="zip__intro">${esc(words.introInPost(whoLabel()))}</p>` : ''}
    <form class="zip__form" data-zip-form novalidate>
      <div class="alz-field">
        <label class="alz-label" for="${prefix}-zip">${esc(words.label)}</label>
        <div class="zip__row">
          <input class="alz-input zip__input" id="${prefix}-zip" name="zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5" placeholder="5 digits" value="${esc(z.value || '')}" aria-describedby="${prefix}-zip-hint${z.error ? ` ${prefix}-zip-error` : ''}" ${z.error ? 'aria-invalid="true"' : ''}>
          <button class="alz-btn alz-btn--primary alz-btn--md" type="submit">${esc(words.find)}</button>
        </div>
        <span class="alz-hint" id="${prefix}-zip-hint">${esc(words.hint(whoLabel()))}</span>
        ${z.error ? `<span class="alz-error-text" id="${prefix}-zip-error">${esc(z.error)}</span>` : ''}
      </div>
    </form>
    ${z.offerManual ? `<button type="button" class="alz-btn alz-btn--secondary alz-btn--sm" data-zip-manual>${esc(words.manual)}</button>` : ''}`;
}

function renderZip({ focus } = {}) {
  const box = $('#zip-box');
  box.hidden = social.status !== 'ready';
  box.classList.toggle('is-found', social.zip.status === 'found');
  box.innerHTML = social.status === 'ready' ? zipWidgetHtml('card') : '';
  const modalSlot = $('[data-zip-slot]');
  if (modalSlot) modalSlot.innerHTML = zipWidgetHtml('modal', { heading: 'h3', inModal: true });
  if (focus) {
    const scope = focus === 'modal' ? modalSlot : box;
    const target = scope && scope.querySelector('input, select, .zip__option');
    if (target) {
      target.focus({ preventScroll: focus !== 'modal' });
      if (target.setSelectionRange) target.setSelectionRange(target.value.length, target.value.length);
    }
  }
}

const widgetOf = (el) => (el.closest('[data-zip-slot]') ? 'modal' : 'card');

/** Everything that changes when the advocate's members become known, or unknown again. */
function delegationChanged() {
  if (social.modal) social.modal.senate = null;
  renderZip();
  rebuildGallery();
  // The calls on the list are named for the advocate's own members.
  rejudgeToday();
  refresh(renderMeter, renderActions, renderImpact);
}

function setDelegation(stateAbbr, district, zip) {
  const delegation = delegationFor(social.data, stateAbbr, district);
  if (!delegation) return false;
  social.delegation = delegation;
  social.zip = { status: 'found', value: zip || '', options: [], error: '' };
  saveMe({ zip: zip || '', state: stateAbbr, district: String(district) });
  delegationChanged();
  if (social.modal && !qualifies(social.modal.post, currentRep(), social.campaign)) {
    // The open post turned out not to fit this advocate's representative.
    closeDialog($('#post-modal'));
    toast(CONTENT.gallery.notForYou);
  } else if (social.modal) renderModal({ focusHow: true });
  return true;
}

async function lookupZip(zip, source) {
  social.zip = { ...social.zip, status: 'loading', value: zip, error: '' };
  let shard;
  try {
    shard = await getShard(zip[0]);
  } catch {
    social.zip = { status: 'empty', value: zip, options: [], error: 'We could not load the ZIP code list. Check your connection and try again.' };
    renderZip({ focus: source });
    return;
  }
  if (social.zip.value !== zip || social.zip.status !== 'loading') return; // a newer entry replaced this one
  const districts = parseDistricts(shard[zip]).filter((d) => social.data.states[d.state]);

  if (!districts.length) {
    social.zip = {
      status: 'empty', value: zip, options: [], offerManual: true,
      error: `We could not match ZIP code ${zip}. Check the number, or choose your state instead.`,
    };
    renderZip({ focus: source });
  } else if (districts.length === 1) {
    setDelegation(districts[0].state, districts[0].district, zip);
  } else {
    social.zip = { status: 'choose', value: zip, options: districts, error: '' };
    renderZip({ focus: source });
  }
}

function resetZip(source) {
  social.delegation = null;
  social.zip = { status: 'empty', value: '', options: [], error: '' };
  saveMe(null);
  delegationChanged();
  renderZip({ focus: source });
  if (social.modal) renderModal();
}

// ---------------------------------------------------------------- the posts

/** The advocate's House member, or null before a ZIP code is entered or when the seat is vacant. */
const currentRep = () => (social.delegation && social.delegation.rep) || null;
const membersForPost = (post) => targetMembers(social.delegation, post.targets);
/** The committee Chair or Ranking Member a committee post also tags, or null. */
const leaderFor = (post) => (usesLeader(post) ? committeeLeaderFor(currentRep(), social.campaign, social.data) : null);
/** The post worded for this advocate's representative. */
const tailored = (post) => tailorPost(post, currentRep(), social.campaign);
/**
 * The House leader the post asks this representative to urge: the Speaker,
 * the Minority Leader, or their committee's Chair or Ranking Member, or null
 * when the post names nobody.
 */
const houseLeaderOf = (post) => (usesHouseLeader(tailored(post)) ? houseLeaderFor(currentRep(), social.campaign, social.data) : null);

/** The finished post for one platform: worded for this representative, with every tag filled in. */
function rendered(post, platform) {
  return renderPost(tailored(post), membersForPost(post), platform, { leader: leaderFor(post), houseLeader: houseLeaderOf(post) });
}

function segmentsHtml(segments) {
  return segments.map((s) => {
    if (s.placeholder) return `<mark class="tag tag--placeholder">${esc(s.text)}</mark>`;
    if (s.member) return `<mark class="tag${s.live ? ' tag--live' : ''}">${esc(s.text)}</mark>`;
    return esc(s.text);
  }).join('');
}

function imageSize(post) {
  return { width: Number(post.imageWidth) || 1080, height: Number(post.imageHeight) || 1080 };
}

/** "A", "A and B", "A, B and C" */
const joinAnd = (parts) => (parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

const platformNames = (keys) => {
  const names = PLATFORM_ORDER.filter((k) => keys.includes(k)).map((k) => PLATFORMS[k].name);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} + ${names[names.length - 1]}`;
};

// ------------------------------------------------------------- the gallery

/** The posts this advocate sees, in gallery order. */
function visiblePosts() {
  const fit = social.posts.filter((p) => qualifies(p, currentRep(), social.campaign));
  const arranged = arrangePosts(fit, social.rank, {
    featuredCategory: CONFIG.featuredCategory,
    slots: CONFIG.featuredSlots || 3,
    spot: social.spot,
  });
  return galleryOrder(arranged, social.sharedAtLoad);
}

/**
 * Work out the gallery again after the advocate's members change. Posts
 * written for their representative (committee asks, thank-yous) join the
 * list, and the gallery turns to the first of them. Otherwise it stays put.
 */
function rebuildGallery() {
  const before = new Set(social.order.map((p) => p.id));
  const current = social.order[social.index];
  social.order = visiblePosts();
  const firstNew = before.size ? social.order.findIndex((p) => !before.has(p.id)) : -1;
  social.index = firstNew !== -1 ? firstNew : keepPlace(social.order, current && current.id);
  social.auto.elapsed = 0;
  renderGallery();
}

function renderGallery() {
  const words = CONTENT.gallery;
  const el = $('#gallery');
  if (social.status !== 'ready' || !social.order.length) {
    const message = social.status === 'loading' ? words.loading : social.status === 'failed' ? words.failed : words.empty;
    el.innerHTML = `<p class="gallery__status" role="status">${esc(message)}</p>`;
    return;
  }
  const many = social.order.length > 1;
  const canPlay = CONFIG.galleryAutoplaySeconds > 0 && !reducedMotion.matches && many;
  el.innerHTML = `
    <div class="gallery__bar">
      <h4 class="gallery__title" id="gallery-title">${esc(words.title)}</h4>
      ${many ? `<div class="gallery__controls">
        ${canPlay ? '<button type="button" class="gallery__auto" data-gallery-auto data-fid="gallery-auto"></button>' : ''}
        <button type="button" class="gallery__nav" data-gallery-step="-1" data-fid="gallery-prev" aria-label="${esc(words.previous)}">${icon('left', 22)}</button>
        <span class="gallery__count" id="gallery-count"></span>
        <button type="button" class="gallery__nav" data-gallery-step="1" data-fid="gallery-next" aria-label="${esc(words.next)}">${icon('right', 22)}</button>
      </div>` : ''}
    </div>
    <div class="gallery__stage" id="gallery-stage" role="group" aria-roledescription="carousel" aria-label="${esc(words.label)}"></div>
    ${many ? `<ul class="gallery__thumbs" id="gallery-thumbs" aria-label="${esc(words.strip)}">${social.order.map((post, i) => {
    const thumb = thumbFor(post);
    return `<li><button type="button" class="thumb" data-gallery-go="${i}" data-thumb="${esc(post.id)}" data-fid="thumb-${esc(post.id)}">
        ${thumb ? `<img src="${esc(thumb)}" alt="" width="64" height="64" loading="lazy">` : `<span class="thumb__own">${quoteFor(post, 'x') ? platformIcon('x', 24) : icon('camera', 24)}</span>`}
        <span class="thumb__check">${icon('check', 14)}</span>
        <span class="visually-hidden" data-thumb-label></span>
      </button></li>`;
  }).join('')}</ul>` : ''}`;
  showSlide();
}

/** Draw the post on show, and bring the controls and the strip of pictures in line with it. */
function showSlide({ animate = false } = {}) {
  const words = CONTENT.gallery;
  const stage = $('#gallery-stage');
  const post = social.order[social.index];
  if (!stage || !post) return;
  const total = social.order.length;
  const { segments } = rendered(post, 'x');
  const sharedOn = sharedPlatformsFor(shares, post.id);
  const { width, height } = imageSize(post);
  const media = post.image
    ? `<img class="slide__image" src="${esc(post.image)}" alt="${esc(post.imageAlt || '')}" width="${width}" height="${height}">`
    : quoteFor(post, 'x')
      ? `<div class="slide__own">${platformIcon('x', 34)}<strong>${esc(words.quoteTitle)}</strong><span>${esc(words.quoteHint(quoteAuthor(quoteFor(post, 'x')) || 'another account'))}</span></div>`
      : `<div class="slide__own">${icon('camera', 34)}<strong>${esc(words.ownPhoto)}</strong><span>${esc(words.ownPhotoHint)}</span></div>`;
  const kind = social.delegation && social.delegation.standIn ? 'standIn'
    : post.targets === 'senate' ? 'senate' : post.targets === 'house' ? 'house' : 'all';

  // While the posts change by themselves a screen reader is not interrupted;
  // once the advocate takes over, each post they turn to is read out.
  stage.setAttribute('aria-live', social.auto.on ? 'off' : 'polite');
  stage.innerHTML = `
    <article class="slide${animate ? ' is-entering' : ''}" role="group" aria-roledescription="slide" aria-label="${esc(`${words.position(social.index + 1, total)}: ${post.title}`)}">
      <div class="slide__media">${media}</div>
      <div class="slide__body">
        <div class="slide__badges">
          <span class="alz-badge alz-badge--purple">${esc(post.category || 'Post')}</span>
          <span class="alz-badge alz-badge--neutral">${esc(words.tags[kind])}</span>
          ${platformsFor(post, PLATFORM_ORDER).length < PLATFORM_ORDER.length ? `<span class="alz-badge alz-badge--neutral" data-only>${esc(words.only(platformNames(platformsFor(post, PLATFORM_ORDER))))}</span>` : ''}
        </div>
        <h5 class="slide__title">${esc(post.title)}</h5>
        <p class="slide__text">${segmentsHtml(segments)}</p>
        ${sharedOn.length ? `<p class="slide__shared">${icon('check', 18)}<span>${esc(words.sharedOn(platformNames(sharedOn)))}</span></p>` : ''}
        <button type="button" class="alz-btn alz-btn--donate alz-btn--lg slide__share" data-open-post="${esc(post.id)}" data-fid="open-post">${esc(sharedOn.length ? words.shareAgain : words.share)}</button>
      </div>
    </article>`;

  const count = $('#gallery-count');
  if (count) count.textContent = words.position(social.index + 1, total);
  renderAutoButton();
  markThumbs();
  // Have the next graphic ready so the change is instant.
  const next = social.order[stepIndex(social.index, 1, total)];
  if (next && next.image && next !== post) new Image().src = next.image;
}

function renderAutoButton() {
  const button = $('[data-gallery-auto]');
  if (!button) return;
  const words = CONTENT.gallery;
  button.innerHTML = `${icon(social.auto.on ? 'pause' : 'play', 16)}<span>${esc(social.auto.on ? words.pause : words.play)}</span>`;
  button.setAttribute('aria-label', social.auto.on ? words.pauseLabel : words.playLabel);
}

/** Mark the current post and the posts already shared in the strip of pictures. */
function markThumbs() {
  const strip = $('#gallery-thumbs');
  if (!strip) return;
  const shared = sharedPostIds(shares);
  let current = null;
  for (const button of $$('.thumb', strip)) {
    const i = Number(button.dataset.galleryGo);
    const post = social.order[i];
    const isCurrent = i === social.index;
    const isShared = shared.has(post.id);
    button.classList.toggle('is-current', isCurrent);
    button.classList.toggle('is-shared', isShared);
    if (isCurrent) {
      button.setAttribute('aria-current', 'true');
      current = button;
    } else button.removeAttribute('aria-current');
    $('[data-thumb-label]', button).textContent = `${CONTENT.gallery.position(i + 1, social.order.length)}: ${post.title}${isShared ? ' (shared)' : ''}`;
  }
  // Slide the strip sideways so the current picture is in sight. Only the
  // strip moves, never the page.
  if (current && strip.scrollWidth > strip.clientWidth) {
    const li = current.parentElement;
    const left = li.offsetLeft - (strip.clientWidth - li.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }
}

/** Turn to a post. A turn made by the advocate stops the gallery from moving by itself. */
function goTo(index, { byHand = true } = {}) {
  if (!social.order.length) return;
  social.index = stepIndex(index, 0, social.order.length);
  social.auto.elapsed = 0;
  if (byHand) social.auto.on = false;
  refresh(() => showSlide({ animate: true }));
}

/** Once a second: move to the next post when its time is up and nobody is busy with the gallery. */
function galleryTick() {
  const gallery = $('#gallery');
  if (!social.auto.on || over || social.order.length < 2 || document.hidden) return;
  if ($('dialog[open]') || gallery.matches(':hover') || gallery.contains(document.activeElement)) return;
  social.auto.elapsed += 1;
  if (social.auto.elapsed >= CONFIG.galleryAutoplaySeconds) goTo(social.index + 1, { byHand: false });
}

// ------------------------------------------------- the pop-up with directions

async function preparePng(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Image unavailable');
  const blob = await res.blob();
  if (blob.type === 'image/png') return blob;
  // Clipboards only accept PNG, so convert other formats.
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('Could not convert image'))), 'image/png');
  });
}

/** Counted today already? Each post counts once per platform per day. */
const sharedToday = (postId, platform) => shares[`${postId}:${platform}`] === today;

/** The posts to offer for the advocate's priority senators: one ask per senator. */
const senateAsks = () => (SENATE_OFFER_ON ? senateAsksFor(social.delegation, social.campaign, social.data) : []);

/** The name a Senate post is recorded under, apart from the post to the House. */
const senateShareId = (post, ask) => `${post.id}--senate-${ask.key}`;

/**
 * The pop-up shows a post in one of two versions: the one that tags the
 * advocate's representative, or, after that is shared, the one for one of
 * their priority senators (m.senate holds that ask). A senator on the
 * committee is asked to urge its Chair or Ranking Member, who is tagged too.
 * The Chair and the Ranking Member themselves are asked directly.
 */
function modalRendered(platform = social.modal.platform) {
  const m = social.modal;
  if (!m.senate) return rendered(m.post, platform);
  return renderPost(senateWording(m.post, m.senate), m.senate.senators, platform, { houseLeader: m.senate.leader || undefined });
}
function modalTargets(platform = social.modal.platform) {
  const seen = new Map();
  for (const segment of modalRendered(platform).segments) {
    if (segment.member && !seen.has(segment.member.id)) seen.set(segment.member.id, segment.member);
  }
  return [...seen.values()];
}
/** The name a share is recorded under: the post's id, or the Senate name for a Senate post. */
const shareIdOf = (m) => (m.senate ? senateShareId(m.post, m.senate) : m.post.id);
/** The platforms the post in the pop-up is offered on. A quote post made for X alone has only X. */
const modalPlatforms = () => platformsFor(social.modal.post, PLATFORM_ORDER);
/** The X post the post in the pop-up quotes on a platform, or null. */
const modalQuote = (platform = social.modal.platform) => quoteFor(social.modal.post, platform);
/** Who a quoted post is from, for the words on the page. */
const quotedAccount = (quote) => quoteAuthor(quote) || 'another account';

/**
 * The next Senate post to offer once the post in the pop-up is shared:
 * { post, ask } for the first priority senator who has not had it today on
 * this platform, or null.
 */
function nextSenateOffer() {
  const m = social.modal;
  const post = m && senatePostFor(m.post, social.posts);
  if (!post) return null;
  const ask = senateAsks().find((a) => !sharedToday(senateShareId(post, a), m.platform));
  return ask ? { post, ask } : null;
}

/** Turn the pop-up to the post for the next priority senator. */
function postToSenators() {
  const m = social.modal;
  const offer = nextSenateOffer();
  if (!m || !offer) return;
  m.senate = offer.ask;
  m.post = offer.post;
  m.cheer = null;
  m.done = {};
  m.engaged = new Set();
  m.imageBlob = offer.post.image ? preparePng(offer.post.image) : null;
  if (m.imageBlob) m.imageBlob.catch(() => {});
  renderModal({ focusHow: true });
}

function openModal(postId, trigger) {
  const post = social.posts.find((p) => p.id === postId);
  if (!post || over) return;
  // A link can point at a post that is limited to some advocates. Before a ZIP
  // code is entered we cannot tell, so the pop-up opens and asks for it first.
  if (isRestricted(post) && social.delegation && !qualifies(post, currentRep(), social.campaign)) {
    toast(CONTENT.gallery.notForYou);
    return;
  }
  // Show the same post in the gallery behind the pop-up.
  const at = social.order.findIndex((p) => p.id === post.id);
  if (at !== -1 && at !== social.index) {
    social.index = at;
    showSlide();
  }
  social.modal = {
    post,
    platform: platformsFor(post, PLATFORM_ORDER)[0],
    device: IS_PHONE ? 'phone' : 'computer',
    done: {},
    engaged: new Set(),
    cheer: null,
    imageBlob: post.image ? preparePng(post.image) : null,
    fromGallery: Boolean(trigger),
  };
  if (social.modal.imageBlob) social.modal.imageBlob.catch(() => {});
  renderModal();
  showDialog($('#post-modal'));
  document.documentElement.classList.add('modal-open');
  history.replaceState(null, '', `#post=${encodeURIComponent(post.id)}`);
}

function onModalClosed() {
  const m = social.modal;
  social.modal = null;
  document.documentElement.classList.remove('modal-open');
  history.replaceState(null, '', location.pathname + location.search);
  if (!m) return;
  showSlide();
  if (m.after === 'list') {
    const next = nextToDo();
    const target = next ? $(`#action-${next.key}`) : $('#today');
    target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: next ? 'center' : 'start' });
    const focus = next ? $(`[data-fid="toggle-${next.key}"]`) : target;
    if (focus) focus.focus({ preventScroll: true });
  } else if (m.fromGallery || m.after === 'another') {
    const button = $('[data-open-post]');
    if (button) button.focus({ preventScroll: m.after !== 'another' });
    if (m.after === 'another') $('#gallery').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
  }
}

function renderPlatforms() {
  const m = social.modal;
  const shared = sharedPlatformsFor(shares, shareIdOf(m));
  $('#platforms').innerHTML = modalPlatforms().map((key) => {
    const p = PLATFORMS[key];
    const active = key === m.platform;
    const done = shared.includes(key);
    return `<button type="button" role="tab" id="tab-${key}" class="platform${active ? ' is-active' : ''}" data-platform="${key}" aria-selected="${active}" tabindex="${active ? 0 : -1}">
      <span class="platform__icon">${platformIcon(key)}</span>
      <span class="platform__text">
        <span class="platform__name">${esc(p.name)}</span>
        <span class="platform__kind">${done ? `${icon('check', 14)} Shared` : p.clickToPost ? 'One-click post' : 'Copy and paste'}</span>
      </span>
    </button>`;
  }).join('');
}

function renderPreview() {
  const m = social.modal;
  const members = modalTargets();
  const { text, segments } = modalRendered();
  const name = PLATFORMS[m.platform].name;

  let meta = '';
  const quote = modalQuote();
  if (m.platform === 'x') {
    // The quoted post rides along as a link, which X counts too.
    const length = xLength(text) + (quote ? QUOTE_ROOM : 0);
    const tooLong = length > X_LIMIT;
    meta = `<p class="preview__meta${tooLong ? ' is-over' : ''}">${length} of ${X_LIMIT} characters${quote ? ', counting the quoted post' : ''}${tooLong ? '. This is over the limit for standard X accounts, so trim a few words before you post.' : ''}</p>`;
  } else if (m.platform === 'bluesky') {
    const length = blueskyLength(text);
    const tooLong = length > BLUESKY_LIMIT;
    meta = `<p class="preview__meta${tooLong ? ' is-over' : ''}">${length} of ${BLUESKY_LIMIT} characters${tooLong ? '. This is over the limit for Bluesky, so trim a few words before you post.' : ''}</p>`;
  }

  let tagging = '';
  if (members.length) {
    const chips = members.map((mem) => {
      let detail;
      if (m.platform === 'x') detail = mem.x ? `@${mem.x}` : 'name only';
      else if (m.platform === 'instagram') detail = mem.ig ? `@${mem.ig}` : 'name only';
      else detail = 'you tag while posting';
      return `<li class="alz-tag"><strong>${esc(fullTitle(mem))}</strong><span>${esc(detail)}</span></li>`;
    });
    tagging = `<div class="tagging"><p class="tagging__label">Tagging in this post</p><ul class="tagging__list">${chips.join('')}</ul></div>`;
  }

  $('#modal-post').innerHTML = `
    <div class="preview">
      <div class="preview__head">
        <span class="preview__avatar" aria-hidden="true">${icon('person', 22)}</span>
        <span class="preview__who"><strong>Your post on ${esc(name)}</strong><span>Preview</span></span>
      </div>
      <p class="preview__text">${segmentsHtml(segments)}</p>
      ${quote
    ? `<div class="preview__own-photo" id="preview-quote">${platformIcon('x', 28)}<p><strong>${esc(CONTENT.gallery.quoteFrom(quotedAccount(quote)))}</strong> ${esc(CONTENT.gallery.quotePreview)} <a href="${esc(quote)}" target="_blank" rel="noopener noreferrer">${esc(CONTENT.gallery.quoteSee)}</a></p></div>`
    : m.post.image
    ? `<img class="preview__image" src="${esc(m.post.image)}" alt="${esc(m.post.imageAlt || '')}" width="${imageSize(m.post).width}" height="${imageSize(m.post).height}">`
    : `<div class="preview__own-photo">${icon('camera', 28)}<p><strong>Add a photo of your own.</strong> This post has no graphic, so a picture of you or your family goes here. The steps show you when to add it.</p></div>`}
    </div>
    ${meta}
    ${tagging}`;
}

function stepActionHtml(a, ctx) {
  const m = social.modal;
  const variant = a.secondary ? 'alz-btn--secondary' : a.action === 'confirm' ? 'alz-btn--donate' : 'alz-btn--primary';
  const cls = `alz-btn ${variant} alz-btn--md pstep__btn`;
  if (a.action === 'open') {
    return `<a class="${cls}" href="${esc(shareUrl(m.platform, ctx.text, modalQuote()))}" target="_blank" rel="noopener noreferrer" data-do="open">${icon('external', 18)}<span>${esc(a.label)}</span></a>`;
  }
  if (a.action === 'download-image') {
    const ext = (m.post.image.split('.').pop() || 'png').toLowerCase();
    return `<a class="${cls}" href="${esc(m.post.image)}" download="aim-${esc(m.post.id)}.${esc(ext)}" data-do="download-image">${icon('download', 18)}<span>${esc(a.label)}</span></a>`;
  }
  if (a.action === 'confirm') {
    if (sharedToday(shareIdOf(m), m.platform)) {
      return `<button type="button" class="${cls}" disabled>${icon('check', 18)}<span>Counted. Thank You!</span></button>`;
    }
    const ready = m.engaged.has(m.platform);
    return `<button type="button" class="${cls}" data-do="confirm" ${ready ? '' : 'disabled'}>${icon('check', 18)}<span>${esc(a.label)}</span></button>
      <span class="alz-hint pstep__wait" ${ready ? 'hidden' : ''}>This button switches on once you start the steps above.</span>`;
  }
  return `<button type="button" class="${cls}" data-do="${esc(a.action)}" data-label="${esc(a.label)}">${icon('copy', 18)}<span>${esc(a.label)}</span></button>`;
}

// Move keyboard and screen reader focus to the new content, and show it from the top.
function focusTop(el) {
  el.focus({ preventScroll: true });
  for (const scroller of $$('.modal--post .modal__body, .modal--post .modal__frame')) scroller.scrollTop = 0;
}

function renderPosted({ focus } = {}) {
  const m = social.modal;
  const words = CONTENT.posted;
  const { total } = tally(record);
  const others = modalPlatforms().filter((k) => !sharedToday(shareIdOf(m), k));
  // Once a post is shared, offer it for the advocate's next priority senator.
  const offer = nextSenateOffer();
  const offerSenate = Boolean(offer);
  const senateName = offer ? fullTitle(offer.ask.senators[0]) : '';
  $('#modal-how').innerHTML = `
    <div class="posted" id="posted" tabindex="-1">
      <span class="cheer__icon">${icon(m.cheer.perfectNow ? 'trophy' : 'check', 44)}</span>
      <h3 class="cheer__title">${esc(words.title)}</h3>
      <p>${esc(words.text)}</p>
      <p class="cheer__total"><strong>${total.toLocaleString('en-US')}</strong> ${esc(CONTENT.impact.totalLabel(total))} so far</p>
      ${newBadgesHtml(m.cheer.earned)}
      ${m.cheer.perfectNow ? `<p class="cheer__note">${esc(words.dayDone)}</p>` : ''}
      ${offerSenate ? `<div class="posted__senate">
        <h4 class="posted__sub">${esc(m.senate ? words.senateTitleNext : words.senateTitle)}</h4>
        <p>${esc(words.senateText(senateName))}</p>
        <button type="button" class="alz-btn alz-btn--donate alz-btn--md" data-senators data-fid="post-senators">${icon('social', 18)}<span>${esc(words.senateButton(senateName))}</span></button>
      </div>` : ''}
      ${CONFIG.reportUrl ? `<div class="posted__report">${reportButton(offerSenate ? 'secondary' : 'primary', 'md')}<p class="alz-hint">${esc(CONTENT.actions.social.reportHint)}</p></div>` : ''}
      ${others.length ? `
        <h4 class="posted__sub">${esc(words.moreTitle)}</h4>
        <p>${esc(words.moreText)}</p>
        <div class="posted__platforms">${others.map((k) => `<button type="button" class="alz-btn alz-btn--secondary alz-btn--md" data-platform="${k}">${platformIcon(k, 18)}<span>${esc(PLATFORMS[k].name)}</span></button>`).join('')}</div>` : `
        <h4 class="posted__sub">${esc(words.everywhere)}</h4>`}
      <div class="action__buttons action__buttons--stack">
        <button type="button" class="alz-btn alz-btn--secondary alz-btn--md" data-after-post="another">${esc(words.another)}</button>
        <button type="button" class="alz-btn alz-btn--ghost alz-btn--md" data-after-post="list">${esc(words.back)}</button>
      </div>
    </div>`;
  if (focus) focusTop($('#posted'));
}

function renderHow({ focus } = {}) {
  const m = social.modal;
  const how = $('#modal-how');
  const p = PLATFORMS[m.platform];

  if (!social.delegation) {
    how.innerHTML = `<div class="zip zip--modal" data-zip-slot>${zipWidgetHtml('modal', { heading: 'h3', inModal: true })}</div>`;
    return;
  }
  if (m.cheer) {
    renderPosted({ focus });
    return;
  }

  const members = modalTargets();
  const { text } = modalRendered();
  // On X a quote post carries the quoted post where a picture would go.
  const quote = modalQuote();
  const result = buildSteps({
    platform: m.platform,
    device: m.device,
    hasImage: Boolean(m.post.image) && !quote,
    canCopyImage: CAN_COPY_IMAGE,
    members,
    pasteKeys: PASTE_KEYS,
    quote: quote ? quotedAccount(quote) : '',
  });

  const done = m.done[m.platform] || new Set();
  const counted = sharedToday(shareIdOf(m), m.platform);
  const before = !counted && shares[`${shareIdOf(m)}:${m.platform}`];
  const steps = result.steps.map((s, i) => `
      <li class="pstep${done.has(i) || (counted && s.final) ? ' is-done' : ''}${s.final ? ' pstep--final' : ''}" data-step="${i}">
        <span class="pstep__num" aria-hidden="true"><span class="pstep__n">${i + 1}</span>${icon('check', 18)}</span>
        <div class="pstep__body">
          <h4 class="pstep__title"><span class="visually-hidden">Step ${i + 1}: </span>${esc(s.title)}</h4>
          <div class="pstep__text">${s.html}</div>
          ${s.actions ? `<div class="pstep__actions">${s.actions.map((a) => stepActionHtml(a, { text })).join('')}</div>` : ''}
        </div>
      </li>`).join('');

  how.innerHTML = `
    <div class="how__head">
      <h3 class="how__title" id="how-title" tabindex="-1">How to Post on ${esc(p.name)}</h3>
      <div class="device" role="group" aria-label="Show directions for">
        <button type="button" class="device__btn${m.device === 'computer' ? ' is-active' : ''}" data-device="computer" aria-pressed="${m.device === 'computer'}">Computer</button>
        <button type="button" class="device__btn${m.device === 'phone' ? ' is-active' : ''}" data-device="phone" aria-pressed="${m.device === 'phone'}">Phone</button>
      </div>
    </div>
    <p class="how__summary">${esc(p.summary)}</p>
    ${m.senate ? `<div class="alz-alert alz-alert--info" id="senate-note"><div>${esc(CONTENT.posted.senateNote(joinAnd(members.map(fullTitle))))}</div></div>` : ''}
    ${counted ? `<div class="alz-alert alz-alert--success"><div>You shared this post on ${esc(p.name)} today. Thank you! Try another platform to reach even more people.</div></div>` : ''}
    ${before ? `<div class="alz-alert alz-alert--info"><div>You shared this post on ${esc(p.name)} on ${esc(longDate(before))}. Posting it again is welcome, or pick a post you have not used yet.</div></div>` : ''}
    <ol class="psteps">${steps}</ol>
    <details class="help">
      <summary>Need a Hand?</summary>
      <p>If a new tab did not open, your browser may have blocked it. Allow pop-ups for this page and try again. You can also copy the post and open ${esc(p.name)} yourself.</p>
      <div class="pstep__actions">
        <button type="button" class="alz-btn alz-btn--secondary alz-btn--sm" data-do="copy-text" data-label="Copy Post Text">${icon('copy', 18)}<span>Copy Post Text</span></button>
        ${m.post.image && !quote ? `<a class="alz-btn alz-btn--secondary alz-btn--sm" href="${esc(m.post.image)}" download="aim-${esc(m.post.id)}.${esc((m.post.image.split('.').pop() || 'png').toLowerCase())}" data-do="download-image">${icon('download', 18)}<span>Download Image</span></a>` : ''}
      </div>
    </details>`;
  if (focus) focusTop($('#how-title'));
}

function renderModal({ focusHow } = {}) {
  const m = social.modal;
  $('#modal-category').textContent = m.senate ? CONTENT.posted.senateKicker : m.post.category || '';
  $('#modal-title').textContent = m.post.title;
  renderPlatforms();
  renderPreview();
  renderHow({ focus: focusHow });
}

function selectPlatform(key, { focusTab } = {}) {
  const m = social.modal;
  m.platform = key;
  m.cheer = null;
  renderModal({ focusHow: !focusTab });
  if (focusTab) $(`#tab-${key}`).focus();
}

function markStep(el) {
  const m = social.modal;
  m.engaged.add(m.platform);
  const step = el.closest('.pstep');
  if (step) {
    step.classList.add('is-done');
    (m.done[m.platform] ||= new Set()).add(Number(step.dataset.step));
  }
  const confirm = $('[data-do="confirm"]');
  if (confirm) {
    confirm.disabled = false;
    const wait = $('.pstep__wait');
    if (wait) wait.hidden = true;
  }
}

function flashLabel(button, label) {
  const span = $('span', button);
  if (!span) return;
  const original = button.dataset.label || span.textContent;
  span.textContent = label;
  button.classList.add('is-flashed');
  setTimeout(() => {
    span.textContent = original;
    button.classList.remove('is-flashed');
  }, 2500);
}

async function copyImage() {
  const pending = social.modal.imageBlob;
  try {
    // Safari needs the image handed over as a promise, inside the click itself.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pending })]);
    return true;
  } catch {
    try {
      const blob = await pending;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return true;
    } catch {
      return false;
    }
  }
}

/** "I Posted It!": check the post off, add it to the tally and say thank you. */
function confirmShare() {
  const m = social.modal;
  if (!m || sharedToday(shareIdOf(m), m.platform)) return;
  const before = record;
  // The first post of the day is the one on the checklist. Every post after
  // that still counts toward the tally.
  record = setDone(record, today, nextSocialId(record, today), true, { checklist: checklistIds() });
  saveRecord();
  shares[`${shareIdOf(m)}:${m.platform}`] = today;
  saveShares();

  const earned = newBadges(before, record, today);
  const perfectNow = Boolean(record.days[today]?.perfect && !before.days[today]?.perfect);
  m.cheer = { earned, perfectNow };
  ui.freshBadges = new Set(earned);
  // Have the next action open and waiting when the pop-up closes.
  const next = nextToDo();
  if (next) ui.open.add(next.key);
  renderMeter();
  renderNudge();
  renderSocialHead();
  renderSocialFoot();
  renderActions();
  renderImpact();
  markThumbs();
  renderPlatforms();
  renderHow({ focus: true });
  confetti(perfectNow ? 140 : earned.length ? 90 : 45);
}

async function handleStepAction(el) {
  const m = social.modal;
  if (!m) return;
  const action = el.dataset.do;

  if (action === 'copy-text') {
    const { text } = modalRendered();
    if (await copyText(copyTextFor(m.post, m.platform, text))) {
      flashLabel(el, 'Copied!');
      toast('Copied to your clipboard. Now paste it into your post.', 4500);
      markStep(el);
    } else {
      toast('We could not copy automatically. Select the post text and copy it yourself.', 4500);
    }
  } else if (action === 'copy-image') {
    if (await copyImage()) {
      flashLabel(el, 'Image Copied!');
      toast('Image copied to your clipboard. You will paste it in a moment.', 4500);
      markStep(el);
    } else {
      toast('This browser would not copy the image. Use the Download button instead.', 4500);
    }
  } else if (action === 'download-image') {
    toast(m.device === 'phone' ? 'Image saving. Look for it in your photos or downloads.' : 'Image saved to your Downloads folder.', 4500);
    markStep(el);
  } else if (action === 'open') {
    markStep(el);
  } else if (action === 'confirm') {
    confirmShare();
  }
}

// ---- call

function renderCallBody() {
  const words = CONTENT.actions.call;
  const rows = slots().map((slot) => `<li class="callrow${isDone(record, today, slot.id) ? ' is-done' : ''}">
      <strong class="callrow__who">${esc(slot.label)}</strong>
      ${doneControl(slot.id, words.done)}
    </li>`).join('');
  return `
    <p class="action__why">${esc(words.why)}</p>
    ${stepsList(words.steps)}
    <div class="action__buttons">${linkButton(CONFIG.callUrl, words.button)}</div>
    <h4 class="action__sub">${esc(words.checkTitle)}</h4>
    <ul class="calls">${rows}</ul>
    ${social.delegation ? '' : `<button type="button" class="alz-btn alz-btn--ghost alz-btn--sm calls__switch" data-one-call data-fid="one-call">${esc(prefs.oneCall ? words.threeCalls : words.oneCall)}</button>`}`;
}

// ---- share

function shareMessage(tab = ui.shareTab) {
  const fill = (template) => fillTemplate(template, { link: shareLink(), daysLeft: daysLeftLine() });
  if (tab === 'email') return { subject: CONTENT.shareMessages.emailSubject, body: fill(CONTENT.shareMessages.email) };
  return { subject: '', body: fill(CONTENT.shareMessages[tab]) };
}

function renderShareBox() {
  const tabs = [['text', 'Text'], ['email', 'Email'], ['social', 'Social']];
  const { subject, body } = shareMessage();
  let send = '';
  if (ui.shareTab === 'text') send = `<a class="alz-btn alz-btn--primary alz-btn--md" href="sms:?&body=${encodeURIComponent(body)}">Open My Text Messages</a>`;
  if (ui.shareTab === 'email') send = `<a class="alz-btn alz-btn--primary alz-btn--md" href="mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}">Open My Email</a>`;
  if (ui.shareTab === 'social' && navigator.share) send = '<button type="button" class="alz-btn alz-btn--primary alz-btn--md" data-native-share data-fid="native-share">Share</button>';
  return `<div class="sharebox" id="share-box">
    <div class="pills" role="group" aria-label="Choose how to send your invitation">${tabs.map(([key, label]) =>
    `<button type="button" class="pill${key === ui.shareTab ? ' is-on' : ''}" data-share-tab="${key}" data-fid="tab-${key}" aria-pressed="${key === ui.shareTab}">${label}</button>`).join('')}</div>
    <div class="script__lines">${subject ? `<p class="script__line"><strong>Subject:</strong> ${esc(subject)}</p>` : ''}<p class="script__line script__line--pre">${esc(body)}</p></div>
    <div class="action__buttons">${send}<button type="button" class="alz-btn alz-btn--secondary alz-btn--md" data-copy="share" data-fid="copy-share">${icon('copy', 16)}<span>Copy the Message</span></button></div>
  </div>`;
}

// ---- extra credit

function renderBonusLinks(entry) {
  const button = (attrs, label) => `<div class="action__buttons"><button type="button" class="alz-btn alz-btn--primary alz-btn--md" ${attrs}>${label}</button></div>`;
  switch (entry.kind) {
    case 'reminder': return button('data-jump="reminder" data-fid="jump-reminder"', 'Set My Reminder');
    case 'card': return button('data-open-card data-fid="bonus-card"', 'Open My Impact Card');
    case 'invite': return button('data-jump="share" data-fid="jump-share"', 'Open the Invitation');
    case 'video': return `<div class="action__buttons">${linkButton(CONFIG.videoUrl, 'Open the Video Page')}</div>`;
    case 'find': return CONFIG.findMembersUrl ? `<div class="action__buttons">${linkButton(CONFIG.findMembersUrl, 'Find My Members of Congress', 'secondary')}</div>` : '';
    default: return '';
  }
}

// ---- the rest of the list

function renderActionBody(key) {
  if (key === 'call') return renderCallBody();
  if (key === 'bonus') {
    const entry = bonus();
    return `${stepsList(entry.steps)}${renderBonusLinks(entry)}<div class="action__done">${doneControl('bonus', CONTENT.bonusDone)}</div>`;
  }
  const words = CONTENT.actions[key];
  const middle = key === 'letter' ? `<div class="action__buttons">${linkButton(CONFIG.letterUrl, words.button)}</div>` : renderShareBox();
  return `<p class="action__why">${esc(words.why)}</p>${stepsList(words.steps)}${middle}<div class="action__done">${doneControl(key, words.done)}</div>`;
}

/** Every action after the post, each one folded up until it is opened. */
function renderActions() {
  $('#actions').innerHTML = actionList().filter(({ key }) => key !== 'social').map(({ key, ids }) => {
    const done = doneCount(ids);
    const complete = done === ids.length;
    const open = ui.open.has(key);
    const state = complete ? 'Done' : ids.length > 1 && done > 0 ? `${done} of ${ids.length}` : '';
    return `<li class="action${complete ? ' is-done' : ''}${open ? ' is-open' : ''}" data-action="${key}" id="action-${key}">
      <h3 class="action__heading">
        <button type="button" class="action__toggle" data-toggle="${key}" data-fid="toggle-${key}" aria-expanded="${open}" aria-controls="body-${key}">
          <span class="action__icon">${icon(complete ? 'check' : key, 24)}</span>
          <span class="action__titles">
            ${key === 'bonus' ? `<span class="action__tag">${esc(CONTENT.bonusTitle)}</span>` : ''}
            <span class="action__title">${esc(actionTitle(key))}</span>
            <span class="action__meta">${esc(actionTime(key))}</span>
          </span>
          ${state ? `<span class="action__state">${state}</span>` : ''}
          <span class="action__chev">${icon('chevron', 22)}</span>
        </button>
      </h3>
      <div class="action__body" id="body-${key}"${open ? '' : ' hidden'}>${open ? renderActionBody(key) : ''}</div>
    </li>`;
  }).join('');
}

// ---- impact

/** A list of earned badges. Ones in `fresh` were just earned and arrive with a flourish. */
function badgeListHtml(ids, { fresh = new Set() } = {}) {
  return `<ul class="badges">${ids.map((id) => {
    const copy = CONTENT.badges[id];
    return `<li class="badge${fresh.has(id) ? ' is-new' : ''}" data-badge="${esc(id)}">
      <span class="badge__icon">${icon(BADGE_ICONS[id], 22)}</span>
      <span class="badge__text"><strong>${esc(copy.name)}</strong> <span>${esc(copy.did)}</span></span>
    </li>`;
  }).join('')}</ul>`;
}

/** What a pop-up shows when badges were just earned: a heading and the badges themselves. */
function newBadgesHtml(ids) {
  if (!ids.length) return '';
  return `<div class="cheer__badges"><p class="cheer__badges-title">${esc(CONTENT.badgeUnlocked(ids.length))}</p>${badgeListHtml(ids)}</div>`;
}

function renderImpact() {
  const words = CONTENT.impact;
  const { total, byType } = tally(record);
  const run = streak(record, today);
  const streakText = over ? (run.best > 0 ? words.streakBest(run.best) : '')
    : run.doneToday ? words.streakOn(run.current) : run.current >= 1 ? words.streakKeep(run.current) : words.streakNone;
  const days = dayRange(CONFIG.firstDay, CONFIG.lastDay).map((key) => {
    const count = doneOn(record, key).length;
    const { weekday, day: dayNum } = shortDate(key);
    const state = key === today ? 'is-today' : key > today ? 'is-future' : 'is-past';
    const label = `${longDate(key)}: ${count} ${count === 1 ? 'action' : 'actions'}${key === today ? ' so far today' : ''}`;
    return `<li class="day ${state}${count ? ' is-done' : ''}" aria-label="${esc(label)}">
      <span class="day__wd" aria-hidden="true">${weekday.slice(0, 2)}</span>
      <span class="day__dot" aria-hidden="true">${count ? icon('check', 16) : dayNum}</span>
    </li>`;
  }).join('');
  // Badges stay out of sight until they are earned.
  const earned = badges(record, today).filter((badge) => badge.earned).map((badge) => badge.id);

  $('#impact').innerHTML = `
    <h2 class="section-title" id="impact-title">${esc(words.title)}</h2>
    <div class="impact__total"><span class="impact__num" id="impact-num">${total.toLocaleString('en-US')}</span><span class="impact__label">${esc(words.totalLabel(total))}</span></div>
    ${total === 0 ? `<p class="impact__empty">${esc(words.empty)}</p>` : `<ul class="impact__types">${ACTION_TYPES.filter((type) => byType[type] > 0).map((type) =>
    `<li><span class="impact__icon">${icon(type, 18)}</span><strong>${byType[type]}</strong> ${esc(words.types[type])}</li>`).join('')}</ul>`}
    ${streakText ? `<p class="impact__streak${run.doneToday || over ? ' is-on' : ''}">${icon('flame', 20)}<span>${esc(streakText)}</span></p>` : ''}
    <h3 class="panel__sub">${esc(words.daysTitle)}</h3>
    <ol class="days">${days}</ol>
    ${earned.length ? `<h3 class="panel__sub">${esc(words.badgesTitle)}</h3>${badgeListHtml(earned, { fresh: ui.freshBadges })}` : ''}
    <button type="button" class="alz-btn alz-btn--primary alz-btn--md alz-btn--block impact__card" data-open-card data-fid="open-card">${esc(words.cardButton)}</button>
    <p class="panel__note">${esc(words.note)}</p>`;
  // The flourish is for the moment a badge is earned, not for every redraw after it.
  ui.freshBadges = new Set();
}

// ---- reminder

function reminderTime() {
  const [hour, minute] = (prefs.remindAt || `${pad2(CONFIG.reminderHour)}:${pad2(CONFIG.reminderMinute)}`).split(':').map(Number);
  return { hour, minute };
}

/** The reminder panel steps aside after the deadline, and once the advocate has set their reminder. */
const reminderHidden = () => over || (prefs.reminderSet && !ui.showReminder);

function renderReminder() {
  const words = CONTENT.reminder;
  $('#reminder').hidden = reminderHidden();
  // A quiet way to bring the panel back, for an advocate who needs the reminder again.
  const again = $('#reminder-again');
  again.hidden = over || !prefs.reminderSet || ui.showReminder;
  again.innerHTML = again.hidden ? '' : `<button type="button" class="alz-btn alz-btn--ghost alz-btn--sm" data-jump="reminder" data-fid="reminder-again">${icon('calendar', 16)}<span>${esc(words.again)}</span></button>`;
  const { hour, minute } = reminderTime();
  const first = firstReminderDay({ today, lastDay: CONFIG.lastDay, hour, minute, now: new Date() });
  $('#reminder').innerHTML = `
    <h2 class="section-title" id="reminder-title">${icon('calendar', 22)}${esc(words.title)}</h2>
    ${first ? `<p>${esc(words.intro)}</p>
    <div class="reminder__time"><label class="alz-label" for="remind-at">${esc(words.timeLabel)}</label>
      <input class="alz-input" type="time" id="remind-at" value="${pad2(hour)}:${pad2(minute)}" data-fid="remind-at"></div>
    <div class="action__buttons action__buttons--stack">
      <button type="button" class="alz-btn alz-btn--primary alz-btn--md" data-remind="ics" data-fid="remind-ics">${esc(words.apple)}</button>
      <button type="button" class="alz-btn alz-btn--secondary alz-btn--md" data-remind="google" data-fid="remind-google">${esc(words.google)}</button>
    </div>` : `<p>${esc(words.over)}</p>`}`;
}

/** Redraw, then put the keyboard focus back where it was. */
function refresh(...parts) {
  const fid = document.activeElement?.dataset?.fid;
  for (const part of parts) part();
  if (fid) {
    const el = $(`[data-fid="${fid}"]`);
    if (el && el !== document.activeElement) el.focus({ preventScroll: true });
  }
}

function renderAll() {
  renderHero();
  renderClock();
  renderMeter();
  renderNudge();
  renderSocialHead();
  renderSocialFoot();
  renderActions();
  renderImpact();
  renderReminder();
}

// ---------------------------------------------------------- celebrations

// A pop-up sits above everything else on the page, so while one is open the
// thank-you line and the confetti are shown inside it.
const topLayer = () => $('dialog[open]') || document.body;

let toastTimer = null;
function toast(message, ms = 6000) {
  const el = $('#toast');
  if (el.parentElement !== topLayer()) topLayer().appendChild(el);
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms);
}

function confetti(amount = 40) {
  if (reducedMotion.matches) return;
  const colors = ['#4a0d66', '#77498c', '#34d9c3', '#1fa892', '#ffa400', '#ffd180'];
  const layer = $('#confetti');
  if (layer.parentElement !== topLayer()) topLayer().appendChild(layer);
  const bits = document.createDocumentFragment();
  for (let i = 0; i < amount; i++) {
    const bit = document.createElement('span');
    const size = 6 + Math.random() * 8;
    bit.className = 'confetti__bit';
    bit.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size * (Math.random() > 0.5 ? 1 : 0.45)}px;background:${colors[i % colors.length]};` +
      `border-radius:${Math.random() > 0.7 ? '50%' : '2px'};animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * 0.35}s;` +
      `--drift:${(Math.random() - 0.5) * 240}px;--spin:${(Math.random() - 0.5) * 1080}deg;`;
    bits.appendChild(bit);
  }
  layer.appendChild(bits);
  setTimeout(() => { layer.innerHTML = ''; }, 4000);
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/** A card that pops up with the badges just unlocked, then puts itself away. */
let badgePopTimer = null;
function badgePop(ids) {
  const el = $('#badge-pop');
  if (el.parentElement !== topLayer()) topLayer().appendChild(el);
  el.innerHTML = `
    <div class="badgepop__card">
      <p class="badgepop__title">${esc(CONTENT.badgeUnlocked(ids.length))}</p>
      ${badgeListHtml(ids)}
      <button type="button" class="alz-iconbtn alz-iconbtn--sm badgepop__close" data-close-badge-pop aria-label="Close">${icon('close', 18)}</button>
    </div>`;
  el.classList.add('is-visible');
  clearTimeout(badgePopTimer);
  badgePopTimer = setTimeout(hideBadgePop, 8000);
}
function hideBadgePop() {
  clearTimeout(badgePopTimer);
  $('#badge-pop').classList.remove('is-visible');
}

function celebrate(actionId, before) {
  const earned = newBadges(before, record, today);
  const perfectNow = record.days[today]?.perfect && !before.days[today]?.perfect;

  if (perfectNow) {
    $('#toast').classList.remove('is-visible');
    hideBadgePop();
    openDayComplete(earned);
    confetti(140);
    return;
  }
  confetti(earned.length ? 90 : 45);
  if (earned.length) badgePop(earned);
  const parts = [pick(CONTENT.cheers[typeOf(actionId)])];
  const next = nextToDo();
  if (next) {
    const left = next.ids.length - doneCount(next.ids);
    if (next.ids.includes(actionId)) parts.push(CONTENT.callsLeft(left));
    else parts.push(`${CONTENT.nextUp}${actionTitle(next.key)} (${actionTime(next.key)}).`);
  }
  toast(parts.join(' '));
}

function openDayComplete(earned) {
  const words = CONTENT.dayComplete;
  const { total } = tally(record);
  $('#done-frame').innerHTML = `
    <div class="cheer">
      <span class="cheer__icon">${icon('trophy', 44)}</span>
      <h2 class="cheer__title" id="done-title">${esc(words.title)}</h2>
      <p>${esc(words.text)}</p>
      <p class="cheer__total"><strong>${total.toLocaleString('en-US')}</strong> ${esc(CONTENT.impact.totalLabel(total))} so far</p>
      ${newBadgesHtml(earned)}
      <div class="action__buttons action__buttons--stack">
        <button type="button" class="alz-btn alz-btn--primary alz-btn--md" data-open-card data-close-dialog>${esc(words.secondary)}</button>
        ${prefs.reminderSet ? '' : `<button type="button" class="alz-btn alz-btn--secondary alz-btn--md" data-jump="reminder" data-close-dialog>${esc(words.primary)}</button>`}
        <button type="button" class="alz-btn alz-btn--ghost alz-btn--md" data-close-dialog>Close</button>
      </div>
    </div>`;
  showDialog($('#done-dialog'));
}

function showDialog(dialog) {
  if (dialog.open) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}
function closeDialog(dialog) {
  if (typeof dialog.close === 'function' && dialog.open) dialog.close();
  else dialog.removeAttribute('open');
}

// --------------------------------------------------------------- actions

function check(actionId, done) {
  const before = record;
  record = setDone(record, today, actionId, done, { checklist: checklistIds() });
  saveRecord();
  ui.freshBadges = new Set(done ? newBadges(before, record, today) : []);
  if (!done) hideBadgePop();

  if (done) {
    // When an action is finished, fold it up and open the next one to do.
    const finished = actionList().find(({ ids }) => ids.includes(actionId));
    if (finished && doneCount(finished.ids) === finished.ids.length) {
      ui.open.delete(finished.key);
      const next = nextToDo();
      if (next) ui.open.add(next.key);
    }
  }
  refresh(renderMeter, renderNudge, renderSocialHead, renderSocialFoot, renderActions, renderImpact);
  if (done) {
    const mine = actionList().find(({ ids }) => ids.includes(actionId));
    const el = $(`[data-fid="done-${actionId}"]`) || $(`[data-fid="toggle-${mine?.key}"]`);
    if (el) el.focus({ preventScroll: true });
    if (mine && doneCount(mine.ids) === mine.ids.length) keepInView();
    celebrate(actionId, before);
  } else {
    toast(CONTENT.undone, 2500);
  }
}

/** Take back every post checked off today, so the advocate can start the day's posting over. */
function undoSocial() {
  record = clearType(record, today, 'social', { checklist: checklistIds() });
  saveRecord();
  for (const [key, when] of Object.entries(shares)) {
    if (when === today) delete shares[key];
  }
  saveShares();
  ui.freshBadges = new Set();
  hideBadgePop();
  refresh(renderMeter, renderNudge, renderSocialHead, renderSocialFoot, renderActions, renderImpact);
  showSlide();
  toast(CONTENT.undone, 2500);
}

/**
 * A finished action folds up, which can leave the advocate looking at an
 * empty stretch of page. Bring the next action to do (or the top of the list
 * when everything is done) back onto the screen.
 */
function keepInView() {
  const next = nextToDo();
  const target = next ? $(`#action-${next.key}`) : $('#today');
  if (!target) return;
  const { top } = target.getBoundingClientRect();
  if (top < 0 || top > window.innerHeight * 0.55) {
    target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: next ? 'center' : 'start' });
  }
}

function openAction(key, focusSelector) {
  ui.open.add(key);
  refresh(renderActions);
  const el = $(`#action-${key}`);
  if (!el) return;
  el.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
  const target = focusSelector ? $(focusSelector) : $(`[data-fid="toggle-${key}"]`);
  if (target) target.focus({ preventScroll: true });
}

/** Copy text to the clipboard. Returns true when it worked. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or pages not served over a secure connection.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    topLayer().appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

// ---- reminder

function reminderDetails() {
  const { hour, minute } = reminderTime();
  const firstDay = firstReminderDay({ today, lastDay: CONFIG.lastDay, hour, minute, now: new Date() });
  if (!firstDay) return null;
  return {
    firstDay, lastDay: CONFIG.lastDay, hour, minute,
    title: CONTENT.reminder.eventTitle, description: CONTENT.reminder.eventDescription, url: shareLink(),
  };
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ---- impact card

let cardBlob = null;
async function openCard() {
  const words = CONTENT.card;
  const { total } = tally(record);
  const link = shareLink();
  $('#card-frame').innerHTML = `
    <header class="modal__head"><h2 class="modal__title" id="card-title">${esc(words.title)}</h2>
      <button type="button" class="alz-iconbtn alz-iconbtn--md" data-close-dialog aria-label="Close">${icon('close', 22)}</button></header>
    <div class="modal__body">
      <p>${esc(words.intro)}</p>
      <div class="card__preview" id="card-preview"><p class="card__loading">Drawing your card...</p></div>
      <div class="action__buttons action__buttons--stack" id="card-buttons"></div>
    </div>`;
  showDialog($('#card-dialog'));

  const canvas = await drawImpactCard({ total, words, link, logoSrc: 'assets/logos/aim-white.png' });
  cardBlob = await canvasToBlob(canvas);
  const image = new Image();
  image.alt = words.alt(total);
  image.src = canvas.toDataURL('image/png');
  $('#card-preview').replaceChildren(image);

  let canShareFile = false;
  try {
    const file = new File([cardBlob], 'asap-act-impact.png', { type: 'image/png' });
    canShareFile = Boolean(navigator.canShare && navigator.canShare({ files: [file] }));
  } catch { /* sharing files is not available here */ }
  $('#card-buttons').innerHTML = `
    ${canShareFile ? `<button type="button" class="alz-btn alz-btn--primary alz-btn--md" data-card="share">${esc(words.share)}</button>` : ''}
    <button type="button" class="alz-btn alz-btn--${canShareFile ? 'secondary' : 'primary'} alz-btn--md" data-card="save">${icon('download', 18)}<span>${esc(words.save)}</span></button>
    <button type="button" class="alz-btn alz-btn--secondary alz-btn--md" data-card="copy">${icon('copy', 16)}<span>${esc(words.copy)}</span></button>`;
}

// ------------------------------------------------------------ listening

document.addEventListener('click', async (event) => {
  const el = event.target.closest('button, a');
  if (!el) return;
  const data = el.dataset;

  if ('closeDialog' in data) closeDialog(el.closest('dialog'));

  // ---- ZIP code lookup
  if (data.zipOption) {
    const [st, district] = data.zipOption.split(':');
    setDelegation(st, district, social.zip.value);
  } else if ('zipReset' in data) {
    resetZip(widgetOf(el));
  } else if ('zipManual' in data) {
    const source = widgetOf(el);
    social.zip = { status: 'manual', value: '', options: [], error: '' };
    renderZip({ focus: source });

  // ---- gallery
  } else if (data.galleryStep) {
    goTo(social.index + Number(data.galleryStep));
  } else if (data.galleryGo) {
    goTo(Number(data.galleryGo));
  } else if ('galleryAuto' in data) {
    social.auto.on = !social.auto.on;
    social.auto.elapsed = 0;
    $('#gallery-stage').setAttribute('aria-live', social.auto.on ? 'off' : 'polite');
    renderAutoButton();
  } else if (data.openPost) {
    openModal(data.openPost, el);

  // ---- the pop-up with directions
  } else if ('senators' in data && social.modal) {
    postToSenators();
  } else if (data.platform && social.modal) {
    selectPlatform(data.platform);
  } else if (data.device && social.modal) {
    social.modal.device = data.device;
    renderHow();
    const again = $(`[data-device="${social.modal.device}"]`);
    if (again) again.focus();
  } else if (data.do) {
    if (el.tagName === 'BUTTON') event.preventDefault();
    handleStepAction(el);
  } else if (data.afterPost && social.modal) {
    social.modal.after = data.afterPost;
    if (data.afterPost === 'another') {
      // Turn to the next post that has not been shared yet.
      const shared = sharedPostIds(shares);
      const total = social.order.length;
      let at = social.index;
      for (let i = 1; i <= total; i++) {
        at = stepIndex(social.index, i, total);
        if (!shared.has(social.order[at].id)) break;
      }
      social.index = at;
      social.auto.on = false;
      showSlide();
    }
    closeDialog($('#post-modal'));
  } else if (el.id === 'modal-close') {
    closeDialog($('#post-modal'));

  // ---- the checklist
  } else if (data.toggle) {
    if (ui.open.has(data.toggle)) ui.open.delete(data.toggle);
    else ui.open.add(data.toggle);
    refresh(renderActions);
  } else if (data.done) {
    check(data.done, true);
  } else if (data.undo) {
    check(data.undo, false);
  } else if ('undoSocial' in data) {
    undoSocial();
  } else if (data.shareTab) {
    ui.shareTab = data.shareTab;
    refresh(() => { $('#share-box').outerHTML = renderShareBox(); });
  } else if (data.copy === 'share') {
    const { subject, body } = shareMessage();
    await copyText(subject ? `${subject}\n\n${body}` : body);
    toast('Message copied. Paste it wherever you like.', 3000);
  } else if ('nativeShare' in data) {
    try { await navigator.share({ text: shareMessage('social').body }); } catch { /* the advocate closed the share sheet */ }
  } else if ('oneCall' in data) {
    prefs.oneCall = !prefs.oneCall;
    savePrefs();
    // Re-judge today against the new list, so "everything done" stays honest.
    rejudgeToday();
    refresh(renderMeter, renderActions, renderImpact);
  } else if ('closeBadgePop' in data) {
    hideBadgePop();
  } else if (data.jump === 'reminder') {
    // An advocate who already set their reminder is asking for the panel back.
    if (prefs.reminderSet && !ui.showReminder) {
      ui.showReminder = true;
      renderReminder();
    }
    const panel = $('#reminder');
    panel.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
    ($('#remind-at') || panel).focus({ preventScroll: true });
  } else if (data.jump === 'share') {
    openAction('share');
  } else if ('openCard' in data) {
    openCard();
  } else if (data.remind) {
    const details = reminderDetails();
    if (!details) return;
    if (data.remind === 'google') window.open(googleCalendarUrl(details), '_blank', 'noopener');
    else download(new Blob([buildIcs(details)], { type: 'text/calendar;charset=utf-8' }), 'asap-act-daily-reminder.ics');
    // The reminder is set, so its panel steps out of the way for good.
    prefs.reminderSet = true;
    savePrefs();
    ui.showReminder = false;
    renderReminder();
    const again = $('[data-fid="reminder-again"]');
    if (again) again.focus({ preventScroll: true });
    toast(CONTENT.reminder.ready, 6000);
  } else if (data.card === 'save' && cardBlob) {
    download(cardBlob, 'asap-act-impact.png');
  } else if (data.card === 'share' && cardBlob) {
    try {
      await navigator.share({
        files: [new File([cardBlob], 'asap-act-impact.png', { type: 'image/png' })],
        text: CONTENT.card.message(tally(record).total, shareLink(), daysLeftLine()),
      });
    } catch { /* the advocate closed the share sheet */ }
  } else if (data.card === 'copy') {
    await copyText(CONTENT.card.message(tally(record).total, shareLink(), daysLeftLine()));
    toast('Message copied.', 3000);
  }
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (target.id === 'remind-at' && /^\d{2}:\d{2}$/.test(target.value)) {
    prefs.remindAt = target.value;
    savePrefs();
    return;
  }
  const input = target.closest('.zip__input');
  if (!input || social.status !== 'ready') return;
  const digits = input.value.replace(/\D/g, '').slice(0, 5);
  if (digits !== input.value) input.value = digits;
  if (digits.length >= 1) getShard(digits[0]).catch(() => {});
  if (digits.length === 5) lookupZip(digits, widgetOf(input));
});

document.addEventListener('submit', (event) => {
  const form = event.target.closest('[data-zip-form]');
  if (!form) return;
  event.preventDefault();
  const input = $('.zip__input', form);
  const digits = input.value.replace(/\D/g, '');
  if (digits.length === 5) {
    lookupZip(digits, widgetOf(input));
  } else {
    social.zip = { status: 'empty', value: digits, options: [], error: 'Please enter all 5 digits of your ZIP code.' };
    renderZip({ focus: widgetOf(input) });
  }
});

document.addEventListener('change', (event) => {
  const select = event.target.closest('[data-zip-state]');
  if (!select || !select.value) return;
  const st = social.data.states[select.value];
  const districts = Object.keys(st.rep).sort((a, b) => Number(a) - Number(b));
  const source = widgetOf(select);
  if (districts.length <= 1) {
    setDelegation(select.value, districts[0] || '0', '');
  } else {
    social.zip = { status: 'choose', value: '', options: districts.map((d) => ({ state: select.value, district: d })), error: '' };
    renderZip({ focus: source });
  }
});

// Arrow keys move between the platform tabs.
$('#platforms').addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || !social.modal) return;
  event.preventDefault();
  const offered = modalPlatforms();
  const i = offered.indexOf(social.modal.platform);
  let next = i;
  if (event.key === 'ArrowRight') next = (i + 1) % offered.length;
  if (event.key === 'ArrowLeft') next = (i - 1 + offered.length) % offered.length;
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = offered.length - 1;
  selectPlatform(offered[next], { focusTab: true });
});

// Arrow keys also turn the gallery, from any of its buttons.
$('#gallery').addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || !event.target.closest('button')) return;
  event.preventDefault();
  goTo(social.index + (event.key === 'ArrowRight' ? 1 : -1));
});

// On a touch screen, a sideways swipe across the post turns the gallery.
let swipe = null;
$('#gallery').addEventListener('touchstart', (event) => {
  const touch = event.touches[0];
  swipe = event.target.closest('#gallery-stage') && touch ? { x: touch.clientX, y: touch.clientY } : null;
}, { passive: true });
$('#gallery').addEventListener('touchend', (event) => {
  const touch = event.changedTouches[0];
  if (!swipe || !touch) return;
  const dx = touch.clientX - swipe.x;
  const dy = touch.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(social.index + (dx < 0 ? 1 : -1));
}, { passive: true });

for (const dialog of $$('dialog')) {
  // Clicking the dimmed area around a pop-up closes it.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });
  // The thank-you line and the confetti go back to the page with the advocate.
  dialog.addEventListener('close', () => {
    document.body.append($('#badge-pop'), $('#toast'), $('#confetti'));
    if (dialog.id === 'post-modal') onModalClosed();
  });
}

// ----------------------------------------------------------------- start

function tick() {
  const nowOver = countdown(Date.now(), deadlineMs).done || day().phase === 'after';
  const nowDay = preview || dayKey();
  if (nowDay !== today || nowOver !== over) {
    const newDay = nowDay !== today;
    today = nowDay;
    over = nowOver;
    if (over && social.modal) closeDialog($('#post-modal'));
    if (newDay) ui.open.clear();
    refresh(renderAll);
    if (newDay && social.status === 'ready') showSlide();
    if (newDay && !over) toast(CONTENT.newDay);
  }
  renderClock();
  galleryTick();
}

/** Load the posts, the members of Congress and the campaign lists, then bring the gallery to life. */
async function loadSocial() {
  let postsFile;
  try {
    const [posts, members, campaign] = await Promise.all([
      fetch('data/posts.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('posts')))),
      fetch('data/members.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('members')))),
      // Without this file the posts limited to some advocates simply stay hidden.
      fetch('data/campaign.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    postsFile = posts;
    // Districts that post to a senator in place of their representative are set up here,
    // so the representative is never shown or tagged anywhere on the page.
    social.data = applyRedirects(members, campaign);
    social.campaign = campaign ? indexCampaign(campaign) : null;
  } catch {
    social.status = 'failed';
    renderGallery();
    return;
  }
  social.posts = (postsFile.posts || []).filter((p) => p && p.id && p.text);
  // Shuffle once per visit so the same posts are not always first for everyone.
  social.rank = new Map(social.posts.map((p) => [p.id, Math.random()]));
  social.status = 'ready';

  // A returning advocate, or a ZIP code passed in the link (for example from an email).
  const linkZip = (params.get('zip') || '').replace(/\D/g, '').slice(0, 5);
  const saved = readJson(ME_KEY, null);
  if (saved && saved.state && (linkZip.length !== 5 || linkZip === saved.zip)) {
    const delegation = delegationFor(social.data, saved.state, saved.district);
    if (delegation) {
      social.delegation = delegation;
      social.zip = { status: 'found', value: saved.zip || '', options: [], error: '' };
    }
  }

  renderFooter();
  delegationChanged();
  if (!social.delegation && linkZip.length === 5) lookupZip(linkZip, null);

  // A link straight to one post: #post=asap-poll
  const match = location.hash.match(/^#post=(.+)$/);
  if (match) openModal(decodeURIComponent(match[1]));
}

function start() {
  over = countdown(Date.now(), deadlineMs).done || day().phase === 'after';
  renderStatic();
  renderAll();
  renderZip();
  renderGallery();
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  loadSocial();
}

start();
