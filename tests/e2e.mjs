// Browser walk-through of the whole tool. Needs Playwright (not installed by
// this project): run `npm run test:e2e` on a machine that has it.
//
// Starts its own preview server, then checks the countdown, the ZIP code
// lookup, the gallery, the directions pop-up, the checklist, the tally, the
// daily reset and the deadline, with the browser's clock set to chosen days
// of the push.

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

function loadPlaywright() {
  const places = [import.meta.url, '/usr/lib/node_modules/', '/usr/local/lib/node_modules/'];
  for (const place of places) {
    try { return createRequire(place)('playwright'); } catch { /* try the next place */ }
  }
  throw new Error('Playwright is not installed. Install it, then run this again.');
}
const { chromium } = loadPlaywright();

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8000 + Math.floor(Math.random() * 1000);
const BASE = `http://localhost:${PORT}/`;

const server = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 800));

const browser = await chromium.launch();
let failed = false;
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (err) {
    failed = true;
    console.log(`FAIL  ${name}\n      ${err.message.split('\n').slice(0, 6).join('\n      ')}`);
  }
};

/** A fresh browser with its clock set to a moment in the push. */
async function open(when, { url = BASE, viewport = { width: 1280, height: 900 }, storage, timezoneId = 'America/Chicago', reducedMotion = 'no-preference', wait = '.slide' } = {}) {
  const ctx = await browser.newContext({ viewport, timezoneId, reducedMotion });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The brand font files are not in the repository, so their 404s are expected.
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && errors.push(m.text()));
  await page.clock.install({ time: new Date(when) });
  if (storage) {
    await page.addInitScript((items) => {
      for (const [key, value] of Object.entries(items)) {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
      }
    }, storage);
  }
  await page.goto(url);
  if (wait) await page.waitForSelector(wait);
  return { ctx, page, errors };
}
const text = (page, selector) => page.textContent(selector).then((t) => t.replace(/\s+/g, ' ').trim());
const saved = (page, key = 'asapToolkit.record') => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const enterZip = async (page, zip, done = '.members') => {
  await page.locator('#card-zip').pressSequentially(zip);
  await page.waitForSelector(done);
};
/** Start the steps in the pop-up without leaving the page, so "I Posted It!" switches on. */
const startSteps = async (page) => {
  await page.evaluate(() => document.querySelector('[data-do="open"]').addEventListener('click', (e) => e.preventDefault(), { once: true }));
  await page.click('[data-do="open"]');
};
const currentPost = (page) => page.getAttribute('[data-open-post]', 'data-open-post');

try {
  // ---------------------------------------------------------- first visit
  // Wednesday, December 2, 10:15 a.m. in Chicago.
  const { ctx, page, errors } = await open('2026-12-02T10:15:00-06:00');

  await step('the page opens on day 1 with the countdown running', async () => {
    assert.equal(await text(page, '#day-label'), 'Day 1 of 10');
    assert.equal(await text(page, '#today-date'), 'Wednesday, December 2');
    assert.equal(await text(page, '[data-clock="days"]'), '9');
    assert.equal(await text(page, '[data-clock="hours"]'), '12');
    assert.equal(await text(page, '[data-clock="minutes"]'), '44');
    const before = await text(page, '[data-clock="seconds"]');
    await page.clock.runFor(3000);
    assert.notEqual(await text(page, '[data-clock="seconds"]'), before);
    assert.match(await text(page, '#clock-words'), /^9 days, 12 hours and 44 minutes left\.$/);
  });

  await step('posting is the first action, ahead of 4 more', async () => {
    assert.match(await text(page, '#meter'), /0 of 7 done today/);
    assert.match(await text(page, '#social-head'), /Today.s #1 Action Post on Social Media/);
    const order = await page.evaluate(() => [...document.querySelectorAll('#action-social, #actions .action')].map((el) => el.id));
    assert.deepEqual(order, ['action-social', 'action-call', 'action-letter', 'action-share', 'action-bonus']);
    // The post section sits above the rest of the list.
    const tops = await page.evaluate(() => ['#action-social', '#actions'].map((s) => document.querySelector(s).getBoundingClientRect().top));
    assert.ok(tops[0] < tops[1]);
    assert.equal(await text(page, '#impact-num'), '0');
  });

  await step('the reminder sits above Your Impact, and no badges show until one is earned', async () => {
    const tops = await page.evaluate(() => ['#reminder', '#impact'].map((s) => document.querySelector(s).getBoundingClientRect().top));
    assert.ok(tops[0] < tops[1], 'the reminder comes first');
    assert.ok(await page.locator('#reminder').isVisible());
    assert.equal(await page.locator('#impact .badge').count(), 0);
    assert.doesNotMatch(await text(page, '#impact'), /Badges|First Step|Perfect Day|10 Calls/);
    assert.equal(await page.locator('[data-report]').count(), 0, 'nothing to report before the first post');
    assert.ok(await page.locator('#badge-pop').isHidden());
  });

  await step('the gallery shows 1 post at a time, with a placeholder until a ZIP code is entered', async () => {
    assert.equal(await page.locator('.slide').count(), 1);
    assert.equal(await text(page, '#gallery-count'), 'Post 1 of 20');
    assert.equal(await page.locator('.thumb').count(), 20);
    assert.match(await text(page, '.slide__text'), /\[your members of Congress\]/);
    assert.equal(await page.locator('.thumb.is-current').count(), 1);
    assert.equal(await page.locator('.members').count(), 0);
    // A "Share your story" post is always among the first 3.
    const firstThree = await page.evaluate(() => [...document.querySelectorAll('.thumb')].slice(0, 3).map((b) => b.dataset.thumb));
    assert.ok(firstThree.some((id) => ['asap-personal-story', 'asap-caregiver-voice'].includes(id)), firstThree.join(' '));
  });

  await step('the gallery turns to the next post by itself, and stops while the advocate is on it', async () => {
    const first = await currentPost(page);
    await page.clock.runFor(8500);
    assert.equal(await text(page, '#gallery-count'), 'Post 2 of 20');
    assert.notEqual(await currentPost(page), first);
    assert.equal(await page.getAttribute('#gallery-stage', 'aria-live'), 'off');
    // Resting the pointer on the gallery holds it still.
    await page.hover('.slide__title');
    await page.clock.runFor(20000);
    assert.equal(await text(page, '#gallery-count'), 'Post 2 of 20');
    await page.mouse.move(5, 5);
    await page.clock.runFor(8500);
    assert.equal(await text(page, '#gallery-count'), 'Post 3 of 20');
  });

  await step('the pause button and the arrows put the advocate in charge', async () => {
    assert.equal(await text(page, '[data-gallery-auto]'), 'Pause');
    await page.click('[data-gallery-auto]');
    assert.equal(await text(page, '[data-gallery-auto]'), 'Play');
    await page.mouse.move(5, 5);
    await page.evaluate(() => document.activeElement.blur());
    await page.clock.runFor(20000);
    assert.equal(await text(page, '#gallery-count'), 'Post 3 of 20');
    await page.click('[data-gallery-auto]');
    assert.equal(await text(page, '[data-gallery-auto]'), 'Pause');

    await page.click('[data-gallery-step="1"]');
    assert.equal(await text(page, '#gallery-count'), 'Post 4 of 20');
    assert.equal(await text(page, '[data-gallery-auto]'), 'Play', 'turning by hand stops the rotation');
    assert.equal(await page.getAttribute('#gallery-stage', 'aria-live'), 'polite');
    await page.click('[data-gallery-step="-1"]');
    await page.click('[data-gallery-step="-1"]');
    await page.click('[data-gallery-step="-1"]');
    await page.click('[data-gallery-step="-1"]');
    assert.equal(await text(page, '#gallery-count'), 'Post 20 of 20', 'the gallery goes round');
    await page.keyboard.press('ArrowRight');
    assert.equal(await text(page, '#gallery-count'), 'Post 1 of 20');
    await page.locator('.thumb').nth(5).click();
    assert.equal(await text(page, '#gallery-count'), 'Post 6 of 20');
    assert.equal(await page.locator('.thumb').nth(5).getAttribute('aria-current'), 'true');
    await page.evaluate(() => document.activeElement.blur());
    await page.mouse.move(5, 5);
    await page.clock.runFor(20000);
    assert.equal(await text(page, '#gallery-count'), 'Post 6 of 20');
  });

  await step('a ZIP code tags the representative and brings in the posts written for them', async () => {
    await enterZip(page, '62701');
    assert.equal(await page.locator('#zip-box .member').count(), 1);
    assert.match(await text(page, '#zip-box'), /Your Representative.*Rep\. Nikki Budzinski.*Illinois, District 13.*Tagged in every post/);
    // Rep. Budzinski cosponsors the bill, so the thank-you post joins and the gallery turns to it.
    assert.match(await text(page, '#gallery-count'), /^Post \d+ of 21$/);
    assert.equal(await currentPost(page), 'asap-thank-cosponsor');
    assert.match(await text(page, '.slide__text'), /Thank you, @RepNikkiB, for cosponsoring/);
    assert.deepEqual(await saved(page, 'asapToolkit.me'), { zip: '62701', state: 'IL', district: '13' });
  });

  await step('the calls are named for the advocate\'s own members', async () => {
    await page.click('[data-toggle="call"]');
    assert.match(await text(page, '.calls'), /Rep\. Nikki Budzinski.*Sen\. Richard J\. Durbin.*Sen\. Tammy Duckworth/);
    assert.equal(await page.locator('[data-one-call]').count(), 0);
    assert.equal(await page.getAttribute('#action-call a.alz-btn--primary', 'href'), 'https://alz-action.quorum.us/CallASAP/');
    assert.equal(await page.locator('#action-call a[href^="tel:"]').count(), 0, 'no office numbers');
    await page.click('[data-toggle="call"]');
  });

  await step('Share This Post opens the directions with the post written and tagged', async () => {
    await page.click('[data-open-post]');
    await page.waitForSelector('#post-modal[open] .pstep');
    assert.equal(await text(page, '#modal-title'), 'Thank a cosponsor');
    assert.equal(await page.locator('.platform').count(), 5);
    assert.match(await text(page, '.preview__text'), /@RepNikkiB/);
    assert.match(await text(page, '.preview__meta'), /^\d+ of 280 characters$/);
    const href = await page.getAttribute('[data-do="open"]', 'href');
    assert.ok(href.startsWith('https://x.com/intent/post?text='));
    assert.ok(decodeURIComponent(href).includes('@RepNikkiB'));
    assert.ok(await page.locator('[data-do="confirm"]').isDisabled(), 'the last button waits until the steps are started');
    assert.match(page.url(), /#post=asap-thank-cosponsor$/);
  });

  await step('I Posted It! checks the post off, adds it to the tally and celebrates', async () => {
    await startSteps(page);
    await page.click('[data-do="confirm"]');
    await page.waitForSelector('#posted');
    assert.match(await text(page, '#posted'), /Thank You for Speaking Up!.*1 action taken so far.*Badge Unlocked!.*First Step You took your first action\./);
    assert.ok(await page.locator('#post-modal .confetti__bit').count() > 0, 'confetti shows inside the pop-up');
    assert.match(await text(page, '#tab-x'), /Shared/);
    assert.match(await text(page, '#meter'), /1 of 7 done today/);
    assert.equal(await text(page, '#impact-num'), '1');
    assert.ok((await saved(page)).days['2026-12-02'].done.social > 0);
    assert.deepEqual(await saved(page, 'asapToolkit.shares'), { 'asap-thank-cosponsor:x': '2026-12-02' });
    assert.ok(await page.locator('.thumb.is-shared[data-thumb="asap-thank-cosponsor"]').count());
    // The thank-you offers the report form, and so does the post section from now on.
    const REPORT = 'https://portal.alzimpact.org/advocate/action-reports/federal/create?portal=advocate';
    assert.equal(await text(page, '#posted [data-report]'), 'Report Your Post');
    assert.equal(await page.getAttribute('#posted [data-report]', 'href'), REPORT);
    assert.equal(await page.getAttribute('#posted [data-report]', 'target'), '_blank');
    assert.equal(await page.getAttribute('#social-foot [data-report]', 'href'), REPORT);
    assert.match(await text(page, '#social-foot'), /Posted today.*Report Your Post.*AIM advocate portal/);
    // The badge is now listed in Your Impact, and it is the only one there.
    assert.match(await text(page, '#impact'), /Badges First Step You took your first action\./);
    assert.equal(await page.locator('#impact .badge').count(), 1);
  });

  await step('the same post on another platform is another post on the tally', async () => {
    await page.click('#posted [data-platform="facebook"]');
    await page.waitForSelector('.pstep');
    assert.match(await text(page, '#how-title'), /How to Post on Facebook/);
    // Facebook cannot be tagged ahead of time, so the name is written out.
    assert.match(await text(page, '.preview__text'), /Thank you, Rep\. Nikki Budzinski, for cosponsoring/);
    await page.click('.pstep [data-do="copy-text"]');
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^Thank you, Rep\. Nikki Budzinski/);
    assert.match(await text(page, '#post-modal #toast'), /Copied to your clipboard/);
    await page.click('[data-do="confirm"]');
    await page.waitForSelector('#posted');
    assert.deepEqual(Object.keys((await saved(page)).days['2026-12-02'].done).sort(), ['social', 'social-2']);
    assert.equal(await text(page, '#impact-num'), '2');
    assert.match(await text(page, '#meter'), /1 of 7 done today/, 'the checklist counts posting once');
    // Back on X, today's share is already counted.
    await page.click('#tab-x');
    assert.match(await text(page, '#modal-how'), /You shared this post on X today/);
    assert.equal(await page.locator('[data-do="confirm"]').count(), 0);
  });

  await step('Choose Another Post goes back to the gallery on a post not shared yet', async () => {
    await page.click('#tab-facebook');
    await page.waitForSelector('.pstep');
    // After a share the thank-you is gone once another platform is picked, so share on LinkedIn to get back to it.
    await page.click('#tab-linkedin');
    await startSteps(page);
    await page.click('[data-do="confirm"]');
    await page.waitForSelector('#posted');
    await page.click('[data-after-post="another"]');
    await page.waitForSelector('#post-modal:not([open])', { state: 'attached' });
    assert.notEqual(await currentPost(page), 'asap-thank-cosponsor');
    assert.equal(await page.locator('.slide__shared').count(), 0);
    assert.match(await text(page, '#social-foot'), /3 posts today/);
    assert.ok(!page.url().includes('#post='));
    assert.equal(await page.evaluate(() => document.getElementById('toast').parentElement.tagName), 'BODY');
    // The next action is open and waiting.
    assert.equal(await page.getAttribute('[data-toggle="call"]', 'aria-expanded'), 'true');
    // The shared post says so in the gallery.
    await page.click('[data-gallery-step="-1"]');
    assert.match(await text(page, '.slide__shared'), /You shared this on X, Facebook \+ LinkedIn\./);
    assert.equal(await text(page, '[data-open-post]'), 'Share This Post Again');
  });

  await step('Undo takes back the day\'s posts', async () => {
    await page.click('[data-undo-social]');
    assert.equal(await text(page, '#impact-num'), '0');
    assert.match(await text(page, '#meter'), /0 of 7 done today/);
    assert.deepEqual((await saved(page)).days, {});
    assert.deepEqual(await saved(page, 'asapToolkit.shares'), {});
    assert.equal(await page.locator('.thumb.is-shared').count(), 0);
    assert.equal(await text(page, '[data-open-post]'), 'Share This Post');
    assert.equal(await page.locator('#impact .badge').count(), 0, 'a badge that is no longer earned goes away');
    assert.equal(await page.locator('#social-foot [data-report]').count(), 0, 'with no post on record there is nothing to report');
  });

  await step('a post made some other way can be checked off by hand', async () => {
    await page.click('[data-done="social"]');
    assert.match(await text(page, '#social-foot'), /Posted today/);
    // The badge pops up in a card of its own, and joins the list in Your Impact.
    assert.ok(await page.locator('#badge-pop.is-visible').count());
    assert.match(await text(page, '#badge-pop'), /Badge Unlocked! First Step You took your first action\./);
    assert.match(await text(page, '#toast'), /Next: Call Your Members of Congress/);
    assert.equal(await page.locator('#impact .badge.is-new[data-badge="first-step"]').count(), 1);
    await page.click('[data-close-badge-pop]');
    assert.equal(await page.locator('#badge-pop.is-visible').count(), 0);
    assert.ok(await page.locator('#action-social.is-done').count());
    assert.equal(await text(page, '#impact-num'), '1');
  });

  await step('checking off the calls counts each one and opens the next action', async () => {
    await page.click('[data-done="call-rep"]');
    await page.click('[data-done="call-sen1"]');
    assert.match(await text(page, '#toast'), /1 more call to go\./);
    await page.click('[data-done="call-sen2"]');
    assert.equal(await page.getAttribute('[data-toggle="call"]', 'aria-expanded'), 'false');
    assert.equal(await page.getAttribute('[data-toggle="letter"]', 'aria-expanded'), 'true');
    assert.equal(await page.getAttribute('#action-letter a.alz-btn--primary', 'href'), 'https://alz-action.quorum.us/campaign/ASAP/');
    assert.match(await text(page, '#toast'), /Next: Send a Letter/);
  });

  await step('the invitation carries this page\'s address', async () => {
    await page.click('[data-done="letter"]');
    assert.match(await text(page, '#badge-pop'), /Badge Unlocked! Triple Play You posted, called \+ wrote in 1 day\./);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#impact .badge')].map((b) => b.dataset.badge)), ['first-step', 'triple-play']);
    // The card puts itself away.
    await page.clock.runFor(9000);
    assert.equal(await page.locator('#badge-pop.is-visible').count(), 0);
    assert.equal(await page.getAttribute('[data-toggle="share"]', 'aria-expanded'), 'true');
    const message = await text(page, '#share-box .script__lines');
    assert.ok(message.includes(BASE));
    // December 2: 9 days are left after today.
    assert.match(message, /do the same\. There are only 9 days left until Congress.s December 11 funding deadline\. \[Add a line/);
    assert.match(await page.getAttribute('#share-box a.alz-btn--primary', 'href'), /^sms:\?&body=Hi%20.*only%209%20days%20left/);
    await page.click('[data-share-tab="email"]');
    await page.click('[data-copy="share"]');
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^A few minutes a day for families[^]*part of it\. There are only 9 days left until[^]*deadline\.\n\nThis page has/);
    await page.click('[data-share-tab="social"]');
    assert.match(await text(page, '#share-box .script__lines'), /Alzheimer.s\. There are only 9 days left until .* deadline\. Will you join me\?/);
  });

  await step('checking off everything earns a Perfect Day', async () => {
    await page.click('[data-done="share"]');
    assert.match(await text(page, '#action-bonus'), /Extra Credit.*Add a Daily Reminder/);
    await page.click('[data-done="bonus"]');
    await page.waitForSelector('#done-dialog[open]');
    assert.match(await text(page, '#done-dialog'), /You Finished Today.s Checklist!.*7 actions taken so far.*Badge Unlocked!.*Perfect Day You checked off every action in 1 day\./);
    assert.equal((await saved(page)).days['2026-12-02'].perfect, true);
    assert.match(await text(page, '#meter'), /7 of 7 done today/);
  });

  await step('the impact card can be opened and saved', async () => {
    await page.click('#done-dialog [data-open-card]');
    await page.waitForSelector('#card-preview img');
    assert.match(await page.getAttribute('#card-preview img', 'alt'), /I.ve taken 7 actions/);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-card="save"]')]);
    assert.equal(file.suggestedFilename(), 'asap-act-impact.png');
    await page.click('#card-dialog [data-close-dialog]');
  });

  await step('the reminder downloads a calendar file that repeats through December 11', async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-remind="ics"]')]);
    assert.equal(file.suggestedFilename(), 'asap-act-daily-reminder.ics');
    const body = await readFile(await file.path(), 'utf8');
    // 10:15 a.m. has passed the 9:00 a.m. reminder, so it starts tomorrow.
    assert.match(body, /DTSTART:20261203T090000/);
    assert.match(body, /RRULE:FREQ=DAILY;UNTIL=20261211T235900/);
    assert.ok(body.includes(BASE));
  });

  await step('once the reminder is set its panel goes away, and can be asked back', async () => {
    assert.ok(await page.locator('#reminder').isHidden());
    assert.equal((await saved(page, 'asapToolkit.prefs')).reminderSet, true);
    assert.match(await text(page, '#toast'), /Reminder ready/);
    assert.equal(await text(page, '[data-fid="reminder-again"]'), 'Set Up the Daily Reminder Again');
    await page.click('[data-fid="reminder-again"]');
    assert.ok(await page.locator('#reminder').isVisible());
    assert.ok(await page.locator('#reminder-again').isHidden());
    assert.equal(await page.locator('[data-remind="google"]').count(), 1);
  });

  await step('at midnight the checklist starts fresh and the tally stays', async () => {
    await page.clock.fastForward(14 * 60 * 60 * 1000); // past midnight, into December 3
    await page.clock.runFor(1500);
    assert.equal(await text(page, '#today-date'), 'Thursday, December 3');
    assert.equal(await text(page, '#day-label'), 'Day 2 of 10');
    assert.match(await text(page, '#meter'), /0 of 7 done today/);
    assert.equal(await text(page, '#impact-num'), '7');
    assert.match(await text(page, '.nudge'), /Yesterday you took 7 actions\. You.re on a 1-day streak\./);
    assert.equal(await page.locator('#action-social.is-done').count(), 0);
    assert.match(await text(page, '#social-foot'), /I Already Posted Today/);
    // Yesterday's post can still be reported.
    assert.equal(await page.locator('#social-foot [data-report]').count(), 1);
    // The invitation counts down by itself: 8 days are left now.
    await page.click('[data-toggle="share"]');
    assert.match(await text(page, '#share-box .script__lines'), /There are only 8 days left until/);
  });

  await step('no errors on the page', async () => assert.deepEqual(errors, []));
  await ctx.close();

  // ------------------------------------------------- a returning advocate
  await step('the next visit remembers the ZIP code and opens on a post not shared yet', async () => {
    const storage = {
      'asapToolkit.me': { zip: '62701', state: 'IL', district: '13' },
      'asapToolkit.shares': { 'asap-thank-cosponsor:x': '2026-12-02', 'asap-poll:facebook': '2026-12-02' },
      'asapToolkit.record': { v: 1, days: { '2026-12-02': { done: { social: 1, 'social-2': 2 }, perfect: false } } },
      'asapToolkit.prefs': { reminderSet: true },
    };
    const { ctx: c, page: p, errors: e } = await open('2026-12-03T09:00:00-06:00', { storage });
    await p.waitForSelector('.members');
    assert.match(await text(p, '#zip-box'), /Rep\. Nikki Budzinski/);
    // The reminder was set on an earlier visit, so its panel stays away.
    assert.ok(await p.locator('#reminder').isHidden());
    assert.ok(await p.locator('[data-fid="reminder-again"]').isVisible());
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#impact .badge')].map((b) => b.dataset.badge)), ['first-step']);
    assert.equal(await text(p, '#impact-num'), '2');
    assert.match(await text(p, '.impact__types'), /2 Posts/);
    const order = await p.evaluate(() => [...document.querySelectorAll('.thumb')].map((b) => b.dataset.thumb));
    assert.deepEqual(order.slice(-2).sort(), ['asap-poll', 'asap-thank-cosponsor'], 'shared posts go to the back');
    assert.ok(!['asap-poll', 'asap-thank-cosponsor'].includes(await currentPost(p)));
    assert.equal(await p.locator('.thumb.is-shared').count(), 2);
    // Sharing yesterday's post again today is allowed and counts.
    await p.goto(`${BASE}#post=asap-poll`);
    await p.reload();
    await p.waitForSelector('#post-modal[open] .pstep');
    await p.click('#tab-facebook');
    assert.match(await text(p, '#modal-how'), /You shared this post on Facebook on Wednesday, December 2/);
    await p.click('.pstep [data-do="copy-text"]');
    await p.click('[data-do="confirm"]');
    await p.waitForSelector('#posted');
    assert.equal(await text(p, '#impact-num'), '3');
    assert.match(await text(p, '.impact__streak'), /2 days in a row/);
    assert.deepEqual(e, []);
    await c.close();
  });

  // ------------------------------------------------- other kinds of ZIP code
  await step('a ZIP code in more than 1 district asks which representative', async () => {
    const { ctx: c, page: p, errors: e } = await open('2026-12-04T12:00:00-06:00');
    await enterZip(p, '60614', '.zip__option');
    assert.equal(await p.locator('.zip__option').count(), 3);
    assert.match(await text(p, '#zip-box'), /Who Is Your Representative\?.*covers more than 1 congressional district/);
    // Rep. Davis sits on Ways & Means as a Democrat, so the committee posts come first and tag the Ranking Member.
    await p.locator('.zip__option', { hasText: 'Danny K. Davis' }).click();
    await p.waitForSelector('.members');
    assert.equal(await text(p, '#gallery-count'), 'Post 1 of 25');
    const first = await currentPost(p);
    assert.match(first, /^asap-committee-/);
    assert.match(await text(p, '.slide__text'), /@RepDannyDavis/);
    if (first !== 'asap-committee-personal-story') {
      assert.match(await text(p, '.slide__text'), /Ranking Member @RepRichardNeal/);
      assert.doesNotMatch(await text(p, '.slide__text'), /Energy & Commerce|\[committee\]/);
    }
    // Changing the ZIP code clears it everywhere.
    await p.click('[data-zip-reset]');
    assert.equal(await text(p, '#gallery-count'), 'Post 1 of 20');
    assert.equal(await p.locator('.members').count(), 0);
    assert.equal(await saved(p, 'asapToolkit.me'), null);
    assert.deepEqual(e, []);
    await c.close();
  });

  await step('a ZIP code that cannot be matched offers a state list instead', async () => {
    const { ctx: c, page: p } = await open('2026-12-04T12:00:00-06:00');
    await enterZip(p, '00000', '[data-zip-manual]');
    assert.match(await text(p, '#zip-box'), /We could not match ZIP code 00000/);
    await p.click('[data-zip-manual]');
    await p.selectOption('[data-zip-state]', 'AK');
    await p.waitForSelector('.members');
    assert.match(await text(p, '#zip-box'), /Alaska \(at-large\)/);
    await c.close();
  });

  await step('an advocate in D.C. has 1 call and their delegate is tagged', async () => {
    const { ctx: c, page: p } = await open('2026-12-08T11:00:00-05:00', { timezoneId: 'America/New_York' });
    assert.match(await text(p, '#meter'), /0 of 7 done today/);
    await p.click('[data-toggle="call"]');
    assert.equal(await p.locator('.callrow').count(), 3);
    assert.equal(await p.locator('[data-one-call]').count(), 1, 'before a ZIP code the advocate can switch to 1 call');
    await enterZip(p, '20001');
    assert.match(await text(p, '#meter'), /0 of 5 done today/);
    assert.equal(await p.locator('.callrow').count(), 1);
    assert.match(await text(p, '.calls'), /Del\. Eleanor Holmes Norton/);
    await c.close();
  });

  // ------------------------------------------------- who is asked to urge whom
  await step('the ask names the House leader to urge, and goes straight to House leaders', async () => {
    const preview = async (zip, platform = 'x') => {
      const { ctx: c, page: p } = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}?zip=${zip}#post=asap-gap`, wait: '#post-modal[open] .pstep' });
      if (platform !== 'x') await p.click(`#tab-${platform}`);
      const out = { text: await text(p, '.preview__text'), tagged: await text(p, '.tagging'), how: await text(p, '#modal-how') };
      await c.close();
      return out;
    };
    // MT-1 is a Republican who is not on either committee: urge the Speaker.
    const speaker = await preview('59901');
    assert.match(speaker.text, /@RepRyanZinke, please urge @SpeakerJohnson to include the #ASAPAct in the year-end package/);
    assert.match(speaker.tagged, /Rep\. Ryan K\. Zinke.*@RepRyanZinke.*Speaker Mike Johnson.*@SpeakerJohnson/);
    assert.match(speaker.how, /tags for Rep\. Ryan K\. Zinke and Speaker Mike Johnson/);
    // NJ-7 is a Republican on Energy & Commerce: urge that committee's Chair.
    const chair = await preview('07023');
    assert.match(chair.text, /@CongressmanKean, please urge Chair @RepGuthrie to include the #ASAPAct/);
    assert.match(chair.tagged, /Chair Brett Guthrie.*@RepGuthrie/);
    // MA-3 is a Democrat on Energy & Commerce: urge that committee's Ranking Member.
    assert.match((await preview('01430')).text, /@RepLoriTrahan, please urge Ranking Member @FrankPallone to include the #ASAPAct/);
    // VA-8 is a Democrat on Ways & Means, which has its own Ranking Member.
    assert.match((await preview('22041')).text, /@RepDonBeyer, please urge Ranking Member @RepRichardNeal to include the #ASAPAct/);
    // LA-1 is the Majority Leader, a Republican on neither committee: urge the Speaker.
    assert.match((await preview('70005')).text, /@SteveScalise, please urge @SpeakerJohnson to include the #ASAPAct/);
    // IL-13 is a Democrat on neither committee: urge the Minority Leader.
    const democrat = await preview('62701');
    assert.match(democrat.text, /@RepNikkiB, please urge Minority Leader @RepJeffries to include the #ASAPAct/);
    assert.match(democrat.tagged, /Minority Leader Hakeem S\. Jeffries.*@RepJeffries/);
    // Facebook cannot be tagged ahead of time, so the name is written out with the role
    // and the directions walk the advocate through tagging him.
    const facebook = await preview('59901', 'facebook');
    assert.match(facebook.text, /Rep\. Ryan K\. Zinke, please urge Speaker Mike Johnson to include/);
    assert.match(facebook.how, /Speaker Mike Johnson: pick the Page at facebook\.com\/SpeakerJohnson/);
    // Instagram tags his Speaker account there, which is spelled differently.
    const instagram = await preview('59901', 'instagram');
    assert.match(instagram.text, /@RepRyanZinke, please urge @speakermjohnson to include/);
    assert.match(instagram.tagged, /Speaker Mike Johnson.*@speakermjohnson/);
    assert.match((await preview('62701', 'instagram')).text, /please urge Minority Leader @repjeffries to include/);
    assert.match((await preview('62701', 'facebook')).how, /Minority Leader Hakeem S\. Jeffries: pick the Page at facebook\.com\/RepJeffries/);
    // NJ-6 is the Ranking Member of Energy & Commerce, so the ask goes straight to him.
    const leader = await preview('07001');
    assert.match(leader.text, /please include the #ASAPAct in the year-end package/);
    assert.doesNotMatch(leader.text, /urge/);
    // Before a ZIP code is entered there is nobody to name yet.
    const { ctx: c, page: p } = await open('2026-12-05T10:00:00-06:00');
    await p.locator('.thumb[data-thumb="asap-gap"]').click();
    assert.match(await text(p, '.slide__text'), /\[your members of Congress\], please urge \[House leadership\] to include/);
    await c.close();
  });

  // --------------------------------------------------------- priority senators
  await step('after posting, an advocate is offered the same post for their Senate Finance senator', async () => {
    // While the offer is in preview, it shows only on a link that carries ?senate=preview.
    const flag = (await import('../js/config.js')).CONFIG.senateOffer === 'preview' ? '&senate=preview' : '';
    const visit = async (zip, post = 'asap-gap', withFlag = true) => {
      const { ctx: c, page: p, errors: e } = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}?zip=${zip}${withFlag ? flag : ''}#post=${post}`, wait: '#post-modal[open] .pstep' });
      return { c, p, e };
    };
    const share = async (p) => {
      await startSteps(p);
      await p.click('[data-do="confirm"]');
      await p.waitForSelector('#posted');
    };

    // Montana: Sen. Daines is a Republican on Finance, Sen. Sheehy is not on it.
    const { c, p, e } = await visit('59001');
    assert.equal(await p.locator('[data-senators]').count(), 0, 'nothing about senators until the post to the House is shared');
    await share(p);
    assert.match(await text(p, '.posted__senate'), /Now Your Senator Sen\. Steve Daines sits on the Senate Finance Committee, a key committee for the ASAP Act\. Send them this same post\. Post to Sen\. Steve Daines/);
    assert.doesNotMatch(await text(p, '.posted__senate'), /Sheehy/);

    // One click turns the same post to the senator, who is asked to urge the Chair. The Chair is tagged too.
    await p.click('[data-senators]');
    await p.waitForSelector('#senate-note');
    assert.equal(await text(p, '#modal-category'), 'For Your Senator');
    assert.equal(await text(p, '#modal-title'), 'Lead with the gap');
    assert.match(await text(p, '.preview__text'), /Only Congress can fix that\. @SteveDaines, please urge Chair @MikeCrapo to include the #ASAPAct in the year-end package\.$/);
    assert.doesNotMatch(await text(p, '.preview__text'), /Speaker|Sheehy|leadership/);
    assert.match(await text(p, '.tagging'), /Sen\. Steve Daines.*@SteveDaines.*Chair Mike Crapo.*@MikeCrapo/);
    assert.match(await text(p, '#senate-note'), /This version of the post tags Sen\. Steve Daines and Chair Mike Crapo\./);
    assert.ok(decodeURIComponent(await p.getAttribute('[data-do="open"]', 'href')).includes('@SteveDaines, please urge Chair @MikeCrapo to include'));
    assert.ok(await p.locator('[data-do="confirm"]').isDisabled(), 'it has not been posted yet');
    assert.doesNotMatch(await text(p, '#tab-x'), /Shared/, 'the Senate post is counted on its own');

    // Sharing it counts as another post, and the offer is not made twice.
    await share(p);
    assert.equal(await p.locator('[data-senators]').count(), 0);
    assert.equal(await text(p, '#impact-num'), '2');
    assert.deepEqual(await saved(p, 'asapToolkit.shares'), { 'asap-gap:x': '2026-12-05', 'asap-gap--senate-d000618:x': '2026-12-05' });
    assert.match(await text(p, '#social-foot'), /2 posts today/);
    // On Facebook the names are written out for the advocate to tag.
    await p.click('#posted [data-platform="facebook"]');
    assert.match(await text(p, '.preview__text'), /Sen\. Steve Daines, please urge Chair Mike Crapo to include the #ASAPAct/);
    assert.deepEqual(e, []);
    await c.close();

    // Massachusetts: Sen. Warren is a Democrat on Finance, so she is asked to urge the Ranking Member.
    // The advocate's representative is on a House committee, and that committee post hands over
    // to the post for everyone on the same subject.
    const ma = await visit('01430', 'asap-committee-gap');
    await share(ma.p);
    assert.match(await text(ma.p, '.posted__senate'), /Sen\. Elizabeth Warren/);
    await ma.p.click('[data-senators]');
    assert.equal(await text(ma.p, '#modal-title'), 'Lead with the gap');
    assert.match(await text(ma.p, '.preview__text'), /@SenWarren, please urge Ranking Member @RonWyden to include the #ASAPAct/);
    assert.doesNotMatch(await text(ma.p, '.preview__text'), /Committee|Pallone|Markey/);
    await ma.c.close();

    // Idaho and Oregon: the Chair and the Ranking Member are asked directly, with nobody else tagged.
    for (const [zip, handle, name] of [['83201', '@MikeCrapo', 'Sen. Mike Crapo'], ['97001', '@RonWyden', 'Sen. Ron Wyden']]) {
      const leader = await visit(zip);
      await share(leader.p);
      await leader.p.click('[data-senators]');
      assert.match(await text(leader.p, '.preview__text'), new RegExp(`Only Congress can fix that\\. ${handle}, please include the #ASAPAct in the year-end package\\.$`), zip);
      assert.doesNotMatch(await text(leader.p, '.preview__text'), /urge/);
      assert.match(await text(leader.p, '#senate-note'), new RegExp(`tags ${name.replace('.', '\\.')}\\.$`));
      await leader.c.close();
    }

    // Vermont has two senators on Finance: each gets a post of their own, one after the other.
    const vt = await visit('05001');
    await share(vt.p);
    assert.match(await text(vt.p, '.posted__senate'), /Now Your Senator Sen\. Bernard Sanders/);
    await vt.p.click('[data-senators]');
    assert.match(await text(vt.p, '.preview__text'), /@SenSanders, please urge Ranking Member @RonWyden to include/);
    assert.doesNotMatch(await text(vt.p, '.preview__text'), /Welch/);
    await share(vt.p);
    assert.match(await text(vt.p, '.posted__senate'), /Now Your Other Senator Sen\. Peter Welch.*Post to Sen\. Peter Welch/);
    await vt.p.click('[data-senators]');
    assert.match(await text(vt.p, '.preview__text'), /@PeterWelch, please urge Ranking Member @RonWyden to include/);
    await share(vt.p);
    assert.equal(await vt.p.locator('[data-senators]').count(), 0);
    assert.equal(await text(vt.p, '#impact-num'), '3');
    await vt.c.close();

    // The address keeps the preview flag when the pop-up closes, so the next post is offered it too.
    if (flag) {
      const kept = await visit('59001');
      await kept.p.click('#modal-close');
      assert.match(kept.p.url(), /senate=preview/);
      await kept.c.close();
      // Without the flag an advocate in the same place is offered nothing.
      const plain = await visit('59001', 'asap-gap', false);
      await share(plain.p);
      assert.equal(await plain.p.locator('[data-senators]').count(), 0, 'no offer on the ordinary link');
      assert.doesNotMatch(await text(plain.p, '#posted'), /Senator|Finance/);
      await plain.c.close();
    }

    // No senator on Finance (Illinois), a thank-you post (Massachusetts), and D.C.: no offer.
    for (const [zip, post] of [['62701', 'asap-gap'], ['01003', 'asap-thank-cosponsor'], ['20001', 'asap-gap']]) {
      const none = await visit(zip, post);
      await share(none.p);
      assert.equal(await none.p.locator('[data-senators]').count(), 0, `${zip} ${post}`);
      assert.doesNotMatch(await text(none.p, '#posted'), /Senator/, `${zip} ${post}`);
      await none.c.close();
    }
  });

  // ----------------------------------------- a district that posts to its senator
  await step('California\'s 34th District posts to Sen. Schiff, and its representative is nowhere on the page', async () => {
    const nowhere = async (p, where) => assert.doesNotMatch(await p.evaluate(() => document.body.innerText), /Gomez/i, where);

    // 90033 lies wholly in the district.
    const { ctx: c, page: p, errors: e } = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}?zip=90033`, wait: '.members' });
    assert.match(await text(p, '#zip-box'), /Your Senator.*Sen\. Adam B\. Schiff.*U\.S\. Senate, California.*Tagged in every post/);
    assert.equal(await p.locator('#zip-box .member').count(), 1);
    assert.doesNotMatch(await text(p, '#zip-box'), /vacant|Padilla/);
    // Only the posts for everyone, each asking the senator to urge leadership.
    assert.equal(await text(p, '#gallery-count'), 'Post 1 of 20');
    await p.locator('.thumb[data-thumb="asap-gap"]').click();
    assert.match(await text(p, '.slide__text'), /Only Congress can fix that\. @SenAdamSchiff, please urge leadership to include the #ASAPAct in the year-end package\.$/);
    assert.match(await text(p, '.slide__badges'), /Tags your senator$/);
    // The calls on the list are the two senators.
    assert.match(await text(p, '#meter'), /0 of 6 done today/);
    await p.click('[data-toggle="call"]');
    assert.equal(await p.locator('.callrow').count(), 2);
    assert.match(await text(p, '.calls'), /Sen\. Alex Padilla.*Sen\. Adam B\. Schiff/);
    await nowhere(p, 'the page');

    // The pop-up tags the senator alone, on every platform.
    await p.click('[data-open-post]');
    await p.waitForSelector('#post-modal[open] .pstep');
    assert.match(await text(p, '.preview__text'), /@SenAdamSchiff, please urge leadership to include the #ASAPAct/);
    assert.match(await text(p, '.tagging'), /^Tagging in this post ?Sen\. Adam B\. Schiff ?@SenAdamSchiff$/);
    assert.ok(decodeURIComponent(await p.getAttribute('[data-do="open"]', 'href')).includes('@SenAdamSchiff, please urge leadership to include'));
    for (const platform of ['facebook', 'linkedin', 'instagram', 'bluesky']) {
      await p.click(`#tab-${platform}`);
      assert.match(await text(p, '.preview__text'), /(Sen\. Adam B\. Schiff|@SenAdamSchiff), please urge leadership to include/, platform);
      await nowhere(p, platform);
    }
    await p.click('#tab-x');
    await startSteps(p);
    await p.click('[data-do="confirm"]');
    await p.waitForSelector('#posted');
    assert.equal(await p.locator('[data-senators]').count(), 0, 'California has no senator on Finance');
    await nowhere(p, 'the thank-you screen');
    assert.deepEqual(e, []);
    await c.close();

    // 90004 is split between the 30th and the 34th, so the advocate is asked which.
    const split = await open('2026-12-05T10:00:00-06:00');
    await enterZip(split.page, '90004', '.zip__option');
    assert.match(await text(split.page, '#zip-box'), /Sen\. Adam B\. Schiff California, District 34/);
    await nowhere(split.page, 'the list of districts');
    await split.page.locator('.zip__option', { hasText: 'District 34' }).click();
    await split.page.waitForSelector('.members');
    assert.match(await text(split.page, '#zip-box'), /Your Senator.*Sen\. Adam B\. Schiff/);
    // Choosing the district next door works as it always did.
    await split.page.click('[data-zip-reset]');
    await enterZip(split.page, '90004', '.zip__option');
    await split.page.locator('.zip__option', { hasText: 'District 30' }).click();
    await split.page.waitForSelector('.members');
    assert.match(await text(split.page, '#zip-box'), /Your Representative.*Rep\./);
    await split.ctx.close();

    // A link to a post written for House committee members does not open there.
    const link = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}?zip=90033#post=asap-committee-gap`, wait: '.members' });
    assert.ok(await link.page.locator('#post-modal').isHidden());
    assert.match(await text(link.page, '#toast'), /written for a different Member of Congress/);
    await link.ctx.close();
  });

  // --------------------------------------------------------------- links
  await step('a link with ?zip= and #post= opens ready to go', async () => {
    const { ctx: c, page: p } = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}?zip=99501#post=asap-thank-cosponsor`, wait: '#post-modal[open] .pstep' });
    assert.match(await text(p, '.preview__text'), /@repnickbegich/);
    await c.close();
  });

  await step('a quote post opens X with the quoted post, and a post made for X alone offers only X', async () => {
    // Alaska: Rep. Begich. The post that quotes the AIM video is a quote post on X.
    const { ctx: c, page: p, errors: e } = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}?zip=99501#post=asap-science-forward`, wait: '#post-modal[open] .pstep' });
    assert.equal(await p.locator('#platforms [data-platform]').count(), 5, 'every platform is offered');
    assert.match(await text(p, '.preview__text'), /^I join @joannepikedrph .* calling on @repnickbegich to ask leadership to include it/);
    assert.match(await text(p, '#preview-quote'), /Quotes a post from @ALZIMPACT/);
    assert.equal(await p.locator('.preview__image').count(), 0, 'the quoted post takes the place of the graphic');
    assert.match(await text(p, '.preview__meta'), /^\d+ of 280 characters, counting the quoted post$/);
    assert.ok(Number((await text(p, '.preview__meta')).split(' ')[0]) <= 280);
    const link = new URL(await p.getAttribute('[data-do="open"]', 'href'));
    assert.equal(link.searchParams.get('url'), 'https://x.com/ALZIMPACT/status/2128506612633489701');
    assert.match(link.searchParams.get('text'), /@repnickbegich/);
    assert.ok(!link.searchParams.get('text').includes('x.com'), 'the address is sent on its own');
    assert.match(await text(p, '#modal-how'), /Check the quoted post/);
    assert.equal(await p.locator('#modal-how [data-do="copy-image"], #modal-how [data-do="download-image"]').count(), 0, 'no picture steps on X');
    // Everywhere else it is an ordinary post with its graphic and no quoted post.
    await p.click('#tab-facebook');
    assert.equal(await p.locator('#preview-quote').count(), 0);
    assert.equal(await p.locator('.preview__image').count(), 1);
    assert.match(await text(p, '.preview__text'), /^I.m a proud #ENDALZ advocate/);
    assert.ok(await p.locator('#modal-how [data-do="download-image"]').count() > 0);
    await p.click('#tab-bluesky');
    assert.ok(!(await p.getAttribute('[data-do="open"]', 'href')).includes('ALZIMPACT'), 'Bluesky does not quote');
    assert.doesNotMatch(await text(p, '.preview__text'), /joannepikedrph/);
    assert.deepEqual(e, []);
    await c.close();

    // The post that quotes a fellow advocate is written for X alone.
    const only = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}?zip=99501#post=asap-join-dalma`, wait: '#post-modal[open] .pstep' });
    assert.deepEqual(await only.page.locator('#platforms [data-platform]').evaluateAll((els) => els.map((el) => el.dataset.platform)), ['x']);
    assert.match(await text(only.page, '.preview__text'), /@dalma_riquelme in calling on @repnickbegich to ask leadership to include the #ASAPAct/);
    assert.match(await text(only.page, '#preview-quote'), /Quotes a post from @dalma_riquelme/);
    assert.equal(new URL(await only.page.getAttribute('[data-do="open"]', 'href')).searchParams.get('url'), 'https://x.com/dalma_riquelme/status/2127865938481414463');
    // Once shared, no other platform is offered for it.
    await only.page.click('[data-do="open"]');
    await only.page.click('[data-do="confirm"]');
    await only.page.waitForSelector('#posted');
    assert.equal(await only.page.locator('#posted [data-platform]').count(), 0);
    // The gallery says what it is before the advocate opens it.
    await only.page.keyboard.press('Escape');
    await only.page.waitForSelector('#post-modal:not([open])', { state: 'attached' });
    await only.page.click('[data-thumb="asap-join-dalma"]');
    assert.match(await text(only.page, '.slide'), /X only/);
    assert.match(await text(only.page, '.slide__media'), /Quote Post on X/);
    assert.deepEqual(only.errors, []);
    await only.ctx.close();
  });

  await step('a link to a post opens and asks for the ZIP code first', async () => {
    const { ctx: c, page: p } = await open('2026-12-05T10:00:00-06:00', { url: `${BASE}#post=asap-committee-gap`, wait: '#post-modal[open] [data-zip-slot]' });
    assert.match(await text(p, '#modal-how'), /First, Find your representative/);
    // Rep. Zinke is not on either committee, so this post is not for his constituents.
    await p.locator('#modal-zip').pressSequentially('59901');
    await p.waitForSelector('#post-modal:not([open])', { state: 'attached' });
    assert.match(await text(p, '#toast'), /written for a different Member of Congress/);
    assert.equal(await text(p, '#gallery-count'), 'Post 1 of 20');
    await c.close();
  });

  await step('a preview link shows another day and saves nothing', async () => {
    const { ctx: c, page: p } = await open('2026-12-02T10:00:00-06:00', { url: `${BASE}?preview=2026-12-08` });
    assert.match(await text(p, '#today-date'), /Preview of Tuesday, December 8/);
    assert.match(await text(p, '#action-bonus'), /Comment on Your Member.s Latest Post/);
    await p.click('[data-done="social"]');
    assert.equal(await text(p, '#impact-num'), '1');
    assert.equal(await saved(p), null);
    await c.close();
  });

  // ---------------------------------------------------- reduced motion, phone
  await step('with reduced motion the gallery only moves when asked', async () => {
    const { ctx: c, page: p } = await open('2026-12-05T10:00:00-06:00', { reducedMotion: 'reduce' });
    assert.equal(await p.locator('[data-gallery-auto]').count(), 0);
    await p.clock.runFor(30000);
    assert.equal(await text(p, '#gallery-count'), 'Post 1 of 20');
    await p.click('[data-gallery-step="1"]');
    assert.equal(await text(p, '#gallery-count'), 'Post 2 of 20');
    await c.close();
  });

  await step('on a phone nothing runs off the side, and the gallery does not move the page', async () => {
    const { ctx: c, page: p, errors: e } = await open('2026-12-05T10:00:00-06:00', { viewport: { width: 375, height: 740 } });
    const overflow = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(await overflow(), 0);
    await p.setViewportSize({ width: 320, height: 640 });
    assert.equal(await overflow(), 0, 'a small phone');
    await p.setViewportSize({ width: 375, height: 740 });
    // Scroll down past the gallery, let it turn several times, and stay put.
    await p.evaluate(() => document.getElementById('impact').scrollIntoView({ behavior: 'instant' }));
    assert.ok(await p.evaluate(() => window.scrollY) > 1000);
    const at = await p.evaluate(() => window.scrollY);
    const height = await p.evaluate(() => document.documentElement.scrollHeight);
    await p.clock.runFor(41000);
    assert.equal(await text(p, '#gallery-count'), 'Post 6 of 20');
    assert.equal(await p.evaluate(() => window.scrollY), at);
    assert.equal(await p.evaluate(() => document.documentElement.scrollHeight), height, 'every post takes the same room');
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await enterZip(p, '62701');
    await p.click('[data-open-post]');
    await p.waitForSelector('#post-modal[open] .pstep');
    assert.equal(await overflow(), 0);
    const box = await p.locator('#post-modal').boundingBox();
    assert.equal(Math.round(box.width), 375);
    assert.match(await text(p, '.device__btn.is-active'), /Computer/);
    assert.deepEqual(e, []);
    await c.close();
  });

  // ------------------------------------------------------------ the deadline
  await step('on the last day the countdown is in hours and the reminder still offers today', async () => {
    const { ctx: c, page: p } = await open('2026-12-11T08:00:00-05:00', { timezoneId: 'America/New_York' });
    assert.equal(await text(p, '#day-label'), 'Day 10 of 10');
    assert.equal(await text(p, '[data-clock="days"]'), '0');
    assert.match(await text(p, '#hero-status'), /^Today is the last day/);
    await p.click('[data-toggle="share"]');
    assert.match(await text(p, '#share-box .script__lines'), /do the same\. Today is Congress.s December 11 funding deadline\. \[Add a line/);
    assert.equal(await p.locator('[data-remind="ics"]').count(), 1);
    await c.close();
  });

  await step('after the deadline the actions go away and the tally stays', async () => {
    const storage = { 'asapToolkit.record': { v: 1, days: { '2026-12-10': { done: { social: 1, letter: 2 }, perfect: false } } } };
    const { ctx: c, page: p, errors: e } = await open('2026-12-12T00:00:30-05:00', { timezoneId: 'America/New_York', storage, wait: '.clock__thanks-title' });
    assert.match(await text(p, '#clock'), /Thank You for Every Call, Letter \+ Post/);
    for (const id of ['today', 'more', 'reminder']) assert.ok(await p.locator(`#${id}`).isHidden(), id);
    assert.equal(await text(p, '#impact-num'), '2');
    assert.equal(await text(p, '#day-label'), '');
    assert.deepEqual(e, []);
    await c.close();
  });

  await step('the deadline arriving while the page is open closes the pop-up and the list', async () => {
    const { ctx: c, page: p } = await open('2026-12-11T23:59:30-05:00', { timezoneId: 'America/New_York' });
    await p.click('[data-open-post]');
    await p.waitForSelector('#post-modal[open]');
    await p.clock.runFor(40000);
    assert.ok(await p.locator('#post-modal').isHidden());
    assert.ok(await p.locator('#today').isHidden());
    assert.match(await text(p, '#clock'), /Thank You for Every Call/);
    await c.close();
  });
} finally {
  await browser.close();
  server.kill();
}

if (failed) {
  console.log('\nSome checks failed.');
  process.exit(1);
}
console.log('\nAll checks passed.');
